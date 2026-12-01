# cloud.digitnes.com

Secure digital learning platform. An administrator uploads a ZIP of learning materials; people receive a personal **QR code + password**, scan, unlock, and read every file directly in the browser (no download links).

**Stack:** Next.js 15 (App Router, TypeScript) · Tailwind CSS 4 · PostgreSQL 16 + Prisma · Argon2id · pdf.js · private server-side storage · Docker + Nginx.

```
QR code → password → course → folder → lesson → read
```

## Local development

Requirements: Node 22+, PostgreSQL 16 (or Docker).

```powershell
npm install
copy .env.example .env          # then edit DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD, APP_URL=http://localhost:3000
npx prisma migrate deploy       # creates all tables
npm run db:seed                 # creates the first Owner account
npm run dev                     # http://localhost:3000   (admin: /admin)
```

No PostgreSQL installed and no Docker? `node scripts/dev-db.mjs` starts a throw-away local PostgreSQL on port 5433 (uses the `embedded-postgres` dev dependency).

## Production

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) (Docker Compose + Nginx + HTTPS + backups).

## Documentation

| Guide | |
|---|---|
| [Deployment guide](docs/DEPLOYMENT.md) | Linux server, Docker, Nginx, SSL, backups, monitoring |
| [Administrator guide](docs/ADMIN_GUIDE.md) | Upload ZIPs, share QR + password, read the access log |
| [Student guide](docs/STUDENT_GUIDE.md) | How to open and read a course |
| [Security report](docs/SECURITY_REPORT.md) | Controls implemented, tests run, honest limitations |

## Project layout

```
prisma/             schema.prisma, migrations/, seed.ts
src/lib/            auth, security (argon2, rate limit), zip extraction, storage, activity log
src/app/api/        admin/*  (RBAC + CSRF)   access/*  (unlock)   learn/*  (authenticated file serving)
src/app/admin/      dashboard, courses, upload, users & access, access log, settings
src/app/a/[token]   QR landing + password screen
src/app/learn/      student dashboard + protected reader
deploy/nginx/       Nginx site + proxy snippet
```

## Database

PostgreSQL models: `Admin`, `AdminSession`, `Course`, `ZipUpload`, `CourseFile`, `AccessGrant` (one per person: QR token + password hash + expiry), `StudentSession`, `ReadingProgress`, `ActivityLog` (IP, city/country, device), `RateLimit`, `Setting`. Migration SQL: `prisma/migrations/`.
