# Wiremit Transfers

The first version of Wiremit's transfers service, for the Graduate Trainee (Engineering) practical.
Customers send US dollars to recipients they have saved. Wiremit charges **3% of the amount, minimum USD 2.00**, and the customer pays the amount plus the fee. Amounts are **USD 10 to USD 1,000**.

It is one SvelteKit app that contains the API, a web page for sending money, and a back office for staff.

## Where I focused, and why

**My focus is web.** I enjoy turning an API into something a real person can use without help, so I spent most of my time on the part people actually see and touch:

- **A clear transfer form.** Choose the sender, pick a saved recipient (or add one on the spot), and see the **fee and total update as you type**, before you send. Plain labels, a message next to each problem field, a loading state, and a confirmation that says what happens next.
- **View and cancel transfers.** Below the form, the sender's transfers are listed newest first, with status filters and a Cancel button on pending ones. It uses the same public API (`GET /customers/{id}/transfers`, `PATCH /transfers/{id}/cancel`), so a "not pending any more" `409` is shown as a plain message.
- **The page and the API share one fee function** (`src/lib/fee.js`), so the amount a customer sees is always the amount the server charges.
- **Layout that works on a phone.** The "How it works" panel sits above the form and stays compact on small screens.
- **A back office staff can use quickly.** Status tabs with counts, search by reference, name or phone, and one-click Mark paid / Fail / Cancel with a confirmation.
- **Accessible pages.** Labels tied to inputs, error text linked to fields, keyboard-friendly recipient choice, good contrast, and smooth scrolling that is switched off for people who ask for less motion.

I still did every task in the brief, so the pages sit on a real database and a tested API, not on mock data.

## Start it (one command)

You need [Docker](https://docs.docker.com/get-docker/) with Compose.

```sh
docker compose up --build
```

Then open **http://localhost:3000**. Check the API with `curl http://localhost:3000/health`.

This starts PostgreSQL and the app together. The database is created from `db/schema.sql` and filled from `db/sample_data.sql` the first time it starts. To wipe it and start again: `docker compose down -v`.

Settings are environment variables. The defaults work as they are; to change them copy `.env.example` to `.env`. No real passwords are committed.

### Without Docker

You need Node.js 22.17 or newer and a PostgreSQL database.

```sh
npm install
cp .env.example .env        # set DATABASE_URL (see below)
psql "$DATABASE_URL" -f db/schema.sql -f db/sample_data.sql
npm run dev                 # http://localhost:5173
```

**Using Supabase as the database:** run `db/schema.sql` and then `db/sample_data.sql` in the SQL Editor. If you ran an earlier version of the schema, run `db/reset.sql` first. Then in **Connect**, copy the **Transaction pooler** connection string into `DATABASE_URL` (fill in your database password) and set `DATABASE_SSL=true`. Use the pooler, not the "Direct connection": hosts such as Vercel cannot reach the direct one.

## Run the tests

The tests call the real API handlers against a real PostgreSQL database. They use `TEST_DATABASE_URL` and never touch `DATABASE_URL`, so they cannot write to a real database by accident.

```sh
docker compose up -d db     # a database with the schema and sample data
npm install
npm test                    # fee unit tests + API tests
npm run test:unit           # only the fee unit tests (no database needed)
```

GitHub Actions (`.github/workflows/ci.yml`) runs the same tests on every push, against a temporary PostgreSQL, and also builds the Docker image.

## The tasks

| Task | Where |
|---|---|
| 1. Database | `db/schema.sql`, `db/sample_data.sql` (4 customers, 6 recipients, 12 transfers), `db/queries.sql` |
| 2. Fee fix | `src/lib/fee.js`, tests in `src/lib/fee.test.js` |
| 3. API | `src/routes/` (see below), tests in `tests/api.test.js` |
| 4. Run anywhere | `Dockerfile`, `docker-compose.yml`, `.env.example`, `.github/workflows/ci.yml` |

### Task 1: the database

Three tables: `customers`, `recipients` (each belongs to one customer) and `transfers`. Status is one of `PENDING`, `PAID`, `FAILED`, `CANCELLED`.

The rules are enforced by the database itself, not only by the API:
- Money is `numeric(12,2)`, never a float. `total = amount + fee` is a constraint.
- `amount` must be between 10 and 1,000, and `fee` at least 2.
- A transfer can only go to a recipient **that belongs to the same customer**. This is a composite foreign key `(customer_id, recipient_id)`, so even a bug in the API cannot create a transfer to someone else's recipient.
- A customer with transfers cannot be deleted. `processed_at` is set exactly when a transfer leaves `PENDING`.

`db/queries.sql` has the three requested queries: (a) PENDING transfers older than 1 hour, (b) total amount and fees per customer this month, highest first, (c) customers who have never sent a transfer.

### Task 2: the fee

The colleague's function had three bugs:
1. `amount * 0.3` charged 30%. It should be `0.03` (3%).
2. `fee == 2` compares and throws the result away, so the minimum fee was never applied. It needs `=`.
3. `round(fee)` rounds to whole dollars. A fee is rounded to the **cent**.

The new version works in whole cents (integers), so floating-point error cannot change a result, and it rounds half up: 3% of 150.50 is 4.515, which becomes 4.52. All five cases from the brief pass (10 → 2.00, 50 → 2.00, 66.67 → 2.00, 100 → 3.00, 1000 → 30.00), plus rounding, the minimum fee, string input and invalid input.

### Task 3: the API

| Endpoint | What it does |
|---|---|
| `GET /health` | `{"status":"ok"}`, or `503` if the database cannot be reached. |
| `POST /transfers` | Body `{ customerId, recipientId, amount }`. Checks the customer exists, the recipient belongs to that customer, and the amount is 10 to 1,000. Works out the fee and total, saves as `PENDING`, returns `201`. Invalid input gets `400` with a clear message. |
| `GET /transfers/{id}` | One transfer, or `404`. |
| `PATCH /transfers/{id}/cancel` | Cancels a `PENDING` transfer. `409` if it is not `PENDING`, `404` if it does not exist. |
| `GET /customers/{id}/transfers` | A customer's transfers, newest first. Optional `?status=` filter (`400` for an unknown status, `404` for an unknown customer). |

Extra endpoints the web page needs: `GET /customers`, `GET /customers/{id}/recipients`, `POST /customers/{id}/recipients`, and the staff-only `GET /backoffice/api/transfers` and `PATCH /backoffice/api/transfers/{id}`.

Try it with the sample data:

```sh
# Create a transfer: 100 USD gives a fee of 3.00 and a total of 103.00
curl -X POST http://localhost:3000/transfers -H 'content-type: application/json' \
  -d '{"customerId":"11111111-1111-4111-8111-111111111111","recipientId":"aaaaaaa1-aaaa-4aaa-8aaa-aaaaaaaaaaa1","amount":100}'

# An invalid one: below the minimum gives 400
curl -i -X POST http://localhost:3000/transfers -H 'content-type: application/json' \
  -d '{"customerId":"11111111-1111-4111-8111-111111111111","recipientId":"aaaaaaa1-aaaa-4aaa-8aaa-aaaaaaaaaaa1","amount":5}'

# Cancel it (use the id from the first call)
curl -X PATCH http://localhost:3000/transfers/<id>/cancel

# Amara's PENDING transfers, newest first
curl "http://localhost:3000/customers/11111111-1111-4111-8111-111111111111/transfers?status=PENDING"
```

Run the three report queries:

```sh
docker compose exec db psql -U wiremit -d wiremit -f /db/queries.sql   # with Docker
psql "$DATABASE_URL" -f db/queries.sql                                 # without Docker
```

### Demo walkthrough

1. `docker compose up --build`, then open http://localhost:3000.
2. **Create a transfer:** choose *Amara Okafor*, pick *Tendai Moyo*, type `100`. The fee shows $3.00 and the total $103.00 before sending. Send, and note the reference.
3. **An invalid one:** type `5`. The page explains the limit and does not send. The same rule in the API: the second `curl` above returns `400`.
4. **Cancel one:** in *Your transfers* below the form, press Cancel on the new transfer. It turns `CANCELLED`. Cancelling it again through the API returns `409`.
5. **The queries:** run the command above. (a) shows 3 old pending transfers, (b) the totals per customer this month, (c) Chipo Ncube.

### The back office (optional, needs Supabase Auth)

`/backoffice` is for staff to mark `PENDING` transfers `PAID`, `FAILED` or `CANCELLED`. Staff sign in with Supabase Auth, and the account must also be listed in the `staff` table. It is only switched on when `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` are set; without them everything else still works.

1. In Supabase, **Authentication → Users → Add user** (tick "Auto confirm").
2. Add them as staff: `insert into staff (user_id) select id from auth.users where email = 'staff@example.com';`
3. Set the two variables in `.env`.

Only one of two staff members can process the same transfer: the update only matches rows that are still `PENDING`, so the second gets a clear "already paid" message.

## Assumptions

The brief left some things open. These are my choices; tell me if any should change.

- **Money is USD only**, so there is no currency column.
- **Fee rounding:** 3% of the amount, rounded half up to the cent, then at least 2.00. The brief's cases agree with this (66.67 × 3% = 2.0001, so 2.00).
- **IDs are UUIDs**, not counting numbers, so one customer's records cannot be guessed by adding 1.
- **A customer or recipient that does not exist in `POST /transfers` is a `400`** (it is invalid input in the body), not a `404`.
- **Query (b)** counts `PENDING` and `PAID` transfers. `FAILED` and `CANCELLED` ones are left out, because the customer is not charged for them. "This month" is the current calendar month in the database's time zone.
- **Query (c)** counts a transfer of any status as having been sent.
- **Phone numbers** are stored without spaces or dashes, with 7 to 15 digits and an optional leading `+`.
- **Sample data dates are relative to `now()`**, so the queries always have something to show.
- There is **no real payment**. `PAID` means staff have marked it paid.
- Each transfer gets a short **reference** such as `WM-7KQ2M9XA`, which the sender shares with the recipient to collect the money.

## Known gaps

- **The API has no sign-in.** The brief defines none. In real use every endpoint under `/customers` and `/transfers` would need to identify the caller. For the same reason `GET /customers` lists customer names publicly: the web page needs a "who is sending" list, and there is no customer login yet. Only the back office is protected.
- Because the public API is unauthenticated, SvelteKit's built-in CSRF check is relaxed (`csrf.trustedOrigins` in `vite.config.js`), or a plain `curl -X PATCH` would be refused. The back office, which has a login cookie, has its own strict `Origin` check in `src/hooks.server.js`.
- Saving a transfer does a few reads and then one insert, not one transaction. The database constraints catch anything that slips between them.
- **The recipient is not notified.** No email or SMS is sent. The sender shares the reference with the recipient themselves (the confirmation page says so).
- Lists are not paged (the back office shows the 200 newest transfers).
- To connect to Supabase the app does not verify the server's certificate (`rejectUnauthorized: false`), because Supabase's certificate is not in Node's trusted list. Pinning Supabase's CA would be better.
- The "simultaneous cancel" test is only a meaningful race on a real PostgreSQL (CI and Docker). The cancel itself is one atomic `UPDATE ... WHERE status = 'PENDING'`, so only one request can win.

## What I would do next

1. Add customer sign-in, and make every API call act on behalf of the signed-in customer, instead of choosing a sender from a list.
2. Wrap creating a transfer in one database transaction, and add paging to the lists.
3. Add a "collected" step so staff can look a transfer up by its reference when the recipient arrives.
4. Notify the recipient automatically by SMS or email when a transfer is created (with the reference and how to collect the money), and again when it is marked `PAID`.
5. Add browser tests for the web page.

## Credits

- Hero photo from [Pexels](https://www.pexels.com/photo/woman-smiling-while-holding-her-smartphone-and-credit-card-6969615/), used under the Pexels licence.
- Fonts: Rethink Sans, Playfair Display and Outfit from Google Fonts.
