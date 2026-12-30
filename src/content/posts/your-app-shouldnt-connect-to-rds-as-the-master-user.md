---
title: "Your App Shouldn't Connect to RDS as the Master User"
deck: "A Proper Credential Pattern on EKS"
description: "A migrator/app role split on RDS Postgres, passwords that never sit in Terraform state or a SQL statement, and the Pod Identity, ESO and Reloader chain that gets a rotation into a running pod."
date: 2026-10-26
updated: 2026-12-30
tags: ["AWS", "EKS", "Postgres", "Terraform", "DevOps", "Security"]
shelf: security
symbol: key
repo: "https://github.com/atkaridarshan04/eks-rds-credential-patterns"
files:
  - "terraform/modules/db-credentials/main.tf"
  - "terraform/modules/db-credentials/scripts/bootstrap.py"
  - "terraform/main.tf"
  - "k8s/demo-app/external-secret-app.yaml"
  - "k8s/demo-app/deployment.yaml"
  - ".github/workflows/rotate-credentials.yml"
---

Most apps on EKS connect to RDS with either the master password or one shared password that's been copied into every service's config and never changed. In practice both mean the same thing: a leaked secret is full access to the database.

I built a reference setup to find out what a better pattern takes. The interesting parts were not the obvious ones.

![With the master password, one leaked secret opens the whole database. With two roles, the migrator changes tables at deploy time and the app can only read and write rows.](./your-app-shouldnt-connect-to-rds-as-the-master-user/rds-two-roles-instead-of-the-master-user.png)

## Two roles, because migrations and queries are different jobs

The master user can create and drop anything. When an app connects as it, a hacked pod has the same reach as the engineer who created the database. Nobody decided that; nobody decided anything else.

So each database gets two roles:

- **The migrator** owns the database and changes tables. It's used at deploy time, for seconds.
- **The app** can read and write rows, and nothing more. It's what the running service uses all day.

A leaked app password lets someone read and write rows. That's still bad, but they can't create or drop a table.

One line makes the split survive a real project:

```sql
ALTER DEFAULT PRIVILEGES FOR ROLE <migrator> IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO <app>;
```

Without it, every table a future migration creates is invisible to the app until someone remembers to grant access.

The master password still exists, but no app ever holds it. RDS stores and changes it by itself, and one setup job reads it to create these roles.

## Keep the password out of the state file

The usual way to create a database password with Terraform leaves a copy in the state file, in plain text. Newer Terraform can avoid that. An ephemeral value is never saved, and a write-only argument passes it to Secrets Manager without recording it:

```hcl title="terraform/modules/db-credentials/main.tf"
  secret_string_wo = jsonencode({
    username = each.value.role
    password = ephemeral.random_password.this[each.key].result
    # ... host, port and database
  })
  secret_string_wo_version = lookup(var.password_versions, each.key, 1)
```

State keeps only the version number. Raising that number is what creates a new password.

The setup job is careful too. It sends Postgres a hash of the password instead of the password, so the real one never appears in an SQL statement or a query log.

## Getting a new password into a running pod

Changing a password is easy. Getting every running app to use the new one is where most setups need a person. Here three tools pass it along:

1. **EKS Pod Identity** lets a pod read exactly the secrets it needs, and no others.
2. **External Secrets Operator** copies the secret from AWS into the cluster, and checks for changes every minute.
3. **Reloader** restarts the app when that copy changes. It takes one annotation:

```yaml title="k8s/demo-app/deployment.yaml"
  annotations:
    reloader.stakater.com/auto: "true"
```

The last one is easy to forget. An app that reads its password from an environment variable reads it once, at startup. Updating the secret does nothing to a pod that's already running.

> [!warning] There's a short gap
> Between the password changing and the pod restarting, new connections with the old password fail. Checking every minute keeps the gap small, but it's there.

## Pick one owner for the secret

Secrets Manager can change passwords on a schedule with a Lambda. It looks like the right tool, and it's the wrong one here.

Terraform already writes this secret. If a Lambda writes it too, one can overwrite the other halfway through a change. Two owners of one secret is the problem, not the Lambda itself.

So Terraform stays the only writer, and a GitHub Actions workflow raises the version numbers and runs the apply. It also commits the new numbers, so a local apply sees the same state. In my repo the schedule is switched off and I start it by hand.

## What a change looks like

After the apply, new versions of both secrets are written and a new setup job updates both roles in Postgres. Within a minute the cluster's copy changes, and Reloader rolls the app. Nobody touches a pod.

To check it, I call the demo app. It opens a new connection on every request, so an answer proves the new password works:

```text
{"status": "ok", "greeting": "Docker"}
```

The migrator role wrote that row, and the app role read it back.

This is for services. For people running queries by hand, the answer is a different one: see [Who Ran That Query](/writing/who-ran-that-query/).

## Takeaways

- The app shouldn't be able to change the tables it reads. Split the roles, and set default privileges so the split lasts.
- Copying a secret, restarting the app and changing the password are three separate jobs. Know which tool does which.
- Give each secret one owner.
