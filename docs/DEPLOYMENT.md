# Deployment guide — cloud.digitnes.com

Target: a Linux server (Ubuntu 22.04/24.04) running Docker, with Nginx in front for HTTPS.

## 1. Prepare the server

```bash
sudo apt update && sudo apt install -y docker.io docker-compose-v2 nginx certbot python3-certbot-nginx git ufw
sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable
```

Point the DNS **A record** of `cloud.digitnes.com` at the server's public IP.

## 2. Get the code and configure

```bash
git clone <your-repo> /opt/digitnes && cd /opt/digitnes
cp .env.example .env
nano .env
```

Set at least: `POSTGRES_PASSWORD` (and the same value inside `DATABASE_URL`), `ADMIN_EMAIL`, `ADMIN_PASSWORD` (≥ 12 characters), `APP_URL=https://cloud.digitnes.com`.
Generate a strong password: `openssl rand -base64 24`.

## 3. Start

```bash
docker compose up -d --build
docker compose logs -f app        # wait for "Ready"
```

On first start the container applies all migrations and creates the Owner account from `ADMIN_EMAIL` / `ADMIN_PASSWORD`. **After the first login remove `ADMIN_PASSWORD` from `.env`.**

The app listens on `127.0.0.1:3000` only; PostgreSQL is not published at all.

## 4. Nginx + HTTPS

```bash
sudo cp deploy/nginx/digitnes-proxy.conf /etc/nginx/snippets/digitnes-proxy.conf
sudo cp deploy/nginx/cloud.digitnes.com.conf /etc/nginx/sites-available/cloud.digitnes.com.conf
# first time only: obtain a certificate (temporarily comment out the 443 block, or use):
sudo certbot certonly --nginx -d cloud.digitnes.com
sudo ln -s /etc/nginx/sites-available/cloud.digitnes.com.conf /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

Certbot installs an auto-renewal timer (`systemctl list-timers | grep certbot`).
The Nginx config sets `X-Forwarded-For` from the real client address (so clients cannot spoof their IP in the access log), rate-limits the sign-in endpoints, and allows ZIP uploads up to 2.1 GB. Keep `client_max_body_size` ≥ `MAX_ZIP_MB`.

## 5. Where files live

| Data | Location | Public? |
|---|---|---|
| Uploaded ZIPs and extracted files | Docker volume `storage` → `/data/storage` | **No** — only the app can read it; Nginx has no access |
| Database | Docker volume `pgdata` | No |
| Backups | `./backups/*.dump` | No |

File names on disk are random keys; folder names from the ZIP exist only in the database.

## 6. Backups

The `backup` service writes a compressed `pg_dump` every 24 h to `./backups` and keeps 14. Restore:

```bash
docker compose exec -T db pg_restore -U digitnes -d digitnes --clean --if-exists < backups/digitnes-YYYYMMDD-HHMMSS.dump
```

Back up the `storage` volume too (it holds the lesson files), e.g. nightly:

```bash
docker run --rm -v digitnes_storage:/data -v /var/backups:/out alpine tar czf /out/storage-$(date +%F).tgz -C /data .
```

Copy both off the server (S3, another machine).

## 7. Updating

```bash
git pull && docker compose up -d --build
```

Migrations run automatically on start.

## 8. Logging and monitoring

* Application logs: `docker compose logs -f app`; Nginx: `/var/log/nginx/`.
* Health endpoint: `GET /api/health` (used by the container healthcheck; also point an uptime monitor at it).
* Product-level audit trail: **Admin → Access log** (logins, unlocks, file opens, failed attempts, suspicious activity).

## 9. Optional features

| Feature | How |
|---|---|
| **City/country in the access log** | Download the free *GeoLite2-City.mmdb* from MaxMind, mount it into the container and set `GEOIP_DB=/data/GeoLite2-City.mmdb`. Behind Cloudflare the `CF-IPCountry` header is used automatically. The IP never leaves your server. |
| **Malware scan** | Install `clamav` in the image, run `freshclam`, set `CLAMSCAN_ENABLED=1`. ZIPs are scanned before extraction. |
| **PowerPoint / old .doc preview** | The Docker image includes LibreOffice, which converts PPT/PPTX/DOC to PDF at upload time. Without it those files are listed but show "preview isn't available". |

## 10. Hardening checklist

- [ ] `.env` is readable only by root (`chmod 600 .env`)
- [ ] SSH key login only; `ufw` enabled
- [ ] `ADMIN_PASSWORD` removed from `.env` after first login
- [ ] Backups copied off-server and a restore tested
- [ ] Unattended security upgrades: `sudo apt install unattended-upgrades`
