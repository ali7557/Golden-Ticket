# Golden Ticket Backend

Golden Ticket is a NestJS GraphQL monorepo migrated from a real estate platform into a global scholarship discovery platform for international students.

The repository currently keeps its internal Nest application identifiers as `nestar-api` and `nestar-batch`. Those names are operational project and path identifiers, not public product branding, and are intentionally unchanged in this safe rename layer.

## Applications

- `nestar-api`: NestJS API server with GraphQL, REST health/welcome route, MongoDB, authentication, and domain modules.
- `nestar-batch`: NestJS batch server for scheduled maintenance and ranking jobs.

## Project Setup

```bash
npm install
```

## Run

```bash
# API development server
npm run start:dev

# Batch development server
npm run start:dev:batch

# Production API server
npm run start:prod

# Production batch server
npm run start:prod:batch
```

## Tests

```bash
# Unit tests
npm run test

# API e2e tests
npm run test:e2e

# Coverage
npm run test:cov
```

## Notes

- This backend is still in a migration phase from the original real estate codebase.
- Domain modules, GraphQL APIs, database models, collection names, scripts, folders, and Nest project IDs may still use legacy internal names until later migration phases.
