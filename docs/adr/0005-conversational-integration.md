# ADR 0005 — Conversational integration

**Status** — Proposed

## Context

The household prefers natural-language input and ideally voice. Muse is the preferred client. Its compatibility with the server and its end-to-end costs are still unverified. Telegram is the fallback client.

## Decision

Evaluate remote MCP Streamable HTTP over HTTPS for Muse. Keep conversational handlers as adapters over application use cases. Expose bounded, scoped tools for menu changes, pantry operations and shopping list generation. Use a proposed-action and confirmation flow for natural-language mutations. Reuse those same use cases and safeguards in a Telegram webhook adapter if Muse fails the selection gate. Keep voice or transcription outside the domain. [Transport specification](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)

A Telegram-first approach would bypass the requested first choice. A custom web interface would give control over the interaction and timeouts with an additional frontend and ongoing maintenance. Keep both out of the first validation effort unless the selected client needs reconsideration.

## Validation gate

- Check official material and the actual Muse client for remote endpoints, supported MCP version and transport, authentication with an individual household identity, tool discovery and invocation. Record the client version, transport settings, observed timeouts and test outcome. A local generic MCP client verifies the server contract only.
- Exercise a read request, a confirmed write, rejection of an unauthorised request and retry of a write with the same operation identifier. Check whether voice reaches the same text and confirmation flow. Record added dependencies and costs. Preserve the text path if voice is unavailable or unapproved.
- With deployment approval, test real phone flows with both adults. Cover warm requests, host and database idle, reconnects and client timeout. Record time to first useful feedback and completion, stage timings and whether retries duplicate mutations. Use the same gate on Telegram if selected. [Infrastructure test protocol](0001-zero-cost-family-infrastructure.md#validation-before-deployment)
- Move to Telegram if Muse cannot safely authenticate individual users, invoke required tools or deliver a usable interaction within verified time limits. Verify Telegram webhook authenticity, account linking, text, retry behaviour, and voice and transcription separately. Keep the decision open if access or evidence is missing.

## Consequences

Tool schemas and transport changes affect adapters. Application behaviour stays shared across interfaces. Persistent sessions or long-lived streams require evidence that the chosen client and hosting budget can support them.
