# Frontend Migration Plan

This plan targets the Next.js frontend migration from Nestar real estate terminology to Golden Ticket scholarship discovery and student experience-sharing terminology.

No frontend repository was present in the inspected backend workspace, so this plan is based on the current backend GraphQL contract and expected Nestar page patterns.

## Step-by-Step Migration

| Step | Action | Notes |
| --- | --- | --- |
| 1 | Inventory all frontend routes, components, GraphQL documents, generated types, and copy containing Nestar/property/agent terminology | Do this before editing to separate display copy from API contract names |
| 2 | Add Golden Ticket app metadata and branding | Update title, favicon, layout copy, nav labels, footer text, SEO defaults |
| 3 | Keep current GraphQL operations working during the first UI rename pass | Backend GraphQL schemas have not changed yet |
| 4 | Rename UI-only terminology from real estate to scholarships | Use adapter naming in components where API still returns `property*` fields |
| 5 | Create scholarship-focused search/filter UI | Replace rooms/beds/square/rent/barter filters with country, degree level, field, funding, deadline, eligibility |
| 6 | Add GraphQL adapters or mappers | Map `Property` API results into frontend `ScholarshipCardViewModel` objects until backend APIs are renamed |
| 7 | Migrate to new scholarship GraphQL operations after backend exposes them | Switch queries one route at a time |
| 8 | Remove legacy property/agent names from UI code after API migration completes | Final cleanup after generated GraphQL types are updated |

## Page and Component Mapping

| Old Nestar frontend concept | Golden Ticket target |
| --- | --- |
| Home real estate landing page | Scholarship discovery home |
| Property listing/search page | Scholarship search and discovery page |
| Property detail page | Scholarship detail page |
| Property card | Scholarship card |
| Property filters | Scholarship filters |
| Property create/edit form | Scholarship submit/edit form |
| Agent list page | Providers, organizations, or contributors page |
| Agent profile page | Provider/organization profile page |
| Agent dashboard | Provider dashboard |
| My properties | My scholarships or posted scholarships |
| Favorites | Saved scholarships |
| Visited properties | Recently viewed scholarships |
| Board articles | Student experiences, guides, news, and community articles |
| Admin property table | Admin scholarship moderation table |
| Image uploader for properties | Scholarship/provider image uploader |

## GraphQL Query/Mutation Rename Plan

Backend GraphQL is not renamed yet. Frontend migration should use a two-phase approach.

### Phase 1: UI Rename With Legacy API

| Frontend view model | Existing backend source |
| --- | --- |
| `Scholarship` | `Property` |
| `ScholarshipList` | `Properties` |
| `ScholarshipSearchInput` | `PropertiesInquiry` |
| `SavedScholarship` | `getFavorites` result |
| `VisitedScholarship` | `getVisited` result |

During this phase, component names can become scholarship-oriented while GraphQL operation names remain unchanged.

### Phase 2: Backend API Rename

| Current operation | Target operation |
| --- | --- |
| `createProperty` | `createScholarship` |
| `getProperty` | `getScholarship` |
| `updateProperty` | `updateScholarship` |
| `getProperties` | `getScholarships` |
| `getAgentProperties` | `getProviderScholarships` or `getMyScholarships` |
| `likeTargetProperty` | `likeTargetScholarship` |
| `getAllPropertiesByAdmin` | `getAllScholarshipsByAdmin` |
| `updatePropertyByAdmin` | `updateScholarshipByAdmin` |
| `removePropertyByAdmin` | `removeScholarshipByAdmin` |
| `getFavorites` | `getFavoriteScholarships` |
| `getVisited` | `getVisitedScholarships` |

## UI Terminology Changes

| Old term | New term |
| --- | --- |
| Nestar | Golden Ticket |
| Property | Scholarship |
| Properties | Scholarships |
| Agent | Provider or Organization |
| Price | Funding amount or stipend |
| Location | Host country or region |
| Address | Host institution or provider |
| Rooms | Remove |
| Beds | Remove |
| Square | Remove |
| Rent | Funding benefit or housing support |
| Barter | Remove |
| Sold | Closed or expired |
| Constructed date | Application open date or deadline |
| Favorites | Saved scholarships |
| Visited | Recently viewed |

## Frontend Compatibility Notes

- Do not regenerate frontend GraphQL types against renamed operations until backend exposes the new schema.
- Keep URL redirects if old property URLs are public or indexed.
- Use a mapping layer to avoid spreading legacy `property*` field names through new Golden Ticket components.
- Treat search filters as a product redesign. Do not blindly rename bedrooms or square footage filters.
