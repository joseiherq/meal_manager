---
name: delivery
description: Prepare or update Meal Manager pull requests, validate foundations changes, and plan authorised Docker, migration and release work.
---

# Delivery

1. Read [AGENTS.md](../../../AGENTS.md), check the target branch and working tree, and find the existing pull request if there is one. Preserve unrelated work and use the same review branch for follow-up changes.
2. Compare the final changed-file list with the requested deliverables. Check links and front matter for documentation changes. For implementation work, run the available locked install, type, lint, test and container checks described in [Architecture](../../../docs/ARCHITECTURE.md#verification-and-delivery).
3. For a hosted trial, verify approvals for provisioning, contracting and credential use before starting. Check the [feasibility gate](../../../docs/adr/0007-conversational-feasibility-gate.md) before beginning Phase 3. For an explicitly authorised release, verify the image digest, required configuration, DB roles, migration order and restore or rollback steps. Check plan quotas and spending exposure against the [hosting ADR](../../../docs/adr/0001-zero-cost-family-infrastructure.md). Verify the normal entry point and client after release.
4. Update [Progress](../../../docs/PROGRESS.md) with checks, unresolved items and the next step. Commit scoped changes and update the pull request in English. Verify the base, head, changed files and open state in GitHub. Obtain authorisation before merging, deploying or buying services.
