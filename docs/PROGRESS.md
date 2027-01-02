# Progress

## Current state

Phase 1 was merged in [pull request #2](https://github.com/joseiherq/meal_manager/pull/2). Phase 2.1 adds a local TypeScript/NestJS backend scaffold, a process liveness endpoint and a production container. The Python proof of concept was retired in Phase 1.

The approved baseline is TypeScript, NestJS, GitHub and Codex Cloud. The project owner also approved the [Phase 2 hosted feasibility gate](adr/0007-conversational-feasibility-gate.md) and [risk-based conversational execution](adr/0008-risk-based-conversational-execution.md). See the [decision register](adr/README.md) for proposals awaiting review.

## Open decisions and blockers

| Item | Evidence or decision needed |
| --- | --- |
| Conversational client | In Phase 2, test mobile Muse against cloud-hosted NestJS and PostgreSQL with two authenticated adults sharing a pantry. Record MCP reads and writes, voice, observed costs and response timings. If Muse fails, validate Telegram before starting Phase 3. |
| First interaction | Measure host and database wake-up through the chosen client and obtain both adults' feedback. User acceptance of a long first request remains unresolved. |
| Hosting and cost | Recheck current plans, eligible regions, suspension, quotas and overage behaviour. Confirm the full recurring cost of any external model, transcription, messaging, identity or backup dependency before approving them. |
| Persistence | Evaluate proposed PostgreSQL and Drizzle with disposable data, including numeric precision, migrations, rollback, concurrency and replay. |
| Tooling decision | Review the Phase 2.1 npm and Jest results in [ADR 0006](adr/0006-testing-and-package-management.md) for owner approval. |
| Recovery | Identify an independent backup location and approved runner, then agree acceptable loss and recovery times and verify a restore before the hosted pilot. |

## Next action

Review the Phase 2.1 pull request and continue [Phase 2](ROADMAP.md) with the local PostgreSQL and ORM evaluation. Obtain separate owner approval before provisioning infrastructure, contracting services or using hosted trial credentials. Phase 3 remains gated on a validated conversational client.

## Phase 2.1 checks

| Check | Result |
| --- | --- |
| Locked installation | `npm ci` passed with Node.js 24.24.0 LTS and npm 11.21.3. |
| Format, lint and strict types | `npm run format:check`, `npm run lint` and `npm run typecheck` passed. |
| Tests | `npm test` passed 12 unit cases and two HTTP end-to-end cases. |
| Production build and health | `npm run build` passed. The compiled service returned HTTP 200 and `{"status":"ok"}`. Invalid `PORT` stopped startup with a sanitised JSON error. |
| Docker | The production image built and ran as UID 1000 and served the liveness response. It shut down on SIGTERM. The default local build hit the Cloud proxy's certificate trust error. A temporary copy of the Dockerfile mounted the Cloud CA for the two npm install steps. TLS verification stayed enabled. |
| GitHub Actions | `actionlint` passed for the workflow. The hosted check runs on the pull request. |
| Scope and configuration | The diff contains the scaffold and its delivery files. The liveness route has no business or external dependency. The example environment file contains only a port and local environment files are ignored. |

`npm audit --omit=dev` reported zero vulnerabilities. The full audit reported 18 moderate findings in the Jest development dependency tree, stemming from `glob` and `minimatch`. npm also reported deprecated `glob` releases and an unapproved install script for Jest's file watcher. The locked install and both test suites passed without approving that script. Track patched Jest dependencies before adopting the tooling baseline.


## Phase 1 checks

Reviewed the foundations against the original brief and infrastructure addendum. Checked 20 Markdown files, 80 local links, five Skill definitions and eight ADR statuses. Verified the documented Phase 2 acceptance criteria and conversational execution controls against the owner-approved revisions. Checked the diff for whitespace errors and confirmed that the Python implementation and tests are removed. All seven historical prototype tests passed when rerun from the original commit in a temporary directory. Hosted interface checks are pending Phase 2. No client compatibility, latency or cost results have been recorded yet.
