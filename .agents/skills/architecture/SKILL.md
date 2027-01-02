---
name: architecture
description: Design or review Meal Manager module boundaries, persistence and integration choices, or changes that require an architecture decision record.
---

# Architecture

1. Read the relevant [product requirements](../../../docs/PRODUCT.md), [module boundaries](../../../docs/ARCHITECTURE.md#modules-and-dependencies) and [decision records](../../../docs/adr/README.md).
2. Name the affected user action, module, data it owns and invariant. Draw the call path from the incoming adapter through the use case to the outgoing port. Check that domain code imports neither NestJS nor provider SDKs.
3. For each cross-module write, identify the transaction owner, the household scope and what happens on rollback, contention or retry. Prefer a single-process solution while it satisfies the use case.
4. Compare the smallest viable options on portability, maintenance, consistency and cost. Identify provider claims that require current documentation or an observed test. Write a Proposed ADR for a consequential choice, with a specific test and approval gate. Use the [hosted feasibility decision](../../../docs/adr/0007-conversational-feasibility-gate.md) when a change affects the client path or Phase 3 entry.
5. Update the architecture and roadmap only where the choice changes them. Link to the ADR for detail and record the open decisions in [Progress](../../../docs/PROGRESS.md).
