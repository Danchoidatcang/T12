# Proposed PA5 section 2.5 entry – Database implementation update

**Status:** proposed change record; pending team approval and formal ADR-002 update.

The database implementation uses PostgreSQL in place of SQL Server. All seven date-time columns use `TIMESTAMPTZ(0)` and `CURRENT_TIMESTAMP(0)` defaults where applicable, preserving absolute instants across session time zones. Membership joining dates remain `DATE`, with the seed session using Asia/Ho_Chi_Minh for local calendar dates. Event state is derived from the absolute start instant except for cancelled events.

The test fixture loader uses typed nullable membership-day parameters to prevent PostgreSQL parameter type conflicts. It rebuilds only the five ClubHub tables inside one transaction on an explicitly permitted disposable database ending in `_test`. The 22 PA4 dataset variants include boundary and empty-state cases. Password hashes use bcrypt cost 10. All fixture identities and student IDs are synthetic; sample IDs are strings of at most 20 characters.

The implementation files reside in `src/db/`; npm scripts and environment templates are merged into the existing `src/` application configuration. Tests should use the canonical datasets rather than the old reset fixture (DS-02 49 for the last slot, DS-05 for started-event attendance, DS-07 for the full journey). The official architecture decision remains unchanged until approval.

## Verification record

| Check | Result / evidence status |
|---|---|
| PostgreSQL 16 on Linux, all 22 variants | Passed according to independent review of the previous fixed package. |
| DS-05 state across UTC, Asia/Ho_Chi_Minh, America/New_York | STARTED according to independent review. |
| DS-02 49 last-slot concurrency | Independent review reports 1 success and 19 full responses, with 50/50 registrations and zero over-capacity events. |
| Local Windows `npm run db:seed:check` and `src/db/verify.sql` | Pending local execution and screenshots. |
| Actual repository merge, ESLint and revised Playwright/k6 | Pending integration and rerun against application sources. |

After approval, update the official ADR-002 with the PostgreSQL timestamp decision and migration approach in DATA-DESIGN-UPDATE.md, and replace the pending verification entries with actual evidence. Do not mark verification as passed until the corresponding execution has succeeded.
