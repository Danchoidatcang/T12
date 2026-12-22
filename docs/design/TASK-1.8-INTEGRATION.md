# ClubHub – Task 1.8: frontend integration

The HTML/CSS and local visual assets from the provided Task 1.8 package have been adapted to the controllers, services and middleware in the supplied T12 main archive. The package adds only frontend files, frontend-specific tests and this handoff document. It does not change the database, backend implementation, team documentation, package manifest, or existing tests. All sample accounts used by the tests are synthetic.

## 1. Merge into the repository

From a clean working tree and the latest main:

```cmd
git checkout main
git pull --ff-only origin main
git checkout -b 1.8
```

Extract the archive and merge its `src/` and `docs/` directories into the T12 repository. Do not replace the existing src/db/, src/src/, src/tests/unit/, or the whole docs/ directory.

```text
T12/
  src/
    db/                    Existing Task 1.2, unchanged
    src/                   Existing backend, unchanged
    public/                New production HTML / CSS / JS / assets
      member/
      board/
      js/app.js
      css/clubhub.css
      assets/
    tests/
      unit/                Existing backend tests, unchanged
      frontend/            Added checks for this frontend
  docs/design/TASK-1.8-INTEGRATION.md
```

If the older static preview package was previously copied into the repository, remove the old flat member-*.html and board-*.html pages, preview.html, js/preview.js, guest-home.html and static sample state variants (application-approved/rejected, signup-validation/email-in-use, login-error, member-cancel/cancelled/logout, board-cancel/cancelled HTML). The live pages replace them, and leaving demo files under the static directory is undesirable because they bypass the guarded URL layout. Preserve any unrelated work. Review all removals before committing.

## 2. Why these paths work

In the supplied backend, src/src/middleware/auth.js defines PUBLIC_DIR as ../../public relative to middleware. src/src/app.js mounts that directory with Express, and guards /apply.html, /application-status.html, /member/* and /board/*. The production files use the matching routes. Assets and navigation are absolute same-origin paths, including on nested pages.

The client uses fetch against /api with credentials: same-origin. The API owns the HttpOnly sid cookie; the frontend does not read it, store tokens/passwords, use localStorage or infer roles from email. Backend authorization remains authoritative. Use the Express application, not Live Server, for real functionality.

## 3. API integration

| Screen | Actual backend endpoint(s) |
|---|---|
| S01 Public/Guest home | GET /api/events/public; GET /api/auth/me; GET /api/applications/mine for signed-in Guests |
| S02/S03 registration/login/logout | POST /api/auth/register; POST /api/auth/login; POST /api/auth/logout |
| S04/S05 application | POST /api/applications; GET /api/applications/mine |
| S06 Member events | GET /api/events/upcoming; POST /api/events/:id/registrations |
| S07 Record | GET /api/registrations/mine; DELETE /api/registrations/:id |
| S08 Profile | GET /api/auth/me |
| S09 Board overview | GET /api/admin/overview; GET /api/applications/pending; approve/reject; read attendance statistics as below |
| S10 Board members | GET /api/admin/members?keyword=; GET /api/applications/pending; POST /api/applications/:id/approve or /reject |
| S11 Board events | GET /api/admin/events; POST /api/admin/events/:id/cancel |
| S12/S13 create/edit event | POST /api/admin/events; GET and PUT /api/admin/events/:id |
| S14 attendance | GET /api/admin/events/:id/attendance; POST /api/admin/registrations/:id/checkin or /undo |
| S15 participation | GET /api/admin/members; GET /api/admin/events; GET /api/admin/events/:id/attendance for eligible events |
| S16a/b confirmation/success | Native confirmation dialog; request only after confirmation; display success only after successful response |
| S17a/b access/session | /403.html and /session-expired.html; HTTP 401/403 handled; login error remains on login form |

17 HTML files replace the illustrative frame variants. Status, data tables, request success/failure and confirmation dialogs are dynamic. Guest home is the same public landing URL returned by AuthController. Event view/edit links pass the server-returned ID as query parameter. There are no demo accounts or fake database results in production HTML/JS.

Key integration decisions:
- Display absolute event instants in Asia/Ho_Chi_Minh. Event form date/time takes Vietnam time (UTC+7) and sends an ISO 8601 instant, preserving an unchanged start instant during edits.
- Use server-derived eligibility flags (registeredByMe, isFull, canCancel, canEdit, canViewAttendance) rather than client clock checks. Prevent duplicate submissions within the page and reload server results after mutations, including rejected stale-data actions.
- Participation: the supplied ReportService has overview/memberHistory but no participationStats endpoint. To avoid a fabricated route or backend edit, the frontend calculates the average of the per-started-event attendance rates from actual admin attendance sheets (zero registrations gives 0%). Member counts come from GET /api/admin/members. The chart scales member bars to the largest count, and event bars to 100%. This involves multiple reads and is suitable for the small PA4 datasets; a consolidated server report endpoint and exact business-rule agreement are recommended for production/large clubs. If a sheet fails, show a load error instead of invented numbers.
- Error class/code definitions and the backend error handler are missing from the supplied archive, so the client supports HTTP status, error message and optional code/field errors (email/capacity). Verify exact PA4 wording and backend error payloads once the actual error module is available.

## 4. Run with the real backend (Windows)

The provided T12 main archive has controllers/services/repositories, but it does **not yet contain** src/package.json, src/.env.example, source modules config, db, errors, validators, utils, middleware/errorHandler.js, server entrypoint or the test/fakes modules imported by unit tests. Ask the group for the complete runnable backend and merge it before full testing; do not run npm init or invent replacement backend modules in this frontend branch.

Once the missing files exist, from T12:

```cmd
cd src
node db/merge-config.cjs
npm.cmd install
```

The configuration helper is existing Task 1.2; run only if the db scripts/dependencies are not configured, and review its changes separately. Set the untracked src/.env to the same disposable *_test PostgreSQL database for the app and seed. Never commit credentials. If seeding, temporarily set ALLOW_TEST_RESET=YES and stop the app (the seed clears ClubHub test tables). Then:

```cmd
npm.cmd run db:seed -- DS-07
npm.cmd start
```

Open http://localhost:3000 (or the configured port). Use the synthetic DS-07 accounts documented in src/db/README.md. For admin use the locally configured ADMIN_EMAIL / ADMIN_PASSWORD, not a guess. For DS-05 and DS-02 49, stop the app, seed the dataset, restart and log in again. Do not reset production data. Return ALLOW_TEST_RESET to NO when done.

Suggested manual tests against the app:
1. DS-07: Member login, event list (registered/free slots), registration, cancel-confirm/keep/cancel successfully, record/history, profile and logout.
2. DS-07: Guest applies, pending status, Admin approves/rejects; recheck the updated role and status.
3. DS-07: Board overview, member search, create/edit/cancel upcoming event, calendar times, participation metrics.
4. DS-05: Attendance sheet Started; Open check-in, check-in, undo; direct upcoming sheet request must be denied.
5. DS-02 49: exactly one free slot; verify server handles concurrent registrations (run actual k6/Playwright suite, not the frontend mock).
6. Invalid inputs, unauthorized direct pages, expired session, empty datasets, mobile and desktop. Confirm actual API error wording and screenshots.

## 5. Checks

From T12 root (no Node dependencies needed for these two checks):

```cmd
py src/tests/frontend/task18-static.test.py
node --check src/public/js/app.js
node --test src/tests/frontend/task18-api.test.cjs
```

These passed during preparation: 17 HTML pages and static references, Node syntax, 6 API-helper tests (mock fetch, invalid login, expired/forbidden sessions, capacity conflict, timezone and network errors). The helper tests instrument a temporary in-memory copy of JS only; production does not expose test hooks.

Optional browser contract smoke test (mock API fixtures; does not run real backend, database, or authentication):

```cmd
py -m pip install playwright
py -m playwright install chromium
py src/tests/frontend/task18-contract-smoke.py
```

The script creates a local static test server and intercepts /api requests with fixtures shaped like the supplied controller/service DTOs. The preparation environment had Python Playwright but no runnable Chromium binary, so this browser test could not complete. Run it locally and do not record a pass until it succeeds. The actual application must also be tested separately. The bundle is an integration-ready frontend, not a claim of completed full-stack verification.

## 6. Review and PR

Check the actual files staged. Run tests on the completed backend and resolve any discrepancies before marking the PR ready.

```cmd
git status
git add src/public src/tests/frontend docs/design/TASK-1.8-INTEGRATION.md
git diff --cached --stat
git commit -m "feat: integrate Task 1.8 frontend with ClubHub APIs"
git push -u origin 1.8
```

Create a PR (base main, compare 1.8), leave full-stack verification pending until it is performed, and ask another team member to review and merge. No real personal information, .env, node_modules, or database exports belong in the PR.
