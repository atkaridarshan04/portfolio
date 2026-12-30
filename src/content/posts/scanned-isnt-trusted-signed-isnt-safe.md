---
title: "Scanned Isn't Trusted, Signed Isn't Safe"
deck: "A Signed Supply Chain with Sigstore and Kyverno"
description: "Pin, scan, list, sign, verify: each step answers one question and leaves another open. How one shared pipeline gives the cluster a single identity to check."
date: 2026-12-28
tags: ["Platform Engineering", "Supply Chain Security", "Sigstore", "Kyverno", "DevSecOps"]
shelf: platform
symbol: shield
series: platform-engineering
part: 5
repo: "https://github.com/atkaridarshan-org/ci-workflows"
files:
  - ".github/workflows/container-release.yml"
  - ".github/workflows/container-build.yml"
  - "docs/adr/0001-reusable-workflows-for-the-supply-chain.md"
---

On a good platform, any developer can create a service and ship it without waiting for another team.

So who checks what gets shipped?

Most teams would say "we scan our images". That helps, but a scan only tells you what's inside an image. It doesn't tell you where the image came from. Someone can build one on a laptop, push it to the registry, and it looks like any other.

The better question is: how do you know that what runs in prod is what you built, from parts you chose?

![Five steps, each with the question it answers: pin, scan, list, sign and verify.](./scanned-isnt-trusted-signed-isnt-safe/platform-eng-5-supply-chain.png)

No single tool answers that. Each step covers a part.

## Pin: what goes in?

A tag like `v4` can be moved to different code later, and that has happened to popular GitHub Actions. A full commit hash can't be moved, so third-party actions are pinned to that:

```yaml title=".github/workflows/container-release.yml"
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
```

It doesn't tell you the code is good, only that it won't change.

## Scan: any known problems?

Trivy compares what's in the image with lists of known vulnerabilities. The pipeline stops when it finds a critical one that already has a fix. It doesn't stop for one without a fix, because the developer couldn't do anything about it.

It doesn't tell you who built the image.

## List: what's inside?

Syft writes an SBOM, which is a list of the packages in the image. When the next big vulnerability comes out, you search the lists instead of guessing.

A list isn't a judgement. It can name a vulnerable package and still be a perfectly correct list.

## Sign: who built it?

Cosign, part of Sigstore, signs the image with the identity of the pipeline that built it. There's no long-lived signing key, so there's nothing to store or leak.

It doesn't tell you the code is safe. A bug can be signed too.

## Verify: should it run?

A signature nobody checks changes nothing. Kyverno checks it when a pod is created. If one of your images wasn't signed by your pipeline, the pod doesn't start.

## The order is part of the security

The steps run in one job, and their order matters as much as the steps:

![The publish job of the shared pipeline: build, scan, SBOM and signature in one run.](./scanned-isnt-trusted-signed-isnt-safe/ci-pipeline-scan-and-sign.jpg)

The image is first pushed without a version tag. Then it's scanned, listed and signed. The tag comes last:

```yaml title=".github/workflows/container-release.yml"
      # Last, so a tag always means a scanned and signed image
      - name: Tag image
        run: docker buildx imagetools create --tag "$IMAGE:$VERSION" "$IMAGE@$DIGEST"
```

If the scan stops the job, the image has no version and no signature. Nothing picks it up, and the cluster would refuse it anyway. The screenshot is from an older run, before tagging moved to the end.

## Why it has to be one shared pipeline

This is where the platform makes a real difference.

When a pipeline signs an image, the signature names the workflow that did it. If every repo has its own copy of the pipeline, every repo has a different signer, and the cluster needs a rule for each one. New service, new rule.

GitHub's reusable workflows change that. When a repo calls a shared workflow, the signature names the shared workflow, not the caller. So there's one identity for the whole org, and one rule:

```yaml title="platform-gitops-template: platform/policies/verify-images.yaml"
          identities:
            - issuer: https://token.actions.githubusercontent.com
              subjectRegExp: ^https://github\.com/atkaridarshan-org/ci-workflows/\.github/workflows/container-release\.yml@refs/tags/v2(\.[0-9]+){0,2}$
```

A new service is covered from its first build, and its developers set up nothing. A repo also can't get around the pipeline by signing for itself, because its own signature has the wrong name on it.

This is the reason I chose a reusable workflow over a composite action, which looks similar but runs inside the caller's job and signs with the caller's name.

## The trade-offs

- **The shared pipeline becomes the thing to protect.** Whatever it signs, the cluster trusts. A bad change there reaches everyone, so it's reviewed and released with version tags.
- **If the check is down, new pods don't start.** I chose that on purpose, because a check you can skip by breaking it isn't a check. Running pods aren't affected, but someone has to keep Kyverno healthy. My setup runs one replica of it, which isn't enough for a busy cluster.
- **Renaming is a breaking change.** The rule contains the name of the workflow file, so the policy has to change first.
- **Other people's images aren't covered.** MongoDB isn't built by this pipeline, so this rule doesn't check it.

How the check works inside the cluster, and how to try to get past it, is in [Trust the Pipeline, Not the Tag](/writing/trust-the-pipeline-not-the-tag/).

## Takeaways

- Every step answers one question. Know which one it leaves open.
- Tag last, so that a version always means "scanned and signed".
- Sign from one shared workflow, and the cluster needs one rule instead of one per team.
- Decide what happens when the check is down before it happens.

A good test: if someone pushed an image to your registry by hand today, would your cluster run it?
