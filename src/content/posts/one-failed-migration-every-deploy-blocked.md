---
title: "One Failed Migration, Every Deploy Blocked"
deck: "Splitting Argo CD Applications by Component"
description: "With one Argo CD Application per environment, a single bad migration stops services that have nothing to do with it. Where to split, and how to do it on a live environment."
date: 2026-12-28
tags: ["ArgoCD", "GitOps", "Kubernetes", "DevOps", "Platform Engineering"]
shelf: delivery
symbol: failed
series: migrations
part: 2
---

One failed migration can stop every service in the environment from deploying.

In [part 1](/writing/your-migration-runs-every-time-a-pod-starts/), migrations moved out of init containers and into Jobs that Argo CD runs before the Deployments. If a migration fails, the new version never rolls out. That's what you want, until you look at how much it stops.

![With one Application for the whole environment, a failed payments migration means nothing rolls out. With one per component, only payments is stuck.](./one-failed-migration-every-deploy-blocked/argocd-app-tiles-one-vs-per-component.png)

## How one failure reaches everyone

Say one Argo CD Application holds the whole environment: orders, payments, a frontend and a worker. The payments migration fails, so the sync fails, and the Deployments in the later waves never start.

- **orders** is blocked, even though its own migration passed.
- **frontend** and **worker** are blocked, and they don't have a migration.

Everything still looks calm. The old pods keep running, so the Application is `Healthy` and `OutOfSync` at the same time. Nothing is down. It's just that nobody's change is arriving, and the people waiting have no reason to look at payments.

## It can stay stuck

A failed sync is retried a limited number of times. After that, automated sync [won't try the same commit again](https://argo-cd.readthedocs.io/en/stable/user-guide/auto_sync/#automated-sync-semantics).

That's sensible, because running the same broken migration forever helps nobody. But it means that fixing the cause outside Git, such as a missing permission in the database, isn't enough. It takes a new commit or a manual sync to get going again, and that's easy to forget at the end of a long evening.

## Waves aren't the problem

The first idea is usually to rearrange the waves. It doesn't help. Waves only order things inside one Application, and a failure stops the whole sync no matter how they're numbered.

The Application is the unit that succeeds or fails. This one is too big.

## One Application per component

So make it smaller. Each service lives with its own migration, in its own Application. A failure stops that service and nothing else.

That sounds like a lot more to maintain, but you don't write them by hand. An ApplicationSet creates one Application for each entry it finds. My platform does this from folders in Git, shortened here:

```yaml title="platform-gitops-template: clusters/nonprod/bootstrap/services.yaml"
kind: ApplicationSet
spec:
  generators:
    - git:
        files:
          - path: apps/*/dev/*/config.yaml
          - path: apps/*/staging/*/config.yaml
  template:
    metadata:
      name: "{{ .path.basename }}-{{ index .path.segments 2 }}"
```

Every service has one folder per environment. Adding a service means adding a folder, and nothing in this file changes. They all use the same Helm chart, so they also stay alike.

## Where to draw the lines

- A service with its own migration gets its own Application.
- Services without migrations can share one, or be split further if they release separately.
- Services that depend on the same migration belong together.

There's no single right split. The test I use: **a migration should only be able to block the services that depend on it.**

The last rule matters. If two services share a schema, splitting them doesn't make them independent. It only means one can roll out before the change it needs. Keep them together until each has its own data.

## What it costs you

**You lose the order between services.** Waves no longer say "the API before the frontend". Each service has to cope with another being a version ahead or behind.

I'd argue that was always true. A rollout takes time, so for a while old and new versions run side by side anyway. The big Application only hid it.

**There are more things to look at.** Four Applications per environment instead of one. Names and labels start to matter, because "is staging fine?" is now a filter instead of a single tile.

## Splitting a live environment

This is the part to be careful with, because the resources already exist and are serving traffic.

The new Applications have to take over the running resources. For that, the old one must go away without deleting what it manages. Argo CD calls this a [non-cascading delete](https://argo-cd.readthedocs.io/en/stable/user-guide/app_deletion/):

```bash
argocd app delete production --cascade=false
```

> [!warning] Check what owns the old Application
> If an ApplicationSet created it, removing its entry deletes the Application and, by default, everything in it. Set `preserveResourcesOnDeletion: true` on the ApplicationSet first, and check that the Application no longer has the `resources-finalizer`. If another Application manages it, that one may simply create it again.

Do one environment at a time, starting with dev. Turn automated sync off for the new Applications at first and compare: the diff should show little more than Argo CD's own tracking information. If it wants to delete or recreate something, stop there.

## When one Application is fine

If you have two services and one migration, a single Application is probably fine, and it's easier to understand. It starts to hurt when unrelated teams wait on each other's migrations.

## Takeaways

- An Application is a unit of failure, not just a way to group things.
- `Healthy` and `OutOfSync` together can mean that nobody's deploys are arriving.
- After a failed sync, fixing the cause isn't enough. It needs a new commit or a manual sync.
- Split so that a migration can only block what depends on it.
- When you split a live environment, make sure the old Application can't take the resources with it.
