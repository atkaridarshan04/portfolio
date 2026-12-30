---
title: "Who Ran That Query"
deck: "Ending Shared Database Passwords with Vault Dynamic Secrets"
description: "Replacing a shared Postgres password with per-engineer, short-lived Vault credentials, and the revocation and audit details that decide whether it actually works."
date: 2026-09-30
updated: 2026-12-30
tags: ["Vault", "Secrets Management", "DevSecOps", "Security", "DevOps"]
shelf: security
symbol: eye
linkedin: "https://www.linkedin.com/feed/update/urn:li:activity:7510918100138221568/"
---

Most teams manage database access the same way: one shared username and password, handed to every developer, rotated rarely if ever. It works, until you need to answer a simple question, who actually ran that query last Tuesday, and there's no good answer because everyone was using the same login.

![With one shared password the log only says appuser. With Vault, every engineer gets their own login for a few hours, and the log names a person.](./who-ran-that-query/vault-one-login-per-person.png)

## The log says appuser, which is everyone

Someone ran `DELETE FROM orders WHERE ...` against a nonprod Postgres at 14:03 on a Tuesday. The database log names the user, `appuser`. That's the shared login every engineer has in a `.env` file, so the log has told you nothing.

The same gap shows up in quieter ways. You can't revoke one person without rotating everyone. You can't show a reviewer that a contractor never had write access, because the one credential they held could do everything.

The credential is the identity, and a shared credential has no identity.

## What Vault actually does

Vault connects to Postgres with one admin account that only Vault holds. From then on nobody asks for the password. They ask Vault for a credential, and Vault creates a real Postgres login on the spot, limited to a set of databases and valid for a few hours. When the time is up, Vault drops the login.

One setting makes the audit story work:

```bash
vault write database/config/primary \
  plugin_name=postgresql-database-plugin \
  allowed_roles="reader,dev-rw,qa-rw,admin" \
  username_template="v_{{.DisplayName}}_{{random 8}}" \
  # ... connection_url, username and password
```

`username_template` puts the caller's identity in the username, so the database log prints `v_github-jsmith_9f3ac1b2` instead of `appuser`. It's only as good as the identity Vault has. A shared Vault account would just bring back the original problem with a different prefix.

For the engineer, it's one command:

```text
$ vault read database/creds/dev-rw
lease_duration     4h
password           A1b2-C3d4-E5f6-G7h8
username           v_github-jsmith_9f3ac1b2
```

This is how a team I work with gets database access now. Developers ask for a login when they need one, use it for a few hours, and there's no shared password left to pass around.

When they're done, they walk away. Revocation isn't a task anyone has to remember.

![Vault UI generating a dynamic PostgreSQL credential during the demo run: a developer role with a one-hour lease.](./who-ran-that-query/vault-dynamic-db-credentials-ui.png)

## Split access by what you would actually isolate

| Vault role | Access | Reaches |
|---|---|---|
| `reader` | Read-only | dev, qa, prod |
| `dev-rw` | Read-write | dev |
| `qa-rw` | Read-write | qa |
| `admin` | Read-write, no schema changes | all three |

There's no `prod-rw` on purpose. Routine write access to production isn't something most engineers should hold on demand, so it goes through `admin`, which belongs to a much smaller group.

No tier can create or change tables. Whoever creates a table in Postgres owns it, and a login that owns something can't simply be dropped when its time is up. Schema changes belong to migration tooling with its own account.

## Three places it goes wrong quietly

**The tiers mean nothing until you revoke `CONNECT` from `PUBLIC`.** Postgres lets every login connect to every database by default. Leave that alone and the table above is cosmetic: the system looks correct and isn't.

> [!warning] Grant first, then revoke
> Existing service accounts have never needed an explicit `CONNECT` grant. The instant you revoke the default, any login without one is cut off. Monitoring and BI tools are the usual casualties, because nobody thinks of them as database users. List every login, grant each one explicitly, then revoke one database at a time.

**Revocation can fail without telling you.** If you don't set the revocation statement yourself, Vault first tries to revoke privileges on every table in `public`. It doesn't own those tables, so that fails, the drop never runs, and after a few retries Vault gives up. The login stays alive. Setting it explicitly avoids this:

```bash
vault write database/roles/dev-rw \
  db_name=primary \
  creation_statements="CREATE ROLE \"{{name}}\" WITH LOGIN PASSWORD '{{password}}' VALID UNTIL '{{expiration}}' IN ROLE grp_dev_write;" \
  revocation_statements="DROP ROLE IF EXISTS \"{{name}}\";" \
  default_ttl="4h" max_ttl="8h"
```

Then check from the database side, on a schedule. Any `v_` login that is past its expiry is a revocation that failed:

```sql
SELECT rolname, rolvaliduntil FROM pg_roles WHERE rolname LIKE 'v\_%' ESCAPE '\';
```

**The audit log can become a password store.** Vault's statements contain the generated password, so `log_statement=all` in Postgres would write every one of them to the log. Use pgAudit's `role` class instead, which hides it, and read a real log line to be sure.

## Two logs, one name

Vault knows who asked, but not what they did next. Postgres knows what the login did, but not who asked. The generated username is what joins them.

By default Vault hashes that username in its own audit log, so you have to exempt it. Only the username; the password stays hashed:

```bash
vault secrets tune -audit-non-hmac-response-keys=username database/
```

With connection logging and pgAudit on in Postgres, one search for the username gives you the person, the login being created, the session, and the disconnect.

It has a limit. This tells you who did something; it doesn't stop them from doing it. The access tiers do that part, which is why they matter as much as the names.
