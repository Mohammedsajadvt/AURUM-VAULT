# Aurum Vault — Backend API (NestJS + MongoDB)

REST API for **Aurum Vault** personal finance management: JWT authentication, per-user isolated MongoDB storage, salary & bank balance tracking, EMIs, bills, debt tracking, scheduled home allowances (monthly, alternate-month, or custom intervals), dynamic expense categories, and savings goals.

## Tech Stack
- **Framework**: NestJS (TypeScript, ESM)
- **Database**: MongoDB + Mongoose (`@nestjs/mongoose`)
- **Auth**: JWT (`@nestjs/jwt`, `passport-jwt`, `bcryptjs`)
- **Validation**: `class-validator` & `class-transformer`

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure environment variables by copying `.env.example` to `.env`:
   ```env
   PORT=4000
   FRONTEND_URL=http://localhost:3000
   JWT_SECRET=replace-with-a-long-random-secret-string
   MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/savings_goal?retryWrites=true&w=majority
   MONGODB_DB_NAME=savings_goal
   ```

3. Run in development or production:
   ```bash
   # Development
   npm run start:dev

   # Build & Production
   npm run build
   npm run start:prod

   # Unit Tests
   npm test
   ```

## Main API Endpoints
- `GET /api/health` — Database & service health
- `POST /api/auth/signup` — Register user & issue JWT
- `POST /api/auth/signin` — Authenticate user & issue JWT
- `GET /api/auth/me` — Current authenticated user
- `GET /api/dashboard?month=YYYY-MM` — Aggregated monthly snapshot & summary
- `GET/PATCH /api/profile` — Salary, bank balance, currency & savings target
- `GET/POST/PATCH/DELETE /api/categories` — Dynamic expense & bill categories
- `GET/POST/PATCH/DELETE /api/emis` — Loan EMIs & monthly paid toggle
- `GET/POST/PATCH/DELETE /api/bills` — Bills & monthly paid toggle
- `GET/POST/PATCH/DELETE /api/debts` & `POST /api/debts/:id/repay` — Debt & receivable tracking
- `GET/POST/PATCH/DELETE /api/home-allowances` — Family support with monthly, alternate-month, or custom intervals
- `GET/POST/PATCH/DELETE /api/expenses` — Daily expenses
- `GET/POST/PATCH/DELETE /api/goals` & `POST /api/goals/:id/contribute` — Savings goals
