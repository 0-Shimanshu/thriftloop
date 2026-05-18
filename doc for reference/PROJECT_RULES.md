# Project Rules

General rules for building a proper product with:

- frontend in React
- backend in Node.js
- database in Supabase

These are project rules, not tied to any specific repository.

## 1. Core Rules

- Build the real product, not a demo shell.
- Prefer a small number of solid patterns over many abstractions.
- Keep code readable by another engineer without extra explanation.
- Do not add architecture "just in case".
- If a simpler implementation is correct and maintainable, use it.
- Keep frontend, backend, and database responsibilities clearly separated.
- Avoid fake complexity, placeholder systems, and decorative code.

## 2. Writing Style Rules

- Comments must be written only where intent is not obvious.
- Comments should explain `why`, not restate `what`.
- Do not add AI-looking comments such as:
  - "This function does X"
  - "Assign the value"
  - "Handle the response"
- Keep comments short, natural, and uneven like normal human codebases.
- Do not force comments into every file.
- Use docstrings only when they actually help future contributors.
- Avoid over-formal wording and textbook tone.
- Naming should be plain and predictable, not clever.

## 3. Code Style Rules

- Do not over-align assignments, annotations, or parameters.
- Use normal spacing:
  - one space around `=`
  - one space after `:`
- Keep formatting readable but not table-like.
- Do not make files look mechanically generated.
- Preserve natural variation across files while staying consistent enough to maintain.
- No unnecessary helper functions.
- No unnecessary wrappers around existing framework features.
- No giant utility dumping grounds.

## 4. Architecture Rules

- Keep layers explicit:
  - frontend for UI and interaction
  - backend for business logic and API orchestration
  - database for persistence and relational integrity
- Business rules live in backend, not in React components.
- Validation must exist on the backend even if frontend also validates.
- Do not let database schema become the API contract by accident.
- Keep domain logic out of controllers and route handlers when it starts to grow.
- Prefer vertical feature ownership over scattered cross-project helpers.

## 5. Backend Rules (Node.js)

- Use Node for API, auth orchestration, background jobs, and domain logic.
- Keep route handlers thin.
- Move real logic into services or modules with clear boundaries.
- Validate request input at the API boundary.
- Return stable, predictable response shapes.
- Handle errors centrally.
- Do not leak raw database errors to clients.
- Use environment variables for secrets and deployment config.
- Avoid hidden side effects in request handlers.
- Add logs where production debugging would realistically need them.
- Do not mix unrelated concerns in one file.

## 6. Frontend Rules (React)

- Build the actual application UI first, not a marketing page unless required.
- Components should own presentation and local interaction, not core business rules.
- Keep state close to where it is used.
- Lift state only when needed.
- Avoid overusing global state.
- Forms should have clear loading, error, empty, and success states.
- Use reusable UI components where repetition is real, not speculative.
- Avoid giant components.
- Keep data fetching predictable and explicit.
- Do not hide important mutations behind unclear UI flows.
- Design should feel intentional, practical, and product-focused.

## 7. Database Rules (Supabase)

- Use Supabase as the real persistence layer, not just temporary storage.
- Design schema before building too much app logic around assumptions.
- Use proper foreign keys, constraints, and indexes.
- Store relational data relationally; do not default to JSON blobs.
- Use migrations for schema changes.
- Keep row-level security explicit and reviewed.
- Do not rely only on client-side restrictions.
- Separate auth or user tables from domain tables cleanly.
- Add indexes for real query patterns, not randomly.
- Keep seed or dev data separate from production assumptions.

## 8. API and Data Contract Rules

- Define clear contracts between React and Node.
- Keep payload shapes stable.
- Do not casually rename response fields once used in UI.
- Use explicit nullability and defaults.
- Pagination, filtering, sorting, and search should be designed, not improvised endpoint by endpoint.
- File uploads, auth flows, and role checks need clear backend ownership.

## 9. Validation and Security Rules

- Validate input on backend always.
- Sanitize and constrain user-controlled content where relevant.
- Protect privileged routes explicitly.
- Enforce authorization separately from authentication.
- Never trust frontend role checks alone.
- Keep secrets out of repo and out of client bundles.
- Use least-privilege defaults in database and backend services.

## 10. Testing Rules

- Test meaningful behavior, not framework trivia.
- Add unit tests for real logic branches.
- Add integration tests where multiple layers interact.
- Prefer fewer high-value tests over many weak ones.
- Test failure states, validation, and permissions.
- Keep tests readable.
- Avoid snapshot abuse.
- Do not mock everything if the real integration is what matters.

## 11. Git and Repo Rules

- Keep commits focused and coherent.
- One commit should represent one understandable change.
- Do not mix refactor, feature, and formatting noise unless necessary.
- Do not create fake historical evolution.
- Do not manufacture "1-2 weeks of natural-looking progress".
- Keep history honest and practical.
- Commit messages should read like a normal engineer wrote them.
- Avoid robotic prefixes unless the team already uses them.
- Do not commit generated files unless the project intentionally tracks them.
- Keep `.gitignore` clean and realistic.
- Do not leave temporary scripts, scratch files, or local dumps in the repo.

## 12. Project Maintenance Rules

- Keep `README` accurate to actual setup.
- Keep scripts runnable by another engineer without tribal knowledge.
- Update migrations, env examples, and setup docs when behavior changes.
- Remove dead code when it is clearly obsolete.
- Do not leave half-wired features pretending to be complete.
- Mark deferred work explicitly.
- If something is intentionally postponed, document it briefly and concretely.

## 13. Delivery Rules

- Finish features end to end.
- A feature is not done if only UI exists without backend or DB support.
- A feature is not done if backend exists without usable UI.
- A feature is not done if data model is still unstable and undocumented.
- Before calling work complete, check:
  - real user flow works
  - validation works
  - persistence works
  - error handling works
  - loading, empty, and error states exist
  - repo is clean enough to hand off

## 14. Anti-Patterns to Avoid

- AI-looking comments everywhere
- over-abstracted folder structures
- giant `utils` files
- smart-sounding but weak naming
- frontend business logic that should be backend logic
- backend endpoints shaped around accidental UI shortcuts
- database tables without constraints
- fake commit history styling
- cosmetic refactors during functional work
- placeholder code presented as complete

## 15. Project Goal

The goal is a project that:

- reads like a real maintained codebase
- has a proper backend, real persistence, and usable frontend
- is understandable by another engineer without long explanation
- can be extended without rewriting the whole structure
- keeps repo history honest instead of staged or artificial
