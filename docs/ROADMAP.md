# Roadmap

| Phase | Dependencies | Exit criteria |
| --- | --- | --- |
| **1. Project foundations** | Original product brief and approved technology baseline | Product and architecture are reviewable, decisions have explicit status, five repository Skills are usable, prototype files are removed, and the foundations pull request is ready for review without a product scaffold. |
| **2. Minimal foundation and hosted feasibility** | Authorise the next milestone and confirm the proposed tooling for the spike. Obtain separate approval before provisioning infrastructure, contracting services or using trial credentials. | A minimal TypeScript/NestJS Docker scaffold builds locally and exercises PostgreSQL migrations, scoped stock transactions, decimal mapping and concurrent replay with disposable fixtures. Run the [hosted feasibility gate](adr/0007-conversational-feasibility-gate.md#acceptance-and-evidence) on mobile Muse against cloud-hosted NestJS and PostgreSQL. Verify two authenticated adults sharing a pantry, MCP reads and writes, voice, warm and cold latency, timeouts and actual costs. If Muse fails, validate Telegram through the same applicable checks. Record a viable interface before closing the phase. |
| **3. Local MVP** | Phase 2 has validated at least one conversational interface end to end and the applicable application and data decisions are approved. | Acceptance cases in [Product](PRODUCT.md) pass, with real PostgreSQL checks for household isolation, concurrent deductions, retries and stale edits. Publish user-facing contract examples for direct execution, clarification and confirmation. |
| **4. Family pilot** | Phase 3 passes, a conversational interface is validated, and pilot deployment, credential use and cost controls are authorised. | Recheck first-interaction usability and reliability on the pilot configuration, restore a backup and verify actual usage against the €0/month target. Resolve any paid dependency separately. |
| **5. Iterate** | Feedback and operating data from the pilot | Choose improvements from actual household use. Revisit architecture or spending when measurements justify a decision. |

## Next milestone

Review the [local PostgreSQL and Drizzle evaluation](adr/0004-postgresql-and-data-access.md) before adopting the persistence proposal. Then obtain separate authorisation for the smallest hosted test for [Phase 2 feasibility](adr/0007-conversational-feasibility-gate.md). Use pantry read and update fixtures to prove the client path before building the MVP. See [Progress](PROGRESS.md) for the current blockers.
