# Useful Prompts

This file preserves useful prompts from the current Codex session and adds reusable prompts for future Golden Ticket migration work.

## Prompts From This Session

### Backend Migration Analysis

```text
Analyze this NestJS monorepo and create a Golden Ticket migration plan.

Golden Ticket is a global scholarship discovery platform for international students.

Do not modify files yet.

Return:
1. Current modules
2. Entities that need renaming
3. API changes
4. Frontend page changes
5. Risky areas
6. Recommended migration order
```

### Safe Rename Layer Plan

```text
Safe rename layer only. No business logic change.

Rename all visible project/app identifiers from Nestar to Golden Ticket.

Do not change:
- Domain logic
- APIs
- GraphQL schemas
- Services
- Database models
- Database collection names
- Folder/module names unless they are only display metadata

Planned update areas:
- Project name
- README
- AGENTS.md
- Package metadata
- Environment labels
- Visible branding text

PLAN FIRST:
Analyze the repo and show me:
1. Exact files you plan to modify
2. What you will change in each file
3. What you will NOT touch
4. Possible risks

After showing the plan, STOP and ask for my permission.

Do not modify files.
Do not run lint.
Do not run typecheck.
Do not execute anything until I reply:

YES, EXECUTE
```

### Safe Rename Implementation

```text
PLEASE IMPLEMENT THIS PLAN:
[paste approved safe rename plan]
```

### Documentation Generation

```text
Create a new folder: docs

Inside it, generate these markdown files:

BACKEND_MIGRATION.md
DECISIONS.md
FRONTEND_MIGRATION.md
COMPLETED_TASKS.md
NEXT_STEPS.md
PROMPTS.md

Use everything completed and discussed in this Codex session.
Each file must summarize the current Nestar to Golden Ticket migration state.

Golden Ticket is a global scholarship discovery and student experience-sharing platform for international students.

Important:
- Do not change application source code.
- Only create documentation files.
- Be precise and technical.
- Use markdown tables where useful.
- Base all content on the current Nestar to Golden Ticket migration.
```

## Reusable Prompts For Next Sessions

### Plan Scholarship Schema

```text
Analyze the current backend and propose a decision-complete Scholarship schema for Golden Ticket.

Constraints:
- Do not modify files.
- Do not rename existing Property code yet.
- Preserve compatibility with current GraphQL clients.
- Include MongoDB schema fields, GraphQL DTOs, indexes, and migration notes.
- Explain which old Property fields should be mapped, dropped, or manually backfilled.
```

### Add Parallel Scholarship API

```text
Plan first, then wait for approval.

Add a parallel Scholarship API beside the existing Property API.

Constraints:
- Do not remove or rename Property APIs.
- Keep existing GraphQL operations working.
- Add new Scholarship module/service/resolver/DTO/schema only.
- Add tests for create, list, detail, update, like, view, and comments if feasible.
- Do not migrate MongoDB data yet.
```

### Frontend Inventory

```text
Analyze the Next.js frontend for Nestar to Golden Ticket migration.

Do not modify files.

Return:
1. Routes/pages that mention Nestar, property, properties, agent, rent, beds, rooms, square, or real estate
2. Components that need renaming
3. GraphQL operations that depend on old backend names
4. UI copy and terminology changes
5. Recommended migration order
```

### GraphQL Compatibility Matrix

```text
Create a GraphQL compatibility matrix for the Golden Ticket migration.

Compare current Property operations to proposed Scholarship operations.
Include operation names, input types, output types, field mappings, deprecated fields, new fields, and frontend migration notes.

Do not modify source files.
```

### MongoDB Migration Runbook

```text
Create a MongoDB migration runbook for moving from properties to scholarships.

Include:
- Backup plan
- Dry-run plan
- Field mapping table
- Records that require manual review
- Migration script outline
- Rollback plan
- Verification queries

Do not modify files unless I explicitly ask.
```

### Safe Internal Rename Plan

```text
Plan a later internal rename from nestar-api/nestar-batch to golden-ticket-api/golden-ticket-batch.

Do not execute.

Include:
- Files and configs affected
- Package scripts affected
- Nest CLI project IDs
- TypeScript path/import risks
- Dist path and deployment risks
- Test impact
- Recommended commit sequence
```
