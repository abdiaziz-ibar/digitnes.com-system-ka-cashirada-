import zlib from "node:zlib";
const B = "http://localhost:3000", H = { Origin: B };
function zip(entries) {
  const parts = [], cds = []; let off = 0;
  for (const e of entries) {
    const name = Buffer.from(e.name), raw = e.data, comp = e.deflate ? zlib.deflateRawSync(raw) : raw, crc = zlib.crc32(raw);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(e.deflate ? 8 : 0, 8);
    lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(name.length, 26);
    parts.push(lh, name, comp);
    const cd = Buffer.alloc(46); cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(20, 4); cd.writeUInt16LE(20, 6); cd.writeUInt16LE(e.deflate ? 8 : 0, 10);
    cd.writeUInt32LE(crc, 16); cd.writeUInt32LE(comp.length, 20); cd.writeUInt32LE(raw.length, 24); cd.writeUInt16LE(name.length, 28);
    cd.writeUInt32LE((e.attr ?? 0) >>> 0, 38); cd.writeUInt32LE(off, 42); cds.push(cd, name);
    off += 30 + name.length + comp.length;
  }
  const cdBuf = Buffer.concat(cds), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(cdBuf.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cdBuf, end]);
}
const jar = {}; let r = await fetch(`${B}/api/admin/login`, { method: "POST", headers: { ...H, "Content-Type": "application/json" }, body: JSON.stringify({ email: "admin@digitnes.local", password: "DevPassword123" }) });
for (const c of r.headers.getSetCookie()) { const [k, v] = c.split(";")[0].split("="); jar[k] = v; }
const ck = Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ");
const html = await (await fetch(`${B}/admin`, { headers: { Cookie: ck } })).text();
const csrf = /csrf\\?":\\?"([A-Za-z0-9_-]+)/.exec(html)[1];
const A = { ...H, Cookie: ck, "x-csrf-token": csrf };
const course = (await (await fetch(`${B}/api/admin/courses`, { method: "POST", headers: { ...A, "Content-Type": "application/json" }, body: JSON.stringify({ title: "Sec test" }) })).json()).id;
const pdf = Buffer.from("%PDF-1.4\n%%EOF");
async function run(label, buf, expectFail) {
  const up = await (await fetch(`${B}/api/admin/courses/${course}/upload?name=x.zip`, { method: "POST", headers: { ...A, "Content-Type": "application/zip" }, body: buf })).json();
  let st; for (let i = 0; i < 40; i++) { await new Promise((x) => setTimeout(x, 500)); st = await (await fetch(`${B}/api/admin/uploads/${up.uploadId}`, { headers: A })).json(); if (["READY", "FAILED"].includes(st.status)) break; }
  const ok = expectFail ? st.status === "FAILED" : st.status === "READY";
  console.log(`${ok ? "PASS" : "FAIL"}  ${label} -> ${st.status} ${st.error ?? ""}`);
}
await run("path traversal ../../evil.pdf rejected", zip([{ name: "ok.pdf", data: pdf }, { name: "../../evil.pdf", data: pdf }]), true);
await run("absolute path /etc/x.pdf rejected", zip([{ name: "/etc/x.pdf", data: pdf }]), true);
await run("windows traversal ..\\..\\x.pdf rejected", zip([{ name: "..\\..\\x.pdf", data: pdf }]), true);
await run("symlink entry rejected", zip([{ name: "link.txt", data: Buffer.from("/etc/passwd"), attr: (0xa1ff << 16) }]), true);
await run("zip bomb (ratio) rejected", zip([{ name: "bomb.txt", data: Buffer.alloc(30 * 1024 * 1024), deflate: true }]), true);
await run("normal nested zip accepted", zip([{ name: "a/b/c.pdf", data: pdf }, { name: "__MACOSX/._x.pdf", data: pdf }]), false);
