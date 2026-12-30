---
title: "From Training to Serving in One Pipeline Run"
deck: "ML CI with Argo Workflows"
description: "Four sequential Argo steps take a training run to a Git commit that rewrites the KServe manifest. What flows between the steps, and what the pipeline deliberately does not do."
date: 2026-10-26
updated: 2026-12-30
tags: ["MLOps", "Argo Workflows", "Kubernetes", "MLflow", "GitOps"]
shelf: mlops
series: model-to-serving
part: 3
repo: "https://github.com/atkaridarshan04/mlops-platform-blueprint"
files:
  - argo/template.yml
  - argo/workflow.yml
  - docs/argo-workflow.md
  - pipelines/train.py
  - k8s/security/rbac.yml
  - k8s/workloads/inference-service.yml
---

Most ML pipelines stop at the model registry. Train the model, log it to MLflow, register it, done. Getting the new model to actually serve traffic is a manual step someone does later.

The problem with that gap is that it's invisible. The registry says the new model is in production, but the serving layer is still running the old one. There's no broken build and no alert, just a quiet mismatch.

I closed it with four steps in Argo Workflows that end in a Git commit.

![The registry can say version 2 while users still get version 1. One Argo run trains, promotes, resolves the artifact path and updates the manifest in Git. Judging the model and the final apply are still manual.](./from-training-to-serving-in-one-pipeline-run/mlops-one-run-from-training-to-git.png)

## Four steps

1. **Train** the model and register a new version in MLflow.
2. **Promote** it, by moving the `production` alias to that version.
3. **Resolve** the alias into the S3 path where the files are.
4. **Update Git** with that path, in the manifest KServe reads.

[Part 1](/writing/the-model-isnt-the-only-thing-that-needs-to-be-versioned/) covers what gets registered, and [part 2](/writing/mlflow-knows-where-the-model-is-kserve-doesnt-care/) covers why the path has to be resolved at all.

They're in one workflow for a simple reason. The alias in MLflow and the path in Git live in different systems. They only stay in step if one thing writes both, in order.

The training script itself knows nothing about deployment. It registers a version and stops. The same code can run on its own, without promoting anything.

## Passing a value between steps

Each step runs in its own container, so a value travels as a file. Train writes the version number, and Argo hands it to promote:

```yaml title="argo/workflow.yml"
      - - name: promote
          templateRef:
            name: mlops-lib
            template: promote-model-tmpl
          arguments:
            parameters:
              - name: model-version
                value: "{{steps.train.outputs.parameters.model-version}}"
```

Two small things matter here. A line break at the end of that file becomes part of the value, so it's written with `echo -n`. And the workflow's service account needs permission to save step results, or the step fails after its work is already done.

> [!warning] "Latest" is a question, not a receipt
> After training, my step asks MLflow for the newest version. If another run registers one in between, the wrong model gets promoted. That's fine for one run on a quiet cluster. Fix it before you run two at once.

## The commit

The last step replaces one line and pushes:

```bash title="argo/template.yml"
            sed -i "s|storageUri:.*|storageUri: \"{{inputs.parameters.model-uri}}\"|" {{inputs.parameters.manifest-path}}
            # ... git config
            git add .
            git commit -m "chore: update production model uri"
            git push origin main
```

It goes straight to `main`, with no pull request. For a project of my own that's fine. On a team, I'd open one.

## What a run looks like

```text
STEP                 TEMPLATE            DURATION
 ✔ mlops-ci-5f6mw    mlops-pipeline
 ├─✔ train           train-model         16s
 ├─✔ promote         promote-model       4s
 ├─✔ resolve-uri     resolve-model-uri   1m
 └─✔ update-git      update-git-config   9s
```

The slowest step is the one doing the least. Resolve makes two small calls, but it starts from a bare Python image and spends almost the whole minute on `pip install mlflow`. Promote uses an image that already has it and takes four seconds. Use the same image for both, and the whole run would take about half a minute.

## What I left manual

**Judging the model.** Every run that trains successfully gets promoted. Metrics are logged, but nothing reads them. The pipeline makes sure MLflow, S3 and Git agree with each other. It doesn't make sure the model is any good. The next thing to add is a step between train and promote that stops when the score is too low.

**Starting a run.** Someone types `argo submit`. If every run promotes, a person should decide when a run happens.

**Applying the manifest.** The pipeline ends at the push, and `kubectl apply` is still done by hand. A GitOps tool such as Argo CD watching the repo would close that last gap.

Rollback comes for free: revert the commit and apply. The alias in MLflow will disagree until the next run, but at least it's a mismatch you know about.

## Takeaways

- "Registered" isn't "serving". If different systems hold those two facts, have one run write both.
- A pipeline that keeps things in step is not the same as one that checks quality.
- Look at the time per step before deciding what to speed up.
