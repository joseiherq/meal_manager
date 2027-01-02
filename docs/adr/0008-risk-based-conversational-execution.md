# ADR 0008 — Risk-based conversational execution

**Status** — Approved by the project owner

## Decision

Apply this policy to authenticated conversational actions from any interface. Decide the action using validated input, current data and server-side rules.

| Outcome | Rule |
| --- | --- |
| Execute directly | The request is explicit and unambiguous, and the action is low-impact and reversible. Perform the action without an extra confirmation, report briefly what changed and offer a way to correct or reverse it where appropriate. |
| Ask for clarification | Ingredient, quantity, unit or intent is ambiguous, or a required quantity cannot be determined reliably. Ask for the missing detail before writing. If data is inconsistent or stock is insufficient, explain the problem and ask how to proceed. Preserve valid balances and reject operations that violate an invariant. |
| Require confirmation | The action is destructive, difficult to reverse, significant in impact, or affects permissions, security or sensitive data. Describe the effect and require explicit confirmation before an otherwise authorised, supported change. Deny unauthorised requests. |

Examples eligible for direct execution when all conditions hold include recording the use of three eggs, recording a purchase of two litres of milk, adding one kilogram of rice to the pantry and changing Tuesday dinner to an omelette when the dish and its requirements are sufficiently determined. A correction or reversal is a new action subject to the same policy and current-state checks.

## Guarantees

Both execution paths use the same authentication, household authorisation, typed input validation, transactional consistency, idempotency and audit requirements. Bind any pending confirmation to the actor, household and exact payload, give it an expiry and revalidate it at execution. Audit the result and execution path for committed mutations, including directly executed changes, and link corrections to the original action where applicable. See [the application design](../ARCHITECTURE.md#data-and-invariants) for the persistence guarantees.
