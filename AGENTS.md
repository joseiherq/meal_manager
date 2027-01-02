# Repository instructions

## Language policy

- Communicate with the user in Spanish as used in Spain.
- Write all repository content in English, including code, documentation, comments, tests, names, logs, errors, commits, branches and pull requests.

## Working method

- Work as a single agent. The repository Skills are procedures for that agent to apply.
- Before editing, read [Progress](docs/PROGRESS.md) and the relevant sections of [Product](docs/PRODUCT.md), [Architecture](docs/ARCHITECTURE.md), [Roadmap](docs/ROADMAP.md) and the [decision records](docs/adr/README.md). Read the applicable Skill for the work.
- Resolve routine, reversible decisions autonomously. Ask for clarification when there is a real blocker or a decision has significant impact. Avoid repeating analysis recorded in the repository and keep context focused on the task.
- Record consequential architecture choices in an ADR. Keep proposals separate from approved decisions. Change an approved decision only with a documented rationale and explicit authorisation. Mark external capabilities, pricing and integrations as unverified until there is evidence.
- Keep secrets out of the repository, test fixtures, logs and pull requests. Use scoped runtime secrets when authorised. Obtain explicit owner authorisation before provisioning or deploying infrastructure, contracting services or using credentials for an integration or infrastructure trial.
- Enforce the [Phase 2 interface gate](docs/adr/0007-conversational-feasibility-gate.md) before starting the MVP and follow the [approved conversational execution policy](docs/adr/0008-risk-based-conversational-execution.md) in both adapters and use cases.
- Work on a branch and never modify `main` directly. Deliver through a pull request. Never merge a pull request without authorisation.
- Run the validations relevant to the change before delivery. Record the results, any remaining blockers and the next action in [Progress](docs/PROGRESS.md) at the end of each task.

## Skills

- [Architecture](.agents/skills/architecture/SKILL.md) for boundaries, trade-offs and decisions.
- [Backend development](.agents/skills/backend-development/SKILL.md) for application and persistence work.
- [Testing](.agents/skills/testing/SKILL.md) for choosing and running checks.
- [Security](.agents/skills/security/SKILL.md) for identity, data access, secrets and privacy.
- [Delivery](.agents/skills/delivery/SKILL.md) for verification, releases and pull requests.
