---
title: "MLflow Knows Where the Model Is. KServe Doesn't Care"
deck: "Bridging the Registry to the Serving Layer"
description: "KServe wants a literal S3 path, not a registry alias. How the blueprint resolves the production alias into a storageUri at promotion time so serving never depends on MLflow."
date: 2026-10-26
updated: 2026-12-30
tags: ["MLOps", "MLflow", "KServe", "Kubernetes", "Machine Learning"]
shelf: mlops
series: model-to-serving
part: 2
repo: "https://github.com/atkaridarshan04/mlops-platform-blueprint"
files:
  - scripts/resolve_model_artifact_uri.py
  - k8s/workloads/inference-service.yml
  - argo/template.yml
  - argo/workflow.yml
  - docs/mlflow.md
  - docs/workflows/inference-online.md
  - docs/k8s.md
---

MLflow's model registry is genuinely useful. You register a model, give a version the alias `production`, and anywhere in your code you can ask for `models:/CaliforniaHousingRegressor@production`. Promoting a new model is just moving the alias.

The problem is that KServe can't use that reference.

![KServe can't read an MLflow alias. Resolve it once, when you promote, and the serving pods only ever need S3.](./mlflow-knows-where-the-model-is-kserve-doesnt-care/resolve-alias-to-s3-path.png)

## A pointer is not a path

The alias works because MLflow is the thing reading it. My batch job loads the model exactly the way the registry wants you to:

```python title="docs/workflows/inference-batch.md"
model = mlflow.pyfunc.load_model("models:/CaliforniaHousingRegressor@production")
```

Behind that line, the MLflow client asks the server which version `production` means, asks where its files are, and downloads them.

KServe doesn't have that client. It has one field for where the model comes from, `storageUri`, and it expects a real location it can download from, such as a folder in S3. Give it a `models:/` address and there's nothing on the other end to answer.

So something has to turn the alias into a path. The question is where and when.

## Resolve it when you promote, not when a pod starts

You could look it up every time a serving pod starts. Then every pod depends on MLflow being up, and on the database behind it. An MLflow outage would become a serving outage the next time a pod restarts or scales.

I resolve it once, when a model is promoted, and write the result into the manifest. The running model then reads from S3 and only S3.

That gives each system one job:

| System | Job |
|---|---|
| MLflow | Decides which version is current |
| S3 | Holds the files |
| KServe | Serves the files it was pointed at |

Batch jobs are allowed to differ. They run where MLflow is available anyway, so they use the alias directly.

This only works because [the artifact contains everything the model needs](/writing/the-model-isnt-the-only-thing-that-needs-to-be-versioned/). KServe can load it from a plain folder with no further questions.

## Two calls and a string

The whole step is two registry calls:

```python title="docs/mlflow.md"
mv = client.get_model_version_by_alias("CaliforniaHousingRegressor", "production")
uri = client.get_model_version_download_uri("CaliforniaHousingRegressor", mv.version)
```

The first turns the alias into a version. The second turns the version into the place MLflow stored it. It never touches S3, so it needs no S3 credentials.

The result goes into the manifest:

```yaml title="k8s/workloads/inference-service.yml"
spec:
  predictor:
    serviceAccountName: s3-sa
    model:
      modelFormat:
        name: mlflow
      protocolVersion: v2
      runtime: kserve-mlserver
      storageUri: "s3://mlflow-artifact-store-123-da/1/models/m-8f9d92e4d921400fb6d51d6d60ed06ab/artifacts"
```

`storageUri` is a plain string. There's no template and nothing for the cluster to look up later.

## What that changes

**Moving the alias doesn't move serving.** Neither does registering a new version. The only way to change what's running is to resolve the alias again and write the new path. That sounds like extra work, but it means the manifest in Git always tells you exactly which model is live.

**It's the same idea as promoting an app.** In [Synced Isn't Healthy](/writing/synced-isnt-healthy/), a promotion is a small change in Git that you can read and undo. This is that, for a model.

> [!warning] It reads the alias as it is right now
> If two promotions overlap, or someone moves the alias by hand in between, you get whichever version won. In a single run that isn't a problem. With several at once, pass the version along instead of asking for it again.

One small surprise on the serving side: with this runtime, only the newer V2 request format works. The V1 `:predict` address isn't there.

Doing this by hand gets old quickly. [The next part](/writing/from-training-to-serving-in-one-pipeline-run/) puts it in a pipeline.

## When you can skip this

If your serving code can use the MLflow client, let it load the alias directly, as the batch job does. You then accept that MLflow has to be up whenever a pod starts. For anything that scales or restarts on its own, I'd rather have the path in Git.
