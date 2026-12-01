# Security report

Scope: the application in this repository, tested on a local production build (`next build` + `next start`) against PostgreSQL 16. Not tested: the Docker image build, Nginx, TLS, ClamAV, LibreOffice conversion, the MaxMind lookup (no Docker daemon or those packages were available on the development machine). Test these on the real server before launch.

## Controls implemented

| Area | Control |
|---|---|
| Passwords | Argon2id for admins and course passwords; no plaintext stored. Generated course passwords shown once. |
| Admin auth | Random 256-bit session token, only its SHA-256 stored; `HttpOnly`, `SameSite=Lax`, `Secure` in production; expiry 8 h (configurable); changing password signs out other devices. |
| RBAC | Owner / Administrator / Content manager / Viewer enforced in every admin API route. |
| CSRF | Same-origin check + per-session CSRF header on every state-changing admin request. |
| Brute force | PostgreSQL-backed rate limits: admin login per IP and per email; course unlock per (link + IP) and per IP, with lockout; constant-time dummy hash for unknown accounts/links. Nginx adds a second layer. |
| QR codes | Encode only a random 96-bit link token; never the password. Regenerating the QR invalidates the old link and signs the person out. |
| Student sessions | Random token in an `HttpOnly` cookie, hashed in the DB, expiring after 12 h; the grant (enabled / not revoked / not expired / course published) is re-checked on **every** file request. |
| File access | Files are only returned by `/api/learn/[token]/file/[id]`; the file must belong to the course of the caller's grant (no IDOR). No download links, no filesystem paths in any response, storage keys are random, `Cache-Control: no-store`, `nosniff`, sandboxing CSP on served files. ZIPs are never served. |
| ZIP processing | Streamed to private disk with size cap; signature check; entry-count limit; per-file and total extracted size limits; compression-ratio (zip-bomb) check; rejection of `..`, absolute, drive-letter, null-byte, symlink and encrypted entries; files saved under random names (no path traversal possible by construction); extension allow-list **and** magic-byte check; junk (`__MACOSX`, `.DS_Store`) dropped; optional ClamAV scan. |
| Documents | PDF via pdf.js canvas (no browser PDF toolbar), DOCX converted to sandboxed HTML (scripts disabled), PPTX via PDF conversion, images and text served inline. |
| Deterrents | Right-click/copy/drag blocked, text selection disabled, Ctrl+S/P/U blocked, print stylesheet blanks the page, per-student watermark (name + session), attempts logged as *Suspicious*, request-rate anomaly detection. |
| Headers | CSP, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP/CORP, HSTS (production). |
| Audit | `ActivityLog` records logins, failed logins, unlocks, failed/blocked attempts, file opens, uploads/rejections, grant changes, settings changes, with IP, city/country, device. |
| Input validation | Zod schemas on every endpoint; Prisma parameterised queries (no SQL string building except fixed analytics query). |
| Backups | Daily `pg_dump` container with 14-day retention (see deployment guide). |

## Tests run (all passed)

`tests/e2e.mjs` — 33 checks against the running app:
admin login (wrong/right), CSRF token required, cross-origin blocked, ZIP upload → extract, folder structure preserved, `.exe` and a fake PDF (wrong magic bytes) skipped, non-ZIP rejected, grant creation, QR contains no password, gate page, unknown link, wrong-password counter, unlock, reader without session redirects, PDF served inline with `no-store`, HTTP Range, no session → 401, wrong link token → 401, student cookie on admin endpoint → 401, unknown file → 404, **IDOR across courses → 404**, **revocation cuts access immediately**, **brute-force lockout (429) even for the correct password**, admin login rate limit, access log shows events.

`tests/zipsec.mjs` — crafted malicious ZIPs: `../../evil.pdf`, `/etc/x.pdf`, `..\..\x.pdf`, symlink entry, 30 MB zero-filled zip bomb → all rejected; a normal nested ZIP with `__MACOSX` junk → accepted.

Run them with the app running: `node tests/e2e.mjs tests/sample.zip` and `node tests/zipsec.mjs` (they use the development admin from `.env`).

## Known limitations (be honest with your users)

* **Nothing displayed in a browser can be made impossible to copy.** Screenshots, phone photos, screen recording and browser extensions bypass every deterrent here. The watermark and logging make leaks traceable; they don't prevent them.
* Location is approximate and needs GeoLite2 or Cloudflare. Mobile carriers often resolve to another city.
* A person who knows both the QR link and password can share them; the access log shows unusual locations/devices so you can revoke.
* The in-app limiter is per IP; behind a proxy `TRUST_PROXY=1` must be set only when Nginx overwrites `X-Forwarded-For` (the provided config does).
* No two-factor authentication for administrators yet (recommended next step).
* PPT/PPTX/DOC previews need LibreOffice (included in the Docker image).
* Dependency audit (`npm audit`) and an external penetration test have not been performed.
