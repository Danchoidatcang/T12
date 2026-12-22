# ClubHub – Team T12 (Order of Skibidi)

Web application that helps a student club manage its members, events and attendance.
Course project: Introduction to Software Engineering, HCMUS.

## Team
- Trịnh Minh Phong (24127102) – team lead / PM, business analyst, developer
- Nguyễn Quang Vinh (24127591) – tester, designer

## Repository structure
| Folder | Content |
|---|---|
| /src | Source code: the ClubHub web application (Node.js, Express, PostgreSQL); see src/README.md |
| /docs/management | Project plan; weekly status reports in /docs/management/weekly |
| /docs/requirements | SRS, use cases, mockups |
| /docs/design | Architecture and design documents |
| /docs/test | Test plan, test cases, test reports (test execution log, usability test, unit test coverage) |
| /docs/retrospective | PA5 retrospective notes |
| /docs/demo | Demo video script |
| /docs/ai-usage | AI usage logs |
| /pa/PA1 ... /pa/PA5 | Submitted PA documents (PDF + source file) |

## Setup
The application is in `/src` (run every `npm` command there). You need Node.js (LTS) and PostgreSQL.
```bash
cd src
npm install
cp .env.example .env     # PowerShell: Copy-Item .env.example .env, then edit .env
npm start                # http://localhost:3000
```
The database setup (create the `*_test` database, `npm run db:seed -- DS-07`) and the test commands are described in [src/README.md](src/README.md).
