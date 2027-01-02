---
name: security
description: Review changes to Meal Manager identity, household authorisation, conversational inputs, secrets, logging or deployment trust boundaries.
---

# Security

1. Draw the path from the client through the adapter to the action and stored data. Mark where identity is verified and where the actor's current household membership is resolved. Treat client identifiers and generated content as untrusted input.
2. Check unauthenticated, unauthorised and other-household paths for each operation. Follow every read and write to the data adapter and verify its household scope and database role. Use two household fixtures and check returned data as well as status.
3. For conversational mutations, validate the tool schema, check replay and apply the same authorisation and audit controls to direct and confirmed actions. Where the [risk policy](../../../docs/adr/0008-risk-based-conversational-execution.md) requires confirmation, bind it to the actor, household and exact payload. For MCP validate Origin when supplied. For Telegram verify webhook authenticity and explicit account linking.
4. Inspect the diff, structured logs, fixtures and release configuration for secrets or unnecessary personal data. Use scoped runtime credentials, certificate verification and separate migration authority. Limit payload sizes and apply rate limits at the exposed boundary.
5. Record evidence and the unresolved risk in [Progress](../../../docs/PROGRESS.md). Update the relevant [decision record](../../../docs/adr/README.md) if the trust boundary changes.
