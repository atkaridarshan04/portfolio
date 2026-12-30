---
title: "Kubernetes Said OOMKilled. It Wasn't."
deck: "Debugging a Disk-Pressure Eviction on EKS"
description: "A pod reported OOMKilled with clean memory graphs. The real cause was kubelet's eviction manager reclaiming disk after image GC crossed its 85% threshold."
date: 2026-09-30
updated: 2026-12-30
tags: ["Kubernetes", "EKS", "DevOps", "SRE"]
shelf: production
symbol: disk
---

Kubernetes told us a pod was OOMKilled. It wasn't.

OOMKilled isn't a vague error, it's a specific claim: the container exceeded its memory limit and got killed for it. So the natural first move is to check memory: usage graphs, limits, anything unusual. We did. Everything was clean.

![The label said out of memory, but pod memory was flat. Each deploy pulled another image onto the node, the image filesystem crossed the 85% line, and kubelet evicted the pod.](./kubernetes-said-oomkilled-it-wasnt/kubernetes-oomkilled-was-disk-pressure.png)

## What we saw, and what memory said

This wasn't a one-off page. It was a pattern the developers on one backend service had learned to live with: on every rolling update, the new pod would come up degraded, `OOMKilled`, exit code 137, while the previous pod kept running fine next to it. After a while a replacement would come up healthy. Then the next deploy would do it again.

That's already a strange story for a memory OOM. The old pod and the new pod run the same code with the same limits, and only the new one ever died. But the label said memory, and because it kept recovering on its own, nobody had traced one occurrence end to end. I picked one and did.

Two Prometheus series answer the question directly. `container_memory_working_set_bytes` was flat and well under the limit. `container_oom_events_total`, which goes up each time the kernel's OOM killer fires for that container, never moved. The node had no memory pressure events either.

So there was no evidence for the thing the status said had happened. That's the point where the label stops being useful and you have to go looking for what actually killed the process.

## The real signal was disk

The answer had been sitting on the Grafana node dashboard the whole time. It has a disk panel; it just hadn't been the first place to look, because nothing in the pod's status pointed at it.

At the time of the kill the image filesystem, where the node keeps container image layers, was at 86%. Roughly 13GB of the 20GB volume was image layers. Kubelet's logs from the minutes before show what happened next:

```text
13:01:22  image_gc_manager.go:391  "Disk usage on image filesystem is over the
          high threshold, trying to free bytes down to the low threshold"
          usage=86 highThreshold=85 amountToFree=1175035084 lowThreshold=80

13:04:50  eviction_manager.go:387  "Eviction manager: must evict pod(s) to reclaim"
          resourceName="ephemeral-storage"
13:05:03  kuberuntime_container.go:866  "Killing container with a grace period"
          gracePeriod=30
```

Read top to bottom, that is the whole incident. Usage crossed the 85% line, so [image garbage collection](https://kubernetes.io/docs/concepts/architecture/garbage-collection/) tried to free about 1.2GB. It only deletes images no running container uses, and there was little of that left. Three and a half minutes later the [eviction manager](https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/) stepped in and began killing a container to get disk back.

Garbage collection is supposed to make eviction unnecessary. Here it lost the race. A disk-space mechanism produced a dead container, and the dead container got a memory label.

## The tell: a grace period

The line that settles it is the last one: `gracePeriod=30`.

A real OOM kill is the kernel acting directly on a process. It's instant. The kernel doesn't give the process thirty seconds to tidy up. A container that was killed with a grace period was killed by something above the kernel.

Exit code 137 doesn't contradict this. It means the process ended on SIGKILL, and both paths can end there. The exit code tells you how the process died, not who decided it should.

> [!warning] It only works in one direction
> A grace period rules out a kernel OOM kill. The lack of one doesn't prove it, because kubelet's hard evictions also kill with a `0s` grace period.

I never found out where the `OOMKilled` label itself came from. By the time anyone looked, the pod was gone and its logs with it.

## Why it kept happening on deploys

Every rolling update pulls a fresh image onto the node before the old pod is removed. So during a rollout the node holds both versions, plus whatever older ones haven't been cleaned up yet. Usage climbs a little per deploy until one of them tips it over 85%.

Which pod gets hit isn't random either. Under disk pressure, kubelet ranks pods by how much disk they use, and this service's pods were among the largest on the node. They also had no resource requests, which puts them near the front of the line under memory pressure too.

Put those together and you get exactly what the developers had been seeing: new pod dies, old pod fine, and eventually a replacement sticks once enough disk has been freed.

## The fix

The immediate fix is to free disk on the node, by removing unused images or by draining the node and letting the node group replace it:

```bash
crictl rmi --prune
```

That buys a few deploys. These stop it coming back:

- **Give the node headroom.** The root volume has since been increased; 20GB was tight for what runs there. This is the one that has been applied. It reduces how often a deploy tips the disk over, but it doesn't remove the build-up.
- **Slim the images.** This node group runs heavy ML dependencies, which is most of why 13GB was image layers. Load model weights at runtime instead of baking them in.
- **Alert on the image filesystem.** The panel already existed; the alert didn't. Set it below 85%, so it fires before eviction instead of after.
- **Set resource requests.** They're eviction protection, not just scheduling input.
- **Ship logs off the node.** `kubectl logs --previous` doesn't survive a deleted pod.

## Takeaways

- A status label is a claim, not a conclusion. The fix it was steering us toward wouldn't have touched the disk that was actually full.
- The grace period is the fastest way to tell kubelet from the kernel's OOM killer.
- Rolling updates cost disk. Every rollout holds two image versions at once.
