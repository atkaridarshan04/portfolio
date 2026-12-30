---
title: "Merge for Dev, Tag for Staging, Approve for Prod"
deck: "Promoting Releases with Kargo and Argo CD"
description: "Three actions are all a developer needs to release. How two image streams, one Kargo task and one pull request make sure a build from main can never reach prod."
date: 2026-12-28
tags: ["Platform Engineering", "GitOps", "ArgoCD", "Kargo", "DevOps"]
shelf: platform
symbol: release
series: platform-engineering
part: 3
repo: "https://github.com/atkaridarshan-org/platform-gitops-template"
files:
  - "platform/delivery/promote-service.yaml"
  - "platform/delivery/bookstore.yaml"
  - "clusters/nonprod/bootstrap/services.yaml"
  - "scripts/validate.sh"
  - "docs/how-it-works.md"
---

"How do I get this to prod?" shouldn't need a meeting.

In many teams the honest answer is: copy the config from staging, change a few values, ask someone which version is running, then ask someone else to deploy it. Every copy is a chance to get it wrong, and only a few people know the steps.

Moving a version between environments should be the platform's job. A developer only needs to remember three things:

- **Merge** to main: it goes to dev by itself.
- **Tag** a version: it goes to staging by itself.
- **Approve** one pull request: it goes to prod.

![Three actions, three environments: a merge goes to dev, a version tag goes to staging, and an approved pull request goes to prod.](./merge-for-dev-tag-for-staging-approve-for-prod/platform-eng-3-merge-tag-approve.png)

## Who does what

Three tools share the work, and none of them does another's job:

- **CI** builds the image, scans it and signs it. It never talks to the cluster.
- **Kargo** notices the new version and writes it into Git for the right environment.
- **Argo CD** sees the change in Git and deploys it.

![The Bookstore pipeline in Kargo, from new versions on the left to prod on the right.](./merge-for-dev-tag-for-staging-approve-for-prod/kargo-bookstore-pipeline.jpg)

For a normal release, a developer doesn't have to open Kargo or Argo CD at all.

## Two streams that never meet

The rule I care about most is that prod never runs a build straight from main. A rule like that is only worth something if breaking it is impossible, not just discouraged.

So there are two streams of images. A merge publishes `main-<commit>`, and a version tag publishes `X.Y.Z`. In Kargo, a Warehouse is the thing that watches for new versions, and each stream has its own. Dev's only accepts the first kind:

```yaml title="software-templates: templates/nodejs-service/delivery/dev.yaml"
    - image:
        # ...
        imageSelectionStrategy: NewestBuild
        allowTagsRegexes: ["^main-[0-9a-f]+$"]
```

Staging's only accepts releases, and prod doesn't watch the registry at all. It can only take what staging already has:

```yaml title="software-templates: templates/add-environment/delivery/prod.yaml"
    - origin:
        kind: Warehouse
        name: ${{ values.name }}-releases
      sources:
        stages: [${{ values.name }}-staging]
```

There's no path from a `main-*` image to prod, so there's nothing to remember.

The image isn't rebuilt on the way either. Prod runs the same image staging ran, which is the whole point of having a staging.

## One task, one difference

Every environment uses the same promotion steps: clone the repo, write the new version, commit. The only difference for prod is one variable, `pullRequest`:

```yaml title="platform/delivery/promote-service.yaml"
    - uses: git-push
      if: ${{ vars.pullRequest == 'false' }}
      config:
        path: ./repo
        targetBranch: main
    # ...
    - uses: git-open-pr
      as: open-pr
      if: ${{ vars.pullRequest == 'true' }}
```

Dev and staging push to main. Prod opens a pull request and waits. Merging it is the approval and the deployment in one step.

This also gives "what's running in prod?" exactly one answer: it's written in Git. A rollback is a revert, not a rebuild.

## The chart is a version too

A service is really two things: its image, and the Helm chart that deploys it. In my first version the chart was pinned by hand in every environment, and it was easy to forget one. Now Kargo watches chart releases as a third stream and moves them through the same stages.

They're separate on purpose. A chart change doesn't hold up a release, and a release doesn't hold up a chart change.

> [!warning] What that costs
> A chart release reaches every service in staging without anyone approving it. That makes the chart's tests and its version number important, because they're the only thing in the way.

## Checked before the merge

Every pull request is also checked by a script that renders each service with the exact chart release it pins and validates the result. A typo in a value or a chart version that doesn't exist fails there, not in the cluster.

A new version can also be given to a small part of the pods first. The chart has a canary setting for that. It's off by default, because it needs enough replicas and enough traffic to tell you anything.

## Keep a person on the prod step

The goal isn't to remove people. It's to ask them for a decision instead of manual work. "Should this go out now?" is a good question for a person. "Did you copy the right tag?" isn't.

One thing to know: that decision needs good evidence. The pull request can say that the version already ran in staging. It can't say that anyone looked at it there. What Kargo does and doesn't check before it moves a version is its own topic, and I wrote about it in [Synced Isn't Healthy](/writing/synced-isnt-healthy/).

## When you don't need this

If you have one service and one environment, a plain CI deploy is fine. This pays off when versions start getting lost between environments.

## Takeaways

- Give people three verbs, not a runbook.
- Make the unsafe path impossible. Two image streams do more than a rule in a wiki.
- Use the same steps for every environment, and let prod differ in one place.
- The chart is a version too. Move it like one.

You can watch one service go [to dev, staging and prod](https://youtu.be/ASg3DiRJKv8) in a 12-minute video.
