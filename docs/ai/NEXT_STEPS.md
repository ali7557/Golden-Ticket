# Next Steps

Golden Ticket is currently at the safe branding rename stage. The next work should be sequenced to avoid breaking GraphQL clients or MongoDB data.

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
