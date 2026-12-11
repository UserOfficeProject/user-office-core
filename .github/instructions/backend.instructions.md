---
description: 'Node.js/Express/GraphQL backend development standards and best practices'
applyTo: 'apps/backend/**/*.ts, validation/**/*.ts'
---

# Backend Development Instructions

Instructions for building high-quality backend services with Node.js, Express, GraphQL, and TypeScript following modern patterns, best practices, and dependency injection.

Repository wide rules and the AI usage policy are in [AGENTS.md](../../AGENTS.md).

## Coding standards
- Use TypeScript on Node.js 22+ (the backend compiles to CommonJS; see `tsconfig.json`)
- Use Node.js built-in modules and avoid external dependencies where possible
- Ask the user if you require any additional dependencies before adding them
- Always use async/await for asynchronous code, and use 'node:util' promisify function to avoid callbacks

## Documentation
- If you change behaviour described in [`documentation/docs/`](../../documentation/docs/), update the relevant documentation

## Project Context
- GraphQL API with Apollo Server and TypeGraphQL
- PostgreSQL database with Knex.js for queries and migrations
- Dependency Injection using tsyringe container
- JWT-based authentication with role-based access control
- Express as the HTTP server and middleware chain
- Yup for input validation, shared with the frontend through `@user-office-software/duo-validation`
- Luxon for dates and times
- Pug and email-templates for rendering emails
- OpenTelemetry for tracing and metrics
- `@user-office-software/duo-logger` for structured logging
- `@user-office-software/duo-message-broker` for publishing events to RabbitMQ
- `@user-office-software/duo-localisation` for shared localisation strings
- `@user-office-software/openid` for OpenID Connect login
- `uows_client_generator` for generating the STFC UOWS client in `generated/` from `openapi.yaml`
- Exact versions are in `apps/backend/package.json` and can differ from the frontend's

## Development Standards
- Follow the dependency injection pattern using tsyringe
- Use interfaces for all data sources and implementations
- Implement postgres and mock data sources for database interface

### Architecture
- Implement GraphQL resolvers using TypeGraphQL decorators
- Try to keep business logic separate into mutations and queries layers
- Use express middleware for cross-cutting concerns
- Structure the codebase by domain and responsibility
- Follow clean architecture principles with clear separation of concerns
- Middleware runs in the order it is registered, so add new middleware in the right place
- Check the user's login before any middleware that needs to know who the user is
- Keep the error handler last so it can catch errors from everything before it
- Run scheduled background jobs as async jobs, not inside requests
- Database patches are applied automatically when the backend starts
- Put facility-specific startup settings in that facility's environment configuration, and wait for the database patches to finish before using the database there

#### How requests flow
There are two kinds of request: GraphQL requests for almost everything, and plain HTTP requests for file downloads.

**GraphQL request** (for example, creating a call)
1. The resolver receives the request and passes it straight to the matching query or mutation, together with the logged-in user
2. The query or mutation validates the input, checks the user is allowed, runs the business logic and returns the result or a rejection
3. The data source reads or writes the database. Unit tests use mock data sources instead
4. The GraphQL type turns the result into the shape the client asked for

**HTTP download request** (for example, downloading a proposal PDF)
1. The browser calls a download URL instead of GraphQL
2. The backend checks the login token and works out who the user is, or which API key is used
3. The download handler collects the data the user is allowed to see
4. The backend sends that data to the external factory service, which builds the PDF, Excel or ZIP file
5. The backend streams the finished file back to the browser. Errors return an HTTP error code instead of a GraphQL rejection

### TypeScript Integration
- Use TypeScript interfaces for models, inputs, and return types
- Use strict mode in `tsconfig.json` for type safety
- Avoid any type when possible to ensure type safety

### GraphQL Schema Design
- Use TypeGraphQL decorators to define schema types
- Follow GraphQL naming conventions
- Implement proper input validation using Yup schemas
- Design clear, consistent, and well-documented APIs
- Use meaningful resolver and query/mutation names
- Structure resolvers by domain

### Database Access
- Implement the repository pattern via DataSource interfaces
- Use Knex.js for database queries and transactions
- Minimize raw SQL queries in favor of query builders
- Write proper SQL queries with parameterized inputs
- Handle database errors and connection issues properly
- Implement proper transaction management for multi-step operations
- Use database migrations for schema changes in the `db_patches` directory
- When you add a data source method, add it to the interface, the real database version and the mock version used by unit tests. If a facility has its own version of that data source, update it too

#### Database patches
1. Each database change is a new numbered SQL file in the patches folder. Use the next free number, and check the `develop` branch too, because another open PR may already have taken it
2. Name the file with the number and a short description, for example `0123_AddCallDeadline.sql`, and follow the same structure as the existing patches
3. Restart the backend to apply it. Each patch runs only once, so it is safe to restart many times
4. Never change, rename or renumber a patch that is already merged. If it needs fixing, write a new patch
5. If the end-to-end tests need the new data, add it to the seed files in `db_patches/db_seeds/` as well

### Authentication & Authorization
- Use JWT tokens for authentication
- Implement role-based access control
- Check permissions in the query or mutation, not in the resolver. First check the user's role, then check they can access the specific item, for example that they are a member of the proposal
- Support multiple authentication methods (local, external)
- Never expose sensitive information in responses
- Unauthorized query requests should return null, not throw error
- Every new query or mutation needs an explicit authorization check. Never return fields the caller may not see
- Read [`roles.md`](../../documentation/docs/developer-guide/roles.md) to understand how roles work before changing permission checks


### Dependency Injection
- Register all services and data sources in the DI container
- Register new dependencies in the Tokens file and container
- Use token-based dependency resolution
- Mock dependencies for unit testing
- Follow the inversion of control principle
- Use constructor injection when possible
- Read [`dependency_injection.md`](../../documentation/docs/developer-guide/dependency_injection.md) to understand how dependency injection works

### Error Handling
- Read [`error_handling.md`](../../documentation/docs/developer-guide/error_handling.md) before adding error handling
- Create consistent error responses using GraphQL errors
- Use custom rejection types for domain-specific errors
- Do not log errors that reach GraphQL, because they are logged in one central place. When you do log an error yourself, include context information
- Let unexpected async errors throw instead of catching them with try/catch
- Return meaningful error messages to clients
- Handle expected errors in the mutation layer by returning a rejection to the client

### Testing
- Mock external dependencies using mockups
- Use Jest as the testing framework
- Follow AAA (Arrange, Act, Assert) pattern in tests
- Test both happy paths and edge cases/error conditions
- Use dependency injection to facilitate testing
- Use mock datasources for database interactions
- NEVER change the original code to make it easier to test, instead, write tests that cover the original code as it is
- Put unit tests in a `.spec.ts` file next to the code and run them with `npm test` in `apps/backend`. They use the mock data sources
- `.test.ts` files are integration tests against a real database. Run them with `npm run test:integration` while the Postgres container started by `npm run dev` is running

### Logging
- Use the logger from @user-office-software/duo-logger
- Do not use variables in log message strings, put variables in context
- Include relevant context in log messages
- Log different levels appropriately (info, warning, error)
- Avoid logging sensitive information
- Structure log messages for easy parsing

### Data Validation
- Use Yup schemas for input validation
- Validate inputs early in the request lifecycle
- Return clear validation error messages
- Use TypeScript to enforce types at compile time
- Write validation rules once in the shared validation package folder, because the frontend and backend use the same rules. Never add a rule to only one app
- Name schemas after what they validate, following the existing names, and give every rule a clear message for users
- Reuse the existing helpers in the validation package instead of writing new ones
- Validate input before the business logic runs, and clean any fields that accept HTML before validating them
- After changing a rule, run `npm test` and `npm run build` in the validation package folder, because the apps use the built version

### Security
- Sanitize all user inputs to prevent injection attacks
- Use parameterized queries to prevent SQL injection
- Implement proper authentication and authorization
- Follow the principle of least privilege
- The test helper that resets the database deletes all data, so it must never be allowed to run in production

### Feature Flags and Settings
- Feature flags are on/off switches that turn parts of the system on or off for each facility
- Settings are configurable values for each facility, such as colours or login links
- Both are stored in the database and set when the backend starts, using that facility's configuration
- Put new optional functionality behind a feature flag. Do not branch on facility names
- To add a flag: insert it with `is_enabled = false` in a new database patch, add it to `FeatureId` in `src/models/Feature.ts`, and enable it in the `setFeatures` call of each facility that needs it in `src/config/<facility>/`. The default e2e run uses the ESS configuration

### Events, Workflow and Background Work
- Events are messages the backend sends when something happens, for example when a proposal is submitted
- Event handlers react to these events, for example by sending emails, writing logs or sending messages to other systems through RabbitMQ. See [`rabbitmq.md`](../../documentation/docs/developer-guide/rabbitmq.md) and [`email.md`](../../documentation/docs/developer-guide/email.md)
- Read [`proposal_workflow.md`](../../documentation/docs/user-guide/user-officer/settings/proposal_workflow.md) to understand how workflows work before changing them
- Background jobs are tasks that run on a schedule instead of being triggered by a user request
- PDF, Excel and ZIP files are created by a separate factory service, not by the backend itself

## Implementation Process
- Follow [`step-by-step.md`](../../documentation/docs/developer-guide/step-by-step.md) for the steps to add a feature across the database, backend and frontend
1. Define the domain model and interfaces
2. Create database migrations for schema changes
3. Implement data sources for database access
4. Define GraphQL types and resolvers
5. Implement business logic in the query or mutation layer
6. Add validation and error handling
7. Write unit tests
8. Register in the dependency injection container

## Additional Guidelines
- Use ESLint and Prettier for consistent code formatting

## Common Patterns
- Repository Pattern for data access
- Dependency Injection for service resolution
- Factory Pattern for creating objects
- Adapter Pattern for external integrations
- Observer Pattern for event handling
