---
name: testing
description: Choose and run verification for Meal Manager domain rules, PostgreSQL transactions, conversational contracts, or product acceptance criteria.
---

# Testing

1. Link the change to a [product scenario](../../../docs/PRODUCT.md#mvp) and list the observable result and failure mode. Reuse an existing check where it exercises the same risk.
2. Use domain tests for unit conversion, stock arithmetic and list calculation. Use fake adapters for application decisions and a disposable real PostgreSQL database for SQL constraints, migrations, isolation and transaction semantics.
3. For a stock mutation, test simultaneous requests against the same ingredient, same-key replay and rollback of a multi-item change. Verify the stored balance and movement count. For authorisation, use fixtures from two households.
4. For an adapter, exercise its ordinary request path with invalid, unauthorised and valid inputs. Verify a direct write and its audit entry, clarification with no write and risk-triggered confirmation with revalidation. Use the [Phase 2 hosted gate](../../../docs/adr/0007-conversational-feasibility-gate.md#acceptance-and-evidence) to collect actual mobile client, voice, shared pantry, latency and cost evidence.
5. Run the smallest relevant test set first, then the configured CI checks where available. Record commands and any check that could not run in [Progress](../../../docs/PROGRESS.md). For documentation-only changes, check paths, links, decision statuses and whitespace.
