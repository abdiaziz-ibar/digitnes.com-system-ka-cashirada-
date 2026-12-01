import fs from "node:fs";
const B = "http://localhost:3000";
const H = { Origin: B };
const results = [];
const check = (name, ok, extra = "") => { results.push(ok); console.log(`${ok ? "PASS" : "FAIL"}  ${name} ${extra}`); };
const jar = (res, store) => { for (const c of res.headers.getSetCookie?.() ?? []) { const [kv] = c.split(";"); const [k, v] = kv.split("="); store[k] = v; } };
const cookie = (s) => Object.entries(s).map(([k, v]) => `${k}=${v}`).join("; ");

const admin = {};
let r = await fetch(`${B}/api/admin/login`, { method: "POST", headers: { ...H, "Content-Type": "application/json" }, body: JSON.stringify({ email: "admin@digitnes.local", password: "wrong" }) });
check("admin wrong password rejected", r.status === 401);
r = await fetch(`${B}/api/admin/login`, { method: "POST", headers: { ...H, "Content-Type": "application/json" }, body: JSON.stringify({ email: "admin@digitnes.local", password: "DevPassword123" }) });
jar(r, admin);
check("admin login", r.status === 200 && admin.cdn_admin);
r = await fetch(`${B}/admin`, { headers: { Cookie: cookie(admin) } });
const html = await r.text();
const csrf = /csrf\\?":\\?"([A-Za-z0-9_-]+)/.exec(html)?.[1];
check("admin dashboard renders + csrf found", r.status === 200 && !!csrf, `csrf=${csrf?.slice(0, 4)}…`);
const A = { ...H, Cookie: cookie(admin), "x-csrf-token": csrf };

r = await fetch(`${B}/api/admin/courses`, { method: "POST", headers: { ...A, "Content-Type": "application/json" }, body: JSON.stringify({ title: "Test Course", description: "d", category: "Tech", subject: "x" }) });
const { id: courseId } = await r.json();
check("create course", r.status === 200 && courseId);
r = await fetch(`${B}/api/admin/courses`, { method: "POST", headers: { ...H, Cookie: cookie(admin), "Content-Type": "application/json" }, body: JSON.stringify({ title: "No csrf" }) });
check("CSRF token required", r.status === 403);
r = await fetch(`${B}/api/admin/courses`, { method: "POST", headers: { ...A, Origin: "https://evil.example", "Content-Type": "application/json" }, body: JSON.stringify({ title: "Evil" }) });
check("cross-origin blocked", r.status === 403);

const zip = fs.readFileSync(process.argv[2]);
r = await fetch(`${B}/api/admin/courses/${courseId}/upload?name=test.zip`, { method: "POST", headers: { ...A, "Content-Type": "application/zip" }, body: zip });
const up = await r.json();
check("zip upload accepted", r.status === 200 && up.uploadId, JSON.stringify(up));
let st;
for (let i = 0; i < 30; i++) { await new Promise((x) => setTimeout(x, 700)); st = await (await fetch(`${B}/api/admin/uploads/${up.uploadId}`, { headers: A })).json(); if (["READY", "FAILED"].includes(st.status)) break; }
check("zip extracted", st.status === "READY", JSON.stringify(st));
check("unsafe/fake files skipped (exe + fake pdf)", st.skipped === 2 && st.fileCount === 3, `files=${st.fileCount} skipped=${st.skipped}`);

r = await fetch(`${B}/api/admin/courses/${courseId}`, { method: "PATCH", headers: { ...A, "Content-Type": "application/json" }, body: JSON.stringify({ status: "PUBLISHED" }) });
check("publish", r.status === 200);

r = await fetch(`${B}/api/admin/upload`, { method: "POST", headers: A, body: "x" });
r = await fetch(`${B}/api/admin/courses/${courseId}/upload?name=bad.zip`, { method: "POST", headers: { ...A, "Content-Type": "application/zip" }, body: Buffer.from("this is not a zip at all") });
check("non-zip rejected", r.status === 400);

r = await fetch(`${B}/api/admin/grants`, { method: "POST", headers: { ...A, "Content-Type": "application/json" }, body: JSON.stringify({ courseId, holderName: "Ahmed Ali", contact: "a@b.c" }) });
const g = await r.json();
const token = g.url.split("/a/")[1];
check("grant created with generated password", r.status === 200 && g.password.length >= 10 && token.length >= 12, g.url);
r = await fetch(`${B}/api/admin/grants/${g.id}/qr`, { headers: A });
const svg = await r.text();
check("QR svg generated, no password inside", r.status === 200 && svg.includes("<svg") && !svg.includes(g.password));

// ---- student
r = await fetch(`${B}/a/${token}`);
check("gate page renders", r.status === 200 && (await r.text()).includes("Ahmed"));
r = await fetch(`${B}/a/bogustoken123`);
check("unknown token shows invalid", r.status === 200 && (await r.text()).includes("isn&#x27;t valid"));
const ST = {};
const unlock = (pw) => fetch(`${B}/api/access/${token}/unlock`, { method: "POST", headers: { ...H, "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) });
r = await unlock("nope"); const bad = await r.json();
check("wrong password -> 401 with attempts left", r.status === 401 && /attempts? left/.test(bad.error), bad.error);
r = await unlock(g.password); jar(r, ST);
const ok = await r.json();
check("correct password unlocks", r.status === 200 && ok.redirect === `/learn/${token}` && ST.cdn_s, JSON.stringify(ok));
const S = { Cookie: cookie(ST), ...H };

r = await fetch(`${B}/learn/${token}`, { headers: S, redirect: "manual" });
check("reader page loads with session", r.status === 200);
r = await fetch(`${B}/learn/${token}`, { redirect: "manual" });
check("reader without session redirects to gate", r.status >= 300 && r.status < 400, r.headers.get("location"));

// find file ids from the DB via admin course page
const detail = await (await fetch(`${B}/admin/courses/${courseId}`, { headers: { Cookie: cookie(admin) } })).text();
const ids = [...detail.matchAll(/\\?"id\\?":\\?"([a-z0-9]{25})\\?",\\?"path\\?":\\?"([^"\\]+)/g)].map((m) => ({ id: m[1], path: m[2] }));
console.log("files:", ids.map((x) => x.path).join(" | "));
const pdf = ids.find((x) => x.path.endsWith("lesson.pdf"));
const txt = ids.find((x) => x.path.endsWith("README.txt"));
check("folder structure preserved (Week 1/lesson.pdf)", pdf?.path === "Week 1/lesson.pdf");

r = await fetch(`${B}/api/learn/${token}/file/${pdf.id}`, { headers: S });
const buf = Buffer.from(await r.arrayBuffer());
check("pdf served inline with session", r.status === 200 && buf.slice(0, 5).toString() === "%PDF-" && r.headers.get("content-disposition") === "inline" && r.headers.get("cache-control").includes("no-store"));
r = await fetch(`${B}/api/learn/${token}/file/${pdf.id}`, { headers: { ...S, Range: "bytes=0-9" } });
check("range request works", r.status === 206 && (await r.arrayBuffer()).byteLength === 10);
r = await fetch(`${B}/api/learn/${token}/file/${pdf.id}`);
check("file without session -> 401", r.status === 401);
r = await fetch(`${B}/api/learn/${token}x/file/${pdf.id}`, { headers: S });
check("file with wrong token -> 401", r.status === 401);
r = await fetch(`${B}/api/admin/files/${pdf.id}`, { headers: S });
check("student cookie can't use admin file endpoint", r.status === 401);
r = await fetch(`${B}/api/learn/${token}/file/cl000000000000000000000000`, { headers: S });
check("unknown file id -> 404", r.status === 404);

r = await fetch(`${B}/api/learn/${token}/progress`, { method: "POST", headers: { ...S, "Content-Type": "application/json" }, body: JSON.stringify({ fileId: pdf.id, position: 0.95, page: 1 }) });
check("progress saved", r.status === 200);

// IDOR: second course + grant; first student can't read second course's file
r = await fetch(`${B}/api/admin/courses`, { method: "POST", headers: { ...A, "Content-Type": "application/json" }, body: JSON.stringify({ title: "Other" }) });
const c2 = (await r.json()).id;
await fetch(`${B}/api/admin/courses/${c2}/upload?name=t.zip`, { method: "POST", headers: { ...A, "Content-Type": "application/zip" }, body: zip });
await new Promise((x) => setTimeout(x, 3000));
const d2 = await (await fetch(`${B}/admin/courses/${c2}`, { headers: { Cookie: cookie(admin) } })).text();
const other = [...d2.matchAll(/\\?"id\\?":\\?"([a-z0-9]{25})\\?",\\?"path\\?":\\?"([^"\\]+)/g)].map((m) => m[1])[0];
r = await fetch(`${B}/api/learn/${token}/file/${other}`, { headers: S });
check("IDOR: other course's file -> 404", other && r.status === 404, `status=${r.status}`);

// revoke -> immediate cutoff
r = await fetch(`${B}/api/admin/grants/${g.id}`, { method: "PATCH", headers: { ...A, "Content-Type": "application/json" }, body: JSON.stringify({ revoke: true }) });
r = await fetch(`${B}/api/learn/${token}/file/${pdf.id}`, { headers: S });
check("revoked access cuts file access instantly", r.status === 403);
r = await fetch(`${B}/api/admin/grants/${g.id}`, { method: "PATCH", headers: { ...A, "Content-Type": "application/json" }, body: JSON.stringify({ revoke: false, enabled: true }) });

// brute force lockout (settings: 5 attempts)
let blocked = false; let last;
for (let i = 0; i < 9; i++) { r = await unlock("guess" + i); last = r.status; if (r.status === 429) { blocked = true; break; } }
check("brute force locked out (429)", blocked, `status=${last}`);
r = await unlock(g.password);
check("even correct password refused while locked", r.status === 429);

// admin brute force
let ablocked = false;
for (let i = 0; i < 12; i++) { r = await fetch(`${B}/api/admin/login`, { method: "POST", headers: { ...H, "Content-Type": "application/json" }, body: JSON.stringify({ email: "admin@digitnes.local", password: "bad" + i }) }); if (r.status === 429) { ablocked = true; break; } }
check("admin login rate-limited", ablocked);

r = await fetch(`${B}/admin/activity`, { headers: { Cookie: cookie(admin) } });
const act = await r.text();
check("access log page lists events + device", r.status === 200 && act.includes("Unlocked") && act.includes("Wrong password"));

const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
