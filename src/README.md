# ClubHub source code

Requirements: Node.js 20 or newer, PostgreSQL.

## Run
1. Create an empty database whose name ends in `_test`, e.g. `clubhub_test`.
2. `npm ci`
3. Copy `.env.example` to `.env`; set `DATABASE_URL`, `ADMIN_PASSWORD` (8+ characters, not `Abc12345`) and `ALLOW_TEST_RESET=YES`.
4. `npm run db:seed -- DS-07` (this drops and recreates the ClubHub tables).
5. `npm start`, then open http://localhost:3000

## Check
| Command | What it does |
|---|---|
| `npm test` | Unit tests |
| `npm run test:coverage` | Unit tests with coverage of services and entities |
| `npm run test:frontend` | Front-end API helper tests |
| `npm run lint` | ESLint |

Dataset details: [db/README.md](db/README.md).
