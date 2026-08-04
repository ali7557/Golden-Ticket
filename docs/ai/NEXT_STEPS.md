# Next Steps

Golden Ticket is currently at the safe branding rename stage. The next work should be sequenced to avoid breaking GraphQL clients or MongoDB data.

## Authentication

| Priority | Task | Notes |
| --- | --- | --- |
| 1 | Configure Google auth environment values | Set `GOOGLE_CLIENT_ID`, `GOOGLE_SIGNUP_TOKEN_SECRET`, and optional `GOOGLE_SIGNUP_TOKEN_TTL` |
| 2 | Configure Telegram auth environment values | Set client ID/secret, exact registered redirect URI, signup secret, and optional ticket TTL |
| 3 | Integrate frontend social login | Use Google ID tokens and Telegram Authorization Code + S256 PKCE; preserve project JWT storage |
| 4 | Design a generic provider identity model | Migrate temporary `memberGoogleId` and `memberTelegramId` before provider linking or account merging |

## AI Assistant

| Priority | Task | Notes |
| --- | --- | --- |
| 1 | Configure backend OpenAI secrets | Set `OPENAI_API_KEY`, model, conversation secret/TTL, and guest rate values |
| 2 | Connect the existing frontend chat UI | Use `answer`, `suggestions`, `authenticated`, and the opaque continuation token |
| 3 | Add shared production rate limiting | Replace per-process memory counters with Redis or another shared store before horizontal scaling |
| 4 | Decide saved-history retention | Phase 1 stores no chat records in MongoDB; authenticated response state is retained by OpenAI |
| 5 | Evaluate retrieval and moderation | Add scholarship data/tools or explicit moderation only in a separately planned phase |

## Backend Cleanup

| Priority | Task | Notes |
| --- | --- | --- |
| 1 | Decide the primary domain name: `Scholarship` vs `Opportunity` | Recommended default: `Scholarship` |
| 2 | Decide role model for content creators | Recommended default: add `PROVIDER`; keep `USER` and `ADMIN` initially |
| 3 | Design the scholarship schema | Include title, description, host country, provider, eligibility, funding, degree level, field of study, deadline, status |
| 4 | Add `ScholarshipModule` alongside `PropertyModule` | Avoid breaking current clients |
| 5 | Add `SCHOLARSHIP` to like, view, and comment groups | Keep `PROPERTY` during transition |
| 6 | Add scholarship ranking logic in batch app | Replace property/agent ranking only after scholarship data exists |
| 7 | Fix known admin property filter bug if touching legacy property code | Current admin filter uses `propertyLocationList` as a field instead of `propertyLocation` |

The in-place scholarship domain implementation supersedes the earlier parallel-module recommendation. Remaining rollout work is to dry-run the database migration, review legacy records, coordinate frontend GraphQL regeneration, and deploy the controlled backfill.

## Frontend Migration

| Priority | Task | Notes |
| --- | --- | --- |
| 1 | Inventory old Nestar frontend routes and GraphQL operations | Separate UI copy from API contract names |
| 2 | Rename visible branding to Golden Ticket | App title, nav, footer, empty states, SEO |
| 3 | Build scholarship view models over current `Property` API | Allows UI migration before backend GraphQL rename |
| 4 | Replace real estate filters with scholarship filters | Country, degree, field, funding, deadline, eligibility |
| 5 | Migrate pages from property/agent terminology to scholarship/provider terminology | Keep old API calls until backend exposes new operations |
| 6 | Regenerate GraphQL types after backend adds scholarship schema | Do this only after backend schema is stable |

## Testing

| Priority | Task | Notes |
| --- | --- | --- |
| 1 | Add backend e2e tests for existing safe rename welcome routes | Verify API and batch welcome text if desired |
| 2 | Add scholarship GraphQL tests when new API is added | Search, detail, create, update, save, view, comment |
| 3 | Add compatibility tests while old property and new scholarship APIs coexist | Prevent accidental contract breaks |
| 4 | Add migration script dry-run tests | Validate data mapping before touching production data |
| 5 | Add frontend smoke tests for scholarship search and detail pages | Use mocked GraphQL during transition |

## Documentation

| Priority | Task | Notes |
| --- | --- | --- |
| 1 | Keep this `docs` folder updated after every migration phase | Treat as the migration source of truth |
| 2 | Add an API compatibility matrix when scholarship GraphQL operations are introduced | Show old and new operations side by side |
| 3 | Add MongoDB migration runbook before data changes | Include backup, dry run, rollback, and verification steps |
| 4 | Add frontend route migration notes | Include redirects and SEO considerations |
| 5 | Add release checklist | Include env, deployment, smoke tests, and monitoring |
