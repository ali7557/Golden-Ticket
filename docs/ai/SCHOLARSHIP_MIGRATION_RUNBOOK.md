# Scholarship Domain Migration Runbook

The `properties` collection remains the single source of truth. GraphQL operation and type names remain Property-named during the frontend transition, while their semantics and primary fields are scholarships.

## Safe rollout

1. Back up the database and deploy additive schema/API changes.
2. Run `npm run migration:scholarships` against a non-production copy. This is dry-run-only by default and reports document count, field coverage, status distribution, legacy classification, and indexes.
3. Review legacy/test records. The migration never invents scholarship values and never publishes migrated records.
4. Run `npm run migration:scholarships -- --apply` only after reviewing the dry run. It writes a rollback JSON report, preserves all legacy fields and identifiers, copies only title/description/image aliases, and marks every migrated document `DRAFT` with `migrationReviewRequired: true`.
5. Enrich and review records through admin tooling before publishing. Rebuild indexes during a controlled maintenance window after confirming the old unique index name and duplicate impact.

## Compatibility boundary

`createProperty`, `getProperty`, `getProperties`, `getAgentProperties`, `updateProperty`, `getAllPropertiesByAdmin`, `updatePropertyByAdmin`, and `removePropertyByAdmin` remain available. Old fields are nullable/deprecated and are not accepted as scholarship edits. Upload URLs and social references remain unchanged.

Legacy GraphQL names may be removed only after every deployed client uses scholarship-named operations, generated clients contain no Property operation references, traffic confirms no legacy callers for an agreed observation period, and a separate cleanup migration is approved.

## Rollback

The apply command writes pre-migration values for every field it changes. Restore those values by `_id` from that report if rollback is required. Do not drop legacy fields or the original collection in this phase.
