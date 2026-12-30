---
title: "Keep Docs Next to the Code, Read Them in One Place"
deck: "Docs as Code in Backstage"
description: "Every repo starts with the same docs folder, docs change in the same pull request as the code, and the portal collects them. Plus the search problem I had to fix, and what a scorecard can't see."
date: 2026-12-28
tags: ["Platform Engineering", "DevOps", "Documentation", "Backstage", "Developer Experience"]
shelf: platform
symbol: docs
series: platform-engineering
part: 2
repo: "https://github.com/atkaridarshan-org/backstage"
files:
  - "app-config.yaml"
  - "packages/backend/src/docsBuilder.ts"
  - "docs/adr/0002-plugins-and-docs.md"
---

"Where are the docs for this service?"

The usual answer: "Ask the person who built it."

So first you have to find out who that is, or which team owns it now. Then you get the pieces: a Confluence page, a README nobody has updated in a while, an old chat thread. The rest is only in that person's head, and it leaves when they do.

Another Confluence page doesn't fix it. Docs that live far from the code get forgotten when the code changes.

![Docs scattered over a wiki, a README and a chat, compared with docs that live in each repo and are read in one portal.](./keep-docs-next-to-the-code-read-them-in-one-place/platform-eng-2-docs-next-to-code.png)

The idea is to separate two things that usually get mixed up: where docs are written, and where they're read. Write them next to the code. Read them in one place.

## Every service starts with the same shape

In [part 1](/writing/a-new-service-should-be-a-form-not-four-tickets/), a form creates the repo for a new service. That repo already contains a README, a `docs/` folder, an API description, tests, CI and a code owners file. Nobody has to remember the structure, because nobody creates it by hand.

The docs page it starts with isn't empty either. It says what belongs there:

```markdown title="software-templates: templates/nodejs-service/service/docs/index.md (shortened)"
Describe here what someone needs to understand about the service: what it is responsible for, what it depends on, and how it behaves when a dependency fails. Running, configuring and releasing it are covered in the README. Record decisions in `docs/adr/`.
```

That split helps. The README is for the person about to run the service. The docs are for the person trying to understand it, often in the middle of a problem.

## Docs change with the code

The docs are Markdown files in the repo, so a change to the service and a change to its docs fit in one pull request. A reviewer can ask "did you update the docs?" and see the answer in the diff.

This is the part that does the most work, and it needs no tool at all.

## The portal collects them

Backstage has a feature for this called TechDocs. Two small things in the repo connect it: a `mkdocs.yml`, and one line in the file that describes the service to the portal.

```yaml title="bookstore-backend: catalog-info.yaml"
metadata:
  name: bookstore-backend
  description: REST API that stores books in MongoDB
  annotations:
    backstage.io/techdocs-ref: dir:.
spec:
  type: service
  owner: bookstore-team
```

Now the service has a Docs tab, next to its owner. You don't need to know which repo to look in, and you always know who to ask.

![Docs from a repo, shown in the portal.](./keep-docs-next-to-the-code-read-them-in-one-place/backstage-techdocs-page.jpg)

## The search problem

The simple setup has a catch. In it, the portal turns a repo's Markdown into pages only when somebody opens them, and search only finds pages that already exist. So the docs nobody had opened yet were exactly the ones you couldn't find.

Backstage recommends building the docs in each repo's CI and storing them in a bucket. That means a bucket, an IAM role per repo and one more shared workflow, which felt like too much for a few small sites. Instead, a small job in the portal opens every service's docs after a start and every 30 minutes.

> [!note] Where this stops working
> After a restart, search can take about 15 minutes to find everything, and a second copy of the portal would build its own set. When the docs get slow, or the portal needs more than one replica, it's time for the bucket.

## Scorecards show the gaps

The portal also checks four things for each service: does it have an owner, a description, docs and tags? A check is a few lines of config:

```yaml title="app-config.yaml"
      docs:
        type: json-rules-engine
        name: Has docs
        description: Its docs are readable in the portal
        factIds: [techdocsFactRetriever]
        filter: { kind: component }
```

The gaps are visible to everyone, without anyone chasing people.

## What a scorecard can't see

Look at what that check really tests: whether the service has the docs annotation. It would pass for a page that says "TODO". A scorecard can tell you that docs exist. It can't tell you that they're right.

That still takes a person who cares. It's just a much smaller job when everything has the same shape, and when the docs sit in the same diff as the change that would make them wrong.

## Start without a portal

You don't need Backstage to begin. Pick one repo structure, add a docs folder and a code owners file, and use it for the next service you create. The portal only makes good docs easier to find. It doesn't write them.

## Takeaways

- Where docs are written and where they're read are two separate decisions.
- Docs in the same pull request are the only ones that get reviewed with the change.
- Check that search finds pages nobody has opened yet.
- A passing scorecard means the docs exist, nothing more.
