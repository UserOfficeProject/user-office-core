---
description: 'ReactJS development standards and best practices'
applyTo: 'apps/frontend/**/*.tsx, apps/frontend/**/*.ts'
---

# ReactJS Development Instructions

Instructions for building high-quality ReactJS applications with modern patterns, hooks, and best practices following the official React documentation at https://react.dev.

Repository wide rules and the AI usage policy are in [AGENTS.md](../../AGENTS.md).

## Project Context
- TypeScript for type safety (when applicable)
- Follow React's official style guide and best practices
- Implement proper component composition and reusability patterns
- React for building the user interface
- Material UI (MUI) for components and styling
- React Router for navigation between pages
- Formik for forms, with Yup validation shared with the backend
- i18next for translations
- Material Table for data tables
- TinyMCE for rich text editing
- GraphQL Code Generator and graphql-request for a typed API client generated from the backend schema
- Vite for the development server and production build
- Immer for updating state without changing the original object
- Exact versions are in `apps/frontend/package.json` and can differ from the backend's

## Development Standards
- Use useDataApi() or useDataApiWithFeedback() to invoke GraphQL queries and mutations
- To add an operation:
  1. Write the query or mutation in a `.graphql` file in the matching domain folder
  2. Regenerate the typed API client with `npm run generate:sdk` from the repository root, which starts the backend first. If the backend is already running, use `npm run generate:local` in `apps/frontend`, which reads the schema from `SCHEMA_URL` in `.env`. Do the same after any backend schema change
  3. Call the new method through the data API hooks
  - The full example is in the Frontend section of [`step-by-step.md`](../../documentation/docs/developer-guide/step-by-step.md)

### Feature Flags and Settings
- Feature flags are on/off switches that show or hide parts of the app for each facility. Settings are configurable values for each facility, such as colours or login links
- Read both from the existing feature and settings contexts instead of fetching them yourself
- Put new optional UI behind a feature flag. Do not show or hide UI based on the facility name

### Architecture
- Use functional components with hooks as the primary pattern
- Implement component composition over inheritance
- Separate presentational and container components clearly
- Use custom hooks for reusable stateful logic
- Implement proper component hierarchies with clear data flow

### TypeScript Integration
- Use TypeScript interfaces for props, state, and component definitions
- Define proper types for event handlers and refs
- Implement generic components where appropriate
- Use strict mode in `tsconfig.json` for type safety
- Leverage React's built-in types (`React.FC`, `React.ComponentProps`, etc.)

### Component Design
- Follow the single responsibility principle for components
- Use descriptive and consistent naming conventions
- Implement proper prop validation with TypeScript
- Design components to be reusable
- Keep components small and focused on a single concern
- Use composition patterns (render props, children as functions)

### State Management
- Use `useState` for local component state
- Implement proper state normalization and data structures
- Use `immer` where applicable for immutable state updates

### Hooks and Effects
- Use `useEffect` with proper dependency arrays to avoid infinite loops
- Implement cleanup functions in effects to prevent memory leaks
- Use `useMemo` and `useCallback` for performance optimization when needed
- Create custom hooks for reusable stateful logic
- Follow the rules of hooks (only call at the top level)
- Use `useRef` for accessing DOM elements and storing mutable values

### Styling
- Style components with Material UI's own styling tools. Do not add other styling libraries
- Implement responsive design principles
- Use theme providers for consistent theming across the application
- Implement consistent spacing, typography, and color systems
- Ensure accessibility with proper ARIA attributes and semantic HTML

### Performance Optimization
- Use `React.memo` for component memoization when appropriate
- Implement code splitting with `React.lazy` and `Suspense`
- Optimize bundle size with tree shaking and dynamic imports
- Use `useMemo` and `useCallback` judiciously to prevent unnecessary re-renders

### Error Handling
- Implement Error Boundaries for component-level error handling
- Use proper error states in data fetching
- Implement fallback UI for error scenarios
- Log errors with getUnauthorizedApi().addClientLog method
- Handle async errors in effects and event handlers
- Provide meaningful error messages to users

### Forms and Validation
- Use controlled components for form inputs
- Implement proper form validation with Formik
- Handle form submission and error states appropriately
- Implement accessibility features for forms (labels, ARIA attributes)
- Use debounced validation for better user experience
- Handle file uploads and complex form scenarios
- Validate forms with the shared validation rules from the validation package folder, so the frontend and backend check input the same way. Never add a rule to only the frontend
- How to write and change these rules is explained in the Data Validation section of [backend.instructions.md](backend.instructions.md)

### Routing
- Use React Router for client-side routing
- Implement nested routes and route protection
- Handle route parameters and query strings properly
- Implement lazy loading for route-based code splitting
- Add new pages to the existing list of app routes instead of creating a separate one

### Translations
- Use the translation file only for when a facility may want to rename, such as "Instrument" or "FAP". Other text can be written directly in the code

### Testing
- Write end-to-end tests with Cypress
- Use support functions for Cypress tests
- Follow [e2e.instructions.md](e2e.instructions.md) when writing end-to-end tests
- The frontend has no unit tests. The root `npm run test:frontend` runs the Cypress e2e tests

### Security
- Sanitize user inputs to prevent XSS attacks
- Validate and escape data before rendering
- Use HTTPS for all external API calls
- Implement proper authentication and authorization patterns
- Avoid storing sensitive data in localStorage or sessionStorage
- Use Content Security Policy (CSP) headers
- Never render unsanitised HTML from user input
- Never store tokens or sensitive data outside the existing auth mechanism

### Accessibility
- Use semantic HTML elements appropriately
- Implement proper ARIA attributes and roles
- Ensure keyboard navigation works for all interactive elements
- Provide alt text for images and descriptive text for icons
- Implement proper color contrast ratios
- Test with screen readers and accessibility tools

## Implementation Process
1. Plan component architecture and data flow
2. Set up project structure with proper folder organization
3. Define TypeScript interfaces and types
4. Implement core components with proper styling
5. Add state management and data fetching logic
6. Implement routing and navigation
7. Add form handling and validation
8. Implement error handling and loading states
9. Add testing coverage for components and functionality
10. Optimize performance and bundle size
11. Ensure accessibility compliance
12. Update documentation where needed

## Additional Guidelines
- Follow React's naming conventions (PascalCase for components, camelCase for functions)
- Implement proper code splitting and lazy loading strategies
- Use ESLint and Prettier for consistent code formatting

## Common Patterns
- Higher-Order Components (HOCs) for cross-cutting concerns
- Render props pattern for component composition
- Compound components for related functionality
- Provider pattern for context-based state sharing
- Container/Presentational component separation
- Custom hooks for reusable logic extraction
