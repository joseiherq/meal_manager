# Product requirements

Meal Manager is for two adult operators in a household of four, including two young children. The adults share one set of menus, stock and shopping lists. They should be able to make everyday changes without learning commands or coordinating edits outside the application.

## MVP

| Requirement | Acceptance |
| --- | --- |
| Weekly meal planning | An adult can generate a varied seven-day menu with five meal slots per day. Suggestions respect explicitly supplied household restrictions and avoid repeating a main dish by default. Users can review the menu before saving it. |
| Targeted revisions | An adult can ask for a different dish in a selected slot, review it and replace that slot. The other slots stay as saved. Both adults can see the saved change. |
| Shared pantry | Both adults can inspect the same current quantity and unit for each pantry ingredient and record an explicit stock correction when needed. |
| Purchases | An adult can record bought ingredients and quantities, then see the corresponding increases in pantry stock. Retrying the same confirmed purchase applies it once. |
| Consumption | An adult can describe what was used in natural language. The system resolves ingredient and quantity, asks about ambiguities and shows the proposed action before applying a deduction. Voice is preferred where the client supports it. Text is available for the same flow. |
| Deduct ingredients from stock | An adult can record a prepared dish and confirm deductions calculated from its ingredients and servings, or confirm a direct consumption entry. A failed deduction leaves the whole operation unchanged. Planning a meal alone has no effect on stock. |
| Shopping list | An adult can generate a list for a saved menu by combining ingredient needs and deducting current pantry quantities. Missing quantities remain visible, and the list can be regenerated against current stock. Incompatible units or missing recipe amounts are shown for clarification. |

Muse is the preferred conversational interface. Its identity, remote MCP, timeout and voice capabilities need evidence. Telegram is the fallback if Muse proves unsuitable. See [the conversational integration proposal](adr/0005-conversational-integration.md) for the selection gate.

## Quality requirements

- **Autonomy.** Hosted operation continues when family computers are turned off. The container and database can restart without losing confirmed changes.
- **Access and privacy.** Only authenticated, authorised household members may read or change that household's data. The MVP accounts are adults. Collect the minimum personal data and avoid retaining raw audio or full conversation transcripts by default.
- **Consistency.** Simultaneous changes leave a consistent balance. Retries have one effect, rejected actions give a useful explanation, and stale menu edits can be reviewed and retried.
- **Usability.** A first-time adult can use the normal flows on a phone. After an idle period, the first interaction must finish within verified client limits and be judged usable by both adults. Time from sending a request to feedback and to the final result must be measured before hosting approval.
- **Cost and operability.** Target €0 per month for the family infrastructure. Approve any paid dependency explicitly, including conversation or transcription charges. Prefer low-maintenance managed services and test restoration before trusting production data.

## Later extensions

Self-service household onboarding, richer dietary profiles and nutrition, multi-family administration, barcode scanning, reminders, historical analytics, and more elaborate meal variety rules can follow usage evidence. The MVP carries a household scope in the data model so future growth can preserve the access boundary.
