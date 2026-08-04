# Migration Decisions

Golden Ticket is migrating from the Nestar real estate codebase into a global scholarship discovery and student experience-sharing platform for international students.

## Architectural Decisions

| Decision | Why | Risk | Alternative |
| --- | --- | --- | --- |
| Use a safe rename layer first | It updates visible branding without changing domain behavior or breaking runtime paths | Internal names still contain `nestar-*` | Rename everything at once, but that has higher breakage risk |
| Keep `nestar-api` and `nestar-batch` project IDs for now | They are operational Nest project/path identifiers used by scripts, imports, dist paths, and config | Developers may see legacy names in internals | Rename folders and Nest project IDs in a later mechanical refactor |
| Do not change `.env` Mongo URI values | Mongo URI values can select a database or cluster; changing them could alter runtime data targets | Database names may still mention legacy branding | Create new DBs during a dedicated data migration phase |
| Do not change GraphQL schemas during branding cleanup | GraphQL names are public API contracts and affect frontend clients | Public API still exposes real estate terminology | Add parallel scholarship operations in a staged API migration |
| Do not rename services, modules, DTOs, or schemas yet | These are tied to imports, dependency injection, Mongoose models, and GraphQL types | Source code still reads as real estate code | Perform a dedicated domain refactor with tests and compatibility coverage |
| Treat `Property` to `Scholarship` as a domain redesign, not a string replace | Fields such as beds, rooms, square, rent, and sold do not map cleanly to scholarships | Migration requires product decisions and data backfill | Blind rename fields, but that would create misleading scholarship data |
| Prefer adding `ScholarshipModule` alongside `PropertyModule` first | Parallel APIs allow frontend migration without immediate breaking changes | Temporary duplication | Big-bang rename, but it requires synchronized frontend/backend/data release |
| Keep social modules reusable | Likes, views, comments, and follows are useful for scholarships and community content | Existing code has property-specific lookups | Split social modules per domain, but that increases duplication |
| Delay role rename from `AGENT` until role model is decided | Scholarship platforms may need provider, organization, contributor, advisor, student, and admin roles | Permissions remain semantically awkward | Rename immediately to `PROVIDER`, but may be wrong if product later needs more roles |
| Replace default Nest README with project README | Public documentation should describe Golden Ticket, not Nest starter content | Generic Nest docs are removed from README | Keep starter README and append notes, but branding remains noisy |

## Completed Decisions

| Area | Decision | Status |
| --- | --- | --- |
| Package metadata | Rename package from `nestar` to `golden-ticket` | Complete |
| Public README | Replace Nest starter README with Golden Ticket backend README | Complete |
| Agent instructions | Normalize `Golden Ticket` branding in `AGENTS.md` | Complete |
| Welcome strings | Replace Nestar welcome strings in API and batch services | Complete |
| Runtime IDs | Leave `nestar-api` and `nestar-batch` unchanged | Complete |
| Environment values | Leave `.env` unchanged | Complete |
| Google auth Phase 1 | Add isolated backend-only Google mutations while preserving password auth and project JWT behavior | Complete |
| Telegram auth Phase 2 | Use OIDC Authorization Code with PKCE and verified Telegram ID tokens in an isolated backend module | Complete |
| Golden Ticket AI Phase 1 | Add a public, rate-limited GraphQL assistant using the OpenAI Responses API without MongoDB chat storage | Complete |

## Authentication Decisions

- Google uses the existing `googleLogin` and `completeGoogleSignup` mutations; Telegram uses separate `telegramLogin` and `completeTelegramSignup` mutations.
- Existing nickname/password mutations, inputs, services, and JWT payload remain unchanged.
- `memberGoogleId` and `memberTelegramId` are intentionally temporary sparse unique fields and must later migrate to a generic provider identity model.
- Social identities are not linked or merged with existing password accounts in these backend phases.
- Telegram usernames and client-decoded profiles are never identity proof; only the verified immutable OIDC `sub` is used.

## AI Assistant Decisions

- `aiChat` is public. Existing optional JWT verification distinguishes guests from authenticated members without changing authentication logic.
- Guest calls use `store: false`, have no continuation token, and are limited in memory per IP/backend instance.
- Authenticated calls may continue through signed, member-bound response references; only allowlisted profile fields are sent to OpenAI.
- Phase 1 uses `gpt-4.1-mini`, structured Responses API output, no tools, no scholarship retrieval, and no MongoDB chat collection.
- Shared Redis rate limiting, saved chat history, streaming, moderation calls, and frontend integration remain deferred.

## Pending Product Decisions

| Decision needed | Recommended default | Why it matters |
| --- | --- | --- |
| Main domain name | `Scholarship` | Most direct fit for global scholarship discovery |
| Broader listing name | `Opportunity` only if grants, exchanges, and fellowships are first-class | A broader name may avoid later rename if content is not limited to scholarships |
| Provider role name | `PROVIDER` | Clear for universities, governments, foundations, and organizations |
| Student role name | Keep `USER` initially, later consider `STUDENT` | Avoid breaking auth until role migration is planned |
| Scholarship status values | `ACTIVE`, `CLOSED`, `EXPIRED`, `DELETE` | Replaces real estate-specific `SOLD` |
| Location model | `hostCountry`, optional `hostRegion` | Global discovery needs country-first filtering |

## Scholarship Domain Migration

- Use the existing `properties` collection and Property-named GraphQL operations as one evolving source of truth; do not add a parallel domain.
- New records use genuine scholarship fields and `DRAFT → PENDING_REVIEW → PUBLISHED` moderation. Rejection requires an admin reason, published agent edits return to review, and expired published records become `CLOSED`.
- Legacy real-estate fields remain nullable and deprecated until a separately approved cleanup phase.
