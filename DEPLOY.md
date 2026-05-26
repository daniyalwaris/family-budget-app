# 🚀 Family Budget App — Deployment Guide
# Free hosting: Vercel (frontend) + Supabase (database + auth)
# Time needed: ~20 minutes

## WHAT YOU GET
- Live website URL (e.g. https://family-budget-xyz.vercel.app)
- Your login → your household data
- Wife's login (same invite code) → same data as you
- Sister's login (no invite code) → her own private data
- Data saved automatically, accessible from any device

---

## STEP 1 — Set up Supabase (your database + login system)

1. Go to https://supabase.com and click "Start your project" (free)
2. Sign up / log in with GitHub or email
3. Click "New project"
   - Name: family-budget
   - Database password: pick a strong one (save it somewhere)
   - Region: pick closest to Sweden (eu-central-1 or eu-west-2)
   - Click "Create new project" (takes ~2 minutes)

4. Once ready, go to: SQL Editor → New Query
5. Open the file `supabase-schema.sql` from this project
6. Paste the entire contents into the SQL editor
7. Click "Run" — you should see "Success"

8. Get your API keys:
   - Go to Settings → API
   - Copy "Project URL" → looks like https://abcxyz.supabase.co
   - Copy "anon public" key → long string starting with "eyJ..."

---

## STEP 2 — Set up the project locally

```bash
# Clone or download this project folder to your computer
# Then navigate into it:
cd budget-app

# Install dependencies
npm install

# Create your environment file
cp .env.example .env.local

# Edit .env.local and fill in your Supabase values:
nano .env.local
# or open it in VS Code:
code .env.local
```

Your `.env.local` should look like:
```
REACT_APP_SUPABASE_URL=https://your-project-id.supabase.co
REACT_APP_SUPABASE_ANON_KEY=eyJhbGci...your-key-here
```

Test it locally:
```bash
npm start
# Opens http://localhost:3000
# Try creating an account — it should work!
```

---

## STEP 3 — Deploy to Vercel (free hosting)

```bash
# Install Vercel CLI
npm install -g vercel

# Login to Vercel (creates free account if needed)
vercel login

# Deploy from the project folder
vercel

# When prompted:
# - Set up and deploy? → Y
# - Which scope? → your username
# - Link to existing project? → N
# - Project name? → family-budget (or anything)
# - Directory? → ./  (just press Enter)
# - Override settings? → N

# First deploy gives you a preview URL.
# For production URL:
vercel --prod
```

You'll get a URL like: **https://family-budget-abc123.vercel.app** 🎉

---

## STEP 4 — Add environment variables to Vercel

Your `.env.local` only works locally. You need to also add keys to Vercel:

```bash
vercel env add REACT_APP_SUPABASE_URL
# paste your Supabase URL when prompted

vercel env add REACT_APP_SUPABASE_ANON_KEY
# paste your anon key when prompted

# Redeploy with the env vars
vercel --prod
```

OR do it via the Vercel dashboard:
- Go to vercel.com → your project → Settings → Environment Variables
- Add both variables there, then trigger a new deploy

---

## STEP 5 — Share with your wife and sister

### Your wife (shares your household data):
1. You log in → look at the top bar → copy your HOUSEHOLD INVITE CODE (e.g. "X7K2P9")
2. Your wife goes to the website → "Create Account"
3. She enters her email + password + YOUR invite code
4. She logs in → sees the exact same budget as you ✅

### Your sister (her own private budget):
1. She goes to the website → "Create Account"
2. She enters her email + password → leaves invite code BLANK
3. She gets her own private household, completely separate from yours ✅

---

## STEP 6 — Custom domain (optional, still free)

If you want a nicer URL like `budget.yourdomain.com`:
- Go to Vercel → your project → Settings → Domains
- Add your domain and follow the DNS instructions

Or get a free domain from https://www.freenom.com

---

## TROUBLESHOOTING

**"No household found" after login:**
- The database trigger might not have run. Go to Supabase → SQL Editor and re-run the schema SQL.

**Data not saving:**
- Check browser console for errors
- Verify your `.env.local` values are correct (no extra spaces)
- Make sure you redeployed after adding env vars to Vercel

**Can't sign up / email not arriving:**
- Supabase sends confirmation emails. Check spam folder.
- In development you can disable email confirmation: Supabase → Auth → Settings → "Enable email confirmations" → OFF

**Wife can't join with invite code:**
- Invite codes are case-insensitive but must match exactly
- Check the households table in Supabase → Table Editor to verify the code

---

## MONTHLY COST: $0
- Supabase free tier: 500MB database, 50,000 auth users, unlimited API calls
- Vercel free tier: unlimited deployments, 100GB bandwidth/month
- Both are genuinely free for personal use at this scale
