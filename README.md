# Mon Ami ERP

Dashboards, reporting and workflows for Mon Ami Real Estate that Yardi doesn't cover well:
portfolio dashboard, Leasing & Sales CRM, and Fund → Entity → Property financials.
Work orders and vendors are out of scope for this version. Collections is a placeholder
until the separate Collections app is brought in.

Plain HTML and JavaScript, no build step. Open `index.html` through any static web host
(GitHub Pages works).

## Modes

- **Browser-only** (default, `config.js` empty): data is saved in the browser you use.
  Good for trying the app. Pick who you are in the header.
- **Shared** (`config.js` filled in): data lives in Supabase, everyone signs in with
  their work email, and activity shows up for everyone live.

## Set up the shared database (Supabase)

1. In Supabase, create a project (or open the existing one).
2. SQL Editor → New query → paste `supabase/schema.sql` → Run.
3. Authentication → URL Configuration → add the app's address (for example
   `https://raysciuckas-bit.github.io/monami/`) to **Site URL** and **Redirect URLs**.
4. Project Settings → API → copy the **Project URL** and the **anon public** key into
   `config.js`. The anon key is meant to be public; row-level security in the schema
   controls access.
5. Open the app and sign in. The first person to sign in becomes the first Admin and
   adds everyone else on **Mon Ami Users** (name, email, role).

Permissions: every Mon Ami user can view everything and log leasing and sales activity
(including assigning reps and brokers, uploading collateral and adding tenants).
Knowledge Center: View reads; Edit also writes, uploads and sets up menus; only Admins delete.
Only Admins can upload data files and edit funds, entities, users, financials and AR.

## Loading data (Admin → Data Uploads)

Upload in this order. Re-uploading a newer file updates matching records.

1. Mon Ami Users
2. **Fund Master List** (`Funds` tab + one tab per fund with `LLC | Property`): creates
   funds, entities and properties. An LLC listed under two funds shows in both.
3. Properties: the Yardi commercial property list (`Property | City | State | Zip Code | ... | Total Area`)
   is recognized as is, or use the Properties template (code, address, type, area,
   asset/property manager, values, broker)
4. Units, then Tenants (from the Yardi rent roll)
5. Collections AR: Yardi aging report (all collector tabs at once)
6. Property financials: the monthly Yardi financial package per property (Balance Sheet, Income
   Statement and Trailing 12 tabs), one file or a .zip. Each statement can also be loaded on its own.
   Adding a month never removes older months.
7. Trial balances: Yardi **Trial Balance** per property or ownership entity per month
   (the month-end close workbook works as is; the `Trial Balance` tab is read)

Each database also has a CSV template on the Data Uploads page.

## How the data connects

- Fund → Entity (LLC) → Property → Unit. An entity can belong to several funds and can
  sit under a parent entity. Selecting one or more funds rolls up every entity and
  property beneath them.
- Tenants and AR link to properties by Yardi property code (`p0000439`) and to each
  other by tenant code (`t0000793`).
- Financials: accounts 1xxx–3xxx form the balance sheet, 4xxx income, 5xxx–6xxx
  operating expenses, 7xxx+ interest and other. Fund and entity
  Financials add up the statements of the properties under them (each property counted once, in full).
  Trial balances loaded for an entity itself show separately under Entity Ledger. Distribution waterfall (pref and promote) comes later.

## Files

- `index.html`, `config.js`, `css/app.css`, `assets/logo.png`
- `js/db.js` data layer (browser or Supabase), relationships, metrics, financial math
- `js/importers.js` CSV/Excel and Yardi format importers
- `js/ui.js` shell, navigation, tables, popups (single click = preview, double click = full view)
- `js/statements.js` Balance Sheet, Income Statement and Trailing 12 in a property's Financials tab, stored in
  their own tables (`supabase/property_statements.sql`; run it once after `schema.sql`)
- `js/financials.js` Funds, Entities, Properties, Tenants
- `js/leasing.js` Leasing & Sales pipelines
- `js/dashboard.js` landing dashboard
- `js/admin.js` Data Uploads, Users, Collections placeholder
- `js/knowledge-editor.js` step numbering and table editing in the Knowledge Center edit screen
- `js/knowledge-import.js` reads uploaded Word (.docx) and PDF files into the edit screen
- `js/knowledge.js` Knowledge Center: processes and SOPs, its tiered menus in the sidebar, with attachments in the `collateral`
  storage bucket. Drafts are hidden in the app from anyone without Edit access, but the database
  lets any Mon Ami user read them, so don't put confidential text in a draft
- `supabase/schema.sql` shared database setup
