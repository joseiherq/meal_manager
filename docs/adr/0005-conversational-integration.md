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
