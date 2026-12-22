# ClubHub – PA5 Task 1.2: SQL script and seed

Anonymous handoff. All accounts, student IDs, event titles and venues are synthetic. This is a database integration package aligned with the repository layout based on PA3 section 5 and PA4 sections 2.1, 2.5, 3 and 4. It is not the entire ClubHub application.

## Files (paths relative to the repository root)

- `src/db/schema.sql`: canonical test schema (five tables, PK/FK/check/unique indexes). Review the diff against the existing schema before replacing it.
- `src/db/seed.sql`: SQL fixtures, invoked by the Node.js runner.
- `src/db/seed.cjs`: transactional rebuild and dataset selection.
- `src/db/check-seeds.cjs`: smoke test of all 22 variants.
- `src/db/verify.sql`: read-only verification queries.
- `src/db/verify.cjs`: run those queries from Node.js without needing psql.
- `src/db/env.example.merge`: sample settings to merge into `src/.env.example`.
- `src/db/merge-config.cjs`: additive config merge helper.
- `src/db/README.md`: database instructions.
- `docs/design/DATA-DESIGN-UPDATE.md`: proposed design/ADR amendment.
- `docs/design/PA5-SECTION-2.5.md`: report-ready proposed change and validation status.

No standalone application package.json, lockfile or ESLint config is shipped. All npm commands below run **inside the repository's src directory**, unless explicitly stated otherwise.

## Local setup (Windows)

Install Node.js and PostgreSQL; start PostgreSQL. In pgAdmin, connect to the local server and create a new database named `clubhub_test` (right-click Databases > Create > Database). Alternatively run `CREATE DATABASE clubhub_test;` from a query window connected to `postgres`. First copy the files as described in **Integrate with the real repository** below. Run the following commands in **Command Prompt** or VS Code's Command Prompt terminal:

```cmd
cd src
node db/merge-config.cjs
npm.cmd install
if not exist .env copy .env.example .env
```

Only copy `.env.example` if no local `.env` exists; otherwise merge missing settings manually. Open `.env`, set `ALLOW_TEST_RESET=YES` for the disposable test database, replace `REPLACE_ME` with the local PostgreSQL password (URL-encode any special URL characters) and fill `ADMIN_PASSWORD` with a private password of at least 8 characters and at most 72 UTF-8 bytes. Keep `ADMIN_EMAIL=admin@clubhub.test` to match the PA4 fixtures. Do not commit `.env`.

```cmd
npm.cmd run db:seed -- DS-07
```

**Warning:** each seed run DROPS and recreates the five ClubHub tables in the configured database. Use a disposable database only. The runner requires a database name ending in `_test` and `ALLOW_TEST_RESET=YES`. Never run on the main database. Stop the application and clear memory sessions before restoring a fixture. Do not run two seeds concurrently.

## Seed accounts

| Role | Email | Password |
|---|---|---|
| Club admin | admin@clubhub.test (configurable) | ADMIN_PASSWORD in .env |
| Member | member1@example.edu | Abc12345 |
| Member | member2@example.edu | Abc12345 |
| Guest | guest1@example.edu | Abc12345 |
| Guest | guest2@example.edu | Abc12345 |

The password above is the public PA4 fixture password, never for production. Each account is independently salted and hashed with bcrypt cost 10. Extra synthetic members are `bulk1@example.edu`, etc.; DS-02 includes `candidate1@example.edu` through `candidate18@example.edu`, plus member1/member2 as 20 unregistered candidates. DS-07 includes member3 unless `no-members`. Guest1 has no application; guest2 has one PENDING application.

## Dataset selection

Each invocation resets to exactly one scenario so DS-07 counts do not conflict with DS-02 concurrency fixtures. Times are relative to seed execution, stored as `TIMESTAMPTZ(0)`. The seed session uses Asia/Ho_Chi_Minh for local calendar dates (`joined_at`), while event and audit timestamps represent absolute instants.

| Dataset | Command suffix (after `npm.cmd run db:seed --`) | Baseline / variants |
|---|---|---|
| DS-01 | DS-01 | Two Members, two Guests, one admin; guest2 Pending. |
| DS-01 | DS-01 applications | 2 Pending, 1 Approved, 1 Rejected; TC-60. |
| DS-02 | DS-02 / DS-02 48 / DS-02 50 | Capacity 50; 49 by default, 48 or 50 registered; 20 candidates not registered. |
| DS-03 | DS-03 / DS-03 10 / DS-03 44 / DS-03 45 / DS-03 46 | Capacity 50; 10 by default, or 44/45/46 registered. |
| DS-04 | DS-04 | Cancelled event with 3 retained registrations. |
| DS-05 | DS-05 / DS-05 empty / DS-05 unregistered | Started event, capacity 10; 5 registrations, none present; empty = 0; unregistered = member1 not registered, still 5. |
| DS-06 | DS-06 / DS-06 privacy / DS-06 cancelled | Capacity 40, 12 registrations including member1; privacy adds second event for member2 (13 total); cancelled preserves registrations. |
| DS-07 | DS-07 / DS-07 no-members / DS-07 no-events / DS-07 no-registrations | 3 Members (2 Active, 1 New), 2 Upcoming, 1 Started, 1 Cancelled; member1 has an Upcoming registration, member2 has a Present attendance. Variants isolate empty states. |

Example: prepare TC-47 (last slot):

```cmd
npm.cmd run db:seed -- DS-02 49
```

Run the real application's registration test with distinct authenticated candidate accounts. Expected: one success out of 20, 19 full responses, 50 registrations in total. The seed does not implement or run this test.

For other test cases: restore the relevant seed first, then use the actual UI/API to perform actions. For exact time boundaries use a controlled service clock as PA4 specifies. For manual time variants use a parameterized query such as `UPDATE events SET start_time = CURRENT_TIMESTAMP(0) + interval '1 minute' WHERE id = $1` from an API/database client, or look up by fixture name in pgAdmin. For TC-41 (no upcoming events), use DS-07 no-events or set the two Upcoming fixture times to the past. For TC-74 prepare one Present via check-in, then simulate the repository failure in test code. For guest2 Approved/Rejected variants use the actual admin application workflow after DS-01; do not manually bypass approval in the normal app.

Student IDs intentionally use synthetic labels (e.g. `TEST-MEMBER-001`, `TEST-GUEST-002`). When a PA4 case uses a numeric sample ID or search prefix, substitute the seed value or prefix (e.g. `TEST-MEMBER` for prefix search), or use the PA4 sample values in a separate test database. If the implementation requires numeric-only student IDs, agree on synthetic numeric IDs first. The PA4 data design documents a length limit, not a numeric-only rule.

## Verify in pgAdmin

Open the Query Tool on `clubhub_test`, open `src/db/verify.sql` from the repository root, execute. For DS-07 default expect 3 Members, 2 Guests, 1 Club admin; 4 events; 2 registrations; 1 Present. For DS-02 default expect 69 Members, 49 registrations, 1 free slot. `over_capacity_events` must be 0; bcrypt count must equal total_users. These are expected values. The reviewer reported that all 22 variants passed on PostgreSQL 16 (Linux), including the amended timestamps. The relocated package still requires local Windows verification.

## Integrate with the real repository

1. From the repository root, copy the package's `src/db/` into the repository's existing `src/db/`, and copy the two documentation files into `docs/design/`. Review the existing `src/db/schema.sql` diff and intentionally replace it with the canonical test schema after confirming service compatibility. Preserve all unrelated files. Perform integration on a separate branch.
2. From the repository root, run `cd src` then `node db/merge-config.cjs`. The helper adds the three npm scripts and missing dependency declarations to the existing `src/package.json`, and appends only missing keys to `src/.env.example`. It keeps existing script/dependency values (conflicting scripts require manual review), does not modify `src/.env`, and does not change ESLint or the lockfile. If the .env.example already defines DATABASE_URL, keep it as a template; the actual local seed URL must point to a disposable *_test database.
3. Review `git diff`, confirm existing dependency versions are compatible, then from `src/` run `npm.cmd install` to update the lockfile. Ensure .env and node_modules/ are ignored by Git. The expected script additions are:

```json
{
  "db:seed": "node db/seed.cjs",
  "db:seed:check": "node db/check-seeds.cjs",
  "db:verify": "node db/verify.cjs"
}
```

Missing dependencies are pg ^8.13.0, bcrypt ^6.0.0, dotenv ^16.4.0. Do not replace the whole scripts/dependencies objects or run npm init in the existing application. If pg/bcrypt/dotenv are already declared, review their versions and runtime availability.

4. For ESLint flat config, add a separate config item to the existing config array, using the existing `globals` dependency if present (otherwise install `npm.cmd install -D globals`). Do not change module settings for application ESM files.

```js
// At the top of an ESM eslint.config.js / .mjs:
import globals from 'globals';
// Inside the existing exported array:
{
  files: ['db/**/*.cjs'],
  languageOptions: { sourceType: 'commonjs', globals: globals.node },
}
```

If the config is CommonJS, use `const globals = require('globals')` instead. If the repository uses legacy `.eslintrc`, merge an override with `files: ['db/**/*.cjs']`, `env: { node: true, es2022: true }`, and `parserOptions: { sourceType: 'script' }`. Check that no ignore pattern excludes these files, and run the project's actual lint command plus `npx.cmd eslint "db/**/*.cjs"` from `src/`. If ESLint is configured at the repository root instead, use the glob `src/db/**/*.cjs` and run the root lint command.

5. Use the same database URL in app and seed. Compare event start times against `CURRENT_TIMESTAMP(0)` in SQL or an absolute instant (e.g. `Date.now()`) in the service. Do not strip timezone offsets or interpret naive local timestamp strings. Keep API dates in ISO 8601 with an explicit offset or `Z`; display in Asia/Ho_Chi_Minh if appropriate. Existing databases need a separate reviewed migration; the test seed intentionally rebuilds its tables.
6. Align Playwright/k6 fixtures with this seed (see below), clear memory sessions after resets, and run the real application tests. Add the proposed change to PA5 section 2.5 and update the official ADR-002 after approval.

### Existing test fixture mapping (Tasks 3.3 and 2.2)

Keep PA4 seed values as the canonical test data for this handoff; do not rename them in SQL merely to match the old reset script. The actual Playwright/k6 files are not included in this package, so the following substitutions must be applied in the integration repo:

| Old test fixture | Seed fixture |
|---|---|
| `member1@clubhub.test` | `member1@example.edu` |
| `member2@clubhub.test` (if used) | `member2@example.edu` |
| `Last Slot Workshop` | `DS-02 Event` (after `db:seed -- DS-02 49`) |

For the last-slot test use `candidate1@example.edu` through `candidate18@example.edu` plus `member1@example.edu` and `member2@example.edu`, all with `Abc12345`. Resolve the event ID from the actual seeded event rather than hard-coding it. Other test fixture names must be checked against the actual test sources. Preserve all original assertions and test purpose. Run concurrency only after the smoke test (which leaves DS-07/default installed), restoring DS-02 49 first.

### Test bootstrap migration

Replace the old reset-db invocation in test setup rather than renaming fixtures or creating an additional independent reset script. Run the seed only before a scenario (never from individual concurrent requests or k6 VUs). Restart the application/clear in-memory sessions after each reset. Ensure the application's DB connection points to the same test database.

| Scenario | Seed arguments | Events / initial state |
|---|---|---|
| Last slot / TC-47 / k6 | DS-02 49 | DS-02 Event, 49/50; 20 unregistered candidates |
| Attendance sheet | DS-05 | DS-05 Event, STARTED, 5 registrations; member1 registered |
| Unregistered attendance | DS-05 unregistered | DS-05 Event, STARTED; member1 not registered |
| Full UI journey | DS-07 | DS-07 Upcoming A (member1 registered), DS-07 Upcoming B (free), DS-07 Started (member2 Present), DS-07 Cancelled |
| Empty-state tests | DS-07 no-members / no-events / no-registrations | Choose the variant matching the test case |

Example Node-based bootstrap (use the real test runner's setup hooks; set srcDir to the absolute path of the repository's src directory):

```js
import { execFileSync } from 'node:child_process';

execFileSync(process.execPath, ['db/seed.cjs', 'DS-02', '49'], {
  cwd: srcDir,
  stdio: 'inherit',
});
```

For k6, run `npm.cmd run db:seed -- DS-02 49` from src before starting the server and executing the existing k6 command. For full-journey Playwright, seed DS-07 and start the app; do not reuse a DB mutated by k6 or another worker. Disable concurrent fixtures sharing the same DB, or use separate disposable databases per worker. Do not assume event IDs or invent endpoints; resolve names via the actual application. Keep the original acceptance criteria and assertions. Run `npm.cmd run db:verify` after mutation tests and compare with the scenario-specific expected results.

## Run all 22 seed variants (optional)

```cmd
npm.cmd run db:seed:check
```

This resets the dedicated test database once per variant, checks row counts, event states in UTC and Asia/Ho_Chi_Minh, schema timestamp types, password hash format, membership join dates and capacity invariants. It leaves DS-07/default installed on success. Stop the application before running. This does not exercise the actual application, UI, authentication or concurrent registration. The seed runner and this checker both require explicit test reset permission.

## Local Windows evidence

Run from `src/` in PowerShell. Use a disposable `*_test` database, stop the app, and temporarily set ALLOW_TEST_RESET=YES in its untracked local .env. Do not share .env or screenshots of credentials.

```powershell
npm.cmd run db:seed:check
if ($LASTEXITCODE -ne 0) { throw 'Seed check failed' }
npm.cmd run db:verify
if ($LASTEXITCODE -ne 0) { throw 'Verification failed' }
```

Capture the 22 PASS lines and final completion message (multiple screenshots if needed). The checker ends with DS-07/default; verify that there are 3 Members, 4 events, 2 registrations, 1 Present and zero over-capacity events. For direct SQL evidence, open `src/db/verify.sql` in pgAdmin on that same test database and capture the result grids. The CLI executes the same SQL read-only.

For DS-02 and DS-05 evidence, run each pair separately:

```powershell
npm.cmd run db:seed -- DS-02 49
npm.cmd run db:verify
npm.cmd run db:seed -- DS-05
npm.cmd run db:verify
```

Before running each verification, confirm that its preceding seed succeeded. DS-02 must have 49 registrations out of 50; DS-05 Event must be STARTED. Reset to DS-07 when needed. Set ALLOW_TEST_RESET=NO after all resets/tests. Never commit credentials or evidence with personal information.

Suggested commit: `fix(db): integrate reviewed PostgreSQL seeds into src`.

## Validation status

- Prior independent review: all 22 variants passed on PostgreSQL 16 (Linux); DS-05 was STARTED in UTC, Asia/Ho_Chi_Minh and America/New_York; verification showed no over-capacity events. An independent real-application concurrency run reportedly yielded 1 success and 19 full responses on DS-02 49. These are reported review results, not a new run of this package.
- This package preserves the reviewed schema, SQL fixtures, data variants and existing safety guard. The runner/checker now resolve `src/.env` relative to their files.
- The actual application repository, its ESLint configuration, Playwright and k6 source files, and a PostgreSQL server were not available in the preparation environment. The helper is tested separately with a sample configuration; actual integration, full lint, local Windows DB execution and application test reruns remain pending.
- No official ADR or submitted report is modified. See the proposed PA5 section 2.5 entry.

