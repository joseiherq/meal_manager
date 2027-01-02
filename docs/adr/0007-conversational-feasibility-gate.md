# ADR 0007 — Hosted conversational feasibility before the MVP

**Status** — Approved by the project owner

## Decision

Run a minimal hosted end-to-end feasibility test in Phase 2, starting with Muse. If Muse fails the gate, validate Telegram before starting Phase 3. Phase 3 opens once at least one conversational interface passes this gate with recorded evidence. Missing access, missing evidence or a failed test leaves the gate unmet and Phase 3 blocked.

Use a cloud-hosted NestJS proof of concept with a PostgreSQL test database, one sample household, two individually identifiable adults, a shared pantry and only the tools needed to read and update it. Keep the fixture data disposable. Obtain explicit owner authorisation before provisioning infrastructure, contracting services or using credentials for the trial. A local scaffold or generic MCP client may help diagnose issues alongside the hosted test.

## Acceptance and evidence

1. **Mobile client and identity.** Exercise the actual Muse client on a mobile device over HTTPS against cloud-hosted NestJS. Authenticate each adult separately, verify their server-side identities and membership, and check that an unauthorised identity cannot access the pantry.
2. **Tool invocation and persistence.** Discover and invoke MCP tools from Muse to read the shared pantry and execute an eligible stock change without an extra confirmation. Verify the committed PostgreSQL balance and that the other adult sees it through their own session. Repeat with the roles reversed. Send an ambiguous command that requests clarification without writing. Replay an authorised mutation after an interrupted response and check that it has one effect. [Execution policy](0008-risk-based-conversational-execution.md)
3. **Voice.** Use actual spoken input from the mobile client for a pantry operation. Verify that voice goes through the same authenticated, validated application flow, preserves the intended ingredient and quantity, and returns a usable response. Exercise text as well.
4. **Latency and reliability.** Measure warm and cold interactions, including the first after the host and database have been idle. Record time to first useful feedback, time to completion, observed timeouts, retry behaviour and any separate host and database start timings available. Check slow results against verified client time limits and obtain both adults' feedback on first-interaction usability. [Hosting checks](0001-zero-cost-family-infrastructure.md#validation-before-deployment)
5. **Actual cost.** Record measured usage, the plan and quota it consumed, and any actual charges for hosting, PostgreSQL, model calls, messaging, identity and voice/transcription as applicable. Include recurring subscriptions or usage outside the trial that the household would need. Distinguish observed costs from projected recurring costs and compare the projection with the €0/month infrastructure target. Obtain separate approval for any paid dependency.

If Muse does not pass, repeat the mobile, identity, persistence, shared pantry, voice, reliability and cost checks with Telegram. Exercise the actual Telegram webhook and scoped application operations in place of Muse's MCP transport. Record the client versions, test conditions, results, limitations and the chosen interface in [Progress](../PROGRESS.md). The hosted spike establishes feasibility. Production host selection and the family pilot retain their own [roadmap checks](../ROADMAP.md).
