# Parts Inventory

A multi-user stock system for an automotive parts business that buys in **boxes** and sells by the **box or the piece**.
It covers 2-wheeler parts, 4-wheeler parts and 2-wheeler maintenance products.

Built with Next.js (web app, works on phones and computers) and Supabase (database, logins and security).

---

## What it does

| Area | What staff can do |
| --- | --- |
| **Stock** | See every product as *sealed boxes + loose pieces*, search by code, name, vehicle or barcode, see each product's full history |
| **Sales** | Sell by box or by piece on one bill. If loose pieces run out, the system opens a sealed box by itself and records it |
| **Purchases** | Enter supplier invoices (boxes and loose pieces, price per box). The same invoice can't be entered twice |
| **Open boxes** | Open sealed boxes for the counter, with a record of who did it |
| **Returns** | Customer returns (good items go back to stock, damaged ones are recorded only) and returns to suppliers |
| **Damage & corrections** | Staff report damage or stock-count differences. Owner/manager approve before stock changes |
| **Products** | Product master with box size, prices, minimum stock, vehicle compatibility, barcode. Bulk import from CSV |
| **Customers / Suppliers** | Lists with phone, GSTIN, address |
| **Reports** | Daily sales, sales by product, sales by employee, low stock with suggested order, stock value. All export to CSV |
| **Activity log** | Every action with name and time. Nobody can edit or delete it |
| **Users** | The owner creates a login for each employee and picks their role |

### Rules the database enforces (not just the screens)

- **Stock can never go below zero.** A sale, return or reversal that would do that is refused with a clear message.
- **Two people selling the last items at the same moment can't oversell.** Sales lock the products they touch, so they go through one at a time.
- **Nothing is deleted.** Every stock change is a permanent row in a ledger. Mistakes are fixed by a *reversal* (owner/manager, with a reason) or an *adjustment* (approved). Both are logged.
- **Pieces per box is fixed** once a product has been bought or sold, so old box counts never change meaning.
- **Each role sees only what it needs.** For example, sales staff can't see purchase prices or supplier invoices.

### Roles

| Role | Can do |
| --- | --- |
| Owner | Everything, including creating and blocking employee logins |
| Manager | Everything except logins. Approves damage/corrections and reverses entries |
| Purchase staff | Purchases, returns to suppliers, suppliers, purchase prices |
| Sales staff | Sales, customer returns, customers, opening boxes |
| Inventory staff | Opening boxes, reporting damage and count corrections (need approval) |

Everyone can see stock levels. Only the owner can manage logins.

### How box and piece stock works

Each product has a fixed number of pieces per box (say 10). Stock is kept as sealed boxes plus loose pieces, for example 8 boxes + 7 pcs = 87 pcs.

- **Box sale of 2:** 8 + 7 becomes 6 + 7.
- **Piece sale of 3:** loose pieces go down: 6 + 4.
- **Piece sale of 12 with only 4 loose:** the system opens 1 box (5 + 14), then sells 12, leaving 5 + 2. The box opening is recorded against that sale.

---

## Setting it up

You (or a developer) need about an hour. Nothing has to be installed on your computer for steps 1–4.

### 1. Create the database (Supabase)

1. Sign up at [supabase.com](https://supabase.com) and create a **new project**. Pick the **Mumbai (ap-south-1)** region for speed in India. Save the database password somewhere safe.
2. Open **SQL Editor → New query**, paste the whole file `supabase/migrations/20261214000000_inventory.sql`, and click **Run**. It should finish with "Success".
3. Open **Authentication → Sign In / Providers** (called *Auth settings* in some versions) and **turn off "Allow new users to sign up"**. Logins are created only by the owner from inside the app.
4. Open **Authentication → Users → Add user → Create new user**. Enter **your own** email and a strong password, and tick **Auto confirm user**.
   **The first account created becomes the Owner.**
5. Open **Project Settings → API** (or **API Keys**) and copy:
   - the **Project URL**
   - the **anon / publishable** key
   - the **service_role / secret** key. Keep this one private: it can do anything in your database.

### 2. Put the code on GitHub

Create a private repository on [github.com](https://github.com) and upload this folder (everything except `node_modules` and `.next`).

### 3. Publish the app (Vercel)

1. Sign up at [vercel.com](https://vercel.com) with your GitHub account and **import** the repository.
2. Under **Environment Variables**, add the three values from step 1.5:

   | Name | Value |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon / publishable key |
   | `SUPABASE_SERVICE_ROLE_KEY` | service_role / secret key |

3. Click **Deploy**. After a couple of minutes you get a web address like `your-shop.vercel.app`. You can add your own domain later in Vercel.

### 4. First day in the app

1. Open the web address and sign in with the owner account from step 1.4.
2. **Products → Import CSV → Download template.** Fill in one row per product, including what is on the shelf today (`opening_boxes`, `opening_loose_pcs`), then import it. Category is `2W`, `4W` or `MT`.
3. Add your **Suppliers** and regular **Customers** (garages, dealers).
4. **Users → Add an employee login** for each person, with the right role. Give each person their own login, so the activity log shows who did what.
5. Staff open the same web address on their phone or the shop computer. On a phone they can use **Add to Home Screen** so it opens like an app.

### If adding users doesn't work

| What you see | Cause | Fix |
| --- | --- | --- |
| You sign in and get **"No access yet"** | Your own login was created *before* the database file was run, so no Owner profile exists | Open `supabase/fixes/make_me_owner.sql`, put your email in it, and run it in the SQL Editor |
| **"The server is missing SUPABASE_SERVICE_ROLE_KEY"** on the Users page | The secret key isn't in Vercel, or was added after deploying | Vercel → Settings → Environment Variables: add it, then **Deployments → ⋯ → Redeploy** |
| **"Invalid API key"** / **"User not allowed"** | The anon key was pasted where the secret key belongs, or the other way round | Copy both keys again from Supabase → Project Settings → API, then redeploy |
| **"Database error creating new user"** in Supabase | The database file didn't run completely | Run it in a **new** Supabase project, or send the error to your developer |
| An employee's login shows **Blocked** in the list | The account was created in the Supabase dashboard instead of the app | Pick the role, tick **Can sign in**, click **Save**. Best to create staff only from the app's Users page |

### Costs (check current prices before you sign up)

Both Supabase and Vercel have free tiers, but as far as I know they have limits that matter for a business:

- Supabase may pause free projects after a period of no activity, and daily backups are part of the paid plans.
- Vercel's free Hobby plan is meant for non-commercial use, so a business would normally use the Pro plan.

Check both companies' pricing pages for the current terms. The paid plans are the safer choice for live shop data.

---

## Daily use

| When | Who | Where |
| --- | --- | --- |
| Goods arrive | Purchase staff | **Purchases → New purchase**, with the supplier's invoice number |
| Customer buys | Sales staff | **Sales → New sale**: choose Box or Piece on each line, and enter the bill number from your accounting software |
| Box opened for the counter | Sales/inventory | **Open boxes** (not needed for sales: piece sales open boxes automatically) |
| Customer brings something back | Sales staff | **Returns → New return** (or **Customer return** on the sale itself) |
| Something is broken or the count is wrong | Inventory staff | **Damage & corrections**. The owner/manager approves it |
| Wrong entry made | Owner/manager | Open the entry and click **Reverse**, with a reason |
| End of day | Owner/manager | **Dashboard** and **Reports**; reorder from **Reports → Low stock** |

**Barcode scanners:** any USB or Bluetooth scanner that acts as a keyboard works. Click the product search box and scan: the product is picked automatically if its barcode or code matches.

### Working with your accounting software

This app manages **stock**, and your accounting software stays in charge of **GST invoices, payments and tax**. They are linked by the **bill number**: staff type the accounting invoice number on each sale (each number can be used only once), and the supplier invoice number on each purchase. To compare the two, export **Reports → Daily sales** or **Sales by product** to CSV.

The app doesn't connect to any accounting software automatically. A developer could add that later if your software has an import or an API.

---

## For developers

```bash
cp .env.example .env.local   # fill in the three values
npm install
npm run dev                  # http://localhost:3000
npm run build                # production build with type checking
```

### Project layout

```
supabase/migrations/   database schema, security rules and business functions (one SQL file)
supabase/tests/        database tests (run against a local PostgreSQL)
app/login/             sign-in page
app/(app)/             all signed-in pages (dashboard, stock, sales, purchases, …)
components/            shared UI: layout, product search, reverse button, CSV export
lib/                   Supabase clients, permissions, formatting
public/                product import template
```

### How it is built

- **All stock changes go through database functions** (`post_sale`, `post_purchase`, `open_box`, `post_return`, `request_adjustment`, `decide_adjustment`, `reverse_document`, `create_product`, `update_product`, `import_products`, `set_user_access`). Each one checks the caller's role, validates the input, writes ledger rows and logs the action in a single transaction.
- `stock_movements` is the ledger. A trigger keeps `product_stock` (sealed boxes, loose pieces) in step with it and refuses any change that would go negative. Update and delete on the ledger and the activity log are blocked by triggers.
- Row level security controls what each role can read. Signed-in users can't write directly to any table except customers and suppliers (with role checks).
- New accounts: the first one becomes the owner. Accounts the owner creates in the app carry the role in `app_metadata`, which only the server can set. Anyone else who manages to sign up gets an inactive profile with no access.
- `lib/permissions.ts` copies the database's role rules, only to decide which menus and buttons to show. The database is the real guard.

### Database tests

`supabase/tests/run.sh` runs 65 checks against a local PostgreSQL 15+ database. They cover box and piece sales, automatic box opening, overselling, duplicate invoices and bills, returns, damage approval, reversals, permissions for every role, blocked users, import, reports, and that the ledger always matches stock.

```bash
PGHOST=localhost PGUSER=postgres ./supabase/tests/run.sh
```

### Ideas for later

Barcode label printing, purchase orders sent to suppliers, multiple godowns/branches, customer credit tracking, WhatsApp low-stock alerts, and an import/export link with your accounting software.
