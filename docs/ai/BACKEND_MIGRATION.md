# Backend Migration: Nestar to Golden Ticket

## Original Project Summary

Nestar is a NestJS GraphQL monorepo originally shaped around a real estate platform. The current backend still contains real estate concepts in modules, DTOs, GraphQL operations, MongoDB schemas, ranking jobs, and social engagement records.

Current backend applications:

| App | Current internal name | Purpose |
| --- | --- | --- |
| API | `nestar-api` | NestJS API with GraphQL, REST welcome route, MongoDB, auth, social modules, and domain modules |
| Batch | `nestar-batch` | Scheduled ranking and maintenance jobs |

Current primary modules:

| Module | Current role |
| --- | --- |
| `PropertyModule` | Real estate listing domain |
| `MemberModule` | Users, agents, admin, profile stats |
| `AuthModule` | JWT auth, guards, roles |
| `BoardArticleModule` | Community articles |
| `CommentModule` | Comments on members, articles, properties |
| `LikeModule` | Favorites/likes for members, articles, properties |
| `ViewModule` | View tracking for members, articles, properties |
| `FollowModule` | Member follow graph |
| `SocketModule` | Websocket gateway |

## New Project Summary

Golden Ticket is a global scholarship discovery and student experience-sharing platform for international students. The target backend should support scholarship/opportunity discovery, provider or contributor workflows, saved scholarships, viewed scholarships, community articles, and student experience content.

The first completed step was a safe rename layer only. It updated visible branding and package metadata without changing runtime domain logic or operational identifiers.

## Backend Migration Goal

Migrate the backend from real estate terminology to scholarship discovery terminology while preserving compatibility until client applications and data are migrated.

Primary goals:

- Replace `Property` domain concepts with `Scholarship` or `Opportunity`.
- Replace `Agent` role semantics with a scholarship-specific role such as `Provider`, `Organization`, or `Contributor`.
- Keep social systems reusable across scholarships, members, and articles.
- Avoid breaking existing clients until a staged GraphQL migration is available.
- Migrate MongoDB data intentionally instead of blindly renaming real estate fields.

## Naming Changes

| Current name | Target name | Notes |
| --- | --- | --- |
| `Nestar` | `Golden Ticket` | Completed for visible branding text and package metadata |
| `Property` | `Scholarship` or `Opportunity` | Main domain rename still pending |
| `Properties` | `Scholarships` or `Opportunities` | GraphQL collection DTO rename pending |
| `PropertyModule` | `ScholarshipModule` | Pending; do not rename until API migration is planned |
| `PropertyService` | `ScholarshipService` | Pending |
| `PropertyResolver` | `ScholarshipResolver` | Pending |
| `PropertyType` | `ScholarshipType` | Enum values need redesign, not simple rename |
| `PropertyStatus` | `ScholarshipStatus` | `SOLD` should become `CLOSED`, `EXPIRED`, or `ARCHIVED` |
| `PropertyLocation` | `HostCountry`, `Country`, or `Region` | Current values are Korean cities and must be replaced |
| `MemberType.AGENT` | `PROVIDER`, `ORGANIZATION`, or `CONTRIBUTOR` | Role semantics pending product decision |
| `memberProperties` | `memberScholarships` or `postedScholarships` | Member stat rename pending |

Field-level migration targets:

| Current field | Likely target | Migration note |
| --- | --- | --- |
| `propertyTitle` | `scholarshipTitle` | Direct semantic fit |
| `propertyDesc` | `scholarshipDescription` | Direct semantic fit |
| `propertyImages` | `scholarshipImages`, `providerLogo`, or `bannerImages` | Needs UI/content decision |
| `propertyPrice` | `fundingAmount` or `stipendAmount` | Not all scholarships have a single numeric value |
| `propertyLocation` | `hostCountry` or `hostRegion` | Must support global locations |
| `propertyAddress` | `hostInstitution`, `providerName`, or `applicationUrl` | Not a direct mapping |
| `constructedAt` | `applicationOpenDate`, `deadlineAt`, or remove | Real estate-specific source field |
| `soldAt` | `closedAt` or `expiredAt` | Status model must change |
| `propertyBeds`, `propertyRooms`, `propertySquare` | Remove | Not scholarship concepts |
| `propertyBarter`, `propertyRent` | `fullyFunded`, `tuitionWaiver`, `housingSupport`, etc. | Replace with scholarship benefit filters |

## Module Changes

Safe rename layer completed:

- No application folder rename.
- No Nest project ID rename.
- No module rename.
- No service/resolver rename.

Future module migration:

| Current module | Target action |
| --- | --- |
| `PropertyModule` | Add `ScholarshipModule` alongside it first, then deprecate `PropertyModule` after clients migrate |
| `LikeModule` | Add `SCHOLARSHIP` group and scholarship lookup paths |
| `ViewModule` | Add scholarship view tracking and visited scholarship query support |
| `CommentModule` | Add scholarship comment counter support |
| `MemberModule` | Replace agent listing semantics with provider/contributor listing semantics |
| `BoardArticleModule` | Keep mostly intact; categories may later shift toward student experiences, news, and guides |
| `BatchModule` | Replace property and agent ranking jobs with scholarship and provider ranking jobs |

## GraphQL Changes

No GraphQL changes have been implemented yet.

Planned staged GraphQL rename:

| Current operation/type | Target operation/type |
| --- | --- |
| `createProperty` / `PropertyInput` | `createScholarship` / `ScholarshipInput` |
| `getProperty(propertyId)` | `getScholarship(scholarshipId)` |
| `updateProperty` / `PropertyUpdate` | `updateScholarship` / `ScholarshipUpdate` |
| `getProperties` / `PropertiesInquiry` | `getScholarships` / `ScholarshipsInquiry` |
| `getAgentProperties` | `getProviderScholarships` or `getMyScholarships` |
| `likeTargetProperty` | `likeTargetScholarship` |
| `getAllPropertiesByAdmin` | `getAllScholarshipsByAdmin` |
| `updatePropertyByAdmin` | `updateScholarshipByAdmin` |
| `removePropertyByAdmin` | `removeScholarshipByAdmin` |
| `getFavorites` | `getFavoriteScholarships` |
| `getVisited` | `getVisitedScholarships` |

Recommended compatibility approach:

- Add scholarship GraphQL operations alongside property operations first.
- Keep old property operations during frontend migration.
- Map old data to new scholarship DTOs only through explicit migration logic.
- Remove property operations only after frontend and data migration are complete.

## MongoDB Collection/Schema Changes

No MongoDB schema, collection, or data migration has been implemented yet.

Current collections to review:

| Collection | Migration concern |
| --- | --- |
| `properties` | Main domain collection, must become `scholarships` or be replaced by a new collection |
| `members` | Contains `memberProperties` and `MemberType.AGENT` semantics |
| `likes` | Contains `LikeGroup.PROPERTY` records |
| `views` | Contains `ViewGroup.PROPERTY` records |
| `comments` | Contains `CommentGroup.PROPERTY` records |
| `notifications` | Contains `propertyId` reference |
| `boardArticles` | Can remain, but categories may be product-refined later |

Recommended MongoDB migration strategy:

1. Create a new `scholarships` collection with scholarship-specific fields.
2. Write a one-time migration script that maps only valid legacy fields.
3. Preserve legacy `properties` during transition.
4. Migrate likes, views, comments, and notifications from `PROPERTY` references to `SCHOLARSHIP` references.
5. Add indexes for scholarship discovery: country, deadline, degree level, field of study, status, rank, created date.

## Compatibility Notes

- Current internal identifiers `nestar-api` and `nestar-batch` remain intentionally unchanged.
- Scripts, paths, imports, Nest project IDs, and dist paths still use `nestar-*`.
- `.env` Mongo URI values were intentionally not changed because they affect runtime database targets.
- Tests may still contain old internal names where those names are not public branding.
- The safe rename layer is complete, but the business/domain migration has not started.

## Google Authentication Phase 1

- Backend-only Google authentication is exposed through new `googleLogin` and `completeGoogleSignup` GraphQL mutations.
- Existing nickname/password signup, login, inputs, and project JWT generation remain unchanged.
- Google members may omit phone and password; legacy signup continues to require both through its existing input validation.
- `memberGoogleId` is a temporary sparse unique field and will migrate with other provider IDs to a generic identity model later.

## Telegram Authentication Phase 2

- Backend-only Telegram authentication is exposed through new `telegramLogin` and `completeTelegramSignup` GraphQL mutations.
- Authentication uses Telegram OIDC Authorization Code flow with PKCE, followed by backend ID-token verification against Telegram's fixed issuer, audience, expiry, algorithm, and rotating JWKS.
- Telegram members use immutable OIDC `sub`, may omit phone and password, and receive the existing project JWT after authentication.
- `memberTelegramId` is a temporary sparse unique field; provider linking, account merging, and a generic identity collection remain deferred.

## Golden Ticket AI Phase 1

- Backend-only `aiChat` is exposed through an isolated GraphQL AI module using the OpenAI Responses API.
- Guests receive general guidance with `store: false` and an in-memory limit of five requests per ten minutes per backend instance.
- Valid JWTs are accepted through the unchanged optional auth guard; only nickname, full name, and member type are supplied for personalization.
- Authenticated continuation uses backend-signed, member-bound OpenAI response references. No chat history is stored in MongoDB.
- The assistant uses structured output, short responses, deadline-verification guidance, and safe provider-error mapping.
