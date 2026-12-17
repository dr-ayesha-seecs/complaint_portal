# Bot handover: MNSUAM Students Complaints Portal

Updated 16 December 2026 (PKT), for the next AI assistant. You will not have the previous assistant's computer,
files, secrets or memory. **No passwords, tokens or secret values are written here.** The owner supplies any credential
you need, privately.

- Live: https://complaints.mnsuam.edu.pk
- Owner: Prof. Dr. Ayesha Hakim, Chairperson, Department of Artificial Intelligence and Data Science, MNSUAM.
- Website handover: \`docs/BOT-HANDOVER.md\` in \`dr-ayesha-seecs/mnsuam_website\` (branch \`vercel-test\`).

## Branches

- \`main\` holds only an initial commit. **The working branch is \`vercel-test\`**, which holds the real code.
- **Never merge to or push to \`main\`.** Open pull requests into \`vercel-test\` and merge only after the owner explicitly says OK.

## Stack and hosting

- Next.js app (standalone build), Node 20/22, database on **Turso** (libSQL over HTTPS).
- Runs as a cPanel "Setup Node.js App" (Passenger) on the **mnsuniet** cPanel account, in
  \`/home/mnsuniet/complaints_app\` (startup file \`server.js\`). The server is 162.213.251.53; SFTP port **21098**.
- **Deployed by upload, not by GitHub Actions.** Build with \`npm ci && npm test && ./scripts/package-cpanel.sh\`
  (gives \`deploy/complaints-app.tar.gz\`), upload over SFTP, and swap folders. The usual method is to upload to a staging
  folder, rename the live folder to a dated \`complaints_app.__prev_<change>_<date>\` copy (rollback), rename staging to
  \`complaints_app\`, then restart (touch \`tmp/restart.txt\`). Full steps: \`DEPLOY-CPANEL.md\`.
- Health check: https://complaints.mnsuam.edu.pk/api/health
- The deploy credentials and the private env values are held by the owner; ask her for access. Never print them.

## Environment variables (names only)

Required in production: \`NODE_ENV\`, \`TURSO_DATABASE_URL\`, \`TURSO_AUTH_TOKEN\`, \`SECRET_PEPPER\`
(**never change \`SECRET_PEPPER\` after go-live**; it invalidates students' tracking keys), \`NEXT_PUBLIC_APP_URL\`.
Mail: \`SMTP_HOST\`, \`SMTP_PORT\`, \`SMTP_SECURE\`, \`SMTP_USER\`, \`SMTP_PASSWORD\`, \`SMTP_FROM\`, \`SMTP_REPLY_TO\`
(or \`RESEND_API_KEY\`, \`RESEND_FROM\`).
Other: \`NEXT_PUBLIC_UNIVERSITY_SITE_URL\`, \`VC_NOTIFICATION_EMAIL\`, \`STUDENT_COUNCIL_EMAIL\`,
\`BOOTSTRAP_VC_EMAIL\`, \`BOOTSTRAP_VC_NAME\`, \`BOOTSTRAP_VC_PASSWORD\`, \`BOOTSTRAP_ADMIN_EMAIL\`, \`BOOTSTRAP_ADMIN_NAME\`,
\`BOOTSTRAP_ADMIN_PASSWORD\`, \`BOOTSTRAP_USERS_JSON\`, \`BOOTSTRAP_RESET_PASSWORDS\` (keep \`false\`),
\`HARASSMENT_FOCAL_NAME\`, \`HARASSMENT_FOCAL_EMAIL\`, \`HARASSMENT_COMMITTEE_EMAIL\`,
optional \`NEXT_PUBLIC_TURNSTILE_SITE_KEY\`, \`TURNSTILE_SECRET_KEY\`, \`ALLOW_LOCAL_DB\`, \`BCRYPT_COST\`.
See \`README.md\` and \`.env.example\`.

## Standing rules

1. **Back up the database before any data change** (export all tables to JSON and keep the file).
2. **Never delete real complaints.**
3. **Keep the audit logs.**
4. Do not touch the FIS, \`public_html\` or \`web-new\` while working on the portal.
5. Never show passwords or tokens in chat. Never send email or messages without the owner's approval.
6. Keep usage low and replies short.

## Accounts and roles

- The \`ayesha.hakim@\` account is **both the system administrator and the AI & DS Head of Department**
  (commit 0dbe28b, branch \`cursor/admin-aids-hod\`, included in PR #7).
- By design an \`admin\` manages accounts, contacts and the audit log and **does not see complaint contents**.

## Security probe, 14 December 2026

- An outside scan (19:44–19:58 PKT, many rotating proxy IPs) filed **29 fake "Test Student" complaints**
  and **3 feedback entries**. No login succeeded.
- On **16 December 2026**, after backups were taken, the 29 probe complaints, their attachments and events, and the
  3 feedback entries were deleted. Audit logs were kept. The remaining complaints are real ones.

## Pull requests

- **PR #7** (branch \`cursor/probe-ratelimit-filenames\`, base \`cursor/admin-aids-hod\`): tighter limits and filename checks.
  - Complaint and feedback submissions: **5 per IP per hour**.
  - Tracking lookup: **12 per 15 minutes**.
  - Withdraw/appeal: **6 per hour**.
  - Login: **10 per 15 minutes**.
  - Attachment file names containing \`/\`, \`\\\`, \`..\` or NUL are rejected.
  - **Deployed live, but NOT merged.** Merging needs the owner's OK.
  - Server rollback copy of the previous app: \`/home/mnsuniet/complaints_app.__prev_ratelimit_20261216\`.
  - Note from the PR: per-IP limits cannot stop a scanner that rotates through many IPs.
- PR #1 is old and open; leave it unless the owner says otherwise.

## Open question

Whether to add a **safe delete option** for complaints. The portal has no delete button in the UI. Any option must
**not expose complaint contents to the admin**. Ideas raised earlier (no decision yet): delete by tracking number
without showing contents, a Vice-Chancellor-only delete, or deletion on request by the maintainer. Wait for the owner's choice.
