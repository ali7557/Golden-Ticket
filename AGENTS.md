# Golden Ticket Backend Agent Instruction

Golden Ticket is a NestJS GraphQL project migrated from a real-estate platform into a global scholarship platform.

## Read First

Before changing code, read:

- `docs/BACKEND_MIGRATION.md`
- `docs/DECISIONS.md`
- `docs/COMPLETED_TASKS.md`
- `docs/NEXT_STEPS.md` 

Use those files as the source of truth for migration history, decisions, remaining work, and validation status.

## Project Shape

- Backend API runs on port `3007`.
- Batch app runs on port `3008`.
- GraphQL endpoint: `http://localhost:3007/graphql`
- Frontend should use: `NEXT_PUBLIC_API_GRAPHQL_URL=http://localhost:3007/graphql`
- Keep the existing NestJS resolver/service/module pattern.
- Keep shared modules reusable: auth, member, scholarship/property, like, view, comment, follow, board article, socket.

## Domain Rules

- Main catalog entity is migrating from `Property` to `Scholarship`.
- Do not reintroduce real-estate terminology in new UI or docs.
- Keep backend contracts stable unless the migration step explicitly changes them.
- Existing reusable mappings:
  - `Property` → `Scholarship`
  - `Agent` → `Mentor`
  - `Member` → `Student/User`
  - `BoardArticle` → `Student Story`
  - `Favorite/Like` → `Saved Scholarship`
  - `Location` → `Country`
  - `Price` → `Funding`
- Keep `MemberType.USER`, `MemberType.AGENT`, and `MemberType.ADMIN` unchanged unless a planned backend migration changes them.

## Current Environment

```env
PORT_API=3007
PORT_BATCH=3008