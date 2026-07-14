# SchoolPaymentWall

A fee management web app for classes LKG–10, with a **Staff Portal** (manage
students, fee structure, record counter payments, view collections) and a
**Parent Portal** (see what's due, view payment history).

Built with Next.js (Pages Router), Supabase (Postgres + magic-link auth), and
plain CSS. Hosted on Vercel.

Screenshots (rendered locally with sample data): see [`docs/screenshots`](docs/screenshots).

## How it works

- Login is passwordless: enter your email, get a magic link, click it.
- After login, the app checks the `staff` table for your email. If you're
  listed there you land on the **Staff Portal**; otherwise you land on the
  **Parent Portal**.
- Access control is enforced in Postgres via **Row Level Security** — not
  just hidden in the UI. A parent's Supabase queries can only ever return
  their own child's rows, even if they inspect network requests directly.
- Online payments are **not** wired up. Every "Pay Now" button calls
  `initiateOnlinePayment()` in `lib/payments.js`, which currently just
  returns a "not enabled yet" message. When the school registers a gateway
  (Razorpay, Cashfree, etc.) in their own name with their own bank account,
  the real checkout call gets added inside that one function.

## 1. Create the Supabase project

1. Go to [supabase.com](https://supabase.com), create a new project.
2. Open **SQL Editor**, paste the contents of [`supabase/schema.sql`](supabase/schema.sql),
   and run it. This creates all five tables, the auto-receipt-number trigger,
   three reporting views, and every RLS policy.
3. Open **Authentication → Providers → Email** and make sure Email OTP
   (magic link) sign-in is enabled. You can leave "Confirm email" as-is;
   Supabase's magic link flow handles this automatically.
4. Open **Authentication → URL Configuration** and set:
   - **Site URL**: your production URL (e.g. `https://your-app.vercel.app`),
     or `http://localhost:3000` while developing.
   - **Redirect URLs**: add both your local URL (`http://localhost:3000`)
     and your Vercel URL, so magic links work in both places.
5. Add your first staff account so someone can log in and start adding
   students. In the SQL Editor:

   ```sql
   insert into staff (email) values ('office@yourschool.example');
   ```

   Add more staff the same way any time (or, once one staff account exists,
   from the Staff Portal — the `staff` table is writable by anyone already
   marked as staff).

## 2. Configure environment variables

Copy the example file and fill in your project's values, found under
**Project Settings → API** in Supabase:

```bash
cp .env.example .env.local
```

| Variable | Where to find it |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project Settings → API → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Project Settings → API → Project API keys → `anon` `public` |
| `NEXT_PUBLIC_SCHOOL_NAME` | Whatever name you want shown on the login screen and printed on receipts |

These are the **only** environment variables the app needs. Never put a
`service_role` key in this app — it isn't used, and it would bypass RLS.

## 3. Run it locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

**Try the "done" checklist:**

1. Sign in with your staff email (the one you added to `staff` in step 1) —
   you should land on the Staff Portal.
2. Add a test student, using a parent email you can also receive mail at.
3. Go to **Fee Structure**, pick that student's class, and set some amounts.
4. Go to **Record Payment**, pick the student, and record a payment against
   one of their dues — a receipt appears automatically.
5. Check the **Ledger** — totals and the payment list should update.
6. Open an incognito window, sign in with the parent's email, and confirm
   you see only that student's dues and payment history.

## 4. Deploy to Vercel

1. Push this repo to GitHub (if you haven't already).
2. In [Vercel](https://vercel.com), **Add New Project**, import the repo.
3. Framework preset: Next.js (auto-detected). Leave build settings default.
4. Under **Environment Variables**, add the same three variables from
   `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_SCHOOL_NAME`
5. Deploy.
6. Back in Supabase → **Authentication → URL Configuration**, add your live
   Vercel URL to **Site URL** and **Redirect URLs** so magic links point to
   production.

That's it — no server to manage. Vercel hosts the app, Supabase hosts the
database and handles auth email delivery.

## Project structure

```
pages/
  index.js            Login (magic link) + role-based redirect
  staff/               Staff Portal: ledger, students, fee structure, payments
  parent/              Parent Portal: dues, payment history
components/            Layouts, Badge, Receipt, RoleGate (auth/role guard)
hooks/useAuth.js       Session + staff/parent role resolution
lib/supabaseClient.js  Supabase client (anon key only)
lib/payments.js        initiateOnlinePayment() — the payment gateway stub
supabase/schema.sql    Tables, views, triggers, and RLS policies
```

## Data model

- **staff** — `email` (primary key). Anyone listed here is staff.
- **students** — `id, name, cls, section, roll, parent_name, parent_email, phone`.
- **fee_heads** — `id, name` (Tuition Fee, Transport Fee, etc.).
- **fee_structure** — `id, cls, term, head_id, amount`. What each class owes
  per term per fee head.
- **payments** — `id, student_id, term, head_id, amount, mode, receipt_no, paid_at`.
  `receipt_no` is generated automatically by a database trigger.

A student's due for a term/head = `fee_structure.amount` minus the sum of
their payments for that term/head. This calculation is done for you by the
`student_dues` Postgres view (also used to compute outstanding totals and
the class-wise breakdown on the Ledger page).

## Enabling real online payments later

1. The school registers with a payment gateway (Razorpay, Cashfree, etc.)
   under their own business name and bank account.
2. Add the gateway's SDK/checkout script and API keys as new environment
   variables.
3. Implement the real flow inside `initiateOnlinePayment()` in
   `lib/payments.js` — open the gateway's checkout, and on a verified
   successful payment, insert a row into `payments` with `mode = 'Online'`
   (ideally from a server-side webhook so the amount can't be tampered with
   client-side).

No other file needs to change — every "Pay Now" button already calls this
function.

## Out of scope

Real online payment processing (until a gateway is wired in per above),
SMS/WhatsApp notifications, multi-school support, and non-fee-related school
ERP features (attendance, exams, etc.) are intentionally not part of this
build.
