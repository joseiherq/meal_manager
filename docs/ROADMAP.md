# Roadmap

| Phase | Dependencies | Exit criteria |
| --- | --- | --- |
| **1. Project foundations** | Original product brief and approved technology baseline | Product and architecture are reviewable, decisions have explicit status, five repository Skills are usable, prototype files are removed, and the foundations pull request is ready for review without a product scaffold. |
| **2. Local foundation and feasibility** | Authorise the next milestone and confirm the proposed tooling for the spike | A minimal TypeScript/NestJS Docker scaffold builds and starts locally in the development environment. CI checks the scaffold and disposable PostgreSQL can run migrations. The spike demonstrates scoped stock transactions, decimal mapping and concurrent replay using test fixtures. Record Muse integration evidence that is accessible without rollout and identify any test that still needs separate hosting access. |
| **3. Local MVP** | Phase 2 outcomes and approved application and data decisions | Acceptance cases in [Product](PRODUCT.md) pass using local or disposable adapters, with real PostgreSQL checks for household isolation, concurrent deductions, retries and stale edits. Publish user-facing contract examples for conversational intake and confirmation. |
| **4. Hosted integration and family pilot** | Explicit deployment authorisation, approved account and cost controls, and a candidate client | Validate Muse first. Use Telegram if the Muse gate fails. Before approving the pilot host, verify the client flow when warm and after an idle period, obtain the adults' assessment of first-interaction usability, test restoration and check that actual usage supports the €0/month target. Resolve any paid dependency separately. |
| **5. Iterate** | Feedback and operating data from the pilot | Choose improvements from actual household use. Revisit architecture or spending when measurements justify a decision. |

## Next milestone

Build the minimal local NestJS and PostgreSQL foundation in Phase 2 and run a time-boxed feasibility spike for the persistence and conversational contracts. A local MCP test client can check the server contract. Successful local tests leave Muse compatibility and hosted latency open until tested with the actual client. See [Progress](PROGRESS.md) for the current blockers.
