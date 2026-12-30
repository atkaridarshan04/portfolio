---
title: "Synced Isn't Healthy"
deck: "Gating GitOps Promotions with Kargo and ArgoCD"
description: "Why ArgoCD's Synced is not a promotion gate, and how a Kargo Warehouse, Freight and Stage chain makes staging wait for a dev build that actually came up Healthy."
date: 2026-10-03
updated: 2026-12-30
tags: ["GitOps", "ArgoCD", "Kargo", "Kubernetes", "DevOps"]
shelf: delivery
symbol: pulse
repo: "https://github.com/atkaridarshan04/cloudnative-devops-blueprint/blob/main/docs/Kargo.md"
files: ["kargo/warehouse.yml", "kargo/stage-dev.yml", "kargo/stage-staging.yml", "kargo/stage-prod.yml", "kargo/project-config.yml", "kargo/promotion-task.yml", "argocd/application-dev.yml", "docs/Kargo.md"]
---

The fastest way to ship to Kubernetes is to let CI run `helm upgrade` right after the build finishes. It's also the easiest way to lose track of what's actually running where.

![Synced only means the cluster matches Git, so a crashing build can move on to staging. With Kargo, staging waits until dev is Healthy.](./synced-isnt-healthy/synced-vs-healthy-promotion-gate.png)

## The check nobody was enforcing

A lot of pipelines are wired like this: build, scan, push the image, then the same job applies it to dev, staging and prod, one after another. It holds up fine most weeks. It's release week where it breaks. Dev's build finishes late in the day, and nobody has time to watch it come back up before the next job fires off staging right behind it.

"Check dev first" was never something the pipeline enforced. It was whoever happened to be watching that day, and deadline week is exactly when no one is.

An approval step in the same pipeline doesn't fix that, because CI still holds the cluster credentials and the order still lives in someone's head. So I took deployment out of CI completely. CI's job ends at pushing an image. A separate system, Kargo, watches the registry and turns every promotion into a pull request. ArgoCD is the only thing that touches the cluster.

## Why "synced" and "healthy" are different answers

ArgoCD reports two statuses.

`Synced` means the cluster matches Git: the new tag was applied. `Healthy` means the workload actually came up: the rollout finished and the pods are ready.

A commit that bumps an image tag goes `Synced` almost instantly. Whether it ever goes `Healthy` is a different question, and the gap between those two is exactly where a bad build lives. If staging's trigger is "dev was applied", a build that applied and then crashed is already on its way to staging.

## Making staging wait

Kargo calls a set of image versions Freight, and each environment a Stage. A Stage says where its Freight may come from. Dev takes anything new. Staging takes only what dev has already verified:

```yaml title="kargo/stage-staging.yml"
spec:
  requestedFreight:
    - origin:
        kind: Warehouse
        name: book-store
      sources:
        stages:
          - dev
```

Prod points at staging the same way. That chain is the whole enforcement. There's no step to skip on a busy day, because prod never sees a version that staging hasn't verified.

"Verified" is where health comes in. All three Stages share one set of steps, and these are the last ones:

```yaml title="kargo/promotion-task.yml"
    - uses: git-wait-for-pr
      as: wait-for-pr
      if: ${{ status('open-pr') != 'Skipped' }}
      # ...

    - uses: argocd-update
      as: sync
      config:
        apps:
          - name: ${{ vars.appName }}
```

`argocd-update` does more than start a sync. It makes Kargo wait for ArgoCD to report the app as Healthy. Without it, a promotion could succeed the moment the commit was pushed, and the gate would be fake.

> [!tip] Don't remove it as a clean-up
> ArgoCD would notice the merged commit by itself, so this step looks unnecessary. It's the one that ties the promotion to the app's health.

The `if:` above it comes from a real failure. When a version is promoted to a Stage that already runs it, there's nothing to change, so no pull request is opened. Without the guard, the next step tried to read a pull request that didn't exist and failed.

## Who starts it, and who finishes it

There are two separate controls, and they answer different questions.

- **May it start?** Dev and staging start on their own. Prod doesn't; someone has to choose to promote.
- **May it finish?** All three need a merged pull request before ArgoCD sees anything.

So the fast environments stay fast, and the one customers use never moves without a person deciding it's time.

## What a promotion looks like

I ran it from `1.0.0` to `3.0.0`. Dev started immediately and opened a pull request titled `chore(dev): bump frontend to 3.0.0, backend to 3.0.0`. The diff was two lines, so the reviewer is looking at the promotion itself. After the merge, dev went Healthy, and only then did staging open its own pull request with the same two lines. Prod waited until I promoted it from the dashboard.

![Kargo project view after the full run: the Warehouse feeding dev, staging and prod in a chain, all three Stages Ready and Healthy on the 3.0.0 Freight.](./synced-isnt-healthy/kargo-ui-promotion-pipeline-overview.png)

> [!warning] The Git credential is the thing that fails first
> Kargo needs a Secret with write access to the repository. Without it, the first promotion fails with `could not read Username for 'https://github.com'`. Create it before the Stages, not after.

## When you don't need this

With one environment there's nothing to promote, and ArgoCD on its own is enough. The gate starts to matter with the second environment, when "it worked in dev" becomes something the next step relies on.

It also makes the image the thing everything trusts, because CI no longer touches the cluster. That's its own problem: see [Trust the Pipeline, Not the Tag](/writing/trust-the-pipeline-not-the-tag/).
