# Aurum Vault — Savings, EMI, Debt & Expense Management

Full-stack **Next.js + NestJS + MongoDB** personal savings and expense management web app with a dark obsidian & champagne gold (`#D4AF37`) responsive UI for mobile and desktop.

## Features
- **Current Salary & Bank Balance**: Live configurable salary, credit day, liquid bank balance, and savings target.
- **Current EMIs**: Track active loans, monthly EMI, remaining tenure, due day, and 1-click Paid toggle.
- **Current Bills**: Rent, electricity, internet, subscriptions with autopay tags and monthly payment tracking.
- **Current Debt Tracking**: Track money you owe and money lent out, with partial repayments and settled status.
- **Current Home Allowance**: Track recurring family support / side help and mark sent each month.
- **Personal Expenses**: Quick-log presets & full tracker for `Petrol`, `Tea`, `Food`, `Explore`, `Travel`, `Shopping`, `Health`, and `Other`.
- **Savings Goals**: Progress tracking with direct goal deposits.

## Connect Your MongoDB Atlas Cluster (from your Atlas Project)
Your MongoDB Atlas screenshot (`Mohammed's Org` → `scamshield`) shows the project before a cluster is created:
1. Click **+ Create** on the **Create a cluster** screen in MongoDB Atlas.
2. Choose **M0 (Free)**, pick your region, and click **Create Deployment**.
3. Create a Database User (username & password) when prompted.
4. Under **Security → Database & Network Access**, allow your IP (or `0.0.0.0/0` for development).
5. Click **Clusters → Connect → Drivers** and copy your connection string:
   `mongodb+srv://<username>:<password>@<cluster-url>/savings_goal?retryWrites=true&w=majority`
6. Paste it into `backend/.env`:
   ```env
   MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/savings_goal?retryWrites=true&w=majority
   MONGODB_DB_NAME=savings_goal
   ```
   Mongoose will automatically create the `savings_goal` database and collections (`finance_profiles`, `emis`, `bills`, `debts`, `home_allowances`, `expenses`, `savings_goals`) as soon as the backend starts.

## Running Locally

### 1. Start NestJS Backend (`http://localhost:4000`)
```bash
cd backend
npm install
npm run start:dev
```

### 2. Start Next.js Frontend (`http://localhost:3000`)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:3000` in your browser (or mobile viewport) and click **Load Sample Data** or **Enter My Numbers** to get started.
