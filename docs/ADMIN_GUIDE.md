# Administrator guide

Sign in at `https://cloud.digitnes.com/admin`.

## Roles

| Role | Can |
|---|---|
| Owner | Everything, including adding administrators |
| Administrator | Courses, access, settings, deleting |
| Content manager | Upload ZIPs, edit courses, share/revoke access |
| Viewer | Read-only |

## Publish a course from a ZIP

1. **Upload ZIP** → drag your ZIP into the box. Folders inside the ZIP become the folder tree students see.
2. Fill in title, description, category and subject.
3. Tick **Publish after upload** (or publish later from the course page).
4. The server checks the ZIP (valid format, size, zip-bomb ratio, unsafe paths), extracts it privately and lists the supported files: PDF, PPTX/PPT, DOCX/DOC, TXT/MD, JPG/PNG/WEBP/GIF. Other files are skipped and counted in the upload history.

To change materials later open the course → **Files and ZIPs**: delete single files, add another ZIP, or tick **Replace existing materials**.

## Send a course to a person

1. **Users & access → Share access** (or the *People with access* tab of a course).
2. Choose the course, enter the person's name (and optionally email/phone), leave the password blank to generate one, optionally set an expiry date.
3. A **QR code, link and password** appear. Send them with the WhatsApp / Email buttons or copy the message.
   *The password is shown only once* — it is stored hashed. Use **Reset password** to issue a new one.

Each person has their own QR + password, so you always know who opened what.

### Managing a person

Click the `…` button on a row: edit name/contact, change the expiry date, **pause/resume**, **revoke**, **reset password**, **new QR code**, or delete. Changes take effect on the very next request — a revoked person is cut off immediately.

## Dashboard

Courses, ZIP files, people with access, QR unlocks, 14-day activity chart, storage use, recent courses and activity. A yellow banner appears when there were security alerts in the last 24 h.

## Access log

**Admin → Access log** shows, for every student event: when, who, which course/file, **approximate location (city, country)**, device/browser and IP. Filters: Unlocked, File opened, Wrong password, Suspicious, per course. Highlighted rows are alerts (too many wrong passwords, unusually many file requests, attempts to print/save/copy).

> Location comes from the IP address and is approximate (often the mobile carrier's city). It needs the GeoLite2 database or Cloudflare (see the deployment guide).

## Settings

* **Password** — change your own password (other devices are signed out).
* **Administrators** — Owner can add, change role, disable.
* **Storage** — usage, limits (set in `.env`), capacity warning.
* **Security** — watermark, right-click blocking, wrong-attempt limit and lock time.
