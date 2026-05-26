# 💰 Family Budget App

A full-stack personal finance tracker for households — built with React, Supabase, and deployed on Vercel.

![Family Budget App](https://img.shields.io/badge/Status-Live-10b981?style=flat-square)
![React](https://img.shields.io/badge/React-18-61dafb?style=flat-square&logo=react)
![Supabase](https://img.shields.io/badge/Supabase-Database%20%2B%20Auth-3ecf8e?style=flat-square&logo=supabase)
![Vercel](https://img.shields.io/badge/Vercel-Deployed-black?style=flat-square&logo=vercel)

---

## ✨ Features

- **Multi-user login** — each household gets private data, users can share via invite code
- **Household sharing** — wife/partner joins using an invite code and sees the same budget
- **Combined income view** — personal income + household/family benefits in one place
- **Expense tracking** — 11 categories with budget vs actual, paid/unpaid toggle
- **33/33/33 Budget Guide** — savings, essentials, lifestyle split shown on dashboard
- **Charts** — paid vs remaining (pie), budget vs spent per category (bar), income split
- **Multi-currency** — SEK, EUR, PKR, USD, GBP with live switching
- **Auto-save** — data saves to database automatically as you type
- **Mobile friendly** — works on phone, tablet, and desktop

---

## 🗂 Project Structure

```
budget-app/
├── public/
│   └── index.html
├── src/
│   ├── components/
│   │   ├── Auth.js           # Login & registration with invite code
│   │   ├── BudgetApp.js      # Main app — dashboard, income, expenses, charts
│   │   └── HouseholdInfo.js  # Top bar — invite code display, sign out
│   ├── App.js                # Auth state, household loading, routing
│   ├── index.js              # React entry point
│   └── supabaseClient.js     # Supabase connection
├── supabase-schema.sql       # Full database schema — run once in Supabase
├── .env.example              # Environment variable template
├── package.json
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites
- Node.js 16+
- A free [Supabase](https://supabase.com) account
- A free [Vercel](https://vercel.com) account

### 1. Clone the repo
```bash
git clone https://github.com/YOUR_USERNAME/family-budget-app.git
cd family-budget-app
npm install
```

### 2. Set up Supabase
1. Create a new project at [supabase.com](https://supabase.com)
2. Go to **SQL Editor → New Query**
3. Paste and run the contents of `supabase-schema.sql`
4. Go to **Settings → API** and copy your Project URL and anon key

### 3. Configure environment
```bash
cp .env.example .env.local
```
Edit `.env.local`:
```
REACT_APP_SUPABASE_URL=https://your-project.supabase.co
REACT_APP_SUPABASE_ANON_KEY=your-anon-key
```

### 4. Run locally
```bash
npm start
# Opens http://localhost:3000
```

### 5. Deploy to Vercel
```bash
npx vercel --prod
```
Add your environment variables in Vercel → Settings → Environment Variables.

---

## 👨‍👩‍👧 How Household Sharing Works

| Person | What to do | What they see |
|---|---|---|
| **You** | Register (no invite code) | Your household budget |
| **Partner** | Register + enter your invite code | Same data as you |
| **Sister / Others** | Register (no invite code) | Their own private budget |

Your invite code is shown in the top bar after login — just copy and share it.

---

## 🗄 Database Schema

4 tables in Supabase (PostgreSQL):

| Table | Purpose |
|---|---|
| `households` | One per family, stores invite code |
| `household_members` | Links users to households |
| `budget_data` | Budget payload (JSON) per household per month |
| `profiles` | User names and emails |

Row Level Security (RLS) is enabled — users can only read/write their own household's data.

---

## 💵 Income Structure

- **Personal income** — salary, freelance, any personal earnings
- **Household / Benefits** — Barnbidrag, child support, housing benefit, social allowance

Both are tracked separately but combined in the dashboard total.

---

## 📐 33/33/33 Budget Rule

The dashboard shows a budget guide based on the household's income:

```
Total Income
├── 33% Savings        ← constant, protect this first
├── 33% Essentials     ← rent, bills, food, transport
└── 34% Lifestyle      ← entertainment, clothing, extras

The 67% spending pool is flexible — shift between 
essentials and lifestyle as needed each month.
```

---

## 🛠 Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Recharts |
| Auth | Supabase Auth (email/password) |
| Database | Supabase (PostgreSQL + RLS) |
| Hosting | Vercel |
| Styling | Inline CSS (no external UI library) |

---

## 🔧 Environment Variables

| Variable | Description |
|---|---|
| `REACT_APP_SUPABASE_URL` | Your Supabase project URL |
| `REACT_APP_SUPABASE_ANON_KEY` | Your Supabase anon/public key |

---

## 📄 License

MIT — free to use and modify for personal use.