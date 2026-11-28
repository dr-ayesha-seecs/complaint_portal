# Deploying the complaints portal on Namecheap cPanel (complaints.mnsuam.edu.pk)

Target: cPanel account **mnsuniet** (server premium272-2.web-hosting.com, 162.213.251.53),
"Setup Node.js App" (Phusion Passenger). Database stays on Turso (`complaint-portal`).
Never commit secrets. The filled-in values live only in the operator's private env file.

## 1. Build the bundle (on any Linux x64 machine with Node 20+)

```bash
npm ci
npm test
./scripts/package-cpanel.sh          # -> deploy/complaints-app.tar.gz
```

The bundle is Next.js `output: "standalone"`: `server.js`, `.next/`, `public/`, a trimmed
`node_modules/` and `smtp-check.cjs`. Turso is reached over HTTPS with the pure-JavaScript
`@libsql/client/http` client, so no native module has to load on the shared server.
`NEXT_PUBLIC_APP_URL` (default https://complaints.mnsuam.edu.pk) and
`NEXT_PUBLIC_UNIVERSITY_SITE_URL` (default https://mnsuam.edu.pk) are compiled in at build time.

## 2. cPanel steps (manual, in the mnsuniet cPanel)

1. **Domains → Subdomains / Domains**: create `complaints.mnsuam.edu.pk`. DNS already points
   `complaints.mnsuam.edu.pk` A → 162.213.251.53 (name-services.com), so no DNS change is needed.
   Give it its own document root (for example `~/complaints.mnsuam.edu.pk`), **not** public_html.
2. **SSL/TLS Status**: the server already presents the `*.mnsuam.edu.pk` wildcard certificate
   (SSL.com, valid to 22 Mar 2027). Confirm it covers the new subdomain, or run AutoSSL.
3. **File Manager / SFTP (port 21098)**: upload `complaints-app.tar.gz` to the home directory and
   extract so that `~/complaints_app/server.js` exists. This folder is outside any public directory.
4. **Setup Node.js App → Create application**
   - Node.js version: **20.x** (22.x also fine; must be ≥ 20)
   - Application mode: **Production**
   - Application root: `complaints_app`
   - Application URL: `complaints.mnsuam.edu.pk` (path empty)
   - Application startup file: `server.js`
   - Do **not** run "NPM Install": dependencies are already bundled. (If cPanel insists on a
     package.json install, it is harmless.)
5. **Environment variables** (same screen). Names only; values are in the private env file:

   | Name | Notes |
   |---|---|
   | `NODE_ENV` | `production` |
   | `TURSO_DATABASE_URL` | `libsql://complaint-portal-ayeshahakim.aws-ap-south-1.turso.io` |
   | `TURSO_AUTH_TOKEN` | secret, database-scoped token for `complaint-portal` |
   | `SECRET_PEPPER` | secret, 64 hex chars. Never change after go-live (it invalidates tracking keys) |
   | `NEXT_PUBLIC_APP_URL` | `https://complaints.mnsuam.edu.pk` |
   | `NEXT_PUBLIC_UNIVERSITY_SITE_URL` | `https://mnsuam.edu.pk` |
   | `VC_NOTIFICATION_EMAIL` | `vc@mnsuam.edu.pk` |
   | `BOOTSTRAP_VC_EMAIL` / `BOOTSTRAP_VC_NAME` / `BOOTSTRAP_VC_PASSWORD` | VC account already exists in production; only used if missing |
   | `BOOTSTRAP_USERS_JSON` | secret; creates `student.council@mnsuam.edu.pk` (role `student_council`) if missing |
   | `BOOTSTRAP_RESET_PASSWORDS` | `false` |
   | `HARASSMENT_FOCAL_NAME` / `HARASSMENT_FOCAL_EMAIL` / `HARASSMENT_COMMITTEE_EMAIL` | Ms. Somiya Ambreen / somiya.ambreen@mnsuam.edu.pk (both addresses) |
   | `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` | `smtp.gmail.com` / `465` / `true` (mnsuam.edu.pk mail is Google Workspace) |
   | `SMTP_USER` | `complaints@mnsuam.edu.pk` |
   | `SMTP_PASSWORD` | secret. Google normally requires a 16-character **App Password** (2-Step Verification on) |
   | `SMTP_FROM` | `MNSUAM Complaints Portal <complaints@mnsuam.edu.pk>` |
   | `SMTP_REPLY_TO` | `ayesha.hakim@mnsuam.edu.pk,registrar@mnsuam.edu.pk` (comma-separated; replies to portal mail) |
   | `NEXT_PUBLIC_TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | optional spam check |

6. Start / Restart the app. Open https://complaints.mnsuam.edu.pk/api/health → `{"ok":true,"mail":"smtp"}`.
7. **SMTP check** (cPanel → Terminal, after `source` of the app's virtualenv command shown at the top
   of the Node.js App page, `cd ~/complaints_app`):
   - `node smtp-check.cjs` logs in only and sends nothing.
   - `node smtp-check.cjs --send` sends one test message to complaints@mnsuam.edu.pk itself.
   If Google answers 534/535, create an App Password for complaints@ and put it in `SMTP_PASSWORD`.
   If the connection times out, the host blocks outbound SMTP: ask Namecheap support to allow
   smtp.gmail.com:465/587, or use port 587 with `SMTP_SECURE=false`.

To update later: rebuild, upload, extract over `~/complaints_app`, then Restart (or touch `tmp/restart.txt`).

## 3. What happens on first boot

`ensureDatabase()` is idempotent and runs on each cold start:
- applies pending migrations (`003_filed_by_user`, `004_council_name_consent` are already applied to `complaint-portal`; `005_feedback` is new and adds only the `feedback` and `feedback_replies` tables, see section 6);
- `syncOrganisation()` adds new departments and offices (including Public Relations, Graduate
  Studies, BIAEC, External Linkages and Planning & Development);
- `syncContacts()` fills placeholder dean, chairperson, office and harassment-focal addresses from
  `src/data/contacts.ts` (source: `data/directory.csv`). It never overwrites an address an
  administrator already edited in Dashboard → Contacts;
- creates bootstrap accounts that do not exist yet (Student Council).

## 4. Routing summary

- Department complaint → chairperson (unless the head is involved) + dean + the official faculty
  dean mailbox (dean.faes@, dean.fvas@, dean.ffhs@, dean.fssh@) as a copy.
- No confirmed head (placeholder) → the dean receives it even when only the head was due.
- University Administration offices → the office Director or Principal Officer mailbox
  listed on https://mnsuam.edu.pk/offices/ (and the linked office page), with the Registrar
  (registrar@mnsuam.edu.pk) copied as the "dean" of University Administration, and as the
  fallback where no mailbox is published (Admissions, Students Affairs, Hall Warden,
  Transport, Disability coordination, External Linkages, Planning & Development).
- Escalation to level 2 or "head is involved" → Vice Chancellor (vc@mnsuam.edu.pk).
- Bullying, discrimination, harassment → harassment focal person (Ms. Somiya Ambreen) and committee address.

## 5. Who sees what (policy confirmed by the VC, Nov 2026: complaints are not anonymous)

| Role | Ordinary complaints | Bullying / discrimination / harassment | Complainant name and contacts | Can act |
|---|---|---|---|---|
| Vice Chancellor | all | all | yes | read, notes, assign to an officer (no status changes) |
| Harassment focal person (Ms. Somiya Ambreen) / committee account | none | all | yes | full handling |
| Dean | own faculty | none | yes | full handling |
| Chairperson (HoD) / office head | own department or office | none | yes | full handling |
| Complaints staff | own department / faculty, or all if central | none | yes | full handling |
| Student Council | all, university-wide | none | yes | file for students, internal notes; no status, response, escalation or assignment |
| System administrator | none | none | no | accounts and contacts only |

Extra: anyone the VC assigns to a single file can open that file. Harassment-type complaints filed by
the Student Council send the secret key only to the student's email.

## 6. Feedback (suggestions, appreciation, course and facilities feedback)

Feedback is separate from complaints: public form at `/feedback`, reference numbers `FB-<year>-XXXXXXXX`,
checked at `/feedback/track` with the reference and a secret key. Name, programme, semester, email and
mobile are required (not anonymous). Types: Suggestion, Appreciation, Course or teaching feedback,
Facilities or services feedback, General.

- **Email:** the head of the department or office plus `student.council@mnsuam.edu.pk` (override with
  `STUDENT_COUNCIL_EMAIL`). No escalation, no deadline, no Registrar, Dean or VC copy. Only while a department
  or office has no confirmed head address does it fall back to the dean (the Registrar for offices). The sender
  gets a receipt with the key, and an email when a head replies. Same From, Reply-To and system-generated footer.
- **Dashboards:** a separate **Feedback** tab. Heads (dean, chairperson, complaints staff) see their own unit and
  can acknowledge and reply (a reply also acknowledges and is shown to the sender). The Student Council and the
  Vice Chancellor see all feedback, read-only. System administrators and the harassment committee account see none.
- **Database:** migration `005_feedback` creates `feedback` and `feedback_replies` (plus indexes), using
  `CREATE ... IF NOT EXISTS` only. It is applied automatically on the first cold start of the new build. To create
  the tables before deploying, run it on its own (idempotent, dry run by default):

  ```
  TURSO_DATABASE_URL=libsql://... TURSO_AUTH_TOKEN=... npx tsx scripts/migrate-feedback.ts          # preview
  TURSO_DATABASE_URL=libsql://... TURSO_AUTH_TOKEN=... npx tsx scripts/migrate-feedback.ts --apply  # create
  ```
