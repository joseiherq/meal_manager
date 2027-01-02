# ADR 0005 — Conversational integration

**Status** — Proposed

## Context

The household prefers natural-language input and ideally voice. Muse is the preferred client. Its compatibility with the server and its end-to-end costs are still unverified. Telegram is the fallback client.

## Decision

Evaluate remote MCP Streamable HTTP over HTTPS for Muse. Keep conversational handlers as adapters over application use cases. Expose bounded, scoped tools for menu changes, pantry operations and shopping list generation. Apply the [approved risk-based execution policy](0008-risk-based-conversational-execution.md) to natural-language mutations. Reuse those same use cases and safeguards in a Telegram webhook adapter if Muse fails the selection gate. Keep voice or transcription outside the domain. [Transport specification](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)

A Telegram-first approach would bypass the requested first choice. A custom web interface would give control over the interaction and timeouts with an additional frontend and ongoing maintenance. Keep both out of the first validation effort unless the selected client needs reconsideration.

## Validation gate

Follow the [approved Phase 2 feasibility gate](0007-conversational-feasibility-gate.md#acceptance-and-evidence). For Muse, record the supported MCP version, transport settings, authentication flow and tool discovery evidence from the actual mobile client. For Telegram, verify webhook authenticity and account linking before exercising the shared application operations. Keep this transport decision Proposed until the selected interface passes the hosted checks.

## Consequences

Tool schemas and transport changes affect adapters. Application behaviour stays shared across interfaces. Persistent sessions or long-lived streams require evidence that the chosen client and hosting budget can support them.

## Phase 2.3 local evaluation

The trial uses the stable official SDK 1.32.3 with NestJS and a fresh stateless Streamable HTTP transport per request. A persistent session and SSE would add server-side state and connection lifecycle without helping the current pantry calls. PostgreSQL retains replay identity and outcomes across requests and process restarts. The SDK client exercises negotiation, discovery and authenticated reads and writes locally.

NestJS resolves a local bearer credential to a stable actor and household before calling the use case. The write contract uses client-retained operation UUIDs and the trial applies a provisional direct-execution limit. These choices support the disposable experiment. The [Phase 2.4 checklist](../MCP.md#phase-24-hosted-feasibility) records pending transport, OAuth, retry and mobile checks. Muse compatibility and recurring costs remain unverified.
