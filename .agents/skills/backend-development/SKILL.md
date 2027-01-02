---
name: backend-development
description: Implement or review authorised Meal Manager NestJS use cases, HTTP and conversational adapters, PostgreSQL repositories and migrations.
---

# Backend development

1. Check the authorised milestone in [Roadmap](../../../docs/ROADMAP.md) and identify the owning module in [Architecture](../../../docs/ARCHITECTURE.md).
2. Start at the normal entry point. Validate and map external data in the adapter, resolve the actor, and pass a typed command or query into the application port. Keep a domain computation independent of NestJS and external input formats. Route conversational commands through the [risk policy](../../../docs/adr/0008-risk-based-conversational-execution.md) in the application layer. Return a result with an applicable correction path for direct writes and preserve the same validation, transaction, audit and replay controls on both execution paths.
3. For stock operations, normalise compatible units with decimal values. Scope access by household and use the documented lock order, idempotency key and transaction boundary. Map insufficient stock, stale versions and conflicting replay payloads to actionable errors.
4. For a database change, write and review a SQL migration. Rehearse it against existing and empty disposable databases, then check release ordering, query constraints and runtime versus migration permissions.
5. Verify the change through its normal adapter and run targeted application and PostgreSQL checks. Record configurations or behaviours that callers need in the relevant project document and update [Progress](../../../docs/PROGRESS.md).
