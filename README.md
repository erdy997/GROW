# GROW RECORD

**Development & Intervention Monitoring System** for Let'z Play Therapy (LPT) and SUREABLE.

One place to record and monitor children's clinical intervention, IEPs, educational goals and developmental progress. Built as a small, fast MVP: React + Vite + Tailwind CSS on the front end, Supabase (PostgreSQL, Auth, Row Level Security) on the back end, jsPDF for reports.

> All data in this repository is **fictional demo data**. Never commit real patient data, passwords or service-role keys.

![Dashboard](docs/screenshots/01-dashboard.png)

> **Current access mode: OPEN SIGN-UP.** By the owner's choice (2026-11-30), anyone with the link can create an account on the sign-in page and immediately gets full (Super Admin) access. A login is still required; anonymous visitors see nothing. See [Open access mode](#open-access-mode) for how to switch back to role-based access before real patient data is entered.

---

## Contents

1. [Features](#features)
2. [Quick start (demo mode, no backend)](#quick-start-demo-mode)
3. [Supabase setup](#supabase-setup)
4. [Environment variables](#environment-variables)
5. [Deploy to GitHub Pages](#deploy-to-github-pages)
6. [Roles and access rules](#roles-and-access-rules)
7. [Database](#database)
8. [Testing](#testing)
9. [Security notes](#security-notes)
10. [Decisions made for the MVP](#decisions-made-for-the-mvp)
11. [Project structure](#project-structure)

---

## Features

| Module | What it does |
|---|---|
| **Dashboard** | Total children, active cases, goals requiring review (overdue or due within 14 days), draft SOAP notes, recent records. |
| **Child profile** | Auto-generated ID (`LPT-000001`, `SUR-000004`), name, DOB with automatic age, gender, parent/guardian, organisation, branch, primary programme, assigned staff, status. Extra services (multiple programmes/disciplines) on the same single profile. |
| **Assessment** | Date, domain, tool, optional score, strengths, needs, findings, recommendations. "Reassess" links a new assessment to the previous one and shows the reassessment history. |
| **Clinical SOAP** | Subjective, Objective, Assessment, Plan + session notes, date, therapist, programme. Reusable templates, "carry over from last session", save as draft, edit, then **finalise with confirmation** (locked afterwards). |
| **IEP** | Present Level of Performance, strengths, needs, long-term goals, teaching strategies, review date; short-term objectives with baseline/target/progress are linked goals. New IEPs are pre-filled from the latest finalised assessment. After finalising, only the progress summary can be updated, or the IEP closed. |
| **Goal tracking** | Long-term goals and short-term objectives, domain, baseline, target, review date, status. Measurement methods: **percentage**, **frequency**, **task steps**, **descriptive rating (1–5: Not yet → Mastered)**. Progress updates with evidence and notes; current value updated automatically. |
| **Progress monitoring** | Per-goal line charts against target, goal status summary, assessment comparison (score chart + side-by-side table), combined timeline. |
| **PDF reports** | A4 reports for an assessment, SOAP records (period), IEP and a **narrative progress report** (period, 3–5 pages, 8 sections written as connected paragraphs from recorded data only, with LPT clinical or SUREABLE developmental wording; see `src/lib/narrative.js`): organisation header, child details, reporting period, goals, progress, recommendations, therapist details, signature areas, page numbers, generation date, DRAFT watermark when drafts are included. Download or open for browser printing. |
| **Administration** | Users & roles, organisations, branches, programmes, SOAP templates. |
| **Audit log** | Every insert/update/delete on clinical and profile tables, written by database triggers. |

Fast workflow: search box at the top of every page → open child → **+ SOAP note** / **Update goal** / **+ Assessment** buttons on the profile header. Child and goal details are reused automatically (no re-typing).

| Child profile | Progress | Mobile |
|---|---|---|
| ![](docs/screenshots/02-profile.png) | ![](docs/screenshots/05-progress.png) | ![](docs/screenshots/08-mobile-profile.png) |

---

## Quick start (demo mode)

Requirements: Node.js 20+.

```bash
npm install
npm run dev
```

Open http://localhost:5173. Without Supabase settings the app starts in **DEMO MODE**:

- a yellow banner on every page says so;
- data is fictional and stored **only in this browser's localStorage**;
- you sign in as a demo Super Admin (no RLS in demo mode);
- Administration → "Reset demo data" restores the original records.

Demo mode exists only for trying the workflow. It is not a place to enter real information.

---

## Supabase setup

### Quick setup (one SQL file)

1. Supabase Dashboard → **SQL Editor** → New query.
2. Paste the whole of [`supabase/setup_all.sql`](supabase/setup_all.sql) and click **Run**. It creates all tables, security rules, open sign-up and fictional demo data. It is safe to run again: it first removes earlier GROW RECORD tables (deleting their records; sign-in accounts are kept). Regenerate it with `scripts/build_setup_sql.sh` after changing migrations.
3. Authentication → **URL Configuration**: set *Site URL* to your site, e.g. `https://erdy997.github.io/GROW/`, and add it to *Redirect URLs*.
4. Optional: Authentication → Providers → Email → turn off **Confirm email** if you want new accounts usable immediately without clicking an email link.
5. Open the site → **Create account** → sign in.

### Step-by-step setup (role-based)

1. Create a project at https://supabase.com (choose a region close to your users, e.g. Singapore).
2. **Run the migrations** – Dashboard → SQL Editor, run in order:
   1. `supabase/migrations/20261130000001_schema.sql`
   2. `supabase/migrations/20261130000002_rls.sql`
   3. `supabase/migrations/20261130000003_open_access.sql` (**skip this one** if you want role-based access instead of open sign-up)

   (or with the Supabase CLI: `supabase link --project-ref <ref>` then `supabase db push`)
3. **Optional demo data** – run `supabase/seed.sql` (fictional organisations, branches, programmes, templates, children and records). For a real deployment, run only the parts you need (organisations, branches, programmes, templates) and edit names/addresses.
4. **Create users** – Dashboard → Authentication → Users → *Add user* / *Invite user*. A profile row is created automatically with no organisation (the user sees "Account awaiting access").
5. **Create the first Super Admin** in the SQL editor:
   ```sql
   update public.profiles
     set role = 'super_admin', full_name = 'Your Name',
         organisation_id = (select id from organisations where code = 'LPT')
   where email = 'you@your-domain';
   ```
   After that, roles, organisations and branches are assigned in the app under **Administration → Users & roles**.
   For the demo accounts, edit the placeholder emails in `supabase/demo_users.sql` and run it.
6. **Auth settings** – Authentication → URL Configuration: set *Site URL* to your deployed URL (e.g. `https://<user>.github.io/grow-record/`) and add it to *Redirect URLs* (used by password reset). Consider disabling public sign-ups (Authentication → Providers → Email → *Allow new users to sign up*: off) so only invited staff can register.
7. Copy `.env.example` to `.env.local`, fill in the URL and **anon** key, then `npm run dev`.

---

## Environment variables

| Variable | Where to find it | Notes |
|---|---|---|
| `VITE_SUPABASE_URL` | Project Settings → API → Project URL | Public. |
| `VITE_SUPABASE_ANON_KEY` | Project Settings → API → `anon` `public` key | Public by design; safe only because RLS is enabled on every table. |
| `VITE_DEMO_MODE` | – | Optional. `true` forces demo mode. |

**Never** use the `service_role` key in this app, in `.env` files that are committed, or in GitHub variables. `.env` and `.env.*` (except `.env.example`) are git-ignored.

---

## Deploy to GitHub Pages

The workflow `.github/workflows/deploy-pages.yml` builds and deploys on every push to `main`.

1. Push this repository to GitHub.
2. Repository → Settings → Pages → *Source*: **GitHub Actions**.
3. Settings → Secrets and variables → Actions → **Variables** tab → add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
   (If they are missing, the site is built in demo mode, which is clearly labelled.)
4. Push to `main` (or run the workflow manually). The site appears at `https://<user>.github.io/<repo>/`.
5. Add that URL to Supabase Auth → URL Configuration (step 6 above).

**Custom domain (e.g. `grow.sureable.org`):** at your DNS provider add a `CNAME` record `grow` → `erdy997.github.io`; then repository Settings → Pages → *Custom domain* → `grow.sureable.org` → Save, and tick *Enforce HTTPS* once the certificate is issued. No code change is needed (the build uses relative paths). Update Supabase Auth *Site URL* / *Redirect URLs* to the new address.

The app uses hash routing (`/#/children/...`) and relative asset paths, so it works on any static host (GitHub Pages, Netlify, Vercel, Cloudflare Pages) without server rewrites. GitHub only holds code; all records stay in Supabase.

---

## Open access mode

Migration `20261130000003_open_access.sql` makes every new (and existing) account a Super Admin, so anyone who signs up sees and edits all records. To switch to role-based access:

1. In the SQL editor, restore the original sign-up function (copy `handle_new_user()` from `20261130000001_schema.sql` and run it). New accounts then wait for an admin to assign them.
2. Turn off public sign-ups (Authentication → Providers → Email → *Allow new users to sign up*), and invite staff instead.
3. In the app, Administration → Users & roles: give each person the right role, organisation and branch.

All the role rules below stay in the database and take effect again as soon as people have non-Super-Admin roles.

## Roles and access rules

Enforced in PostgreSQL with Row Level Security (`supabase/migrations/20261130000002_rls.sql`). The UI only hides buttons; it is never the security boundary.

| Role | Children & clinical records | Can register/edit child profiles | Admin |
|---|---|---|---|
| **Super Admin** | All organisations | Yes, any | Everything, incl. new organisations and Super Admins |
| **Organisation Admin** | All children of own organisation + explicitly granted children | Own organisation | Users, branches, programmes, templates, access grants for own organisation |
| **Supervisor** | All children of own organisation + granted children | No | Can read audit log of own organisation |
| **Branch Admin** | All children of own branch | Own branch | – |
| **Therapist / Teacher** | Children assigned to them (primary staff, or staff on an active service) | No | – |

- **One primary profile per child.** A child belongs to one organisation and branch. Additional programmes/disciplines are *services* on the same profile.
- **Cross-organisation access must be explicitly granted** by the owning organisation's admin (child profile → *Cross-organisation access* → *Grant*, with a reason and optional expiry). Admins/supervisors of the granted organisation can then see the child; its admin can add a service with its own staff. Staff from another organisation cannot be assigned without a grant (enforced by a trigger).
- **Drafts vs finalised.** Draft SOAP notes, assessments and IEPs can be edited or deleted by the author (or a non-therapist role with access). Finalising asks for confirmation, stamps who/when, and the database then rejects edits and deletes.
- **Privilege escalation guard.** A trigger stops users changing their own role/organisation; Org Admins cannot create Super Admins or move staff to other organisations.
- **Audit logs** are written by `security definer` triggers; nobody can insert, edit or delete them through the API.

---

## Database

Tables (UUID primary keys, foreign keys, `created_at`/`updated_at`, indexes on foreign keys and common filters):

`organisations`, `branches`, `programmes`, `profiles` (users), `children`, `child_services`, `child_access_grants`, `assessments`, `soap_templates`, `clinical_notes` (SOAP), `iep_plans`, `goals`, `goal_updates`, `audit_logs`.

Triggers: `updated_at`, child code generation (`<ORG CODE>-<6 digits>`), branch/organisation consistency, finalised-record lock, goal `current_value` sync, staff/organisation check, audit logging, profile creation on sign-up, profile privilege guard.

---

## Testing

- **Database / RLS**: `supabase/tests/run_rls_tests.sh` creates a throwaway database on a local PostgreSQL (with a small stand-in for Supabase's `auth` schema), runs the migrations and seed, and checks 16 access rules (role visibility, cross-org grants, finalised lock, escalation guard, anon access, audit).
  ```bash
  PGHOST=/tmp PGUSER=postgres ./supabase/tests/run_rls_tests.sh
  ```
- **Lint / build**: `npm run lint && npm run build`.
- The full UI workflow (search → profile → SOAP draft → finalise → goal update → new goal → reassessment → charts → all PDF reports → register child → admin → audit, plus a mobile viewport check) was exercised with Playwright in demo mode during development.

---

## Security notes

- Fictional data only in this repository. `.gitignore` also excludes PDFs and database dumps so exported reports are not committed by accident.
- Use environment variables for configuration; only the public anon key reaches the browser.
- RLS is enabled on every table; `anon` has no table privileges.
- **Backups**: Supabase Pro plans include daily backups (and optional point-in-time recovery). On the free plan, schedule your own encrypted backups, e.g. `pg_dump "$SUPABASE_DB_URL" -Fc -f grow-record-$(date +%F).dump`, stored outside GitHub with restricted access, and test restores.
- Enforce strong passwords and consider enabling MFA in Supabase Auth; disable public sign-ups.
- Downloaded PDFs contain personal data: store and share them securely.
- **Compliance**: this MVP has not been reviewed against the Malaysian Personal Data Protection Act 2010 (PDPA) or any healthcare data regulations. No compliance is claimed. A proper legal/privacy review (consent, retention, data residency, breach handling, access policies) is needed before real patient data is entered.

---

## Decisions made for the MVP

Details the brief left open, decided simply:

- **Hash routing + relative paths** so the build works on GitHub Pages without rewrite rules.
- **Child ID** = organisation code + global 6-digit sequence (`LPT-000001`); it never changes.
- **Gender** options: male / female. **Child status**: active / on hold / discharged.
- **Therapist access** is by assignment (primary staff or service staff), not by branch. Branch Admins see their whole branch; Supervisors their whole organisation.
- **Only admins register children** (Super, Org, Branch Admin). Therapists record clinical data.
- **Finalised records are immutable.** Corrections are made by adding a new note/assessment. IEPs may still receive a progress summary and be closed.
- **Short-term objectives are goals** (`goal_type = short_term`) linked to a long-term goal and/or an IEP, so baseline/target/progress tracking is shared by IEP and goal modules.
- **Descriptive ratings** use a fixed 1–5 scale (Not yet, Emerging, Developing, Consistent, Mastered) so they can be charted.
- **Evidence** is a text description; file uploads were left out of the MVP to avoid storing media.
- **New users** sign in only after being invited in Supabase; roles are assigned in the app. The app never handles the service-role key, so it cannot create auth users itself.
- **Demo mode** (no backend) was added so the app can be tried immediately; it is clearly labelled everywhere and never used when Supabase is configured.
- Out of scope as requested: scheduling, parent portal, AI, payroll, billing, CCTV.

---

## Project structure

```
src/
  App.jsx                 routes + auth gate
  context/AppContext.jsx  session, profile, reference data, role hints
  lib/api.js              data layer (Supabase or demo store)
  lib/demoStore.js        demo-mode localStorage store (labelled demo only)
  lib/demoSeed.js         fictional demo data
  lib/pdf.js              A4 PDF reports (jsPDF + autotable)
  lib/utils.js            labels, age, goal progress helpers
  components/             layout + small UI kit
  pages/                  dashboard, children, child form, child profile, goals review, admin, audit log
  features/               child profile tabs: overview, SOAP, goals, assessments, IEP, progress, reports
supabase/
  migrations/             schema + RLS (run in order)
  seed.sql                fictional demo data
  demo_users.sql          assigns demo roles by email
  tests/                  local RLS test script
.github/workflows/        GitHub Pages deployment
```
