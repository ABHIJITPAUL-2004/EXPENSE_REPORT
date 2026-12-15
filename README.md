# FinTrack

FinTrack is a local personal finance management project built with React, Express, and MongoDB.

## Purpose and objectives

FinTrack gives an individual a private place to record income and expenses, review monthly cash flow, set category spending limits, and examine date-filtered financial activity. The project demonstrates a full-stack MERN workflow with authenticated, user-scoped records and precise monetary totals.

## Architecture

```text
React 19 + Vite (localhost:5173)
        │ JSON over HTTP; JWT bearer token
        ▼
Express 5 API (127.0.0.1:5000)
        │ Mongoose
        ▼
MongoDB Community Server (fintrack_dev)
```

The API derives the owner of every private record from the verified JWT. Transaction amounts and budget limits are stored as integer minor units. Dashboard, budget, and report aggregations preserve integer precision and use UTC date boundaries.

## Project structure

```text
client/src/components/   Authentication, dashboard, transactions, budgets, reports
client/src/services/     API requests
client/src/utils/         Exact money formatting
server/src/controllers/  API handlers and aggregation logic
server/src/middleware/   Authentication, validation, rate limits, errors
server/src/models/       User, transaction, and budget schemas
server/src/routes/       Express route definitions
server/src/validators/   Request schemas
server/scripts/          MongoDB-backed integration checks
postman/                 API collections and environment generator
screenshots/             Genuine local application evidence
docs/                    QA and test record
```

## Current milestone

Authentication, user management, transaction management, a monthly dashboard, monthly category budgets, and date-filtered financial reports are implemented. Budget limits are tracked against each user's actual expenses for the selected UTC month.

## AI Development Experience (Code0)

The Code0 VS Code extension was used as an in-editor development assistant across the React client, Express API, and MongoDB/Mongoose data layer. It helped draft and refine feature implementations from the UI through request validation and database aggregation. Suggestions were reviewed against the existing code and data-security rules, then checked with the project's integration suites, production build, and local browser verification. Code0 output was treated as a starting point, not as proof that a feature worked.

### Monthly dashboard statistics

- **Code0 contribution:** Helped shape the dashboard summary flow between `DashboardPage`, `GET /api/dashboard/summary`, and the MongoDB aggregation in `dashboardController`. The summary includes month-scoped income, expenses, net, transaction count, expense totals by category, and the five most recent transactions.
- **Independent review and verification:** Reviewed the user scoping, UTC month boundaries, and conversion of aggregate amounts back to exact minor-unit strings. Ran `npm run test:dashboard` (**14/14 checks passed**) and checked the populated dashboard in the browser.
- **Outcome:** The dashboard presents a user's monthly financial totals, category spending, and recent activity without mixing data from other users.

### Monthly category budget allocation

- **Code0 contribution:** Helped implement the budget-management flow in `BudgetPage` and connect it to the authenticated `/api/budgets` list, create, update, and delete endpoints. It also helped align the request rules with the Zod validators and Mongoose `Budget` schema.
- **Independent review and verification:** Checked that budget queries are scoped to the authenticated user, that a user can have only one budget per month and category, and that amounts are positive safe integers. Ran `npm run test:budgets` (**27/27 regression checks passed**) and manually verified the month picker rejects past months while allowing the current and future months.
- **Outcome:** Users can set category limits and see actual spending and the exact remaining or overspent amount for a selected month.

### Date-filtered reports and analytics

- **Code0 contribution:** Helped connect the date filters in `ReportsPage` to `GET /api/reports/summary` and refine the aggregation that returns period totals, expense totals by category, and a daily or monthly cash-flow trend.
- **Independent review and verification:** Reviewed inclusive date bounds, UTC grouping, authenticated-user scoping, and exact minor-unit totals. Ran `npm run test:reports` (**14/14 checks passed**) and `npm run build`; the report page was also loaded with synthetic data during browser verification.
- **Outcome:** Users can choose a date range and review income, expenses, net, spending categories, and cash flow for that period.

## Requirements

- Node.js 22.12 or newer
- npm
- MongoDB Community Server running locally as the `MongoDB` Windows service
- MongoDB Shell (`mongosh`) for database checks
- Postman Desktop for the included API collection

MongoDB Community Server can be installed as a Windows service with the official Windows installer. MongoDB Shell (`mongosh`) is installed separately. MongoDB Compass can inspect local collections. See the [MongoDB Windows installation guide](https://www.mongodb.com/docs/manual/administration/install-mongodb-on-windows/), [mongosh installation guide](https://www.mongodb.com/docs/mongodb-shell/install/), and [Compass download page](https://www.mongodb.com/try/download/compass).

## Configure the server

Create `server/.env` from the root template if it does not already exist. The following commands preserve any existing MongoDB URI and other local settings while replacing the JWT values without adding duplicate keys:

```powershell
if (-not (Test-Path server/.env)) { Copy-Item .env.example server/.env }
$jwtSecret = node -p "require('node:crypto').randomBytes(32).toString('hex')"
$envLines = @(Get-Content server/.env | Where-Object { $_ -notmatch '^JWT_SECRET=' -and $_ -notmatch '^JWT_EXPIRES_IN=' })
$envLines += "JWT_SECRET=$jwtSecret"
$envLines += 'JWT_EXPIRES_IN=1h'
Set-Content -Path server/.env -Value $envLines -Encoding utf8
```

The default local settings are:

```dotenv
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/fintrack_dev
CLIENT_ORIGIN=http://localhost:5173
JWT_SECRET=<64-character hexadecimal output from the setup command>
JWT_EXPIRES_IN=1h
```

The server accepts a 64-character hexadecimal JWT secret with sufficient character distribution, generated above from 32 cryptographically random bytes. It rejects placeholders, weak values, and invalid or overlong expiration intervals. `JWT_EXPIRES_IN` accepts positive integer durations in seconds, minutes, hours, or days, up to 30 days. The `.env` file is ignored by Git. Never commit it or share the JWT secret. Rerunning the setup commands rotates the key and invalidates existing JWTs.

## Install dependencies

```powershell
cd server
npm ci
```

In a second terminal, from the repository root:

```powershell
cd client
npm ci
```

## Start the application

Make sure the MongoDB service is running, then start the API from `server/`:

```powershell
npm run dev
```

Start the frontend from `client/` in another terminal:

```powershell
npm run dev
```

Open <http://localhost:5173>. The API listens at <http://127.0.0.1:5000>.

## API endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | API and database readiness |
| POST | `/api/auth/register` | Create an account and return a JWT |
| POST | `/api/auth/login` | Verify credentials and return a JWT |
| GET | `/api/auth/me` | Return the authenticated user's profile |
| POST | `/api/transactions` | Create an income or expense transaction |
| GET | `/api/transactions` | List the authenticated user's transactions |
| PATCH | `/api/transactions/:transactionId` | Edit an owned transaction |
| DELETE | `/api/transactions/:transactionId` | Delete an owned transaction |
| GET | `/api/dashboard/summary?month=YYYY-MM` | Get the authenticated user's monthly financial summary |
| GET | `/api/budgets?month=YYYY-MM` | List the authenticated user's category budgets and spending |
| POST | `/api/budgets` | Create a monthly category spending limit |
| PATCH | `/api/budgets/:budgetId` | Update an owned budget limit |
| DELETE | `/api/budgets/:budgetId` | Delete an owned budget |
| GET | `/api/reports/summary?fromDate=YYYY-MM-DD&toDate=YYYY-MM-DD` | Get the authenticated user's financial report |

Registration and login accept JSON. Registration requires `name`, `email`, and `password`; login requires `email` and `password`. Authenticated requests send `Authorization: Bearer <token>`. Email is trimmed and lowercased. Passwords are stored as bcrypt hashes. Access tokens use HS256, include issuer/audience checks, and expire after the configured interval.

Transaction requests require a bearer token. Create requests accept `type` (`income` or `expense`), positive integer `amountMinor`, `category`, `date` (`YYYY-MM-DD`), and optional `description`. Amounts are represented in integer hundredths of a currency unit; the application does not yet store a currency code. Expense categories are Food & Dining, Transportation, Housing, Utilities, Healthcare, Shopping, Entertainment, Education, Gifts, and Other. Income sources are Salary, Freelance, Investment, Gifts, and Other. The API rejects categories that do not match the transaction type. List filters are optional `type`, `category`, `fromDate`, and `toDate`; date bounds are inclusive. The server derives ownership exclusively from the JWT; owner IDs are not accepted in transaction input or filters.

The dashboard summary endpoint requires a bearer token. `month` is optional, defaults to the current UTC month, and uses `YYYY-MM`. The response contains monthly income, expenses, net and transaction count; expense totals by category; and the five latest transactions for that user. Monthly totals are returned as integer minor-unit strings to preserve precision. The aggregation scopes records to the authenticated user's ID before computing any totals.

Budget endpoints require a bearer token. Listing accepts an optional `month` query in `YYYY-MM` format and defaults to the current UTC month. The budget screen defaults to this month and permits selecting the current or a future month; past-month budget creation is rejected by the API. Create a budget with `{ "month": "YYYY-MM", "category": "Food & Dining", "amountMinor": 25000 }`. Limits are unique by user, month, and expense category; amounts are positive integer minor units. Listing returns each limit, monthly expense total, and signed remaining amount as exact integer strings. A negative remaining amount indicates overspending. Month boundaries use UTC and the server derives ownership only from the JWT.

The reports endpoint requires a bearer token. Provide both `fromDate` and `toDate` as valid `YYYY-MM-DD` dates, or omit both to use the current UTC month through today. Date bounds are inclusive and the selected range is limited to ten years. The response includes exact minor-unit income, expense, and net totals; expense totals by category; and a cash-flow trend grouped by UTC day for a single month or by month for a wider range, including zero-value periods between transactions. The API scopes the report to the authenticated user's transactions.

## Postman collection

The complete manual request collection is [`postman/FinTrack Manual API Tests.postman_collection.json`](postman/FinTrack%20Manual%20API%20Tests.postman_collection.json). It contains 90 separate requests grouped by Health, Setup, Authentication, Transactions, Dashboard, Budgets, and Reports. Each request includes a Postman test assertion, so you can open a case and click **Send**.

From the repository root, run `node server/scripts/generate-postman-environment.js`. It reads the server's local JWT secret and writes `postman/FinTrack Local.postman_environment.json`, containing an already-expired test token but never the secret. The generated file is ignored by Git. Import the generated environment and the single manual API collection, then select the `FinTrack Local` environment. Do not export or share the generated environment.

Click `01 — Setup > Prepare or refresh local test session` once. It creates or reuses two synthetic `example.com` users and saves their tokens, plus baseline income, expense, and budget IDs. After that, each test case is a separate request you can open and run with **Send**. Successful create cases intentionally write records; ID-based update/delete transaction requests prepare their own fixture. The requests use local synthetic data and may leave test records in MongoDB; use a test database and clean up those test fixtures in Compass when appropriate.

The authentication, budget, and report collection files from earlier iterations remain in `postman/` for compatibility. For normal manual testing, import only the combined FinTrack Manual API Tests collection.

With the API and MongoDB running, execute the transaction integration checks from `server/`:

```powershell
npm run test:transactions
```

The script covers authenticated CRUD, filters, validation, missing authentication, cross-user attempts, and direct MongoDB persistence. It deletes only its own temporary test transactions and users when it finishes.

Run the dashboard aggregation integration checks from `server/` while the API and MongoDB are running:

```powershell
npm run test:dashboard
```

This script covers month validation and boundaries, monthly totals, category aggregation, recent transactions, empty months, authenticated-user isolation, and MongoDB persistence. It removes only its own test users and transactions afterward.

Run the budget API and MongoDB integration checks from `server/` while the API and MongoDB are running:

```powershell
npm run test:budgets
```

The budget checks cover validation, duplicate limits, UTC expense aggregation, over-budget balances, user isolation, CRUD ownership, and MongoDB persistence. Cleanup is scoped to the synthetic test users and their generated records.

Run the report aggregation integration checks from `server/` while the API and MongoDB are running:

```powershell
npm run test:reports
```

The report checks cover authentication, date validation and inclusivity, UTC day/month grouping, exact large integer totals, category aggregation, empty ranges, user isolation, and MongoDB persistence. Cleanup is limited to the synthetic users and transactions created by the script.

## MongoDB verification

In Compass, connect to `mongodb://127.0.0.1:27017`, open the `fintrack_dev` database, and inspect the `users` collection. The `passwordHash` field contains bcrypt output; API responses omit it. A local shell check is:

```powershell
mongosh 'mongodb://127.0.0.1:27017/fintrack_dev' --eval "db.users.find({}, {name:1,email:1,createdAt:1}).limit(10).forEach(printjson)"
```

## Data and security

MongoDB stores users in `users`, transactions in `transactions`, and category budgets in `budgets`. Documents are scoped by `userId`; unique indexes prevent duplicate normalized email addresses and duplicate user/month/category budgets. Passwords are bcrypt hashes and are excluded from public user serialization. JWT signing keys belong only in the ignored `server/.env` file. The sample template contains no usable secret. Never commit generated Postman environments or credentials.

## Screenshots

These are genuine captures of the running local app using synthetic demonstration data. The Compass image is filtered to the demonstration user and omits email and password hash fields.

- [Sign-in screen](screenshots/01-login.png)
- [Registration screen](screenshots/02-registration.png)
- [Populated dashboard](screenshots/03-dashboard.png)
- [Transaction management](screenshots/04-transactions.png)
- [Add transaction form](screenshots/05-add-transaction.png)
- [Transaction history](screenshots/06-transaction-history.png)
- [Budget management](screenshots/07-budgets.png)
- [Reports and analytics](screenshots/08-reports.png)
- [390px mobile dashboard](screenshots/09-mobile-view.png)
- [MongoDB Compass demo user](screenshots/10-mongodb-compass.png)

Postman collections are included above and API behavior was verified by the integration suites listed in [the QA record](docs/TESTING.md). No Postman screenshot is included because the available Postman window was occupied by an unrelated unsaved request and pending review panel; that request was left untouched. A separate Code0 screenshot or evidence artifact was not captured during that QA pass because the extension was unavailable in that environment. The development work and independent checks are described in [AI Development Experience (Code0)](#ai-development-experience-code0); no substitute evidence was fabricated.

## Current limitations

- JWTs are held in browser `sessionStorage`; they are cleared when the tab session ends. This is suitable for the local MVP, but JavaScript-accessible storage can be exposed by a future cross-site scripting flaw.
- There is no refresh-token flow, email verification, password reset, or account recovery.
- Transaction amounts use two decimal minor units but have no stored currency code or conversion support. Transaction history is currently unpaginated.
- Budgets are monthly category limits; they do not roll forward automatically and use the same two-decimal minor-unit convention without a stored currency code.
- Authentication rate limits use an in-memory per-process store and reset when the API restarts.
- The API binds to loopback for local development. It is not configured for deployment.
- There is no automated browser end-to-end test suite; API integration scripts and a production build are available.

Create a production frontend build with `npm run build` from `client/`.
