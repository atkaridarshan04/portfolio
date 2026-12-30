---
title: "When Multi-AZ Node Groups Meet StatefulSets"
deck: "A Real EKS Scheduling Conflict"
description: "A node cycle flipped a two-zone split under Vault HA and left one pod unschedulable: anti-affinity ruled out one node, its EBS volume's zone ruled out the other two."
date: 2026-09-30
updated: 2026-12-30
tags: ["Kubernetes", "EKS", "AWS", "SRE", "DevOps"]
shelf: production
symbol: split
---

A multi-AZ node group looks like pure upside: spread compute across every Availability Zone and a single zone going down barely touches you. Put a StatefulSet on it, and the same setup can start working against you.

The part that's easy to miss: an EBS volume, the storage behind a PVC, is bound to a single zone. It can only attach to a node inside that exact zone. The node group spans all of them. Compute is regional, the volume isn't, and nothing reconciles that gap for you.

![After the node cycle, zone A had two Vault volumes and one node, so the third pod had nowhere to go. One node group per zone, plus a spare node, gives it a place. The drawing puts the spare in zone A; where it should live was still open when I wrote this.](./when-multi-az-node-groups-meet-statefulsets/multi-az-volume-stayed-nodes-moved.png)

## What we saw after a node was replaced

Vault runs in HA mode on an EKS cluster: three replicas, with a rule that no two Vault pods share a node. The node group had exactly three nodes across two zones. Three nodes for three pods, no spare.

Before, there were two nodes in zone A and one in zone B. Then the Auto Scaling group replaced a node, a routine replacement nobody kicked off, and afterwards it was one in zone A and two in zone B. The split had flipped.

Two of the three Vault pods came back without fuss. The third sat in `Pending`:

```text
FailedScheduling
0/3 nodes are available: 1 node(s) didn't match pod anti-affinity rules,
2 node(s) didn't match PersistentVolume's node affinity.
```

One plus two is every node in the group. Nothing in that message is about CPU or memory. Every node was ruled out by a placement rule before resources came into it.

## Two rules that can't both be met

Each rule is reasonable on its own.

**Anti-affinity** says a Vault pod can't run where another Vault pod already runs. That's how you get one replica per node, which is the point of HA.

**The volume's zone** says the pod can only run where its disk can attach. That zone is [fixed when the volume is created](https://docs.aws.amazon.com/ebs/latest/userguide/ebs-volumes.html). With most setups it's simply wherever the pod happened to land on day one, and it never moves again.

Now put both on the new layout. This pod's volume was in zone A. There was one node left in zone A, and another Vault pod was already on it, so the first rule excluded it. The other two nodes were in zone B, so the second rule excluded those. The rules that keep Vault available and keep its data attached combined into a pod with zero valid nodes.

> [!note] Why evicting something didn't help
> The scheduler can remove lower-priority pods to make room. But the pod in the way was another Vault pod with the same priority, and no eviction moves a node or a volume to a different zone.

## Why a node replacement is what exposes it

The zone problem wasn't new on this cluster. A while earlier Vault had been moved here from a smaller node group, and that move was planned: confirm the new group has a node in the volume's zone, then drain the old one. It worked, because someone checked.

A planned move gets to pick its moment. An automatic replacement doesn't. The Auto Scaling group decides which zone the new node lands in, and from its point of view it still had three healthy nodes. From the volume's point of view, its zone had just lost a seat.

Having no spare is what turned a lopsided layout into a dead end. With a fourth node in the right zone, the pod would have had somewhere to go. The same group is where the [disk-pressure eviction](/writing/kubernetes-said-oomkilled-it-wasnt/) happened too. Both are reschedules on a group with nothing to absorb one.

## The fix, and what it costs

[AWS documents the standard answer](https://docs.aws.amazon.com/eks/latest/userguide/managed-node-groups.html#managed-node-group-concepts): for stateful apps on EBS, use one node group per zone and turn on `--balance-similar-node-groups` in the Cluster Autoscaler. A replacement in a group then always lands in that group's zone.

> [!warning] The split alone doesn't close this one
> One node group per zone still gives you three nodes for three replicas. The next replacement leaves a pod waiting until the new node joins, and anti-affinity can block it again if two volumes share a zone. The fix is the split plus a spare node.

That's a real trade. A single group is cheap and simple. Per-zone groups mean more groups to size and update, and a fourth `t3.xlarge` that sits mostly idle so that one node can leave safely. Whether that was worth it for three volumes hadn't been decided when I wrote this up; the problem was understood before the budget was.

## Takeaways

- An EBS volume decides where its pod can run. Its zone is chosen once, and every reschedule after that is a search for a node in that zone.
- Two sensible rules can leave a pod with nowhere to go. Neither was wrong; the nodes underneath them changed.
- Per-zone node groups answer "which zone will the next node be in". They don't answer "is there a spare node at all". A tight HA set needs both.
