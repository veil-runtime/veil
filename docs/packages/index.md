---
title: Veil v1.2 package directory
description: Install, configure and execute the published Veil v1.2 capability and runtime packages.
---
# Veil v1.2 package directory

Veil v1.2.0 publishes Core, 19 capability packages and 8 runtime packages.
Install only the packages your application needs. Catalogue metadata describes
contracts. It does not register or authorize a capability.

Start with the [v1.2 developer onboarding journey](../getting-started/v1.2-onboarding.html).
Use the [capability operation reference](../reference/capability-operations.html)
for all 115 static operations and the dynamic MCP adapter.

## Capability packages

| Package | Guide |
| --- | --- |
| `@veil-runtime/capabilities-archive@0.1.0` | [Archive](capabilities-archive.html) |
| `@veil-runtime/capabilities-communication@0.1.0` | [Communication](capabilities-communication.html) |
| `@veil-runtime/capabilities-data@0.1.0` | [Data](capabilities-data.html) |
| `@veil-runtime/capabilities-developer@0.1.0` | [Developer tools](capabilities-developer.html) |
| `@veil-runtime/capabilities-document@0.1.0` | [Documents](capabilities-document.html) |
| `@veil-runtime/capabilities-filesystem@0.1.0` | [Filesystem](capabilities-filesystem.html) |
| `@veil-runtime/capabilities-http@0.1.0` | [HTTP APIs](capabilities-http.html) |
| `@veil-runtime/capabilities-intelligence@0.1.0` | [Intelligence](capabilities-intelligence.html) |
| `@veil-runtime/capabilities-mcp@0.1.0` | [MCP adapter](capabilities-mcp.html) |
| `@veil-runtime/capabilities-mysql@0.1.0` | [MySQL](capabilities-mysql.html) |
| `@veil-runtime/capabilities-object-storage@0.1.0` | [Object storage](capabilities-object-storage.html) |
| `@veil-runtime/capabilities-operations@0.1.0` | [Operations](capabilities-operations.html) |
| `@veil-runtime/capabilities-oracle@0.1.0` | [Oracle Database](capabilities-oracle.html) |
| `@veil-runtime/capabilities-postgres@0.1.0` | [PostgreSQL](capabilities-postgres.html) |
| `@veil-runtime/capabilities-queue@0.1.0` | [Queue](capabilities-queue.html) |
| `@veil-runtime/capabilities-security@0.1.0` | [Security utilities](capabilities-security.html) |
| `@veil-runtime/capabilities-sqlite@0.1.0` | [SQLite](capabilities-sqlite.html) |
| `@veil-runtime/capabilities-sqlserver@0.1.0` | [SQL Server](capabilities-sqlserver.html) |
| `@veil-runtime/capabilities-xml@0.1.0` | [XML](capabilities-xml.html) |

## Runtime packages

Runtime packages are optional libraries. Runtime policy does not replace Core
authorization.

| Package | Guide |
| --- | --- |
| `@veil-runtime/runtime-adapter@0.1.0` | [Adapter](runtime-adapter.html) |
| `@veil-runtime/runtime-approvals@0.1.0` | [Approvals](runtime-approvals.html) |
| `@veil-runtime/runtime-evidence@0.1.0` | [Evidence](runtime-evidence.html) |
| `@veil-runtime/runtime-isolation@0.1.0` | [Isolation](runtime-isolation.html) |
| `@veil-runtime/runtime-policy@0.1.0` | [Policy](runtime-policy.html) |
| `@veil-runtime/runtime-postgres@0.1.0` | [PostgreSQL persistence](runtime-postgres.html) |
| `@veil-runtime/runtime-service@0.1.0` | [Service](runtime-service.html) |
| `@veil-runtime/runtime-signing@0.1.0` | [Signing](runtime-signing.html) |

## Published npm READMEs

The npm pages for the published v1.2.0 and 0.1.0 artifacts still show the
README that was packed at publication. Source-tree README corrections in this
repository do not change those published pages. A later package version is
required before npm can show the updated documentation. See
[published npm README limitations](../release/v1.2-published-npm-readmes.html).
