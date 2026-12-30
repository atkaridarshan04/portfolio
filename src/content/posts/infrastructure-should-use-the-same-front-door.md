---
title: "Infrastructure Should Use the Same Front Door"
deck: "Designing Self-Service AWS with Crossplane"
description: "A service takes minutes, then its database takes a ticket. A design for asking for infrastructure the way you ask for a service, and the places where a database is not a service."
date: 2026-12-28
tags: ["Platform Engineering", "DevOps", "Crossplane", "Kubernetes", "Developer Experience"]
shelf: platform
symbol: database
series: platform-engineering
part: 6
---

Your platform lets a developer create a service in minutes. Then the service needs a database, and they're back to raising a ticket.

It's the same for a storage bucket, a queue or a cache. The app side is self-service, and the infrastructure side still waits for someone.

For the developer, that's half a platform.

![A ticket for every database, compared with asking for it through the same form, review and page as a service.](./infrastructure-should-use-the-same-front-door/platform-eng-6-same-front-door.png)

> [!note] This part is a design, not a report
> Parts 1 to 5 describe things I built and ran. This one is the next step, and I haven't built it yet. In my platform today, a new project's database still needs its own manifests, written by hand.

## The same front door

Infrastructure should come through the same door as everything else. Same form, same review, same page to see it on:

1. The developer opens the portal and picks "Add a database": which service, what size, which environment.
2. The platform opens a pull request with a few lines of config.
3. Someone reviews and merges it, and Argo CD applies it.
4. The database is created, and its connection details reach the app as a Secret.
5. It shows up on the service's page, with the same owner.

Nothing here is new to the developer. It's how they already [create a service](/writing/a-new-service-should-be-a-form-not-four-tickets/) and [ship to prod](/writing/merge-for-dev-tag-for-staging-approve-for-prod/).

## What's new behind it

Argo CD applies things to Kubernetes, but a cloud database lives outside it. Something has to connect the two.

[Crossplane](https://docs.crossplane.io/) is a good fit. It adds cloud resources to Kubernetes as objects of their own, and then keeps the real thing in line with the object. A database becomes something you can commit, review and sync, like a Deployment.

The pull request could then be as small as this:

```yaml title="An example, not from a real repo"
apiVersion: platform.example.org/v1alpha1
kind: Database
metadata:
  name: orders
  namespace: shop-dev
spec:
  size: small
```

`Database` isn't a Crossplane type. It's one the platform team defines, and that's the interesting part. A real cloud database has dozens of settings. The team decides on them once, and the developer sees one.

## What the platform team decides once

- **The choices:** small, medium or large, not fifty settings.
- **The defaults:** encryption, backups, network access and tags, already filled in.
- **The limits:** who can ask for what, and in which environment.

The developer picks a size. The hard decisions are already made, the same way for every team. It's the same trade as the form in part 1: fewer questions, so fewer ways to get it wrong.

One of those defaults deserves care. The app shouldn't get the database's master password. It needs a role that can read and write its own rows and nothing more, which is a topic of [its own](/writing/your-app-shouldnt-connect-to-rds-as-the-master-user/).

## Where a database is not a service

It's tempting to say "it's all just YAML now". It isn't, and this is where I'd slow down.

**Deleting is different.** A service can be deleted and brought back from Git. A database comes back empty. By default, Crossplane deletes the real resource when its object is deleted, and Argo CD can be set to delete objects that disappear from Git. Put those together, and removing one file can remove a database.

So for anything that stores data, change the default. Crossplane's [management policies](https://docs.crossplane.io/latest/managed-resources/managed-resources/#managementpolicies) let you leave out `Delete`, which keeps the real resource when the object goes away. Then turn on the cloud provider's own deletion protection, and keep backups that don't depend on either.

**Creating is only the start.** If resizing or upgrading still needs a ticket, you've only moved the queue. A form that creates databases should come with one that changes them.

**Failures look different.** A bad Deployment fails in seconds. A cloud database can take many minutes to appear, and it can fail because of a quota or a missing permission. The service's page has to show that, or the developer is back to asking someone.

**It needs powerful access.** Crossplane holds credentials that can create and delete cloud resources, inside the cluster. That makes the cluster a more attractive target, so its role should be limited to the few resource types you offer.

## When to skip it

If you create two databases a year, keep using Terraform and a pull request. That's already a good process. Running Crossplane is one more system to upgrade and understand, and it has to earn that.

I'd start with one resource type that people ask for often and that's safe to delete, such as a cache or a queue. A production database is the last thing to put through a new door, not the first.

## The series in one line

Developers ask for what they need, the platform prepares it, and people only review.

Everything I've built so far is in [atkaridarshan-org](https://github.com/atkaridarshan-org), and there's a [page about it](/projects/atkaridarshan-org/) on this site.
