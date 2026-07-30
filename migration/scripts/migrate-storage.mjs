/**
 * Copies every file from the source project's `product-images` bucket into the
 * target project's bucket, then rewrites products.image_url to the new host.
 *
 *   SOURCE_URL=... SOURCE_SERVICE_KEY=... \
 *   TARGET_URL=... TARGET_SERVICE_KEY=... \
 *   node migration/scripts/migrate-storage.mjs
 */
const S_URL = process.env.SOURCE_URL, S_KEY = process.env.SOURCE_SERVICE_KEY;
const T_URL = process.env.TARGET_URL, T_KEY = process.env.TARGET_SERVICE_KEY;
const BUCKET = 'product-images';

if (!S_URL || !S_KEY || !T_URL || !T_KEY) {
  console.error('Set SOURCE_URL, SOURCE_SERVICE_KEY, TARGET_URL, TARGET_SERVICE_KEY');
  process.exit(1);
}

const h = (k) => ({ apikey: k, Authorization: `Bearer ${k}` });

async function listAll(prefix = '') {
  const out = [];
  let offset = 0;
  for (;;) {
    const res = await fetch(`${S_URL}/storage/v1/object/list/${BUCKET}`, {
      method: 'POST',
      headers: { ...h(S_KEY), 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefix, limit: 100, offset, sortBy: { column: 'name', order: 'asc' } }),
    });
    if (!res.ok) throw new Error(`list: ${res.status} ${await res.text()}`);
    const page = await res.json();
    if (page.length === 0) break;
    for (const item of page) {
      const full = prefix ? `${prefix}/${item.name}` : item.name;
      if (item.id === null) out.push(...(await listAll(full)));
      else out.push(full);
    }
    if (page.length < 100) break;
    offset += 100;
  }
  return out;
}

const files = await listAll();
console.log(`Found ${files.length} files`);

let copied = 0;
for (const key of files) {
  const src = await fetch(`${S_URL}/storage/v1/object/${BUCKET}/${key}`, { headers: h(S_KEY) });
  if (!src.ok) { console.warn(`skip ${key}: ${src.status}`); continue; }
  const body = Buffer.from(await src.arrayBuffer());
  const put = await fetch(`${T_URL}/storage/v1/object/${BUCKET}/${key}`, {
    method: 'POST',
    headers: { ...h(T_KEY), 'Content-Type': src.headers.get('content-type') || 'application/octet-stream', 'x-upsert': 'true' },
    body,
  });
  if (!put.ok) { console.warn(`upload failed ${key}: ${put.status} ${await put.text()}`); continue; }
  copied++;
  process.stdout.write(`  ${copied}/${files.length}\r`);
}
console.log(`\nCopied ${copied} files`);

// Rewrite image URLs to the new project host
const sourceHost = new URL(S_URL).origin;
const targetHost = new URL(T_URL).origin;

const res = await fetch(`${T_URL}/rest/v1/products?select=id,image_url&image_url=not.is.null`, { headers: h(T_KEY) });
const rows = await res.json();
let updated = 0;
for (const r of rows) {
  if (!r.image_url?.startsWith(sourceHost)) continue;
  const next = r.image_url.replace(sourceHost, targetHost);
  const p = await fetch(`${T_URL}/rest/v1/products?id=eq.${r.id}`, {
    method: 'PATCH',
    headers: { ...h(T_KEY), 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({ image_url: next }),
  });
  if (p.ok) updated++;
}
console.log(`Rewrote ${updated} product image URLs`);
