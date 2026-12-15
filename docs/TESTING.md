# Milestone 7 QA record

Verification run locally on 2026-12-15 with the MongoDB Windows service running and the API connected to `fintrack_dev`.

## Commands and results

From `server/`, with the API available at `http://127.0.0.1:5000`:

| Command | Result |
| --- | --- |
| `npm run test:transactions` | Passed 21/21 integration checks |
| `npm run test:dashboard` | Passed 14/14 integration checks |
| `npm run test:budgets` | Passed 23/23 integration checks |
| `npm run test:reports` | Passed 14/14 integration checks |

From `client/`:

| Command | Result |
| --- | --- |
| `npm run build` | Passed; Vite produced the production bundle |
| `npm ls --depth=0` | Passed; all declared client packages resolved |

From `server/`, `npm ls --depth=0` also passed for all declared backend packages. `GET /api/health` returned HTTP 200 with `status: ok`, `database: connected`, and database name `fintrack_dev`. The MongoDB service was `Running` with `Automatic` startup. The application was exercised in Chrome at `http://localhost:5173`; a synthetic account could sign in and load populated dashboard, transaction, budget, and report pages.

The mobile layout was checked at a 390 × 844 viewport. The document width was 390px, matching the viewport; no horizontal overflow was observed.

## Security and repository checks

- `.env` and generated Postman environment files match `.gitignore`; no real credential file is tracked.
- The tracked `.env.example` contains only a documented placeholder JWT secret.
- Compass was filtered to the synthetic demo account, with email and password-hash fields excluded from the displayed projection.
- Integration checks persisted and verified test records, then removed only their own fixtures.
- Postman collection files are present in `postman/`. The Postman UI was not used to execute the collections during this QA pass; API coverage came from the four integration scripts above. No Newman executable was available for collection-runner execution.
- A Postman screenshot was not captured: the open Postman window held an unrelated unsaved request and a pending review panel. It was left untouched. Code0 evidence is unavailable because neither a Code0 executable nor Code0 VS Code extension is installed. No replacement or fabricated evidence was created.
- `mongosh` is not on PATH in this environment. Database readiness and persistence were verified through the running API and MongoDB Compass.

## Re-run

Start MongoDB, then run `npm start` in `server/` and run `npm run dev` in `client/` from separate terminals. Execute the four server commands in the table above one at a time. The scripts generate isolated synthetic fixtures and clean up their own users and related records. Build the client with `npm run build`.

The automated checks cover API integration and MongoDB persistence. This project does not currently include a browser end-to-end test runner.

## Follow-up validation: transaction categories and budget months

After the income-source and future-budget changes, all API regression suites passed against local MongoDB: transactions **26/26**, dashboard **14/14**, budgets **27/27**, and reports **14/14**. The client production build passed.

Manual browser checks confirmed that choosing Income changes the form label to “Income source” and limits choices to Salary, Freelance, Investment, Gifts, and Other. Choosing Expense offers only expense categories. The budget month picker reports the current UTC month as its minimum, rejects a previous month, and accepts a future month. No transaction or budget was submitted during these UI checks.
