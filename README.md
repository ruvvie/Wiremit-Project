# Wiremit Transfers

A small money-transfer service for the Wiremit Graduate Trainee (Engineering) practical.
Customers send a transfer from a simple web page. Staff sign in to a back office and process it.

## Where I focused, and why

**My focus is web.** I enjoy turning an API into something a real person can use without help, so I spent most of my time on the part people actually see and touch:

- **A clear, friendly transfer form.** Plain labels, a field-by-field error message next to the problem, a loading state, and a confirmation that tells the sender what happens next.
- **Layout that works on a phone.** Many senders will be on mobile, so the "How it works" panel sits above the form and stays compact on small screens.
- **A back office staff can use quickly.** Status tabs with counts, search by reference, name or phone, and one-click Complete / Fail / Cancel with a confirmation.
- **Accessible, readable pages.** Labels tied to inputs, error text linked to fields, keyboard-friendly controls, and good contrast.
- **A consistent look.** A green and gold palette with African-inspired patterns, a real photo, and a clear type hierarchy.

I still built the data and API layers underneath, so the pages sit on a real database and a validated API, not on mock data.

## What it does

**Customer page (`/`)**
- Enter the sender (name, phone, country), the receiver, an amount, a currency and an optional note.
- On success, the page shows a reference such as `WM-7KQ2M9XA`. The sender shares this with the receiver, who presents it when collecting the money.
- Customers cannot see anyone's transfers, including their own after leaving the confirmation.

**Back office (`/backoffice`)**
- Staff sign in with Supabase Auth. Being a Supabase user is not enough: the account must also be listed in the `staff` table.
- List and filter transfers, search, and move a pending transfer to **completed**, **failed** or **cancelled**.
- Only pending transfers can be processed. The database records who processed each one and when.

## Tech

| Part | Choice |
|---|---|
| Web app and API | SvelteKit 3 (Svelte 5) |
| Styling | Tailwind CSS 4 |
| Database and auth | Supabase (Postgres + Supabase Auth) |
| Hosting | Vercel |

## Run it locally

You need Node.js 22.17 or newer and a free [Supabase](https://supabase.com) project.

1. **Install dependencies**
   ```sh
   npm install
   ```
2. **Create the database.** In the Supabase dashboard open **SQL Editor** and run these files from `supabase/migrations/`, in order:
   1. `20261210120000_create_customers_and_transfers.sql`
   2. `20261210150000_add_staff_and_processing.sql`
   3. `20261210170000_grant_server_access.sql`

   Optional: run `supabase/seed.sql` for a few made-up customers and transfers.
3. **Create a staff user.** In Supabase go to **Authentication → Users → Add user** (tick "Auto confirm"), then run this in the SQL Editor with that user's email:
   ```sql
   insert into public.staff (user_id)
   select id from auth.users where email = 'staff@example.com';
   ```
4. **Set the environment variables.** Copy `.env.example` to `.env` and fill in the three values (Supabase dashboard → Project Settings → API):

   | Variable | What it is |
   |---|---|
   | `SUPABASE_URL` | The project URL, e.g. `https://abcdefghijklmnop.supabase.co` |
   | `SUPABASE_SECRET_KEY` | The secret key (`sb_secret_...`). Server only. |
   | `SUPABASE_PUBLISHABLE_KEY` | The publishable key (`sb_publishable_...`), used for staff sign-in |

   `.env` is git-ignored. Never commit real keys.
5. **Start the app**
   ```sh
   npm run dev
   ```
   Open http://localhost:5173. The back office is at http://localhost:5173/backoffice.

If a variable is missing or wrong, the app refuses to start and says which one (see `src/env.js`).

## API

| Method and path | Who | What it does |
|---|---|---|
| `POST /api/transfers` | Anyone | Create a transfer. Returns `201` with the transfer, or `422` with an error for each bad field. |
| `GET /api/transfers` | Staff | List the 200 newest transfers. |
| `GET /api/transfers/:id` | Staff | Get one transfer. |
| `PATCH /api/transfers/:id` | Staff | Body `{ "status": "completed" \| "failed" \| "cancelled" }`. Only works on a pending transfer; otherwise `409`. |

Staff routes return `401` without a staff sign-in.

**Validation** (checked on the server, so it cannot be skipped from the browser)
- Names: 2 to 80 characters. Phone: 7 to 15 digits, optional leading `+` (spaces and dashes are removed).
- Amount: greater than 0 and at most 10,000, rounded to 2 decimals. Currency: USD, GBP, ZAR, KES, NGN or GHS.
- Note: up to 140 characters. Sender and receiver must be different people.

## Database

- `customers`: anyone who sends or receives. Identified by a unique phone number.
- `transfers`: sender, receiver, `amount` and `fee` (exact `numeric(12,2)`, never floats), `total` (calculated by the database), currency, status, reference, and who processed it and when.
- `staff`: the accounts allowed into the back office.
- Constraints in the database back up the API rules: positive amounts, allowed currencies and statuses, sender is not receiver, and a transfer has `processed_at` only when it is no longer pending.

## Security

- **Row level security is on, with no policies.** The browser's public key cannot read or write any table. Only the server, using the secret key, can.
- **The secret key never reaches the browser.** It is only imported in server-only code, and SvelteKit blocks client imports of it.
- **Staff access is checked on every request** in `src/hooks.server.js`, by asking Supabase Auth to verify the session and then checking the `staff` table.
- **Two staff members cannot process the same transfer twice.** The update only matches rows that are still pending, so the second person gets a clear "already completed" message.

## Assumptions

The full brief was not available while I built this, so these are my own choices. Please tell me if any should change.

- Customers are identified by phone number. Sending again with the same number reuses that customer and keeps the latest name and country.
- The `fee` column exists and defaults to 0. No fee rules are applied yet.
- Currencies, the 10,000 maximum, and the status names (pending, completed, failed, cancelled) are my choices.
- There is no real payment or payout. "Completed" means staff have marked it so.
- Staff accounts are created by hand in Supabase. There is no public sign-up.

## Known limitations

- Saving the customers and then the transfer happens in separate steps, not one database transaction. If the transfer fails, the customer rows stay. A single database function would make it all-or-nothing.
- A customer cannot look up a transfer by its reference.
- There is no separate "collected" step: staff find a transfer by searching its reference in the back office, then mark it completed.

## Still to do

> **Update this section before submitting.** Delete anything you have finished.

- Automated tests for the API and validation.
- Docker setup (`Dockerfile` and `docker-compose.yml`) and a CI pipeline.
- The fee calculation fix from the brief.

## Credits

- Hero photo from [Pexels](https://www.pexels.com/photo/woman-smiling-while-holding-her-smartphone-and-credit-card-6969615/), used under the Pexels licence.
- Fonts: Rethink Sans, Playfair Display and Outfit from Google Fonts.
