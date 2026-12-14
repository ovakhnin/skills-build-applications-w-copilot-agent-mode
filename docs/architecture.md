# OctoFit Tracker architecture.

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

Implementation decisions recorded before editing code:

- Presentation tier decision: Use the shared API client and render loading, empty, error, and populated states in each capability component.
- Logic tier decision: Keep request validation and behavior in explicit service functions; return deliberate 4xx responses for invalid or unknown references.
- Data tier decision: Enforce required fields and sensible numeric/string constraints in Mongoose schemas; preserve the existing additive, idempotent seed strategy.
- Activity tracking approach: Validate ObjectId syntax and referenced documents before creating an activity; award one point per submitted minute and timestamp it at creation.
- Team management approach: Require a non-empty name, preserve the submitted name and mascot, and validate optional member IDs before creating the team.
- Leaderboard approach: Sum activity points by team and return teams in descending total-points order with 1-based ranks.
- Workout suggestions approach: Match a known user's goal to workout focus, prefer a recent activity focus when matching workouts exist, and explain each recommendation.

## Test plan

Record the commands you run and what each failure means.

- Data-tier command: `npm run test:data --prefix octofit-tracker/backend` — passed (5 tests); failures indicate schema or seed-contract regressions.
- API command: `npm run test:api --prefix octofit-tracker/backend` — passed (4 tests); failures indicate incorrect validation, persistence, ranking, or recommendation behavior.
- Frontend command: `npm test --prefix octofit-tracker/frontend` — passed (15 tests); failures indicate missing API rendering or loading, empty, and error states.
- Backend build command: `npm run build --prefix octofit-tracker/backend` — passed; failures indicate TypeScript errors in backend code.
- Frontend build command: `npm run build --prefix octofit-tracker/frontend` — passed; failures indicate frontend TypeScript or production-build errors.
