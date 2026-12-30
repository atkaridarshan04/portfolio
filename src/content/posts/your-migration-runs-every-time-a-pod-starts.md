---
title: "Your Migration Runs Every Time a Pod Starts"
deck: "Moving It from Init Containers to Argo CD Jobs"
description: "An init container ties a database migration to pods instead of deploys. How to run it once per sync as an Argo CD hook, and why PreSync is often the wrong phase."
date: 2026-12-28
tags: ["Kubernetes", "ArgoCD", "GitOps", "DevOps", "Databases"]
shelf: delivery
symbol: database
series: migrations
part: 1
---

If your database migration runs in an init container, it doesn't run once per deploy. It runs every time a pod starts.

It's a common setup because it looks right: the migration finishes, then the app starts. With one replica you may never notice a problem.

![In an init container, three pods run the migration three times. In a Job run by Argo CD, one deploy runs it once, and then the pods start.](./your-migration-runs-every-time-a-pod-starts/migrations-init-container-vs-argocd-job.png)

## What goes wrong with more replicas

**It runs far more often than you deploy.** Every replica runs it, and so does every scale-up and every node replacement. A pod that moves at 3 a.m. runs your migration at 3 a.m. Usually it finds nothing to do, but it still has to connect, check, and succeed before the app can start.

**Two pods can migrate at the same time.** What happens then depends on your tool. Liquibase takes a [lock in the database](https://docs.liquibase.com/concepts/tracking-tables/databasechangeloglock-table.html), so the second one waits. Alembic doesn't by default, and [people have asked about exactly this](https://github.com/sqlalchemy/alembic/issues/633).

**The strong password is in the wrong place.** Changing a schema needs more rights than reading and writing rows. With an init container, that credential is part of the app's own pod spec, on every replica, for a step that lasts a few seconds. Splitting those two roles is a [topic of its own](/writing/your-app-shouldnt-connect-to-rds-as-the-master-user/).

All three have the same cause. A migration is part of a deploy, not part of a pod starting.

## Make it a Job that Argo CD runs

So take it out of the pod. Make it a Kubernetes Job, and let Argo CD run it during the sync, before the Deployments.

Argo CD has two tools for order. A **hook** is a resource it runs at a certain phase of the sync. A **wave** is a number that orders things within a phase, lowest first. Together they give this:

| Wave | What | Why there |
|---|---|---|
| -3 | Service accounts | Everything after needs an identity |
| -2 | Secrets | The migration needs the database password |
| -1 | The migration Job | Needs both, and must finish before the app |
| 0 | Deployments | The default wave |

The numbers don't matter, only their order. The Job itself is short:

```yaml title="An example"
apiVersion: batch/v1
kind: Job
metadata:
  name: orders-migrate
  annotations:
    argocd.argoproj.io/hook: Sync
    argocd.argoproj.io/hook-delete-policy: BeforeHookCreation
    argocd.argoproj.io/sync-wave: "-1"
spec:
  backoffLimit: 1
  template:
    spec:
      serviceAccountName: orders-migrate
      restartPolicy: Never
      containers:
        - name: migrate
          image: registry.example.com/orders:1.4.0
          command: ["alembic", "upgrade", "head"]
          envFrom:
            - secretRef:
                name: orders-migrator-db
```

It uses the same image as the app, so the migration and the code that needs it always have the same version.

Argo CD waits for each wave to be healthy before it starts the next. If the Job fails, the sync stops there, the new version never rolls out, and the old pods keep serving.

`BeforeHookCreation` means the old Job is deleted right before the new one is created. The last one stays around, so after a failure you can still read its logs.

## Why not PreSync

`PreSync` looks like the obvious hook, and many examples use it. But it runs before everything else in the Application, including the Secret that holds the database password.

In a new environment, that Secret doesn't exist yet, so the first deploy fails. Later it's worse, because it's quieter: when a password changes in the same sync, the hook still reads the old one. The [Argo CD docs](https://argo-cd.readthedocs.io/en/stable/user-guide/sync-waves/) warn about this.

A `Sync` hook in an early wave avoids it, because the Secret can go in the wave before. If the Secret comes from External Secrets, Argo CD also knows how to check that it's really there: it has a [health check for that type](https://github.com/argoproj/argo-cd/blob/master/resource_customizations/external-secrets.io/ExternalSecret/health.lua), and the next wave waits for it.

`PreSync` is fine when the credentials live outside the Application.

## Details that are easy to miss

- **Hooks run on every sync.** Even an unrelated change runs the migration again, so it has to be safe to repeat. Most migration tools keep a list of what they've already applied, so they are. Your own SQL script may not be.
- **Don't set `ttlSecondsAfterFinished` on the Job.** Argo CD reads the Job to know whether it passed. If Kubernetes deletes it first, the sync can wait for something that's gone.
- **A database in the same Application needs its own wave,** before the migration. If it's a StatefulSet, the migration would otherwise start before there's anything to connect to.
- **Exit code 0 means success, whatever happened.** Argo CD doesn't look inside the database. A script that swallows an error gives you a green sync and a broken schema.

> [!warning] Old pods meet the new schema
> The migration finishes before the rollout starts, so for a while the old version runs against the new schema. Add columns first, and drop old ones in a later release. A Job doesn't create this problem, and it doesn't solve it either.

## The new problem

This fixes when the migration runs. It also makes it stricter: a failed hook fails the sync of the whole Argo CD Application.

If all your services live in one Application, one bad migration also blocks the services whose own migrations passed, and the ones that have no migration at all. How to contain that is [part 2](/writing/one-failed-migration-every-deploy-blocked/).

## Takeaways

- An init container ties the migration to pods. A hook ties it to deploys.
- Use a `Sync` hook in an early wave if the Secret is in the same Application.
- Give the migration its own identity and its own password, and keep both out of the app's pod.
- Write migrations that are safe to repeat and safe for the version that's still running.
