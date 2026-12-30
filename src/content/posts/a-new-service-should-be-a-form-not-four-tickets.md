---
title: "A New Service Should Be a Form, Not Four Tickets"
deck: "Self-Service Repos with Backstage Templates"
description: "One Backstage form creates the repo, opens the pull requests and registers the service. What the template does by itself, what it only proposes, and the step it leaves to people."
date: 2026-12-28
tags: ["Platform Engineering", "DevOps", "Backstage", "Kubernetes", "Developer Experience"]
shelf: platform
symbol: form
series: platform-engineering
part: 1
repo: "https://github.com/atkaridarshan-org/software-templates"
files:
  - "templates/nodejs-service/template.yaml"
  - "templates/nodejs-service/service/.github/workflows/ci.yml"
  - "templates/nodejs-service/gitops/values.yaml"
  - "docs/adr/0001-nodejs-service-template.md"
  - "docs/adr/0002-lifecycle-templates.md"
---

A developer needs a new service. How many tickets is that?

One for the repo. One for the image registry. One for the pipeline. One for the deployment. Each waits in someone's queue, gets done by hand, and comes out slightly different from last time.

Nobody is slow here. The process is. The DevOps team spends its week copying the last service's setup, and the developer spends it waiting.

![Four tickets, each waiting in its own queue, compared with one form that prepares everything and leaves people a review.](./a-new-service-should-be-a-form-not-four-tickets/platform-eng-1-form-not-tickets.png)

Platform engineering turns this around: developers ask for what they need, the platform prepares it, and people only review. I built a reference version of that with a demo app called Bookstore, and this series walks through it. This part is about the first thing a developer meets: the form.

## What the form asks

The portal is Backstage, and the form is a template in its **Create** page. It asks for a project, a name, a one-line description, whether the service gets a public address, and its environment variables. That's all.

![The Create page in the portal. Each template is one form.](./a-new-service-should-be-a-form-not-four-tickets/backstage-create-templates.jpg)

Everything else follows from naming rules. The repo is `<project>-<name>`, the owner is `<project>-team`, and the image, the Helm release and the catalog entry all share the repo's name. If a value can be worked out, the form doesn't ask for it, so nobody can answer it differently from last time.

The form also refuses some answers. Environment variables end up in Git, so a name that ends in `PASSWORD`, `SECRET`, `TOKEN` or `KEY` is rejected before its value is stored anywhere. It can't recognise a secret with a harmless name, but it stops the common mistake.

## What happens after Create

The template is a list of steps. These are the ones that matter, shortened:

```yaml title="templates/nodejs-service/template.yaml"
    - id: publish
      name: Create the repo
      action: publish:github
    # ...
    - id: image
      name: Open the image registry pull request
      action: publish:github:pull-request
    # ...
    - id: deploy
      name: Open the deployment pull request
      action: publish:github:pull-request
    # ...
    - id: register
      name: Add it to the catalog
      action: catalog:register
```

The new repo already has a small HTTP service, tests, a Dockerfile, docs and a CI file. That CI file is short, because the real pipeline lives in one shared repo and the service only calls it:

```yaml title="templates/nodejs-service/service/.github/workflows/ci.yml"
  publish:
    if: github.event_name == 'push'
    needs: test
    uses: atkaridarshan-org/ci-workflows/.github/workflows/container-release.yml@v2
```

This matters more than it looks. A template only runs once, so a service created today doesn't get the improvement you make next month. Whatever should keep improving has to live somewhere the service keeps reading from: the shared pipeline and the shared Helm chart. The template should hold as little as possible.

## Created, proposed, or left to people

The decision that matters most is how much the template may do by itself. I ended up with three groups:

| What | How | Why |
|---|---|---|
| The service's repo and catalog entry | Created directly | Nothing depends on them yet |
| The image repository and the deployment | Proposed as pull requests | They change shared systems, so a person decides |
| Applying the registry change in AWS | Left to `platform-team` | It changes cloud access |

So the work didn't disappear. It moved from "please do this for me" to "please check this".

That third row has a visible cost. The first `publish` job of every new repo fails, because the registry doesn't know the image yet. Someone merges and applies the registry change, then re-runs the job. I could have hidden that. Instead, the result page lists it as the next step, because an expected failure that nobody explains looks like a broken platform.

> [!note] If it stops halfway
> What was already created stays. The deployment files are written before the repo is created, so a mistake in the form leaves nothing behind, but a later failure means deleting the new repo before trying again with the same name.

## A service has more than a birthday

A form for creating services isn't much use if everything afterwards is manual again. So there are templates for the rest of its life too: change environment variables, add staging or prod, and retire a service.

They follow the same rule. They only open pull requests, and nothing is ever deleted by a template. Images, databases and repos can't be brought back, so a person removes them, following a list.

## The portal isn't the platform

Backstage is only the front door. The work is done by what's behind it: shared CI, a common Helm chart, GitOps and clear naming rules. If you put a portal in front of a messy process, you get a nicer way to start a messy process.

It also isn't free. Backstage is an app you build, upgrade and run yourself.

## When it's not worth it

With three services and one team, a template repo and a good README will do. It starts to pay off when the same request keeps coming back.

## Takeaways

- Ask for as little as possible. Every value you can derive is one that can't drift.
- Create what nothing depends on, propose what's shared, and leave cloud access to people.
- Put anything that must keep improving in a shared pipeline or chart, not in the template.
- If a step is expected to fail, say so on the page where it happens.

You can watch one service go [from the form to prod](https://youtu.be/ASg3DiRJKv8) in a 12-minute video.
