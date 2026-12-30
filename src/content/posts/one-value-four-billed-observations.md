---
title: "One Value, Four Billed Observations"
deck: "The Hidden Cost of CloudWatch Container Insights"
description: "Container Insights billed 534 million observations in a month on a cluster whose metrics list looked small. Where they came from, and what replaced it."
date: 2026-09-30
updated: 2026-12-30
tags: ["AWS", "CloudWatch", "FinOps", "Observability", "DevOps"]
shelf: production
symbol: coin
---

If you're running EKS with CloudWatch Container Insights, one line on the bill is worth checking closely: Observations Ingested.

On one setup, it alone accounted for over $110 a month, roughly 534 million observations, even though the metrics list in the console looked unremarkable.

![One pod CPU reading is billed at the pod, service, namespace and cluster level. Prometheus and Grafana in the cluster have no price per reading, and logs stay in CloudWatch.](./one-value-four-billed-observations/cloudwatch-one-reading-billed-four-times.png)

## The bill line that didn't add up

Here is the shape of one month, rounded:

| Line | Cost |
|---|---|
| Observations ingested, about 534 million | $112 |
| Metric-months, about 42 | $12 |
| Alarms | a little over $1 |
| API requests | free tier |

The observations line was about ninety percent of the whole thing, and it was the line I understood least. I could see how many metrics the cluster had. I could not, at first, see how one cluster turned into half a billion of anything in thirty days.

CloudWatch charges for metrics in two separate ways. The original Container Insights charged per metric per month. The newer version, with enhanced observability for EKS, charges per observation, which AWS defines as "a data point ingested at a single timestamp".[^1] If your bill has an Observations Ingested line, you're on the second model, and the number of metrics stops being the number that matters.

## How one value becomes four

The CloudWatch agent writes log lines that carry both the values and the levels they should be grouped by. CloudWatch creates a separate metric for every level, and each of those gets its own observation every time the line is written.

Take `pod_cpu_utilization`. The AWS reference lists it at four levels:[^2]

- per pod
- per service
- per namespace
- per cluster

One value, four billed observations. Pod memory and network carry the same four. This is what makes the console dashboards work without you writing any queries, and it's also what you're paying for.

> [!note] Nothing here is misconfigured
> Container Insights stores the same reading at every level the dashboards need, and the bill counts each level. Turning on the add-on means opting into that arithmetic.

Every factor is small. Many pods, a handful of metrics each, about one reading a minute, one to four levels. Multiply them by the 43,200 minutes in a month and you land in the hundreds of millions without anything looking wrong at any step.

It's also why the two numbers looked so different. A metric counts once a month, no matter how often it's written. An observation is every write. The console shows you the first. The bill is dominated by the second.

## Why trimming metrics was the wrong fix

The first instinct is "we have too many metrics, let's trim the list". That does cut the bill, but only in proportion to what you give up seeing, and the per-container numbers are the ones you want most when sizing workloads. The lever that works is to stop paying per data point at all.

## Moving metrics to Prometheus and Grafana

The add-on had bundled two things, metrics and logs. I split them, and paid for each in the way that fits it.

**Metrics moved into the cluster.** I removed the add-on and installed Prometheus and Grafana with kube-prometheus-stack. It scrapes as often as the agent wrote, or more, and nothing in it bills per reading.

**Logs stayed in CloudWatch, on their own path.** The add-on had been shipping container logs too, so removing it meant replacing that. Fluent Bit now does it directly. Logs cost roughly $20 to $30 a month on this cluster, and that's the entire CloudWatch bill now.

**Dashboards came from the community where they could.** The node and pod views went in as they are. The per-container one is custom, and it lives in the GitOps repository as a ConfigMap instead of being built by hand in Grafana and lost on the next reinstall.

CloudWatch is still a data source in Grafana, for the metrics AWS emits about its own services, such as RDS. It just isn't collecting a data point per pod per level per minute any more.

## What it cost after

The $112 a month in observations is gone, not reduced.

The cost didn't vanish completely; it changed shape. Prometheus and Grafana each need a disk, plus some CPU and memory on nodes that were already running. But that's flat pricing on a handful of volumes. It doesn't grow with every pod, and it doesn't get a new line when someone adds a service.

> [!warning] Retention is now your problem
> CloudWatch kept the metrics for you. Prometheus keeps what fits on its disk, for as long as you tell it to. Someone has to own that setting.

## Takeaways

- The number of metrics on a dashboard tells you almost nothing about the bill. You pay for writes, not names.
- Container Insights stores a pod reading at four levels by design. The console shows one. You pay for four.
- Move the logs to their own path before you remove the add-on.

[^1]: [Amazon CloudWatch Pricing](https://aws.amazon.com/cloudwatch/pricing/) and [Container Insights](https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/ContainerInsights.html), AWS documentation. The rate on this bill was $0.21 per million observations.
[^2]: [Amazon EKS and Kubernetes Container Insights metrics](https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/Container-Insights-metrics-EKS.html), the dimensions column for `pod_cpu_utilization`.
