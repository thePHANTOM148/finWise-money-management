# FinWise

**FinWise** is a modern, responsive personal finance tracker built for Indian Rupee (`₹`) accounting. It runs **100% locally in your browser**—no login, no account creation, and no cloud database required.

---

## Features

- **Dashboard** — Overall net worth (`Total Assets − Total Liabilities`), monthly income/expenses/savings, total investments & savings, outstanding loans, monthly EMI & recurring commitments, emergency fund coverage, a 6-month Income vs. Expenses chart, transparent Financial Health Check, and Financial Goals tracking.
- **Transactions (Cashflow)** — Log **Income**, **Expense**, and **Invest in asset** entries separately so investments never inflate your expense totals. Includes inline month selection, year/all-time filtering, category and search filters, expense breakdown chart, and optional asset balance sync when adding or deleting investment transactions.
- **Budgets** — Monthly category budgets with inline month switching, consumed/remaining progress bars, visual alerts at **75%**, **90%**, and **exceeded**, plus optional global or per-category budget rollover.
- **Investments & Existing Assets** — Track starting balances and current values across EPF, Mutual Funds, SIPs, Fixed Deposits (FD), Recurring Deposits (RD), Post Office schemes, LIC policies, Bank Savings, Cash, Gold, and Other investments.
  - Linked SIPs avoid double-counting when connected to a parent Mutual Fund.
  - LIC policies can exclude unknown investment components from Net Worth until a surrender value is known.
  - Quick **Add money (+)** action updates the asset balance and logs the transfer in Cashflow.
- **Loans & EMIs** — Track existing loans (two-wheeler, personal, home, education, other), remaining principal, due/upcoming/overdue/paid/closed statuses, EMI & prepayment principal/interest splits, payment history, and an interactive reducing-balance prepayment simulator.
- **Emergency Fund** — Track liquid cash reserves independently from investments (opening balance, deposits, withdrawals), compare against 3, 6, or 12 months of essential expenses or a custom target, and view the exact shortfall.
- **Reports** — Switch between **Monthly** (with inline month picker) and **Yearly** (with inline year picker) summaries covering income vs. expenses, savings rate, investment outflow, loan principal vs. interest repaid, net worth progression (with monthly snapshots), asset composition, category-wise spending, budget performance, and a data-driven health assessment.
- **Light & Dark Theme** — Toggle anytime from the sidebar footer or mobile top bar; preference is saved automatically.
- **Responsive Navigation** — Persistent left sidebar on desktop and a slide-over left menu drawer on mobile (opened from the three-line menu icon in the top-left corner).

---

## Privacy, Local Storage & Mandatory Daily Backup

All records are stored privately inside your browser's `localStorage` (`finwise_local_v1`, with automatic migration from earlier MoneyTrack local data). Nothing is uploaded to any server.

Because browser storage is local to one browser and device, clearing site data, using Incognito/Private mode, or switching devices will not carry your records over automatically. To protect your history, FinWise includes:

1. **JSON Backup Export** — Click **Backup → Download backup (JSON)** anytime to save a timestamped file (`finwise-backup-YYYY-MM-DD.json`) to Google Drive, iCloud, or your local device.
2. **Validated Restore (Import)** — Click **Backup → Import backup (JSON)** to validate a previous backup file (including earlier MoneyTrack backups), preview record counts, and restore all data in one confirmation step.
3. **Mandatory Daily Backup Gate** — Once your ledger contains records, FinWise requires downloading today's JSON backup once per day before unlocking the workspace. After downloading today's backup, the app stays unlocked for the rest of the day (even across reloads).
4. **Clear Local Data** — Available inside the **Backup** modal with a confirmation dialog if you ever want to start fresh.

> **Tip:** Before opening FinWise on a new domain or device, download a backup JSON file from the current URL and import it on the new one.

---

## Getting Started

1. **Open FinWise** — It launches straight into your personal ledger (no sign-in screen).
2. **Add starting balances** — Use **Enter existing balances** on the empty Dashboard to record existing savings, EPF, mutual funds, emergency cash, and monthly income, or click **Load sample data** to explore every screen with clearly marked sample records (removable anytime in one click).
3. **Record daily activity** — Use **Transactions** to log Income, Expenses, and Investments.
4. **Download your daily backup** — Store the downloaded `.json` file somewhere safe like Google Drive or a backup folder.

---

## Running Locally

### Prerequisites
- Node.js 20+ and npm

### Commands

```bash
# Install dependencies
npm install

# Start the development server (http://localhost:3000)
npm run dev

# Build for production (outputs to dist/)
npm run build

# Preview the production build locally
npm run preview

# Type-check with TypeScript
npm run lint

# Run pure-logic unit tests
npx tsx --test src/utils/calculations.test.ts src/utils/backup.test.ts
```

---

## Deploying to Netlify (Free)

FinWise builds into a pure static site (`dist/`) and needs **no environment variables** or backend server.

### Option A: Connect via GitHub (Automatic Updates)
1. Push this repository to GitHub.
2. Sign in at [netlify.com](https://www.netlify.com/) and click **Add new site → Import an existing project**.
3. Choose **GitHub** and select this repository.
4. Configure build settings:
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
5. Click **Deploy site**.

Every future push to GitHub automatically rebuilds and updates your live Netlify URL while keeping existing browser data intact on that URL.

### Option B: Manual Upload (Netlify Drop)
1. Run `npm install && npm run build`.
2. Go to [app.netlify.com/drop](https://app.netlify.com/drop) and drag the `dist` folder onto the page.
3. To update later, rebuild `dist` and drag the updated folder into your site's **Deploys** tab in Netlify.

---

## Tech Stack

- **React 19** + **TypeScript** + **Vite**
- **Tailwind CSS v4**
- **Recharts** for cashflow, net worth, spending, and loan amortization charts
- **Lucide React** icons
- **Node built-in test runner** (`node:test`) via `tsx` for financial calculation and backup validation tests

---

## Project Structure

```text
src/
├── components/
│   ├── BackupModal.tsx        # Manual JSON backup, validated import, sample toggle, clear data
│   ├── BudgetsView.tsx        # Monthly category budgets, alerts, rollover
│   ├── DailyBackupGate.tsx    # Mandatory daily backup lock screen
│   ├── DashboardView.tsx      # Overview KPIs, net worth, health check, goals
│   ├── EmergencyFundView.tsx  # Liquid reserve tracker & coverage targets
│   ├── ErrorBoundary.tsx      # Runtime error safety boundary
│   ├── InitialSetupModal.tsx  # Guided setup for existing balances
│   ├── InvestmentsView.tsx    # Assets, starting balances, quick top-ups
│   ├── LoansView.tsx          # Loans, EMI splits, prepayment simulator
│   ├── ReportsView.tsx        # Monthly & yearly analytics and snapshots
│   ├── TransactionsView.tsx   # Income, Expense & Invest ledger
│   └── ui.tsx                 # Shared surfaces, modals, steppers, tooltips
├── context/
│   └── FinanceContext.tsx     # Local state, CRUD actions, theme & daily backup gate
├── services/
│   └── storage.ts             # localStorage read/write, legacy migration, persistent storage hint
├── types/
│   └── finance.ts             # Domain types and category constants
└── utils/
    ├── backup.ts              # JSON export, schema validation, daily gate logic
    ├── backup.test.ts         # Backup unit tests
    ├── calculations.ts        # Pure financial math engine
    ├── calculations.test.ts   # Calculation unit tests
    ├── format.ts              # INR formatting, dates & input validation
    └── sampleData.ts          # Clearly marked sample & empty state builders
```

---

## Notes

- All currency formatting uses Indian grouping (e.g., `₹1,00,000`).
- This repository may also include legacy Firebase configuration/rules files from earlier setup; they are **not used at runtime** in local-only mode.
