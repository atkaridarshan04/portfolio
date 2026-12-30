---
title: "One Page per Service Instead of Six Tools"
deck: "Joining Backstage, Argo CD and Grafana on One Name"
description: "A service page is easy to build and hard to fill. The one name, the one label and the one log format that let Backstage, Argo CD and Grafana find the same service."
date: 2026-12-28
tags: ["Platform Engineering", "Observability", "Backstage", "DevOps", "Developer Experience"]
shelf: platform
symbol: dashboard
series: platform-engineering
part: 4
repo: "https://github.com/atkaridarshan-org/backstage"
files:
  - "packages/backend/src/serviceLinks.ts"
  - "app-config.production.yaml"
  - "docs/adr/0003-access.md"
---

Your service feels slow. Where do you look first?

GitHub for the build. Argo CD for the deployment. Kargo for the version. Grafana for metrics, then again for logs. And somewhere, a doc.

Each tool is good. The problem is that a developer has to know all of them, find the right project in each one, and have access, just to answer "is my service OK?"

![Six tools to check one service, compared with one page that shows the basics and links to the rest.](./one-page-per-service-instead-of-six-tools/platform-eng-4-one-page-per-service.png)

The idea is simple: give every service one page, and make it the place to start.

## What goes on the page

The page shows what answers the first question:

- Who owns the service and what it does
- The latest builds
- Its status in dev, staging and prod
- Its docs and its API

![The page of the Bookstore backend: owner, recent builds, and links to metrics, logs and the pipeline.](./one-page-per-service-instead-of-six-tools/backstage-service-page.jpg)

Everything deeper stays one click away: metrics and logs in Grafana, and the delivery pipeline in Kargo. I didn't try to rebuild those tools inside the portal. They're better at their job than a copy would be.

But the link has to land in the right place. A link to Grafana's home page only moves the searching somewhere else.

## Links that already know the service

Written by hand for each service, those links would soon be wrong or missing. So they're written once, with gaps for the name and the project:

```yaml title="app-config.production.yaml"
serviceLinks:
  - title: Metrics (dev)
    icon: dashboard
    url: https://grafana.${PLATFORM_DOMAIN}/d/service-overview?var-namespace={system}-dev&var-service={name}
  - title: Logs (dev)
    icon: docs
    url: https://grafana.${PLATFORM_DOMAIN}/d/logs-explorer?var-namespace={system}-dev&var-container={name}
```

A small piece of code in the portal fills in the gaps for every service that runs in the cluster. A new service gets its links without anyone adding them, and changing a dashboard's address is one edit.

This works only because `{name}` is the same word everywhere. That's the real subject of this note.

## The page is the easy part

Backstage gives you the page. What fills it is agreement, and most of it is boring.

### One name

The repo, the image, the Helm release and the catalog entry all share one name. The shared chart puts it on every pod as a label:

```yaml title="helm-charts: charts/service/templates/_helpers.tpl"
backstage.io/kubernetes-id: {{ include "service.name" . }}
```

The Argo CD Applications carry the same label. The service's own file says which label to look for, and the portal can then find its pods and its status in every environment:

```yaml title="bookstore-backend: catalog-info.yaml"
    backstage.io/kubernetes-id: bookstore-backend
    argocd/app-selector: backstage.io/kubernetes-id=bookstore-backend
```

![Status of one service in each environment, read from Argo CD.](./one-page-per-service-instead-of-six-tools/backstage-deployment-status.jpg)

If the names differ, nothing breaks loudly. The tab is just empty, and people decide the portal doesn't work.

### One log format

Every service writes one JSON object per line, with the same few fields. A finished request looks like this:

```json
{"time":"2026-12-22T09:48:58.444Z","level":"info","msg":"request completed","method":"GET","path":"/api/books","status":200,"durationMs":7}
```

Because every service uses `status` and `durationMs`, a single dashboard shows traffic, errors and response time for all of them. A new service appears on it without any setup and without a metrics library.

Two of the [logging rules](https://github.com/atkaridarshan-org/.github/blob/main/docs/logging.md) do most of the work. The message is a fixed sentence and the values go in their own fields, so you can count and search them. And headers, bodies and query strings are never logged, because everyone who can open Grafana can read every log.

### One file

A `catalog-info.yaml` in each repo says who owns the service and what it's called. It's reviewed like any other change.

You can do all three without any portal.

## What I kept off the page

Pod logs in the portal are limited to the platform team. Everyone else reads logs in Grafana. The page shows what you need to decide where to look next, and it isn't meant to replace every tool behind it.

It also doesn't tell you what's wrong. "Healthy in prod" on this page means the pods are ready, not that customers are happy. The platform should take away the searching, not the responsibility.

## Takeaways

- Show the first answer on the page, and link to the tool that has the rest.
- Generate the links. A link that needs a search at the other end isn't finished.
- One name across repo, image, release and catalog is worth more than any plugin.
- A shared log format gives you a dashboard for services that don't exist yet.
