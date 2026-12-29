# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, React Router, Vite, and Bootstrap own navigation, user interaction, and rendering. Capability components use the shared API client in `octofit-tracker/frontend/src/api/client.ts` to request data and render accessible loading, success, empty, and error states. The browser uses relative `/api` paths; it does not contain business rules or access MongoDB.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` own HTTP request validation, business rules, response shapes, and deliberate status codes. Routes under `/api/` delegate to service functions; services coordinate model operations without placing persistence or presentation behavior in routes. Authentication is out of scope for this exercise.
- **Data tier**: Mongoose models in `octofit-tracker/backend/src/models` define persisted fields, validation, and relationships. Shared database configuration connects to MongoDB, and `octofit-tracker/backend/src/scripts/seed.ts` manages stable demo records with idempotent upserts that preserve unrelated data.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

The existing API contract tests are the source of truth for request and response structures. Keep route behavior, JSON wrapper keys, field names, and status expectations consistent with those tests.

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

Record these implementation decisions before editing application code.

- Presentation tier decision: Build the four capability views with React 19, React Router, Vite, and Bootstrap. Components use the shared `getJson` client with relative `/api` paths and display accessible loading, success, empty, and error states. Vite serves on port `5173` and proxies `/api` to the Express API on port `8000`; preserve the optional `VITE_API_BASE_URL` override.
- Logic tier decision: Keep API routes under `/api/` and delegate them to Express service functions. The logic tier validates requests, applies business rules, shapes responses according to the existing API contract tests, and returns deliberate 4xx responses for invalid input or missing records. Do not add authentication.
- Data tier decision: Use Mongoose models for users, teams, activities, and workouts, including required-field validation and references between related records. Use the shared MongoDB configuration on port `27017`. Seed representative records with stable keys and upserts so reruns are idempotent and do not clear or overwrite unrelated application data.
- Activity tracking approach: Implement `GET /api/activities` and `POST /api/activities` according to the contract tests. Accept `userId`, `teamId`, `type`, and `minutes`; validate the input and existing references before storing the activity. Persist the referenced user and team, type, minutes, computed points, and occurrence time. Invalid input, malformed IDs, and missing references return deliberate 4xx responses. Make the points calculation deterministic and consistent with the seeded examples.
- Team management approach: Implement `GET /api/teams` and `POST /api/teams` with the request and response structures covered by the contract tests. Require a team name, preserve the submitted name and mascot, and store member references consistently with the user/team relationship.
- Leaderboard approach: Aggregate activity points by team and return the contract shape containing `teamName`, `totalPoints`, and a 1-based `rank`, ordered from highest total to lowest.
- Workout suggestions approach: Find the requested user by email and use the user's fitness goal or recent activity pattern to select a matching workout. Return a useful explanation in `reason`; return a deliberate 4xx response when the user does not exist.

## Test plan

The Step 1 baseline was captured before implementation. MongoDB was running and the locked dependencies were installed with `npm ci --prefix octofit-tracker/backend` and `npm ci --prefix octofit-tracker/frontend`.

- Baseline command: `npm test --prefix octofit-tracker/backend` — 8 tests failed and 1 passed. The passing test covers idempotent seeding. Four data-contract tests fail because model fields are not yet required; API tests fail because activity/team creation is unimplemented, the leaderboard is empty, and workout suggestions omit the required reason.
- Baseline command: `npm test --prefix octofit-tracker/frontend` — all 15 tests failed. The capability components are placeholders and do not yet render API data or the tested loading, empty, and accessible error states.

Run these three commands to check the data, API, and presentation contracts. A failure indicates a regression or incomplete behavior in that tier; use the failing contract assertion to identify the missing behavior.

- Data-tier command: `npm run test:data --prefix octofit-tracker/backend`
- API command: `npm run test:api --prefix octofit-tracker/backend`
- Frontend command: `npm test --prefix octofit-tracker/frontend`

Run the build checks after the corresponding implementation. A failure indicates a TypeScript or production-build problem in that tier.

- Backend build command: `npm run build --prefix octofit-tracker/backend`
- Frontend build command: `npm run build --prefix octofit-tracker/frontend`
