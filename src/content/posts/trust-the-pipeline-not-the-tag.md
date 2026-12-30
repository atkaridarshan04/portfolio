---
title: "Trust the Pipeline, Not the Tag"
deck: "Enforcing Image Provenance with Sigstore and Kyverno"
description: "A CVE scan can't tell you who built an image. Keyless cosign signing in GitHub Actions plus a Kyverno verifyImages policy make the cluster refuse anything else."
date: 2026-10-03
updated: 2026-12-30
tags: ["Sigstore", "Kyverno", "Supply Chain Security", "Kubernetes", "DevOps"]
shelf: security
symbol: shield
repo: "https://github.com/atkaridarshan04/cloudnative-devops-blueprint/blob/main/docs/GitHubActions.md"
files:
  - ".github/workflows/ci.yml"
  - "kyverno/policies/verify-ghcr-image-signatures.yaml"
  - "docs/GitHubActions.md"
  - "docs/concepts/SupplyChainSecurity.md"
  - ".github/workflows/ci.md"
  - "docs/Kyverno.md"
---

An image tag tells Kubernetes what to pull. It says nothing about who built the thing being pulled.

![A tag can be pushed by a laptop or a pipeline and looks the same. With signing, Kyverno checks who built the image and refuses the unsigned one.](./trust-the-pipeline-not-the-tag/tag-vs-signature.png)

## A tag is a pointer, not a receipt

Most pipelines treat the tag as enough: build it, scan it, push it, and from then on the cluster trusts anything carrying that tag. But nothing stops a quick local `docker build` and a push to the same tag to test a hotfix under pressure, or a stale image getting pushed again by mistake. Kubernetes pulls whatever the tag points to and runs it.

The Jenkins pipeline in my blueprint repo already ran Trivy, so "does this image have known vulnerabilities" was a question I could answer. The one I couldn't: is the image in the cluster the exact one the pipeline produced? So I built a second pipeline in GitHub Actions that signs each image, and a rule in the cluster that refuses anything without that signature.

## Signing without a key to lose

Traditional signing means creating a key, guarding it forever and rotating it. If it leaks, anyone can forge a signature. Sigstore replaces it with a certificate that lives for about ten minutes:

1. GitHub gives the job a short-lived token that says "this workflow, in this repo, on this branch, is running right now".
2. Sigstore exchanges the token for a certificate with that identity in it.
3. cosign signs the image with it and throws the key away.
4. A public log records that the signature was made while the certificate was valid, so it can still be checked months later.

What you end up with is narrow and precise: this exact image was signed by this exact workflow, in this repo, on this branch. Not "someone with a key signed it".

In the pipeline, that's one permission and one command:

```yaml title=".github/workflows/ci.yml"
permissions:
  contents: read
  packages: write # push to GHCR
  id-token: write # OIDC token for cosign keyless signing
  security-events: write # upload Trivy SARIF to the Security tab
```

```yaml title=".github/workflows/ci.yml"
      - name: Sign image (keyless via GitHub OIDC)
        run: cosign sign --yes "${REF}@${DIGEST}"
```

It signs the digest, not the tag. The digest is tied to the content and can't be moved.

## The cluster has to check it

A signature nobody checks changes nothing. Kyverno looks at every new pod in the namespace, fetches the image's signature, and compares who signed it with who should have:

```yaml title="kyverno/policies/verify-ghcr-image-signatures.yaml"
      verifyImages:
        - imageReferences:
            - "ghcr.io/atkaridarshan04/cloudnative-devops-blueprint/*"
          attestors:
            - entries:
                - keyless:
                    issuer: "https://token.actions.githubusercontent.com"
                    subject: "https://github.com/atkaridarshan04/cloudnative-devops-blueprint/.github/workflows/ci.yml@refs/heads/main"
```

The `subject` is the whole policy. It names the repo, the workflow file and the branch. A perfectly valid signature from anyone else's pipeline fails.

> [!note] It includes the branch
> An image signed on a feature branch is refused too, and so is one built from a version tag. That's correct, but easy to miss. If you release from tags, the rule has to say so.

## Test the one that should fail

"Signing succeeded" proves nothing. The test that matters is an image that should be refused. The repo's old `3.0.0` tag was never signed, so I tried to run it:

```bash
kubectl run test-unsigned -n mern-devops \
  --image=ghcr.io/atkaridarshan04/cloudnative-devops-blueprint/bookstore-frontend:3.0.0
```

![The unsigned 3.0.0 tag is denied at admission: Kyverno reports no signatures found for the keyless attestor](./trust-the-pipeline-not-the-tag/unsigned-test-failure.png)

The pod is never created. There's nothing to clean up, and no container that ran for a few seconds before anyone noticed.

If yours gets in anyway, check that the policy says `Enforce` and not `Audit`.

## Where it breaks quietly

Most of the time I lost wasn't in cosign or Kyverno. It was in settings outside the workflow file:

- **The repo's workflow permission is a ceiling.** If it's read-only in the GitHub settings, the job can't push, whatever the YAML asks for.
- **An existing package isn't linked to the repo.** If you once pushed it by hand, the pipeline has no access until you add the repo in the package's settings.
- **Each job logs in by itself.** My signing job ran on a different runner than the build. Without its own registry login, the signature reached the public log but never the image.
- **Kyverno needs to reach the registry too.** With a private package, it needs its own credentials. For the demo I made the package public.

None of these produce a bad signature. They produce no signature, which the cluster treats the same as an attacker's image.

## When it's worth it

If one person builds and deploys everything, this is mostly ceremony. It earns its place once several people can push to the registry, because from then on a tag alone can't tell you which of them built the image. Keep the scan either way: it answers what's inside, and the signature answers who made it.

This is one repo with one pipeline. [Scanned Isn't Trusted, Signed Isn't Safe](/writing/scanned-isnt-trusted-signed-isnt-safe/) is how the same idea works for a whole organisation.
