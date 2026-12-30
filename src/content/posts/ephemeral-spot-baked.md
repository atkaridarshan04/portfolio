---
title: "Ephemeral, Spot, Baked"
deck: "Self-Hosted GitHub Actions Runners on AWS That Actually Make Sense"
description: "How I run one-job-per-instance GitHub Actions runners on EC2 Spot from a Packer-baked AMI: the webhook-to-terminate lifecycle, the Terraform behind it, and what it costs."
date: 2026-10-26
updated: 2026-12-30
tags: ["GitHub Actions", "AWS", "Terraform", "CI/CD", "DevOps"]
shelf: delivery
symbol: spark
repo: "https://github.com/atkaridarshan04/aws-github-runners"
files:
  - terraform/main.tf
  - terraform/variables.tf
  - docs/02-setup-guide.md
  - docs/05-operations.md
  - scripts/download-lambda-packages.sh
  - .github/workflows/ci.yml
  - docs/01-concepts.md
---

GitHub-hosted runners are easy to start with. For private repos they're also quietly expensive once you're past the free usage, and they have a queue: push during a spike and your job sits waiting for a shared runner that isn't yours.

The obvious answer is self-hosted runners. The less obvious part is that doing it naively just trades one problem for another. I built a Terraform and Packer blueprint that avoids both, and it comes down to three decisions.

![One runner that is always on keeps leftovers from every job and costs money while idle. A fresh Spot runner starts for one job, with its tools already in the image, and deletes itself when the job ends.](./ephemeral-spot-baked/runners-one-fresh-spot-instance-per-job.png)

## Why not the other options

There are three common ways to run GitHub Actions jobs. This is how I compared them:

| Option | Good | The catch |
|---|---|---|
| **GitHub-hosted** | Nothing to run yourself | Private repos get a monthly allowance, then you pay per minute |
| **ARC** | Runners start as pods, and scale well | It needs a Kubernetes cluster that someone looks after |
| **EC2 Spot** | Cheap, a full machine per job, no cluster | You own the image, the Terraform and the AWS account |

On GitHub's free plan the allowance is $12 a month, which is 2,000 minutes on the standard 2-core Linux runner at $0.006 a minute.[^2] A team with a few busy repos gets through that quickly. GitHub doesn't charge for self-hosted runners, so what's left is the cost of the machine.

[Actions Runner Controller](https://docs.github.com/en/actions/concepts/runners/actions-runner-controller), or ARC, solves the same problem inside Kubernetes. The price is that CI then depends on a cluster being there and healthy. Plain EC2 doesn't have that dependency.

## What the naive version gets wrong

The simple way to self-host is one EC2 instance that polls for jobs and runs them one after another. Whatever job #1 installed is still there for job #47, including caches and credentials, unless you clean it carefully. And you pay for it all night while nothing builds.

You don't need to write the fix from scratch. The community module [`terraform-aws-github-runner`](https://github.com/github-aws-runners/terraform-aws-github-runner) already handles the scaling, the webhooks and the runner's life cycle. What's left to you is configuration, and three choices matter: ephemeral instead of persistent, Spot instead of on-demand, and a baked image instead of an install script. Each one makes the next one safer.

## The life of one job

1. Someone pushes, and GitHub sends a webhook to an API Gateway.
2. A Lambda checks the signature and puts the job in a queue.
3. A second Lambda launches one EC2 Spot instance from the custom image.
4. The runner boots, registers, runs the job, and terminates its own instance.

There's no idle fleet, and nothing survives from one job to the next.

## Ephemeral, so nothing is left behind

With `enable_ephemeral_runners = true`, the runner takes one job. When it exits, the start script terminates the machine it's running on:

```bash title="upstream module: modules/runners/templates/start-runner.sh"
  if [ "$agent_mode" = "ephemeral" ] || [ "$exit_code" -ne 0 ]; then
    # ...
    aws ec2 terminate-instances \
      --instance-ids "$instance_id" \
      --region "$region" \
      || true
  fi
```

It runs on failure too, so a runner that can't start also removes itself. A scheduled Lambda sweeps up any that never picked up a job.

## Spot, because losing one is fine

AWS can take a Spot instance back at short notice, which is a problem for anything long-running. A runner that's designed to die after one job doesn't care much: you run that one job again. In return, Spot is routinely about 70% cheaper than on-demand.

It's a poor fit for jobs that need a lot of warm state, like huge caches or GPU setup. Those are the case for a persistent runner, and only for that workload.

## Baked, so ephemeral stays fast

A new machine for every job is only practical if it starts quickly. A stock Ubuntu image needs Docker, the runner and your tools installed on every boot. The module's own docs say that downloading the runner from GitHub alone "can occasionally take more than 10 minutes."[^1]

So everything goes into the image ahead of time, with Packer. I didn't write the template; the upstream project ships one for Ubuntu 22.04 that already installs Docker, the AWS CLI and the runner. Every tool you add there is one less install per job.

The Terraform side then stays small:

```hcl title="terraform/main.tf"
  # Spot for cost, price-capacity-optimized for fewer interruptions.
  instance_types                = var.instance_types
  instance_target_capacity_type = "spot"
  instance_allocation_strategy  = "price-capacity-optimized"

  enable_ephemeral_runners = true
  enable_userdata          = false # not needed — everything is baked into the AMI
```

Terraform finds the image by name, so a rebuilt one is picked up by the next `terraform apply`.

> [!warning] Old images are not cleaned up
> Each rebuild leaves the previous image and its snapshot behind, and you keep paying for the storage until you remove them.

## Proving it works

The repo has a small test workflow. It prints the instance ID, which should be different on every run, and looks for a file left by an earlier job:

```yaml title=".github/workflows/ci.yml"
            - name: Confirm no state left over from a previous job
              run: |
                  test ! -f /tmp/ci-marker && echo "clean instance, no prior job state"
                  touch /tmp/ci-marker
```

The number worth watching is how long a job waits before it starts. GitHub already records it:

```bash
gh api repos/<ORG>/<REPO>/actions/runs/<RUN_ID>/jobs \
  --jq '.jobs[] | {name, created_at, started_at}'
```

The upstream project doesn't publish a number, and neither do I. Measure it on a few real jobs before quoting one.

## What it costs

You pay for Spot instances while jobs run, and very little for the Lambdas and API Gateway. For 50 to 100 jobs a day, the repo's notes put it at low tens of dollars a month. That leaves out a NAT Gateway, which you need if the runners are in private subnets and which is usually the largest item.

Three things are worth knowing before you copy this:

- `runners_maximum_count` (default 8) is also your limit on jobs running at once. Anything over it waits; nothing fails.
- `enable_organization_runners` must be `false` on a personal account. Otherwise every launch fails while the workflow waits forever.
- Pin the module's version. An upgrade should be something you choose.

## When to pick something else

- **Your repos are public.** Standard GitHub-hosted runners are free there, so use them.
- **You already run Kubernetes well.** ARC fits into what you have, and there are no machine images to build.
- **You stay inside the free allowance.** Then this is a lot of setup to save nothing.

It makes sense when the repos are private, the jobs are frequent, and an AWS account is already there.

[^1]: From the [upstream module's documentation](https://github.com/github-aws-runners/terraform-aws-github-runner/blob/main/docs/index.md).
[^2]: [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions), checked in December 2026.
