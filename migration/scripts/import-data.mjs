/**
 * Loads a data export (JSON files, one per table) into a target Supabase project.
 *
 *   TARGET_URL=https://xxxx.supabase.co \
 *   TARGET_SERVICE_KEY=... \
 *   node migration/scripts/import-data.mjs ./path/to/export-dir
 *
 * Insert order respects foreign keys. Auth users must already exist in the
 * target project with the SAME ids, otherwise the FKs to auth.users fail.
 */
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

const URL_ = process.env.TARGET_URL;
const KEY = process.env.TARGET_SERVICE_KEY;
const dir = process.argv[2];

if (!URL_ || !KEY || !dir) {
  console.error('Usage: TARGET_URL=... TARGET_SERVICE_KEY=... node import-data.mjs <export-dir>');
  process.exit(1);
}

const ORDER = [
  'profiles',
  'products',
  'product_variants',
  'product_history',
  'transactions',
  'transaction_items',
  'expenses',
  'notes',
  'gcash_settings',
  'gcash_transactions',
];

const CHUNK = 500;

async function insert(table, rows) {
  for (let i = 0; i < rows.length; i += CHUNK) {
    const batch = rows.slice(i, i + CHUNK);
    const res = await fetch(`${URL_}/rest/v1/${table}`, {
      method: 'POST',
      headers: {
        apikey: KEY,
        Authorization: `Bearer ${KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal,resolution=merge-duplicates',
      },
      body: JSON.stringify(batch),
    });
    if (!res.ok) throw new Error(`${table}: ${res.status} ${await res.text()}`);
    process.stdout.write(`  ${table}: ${Math.min(i + CHUNK, rows.length)}/${rows.length}\r`);
  }
  console.log(`  ${table}: ${rows.length} rows imported`);
}

async function patch(table, filter, body) {
  const res = await fetch(`${URL_}/rest/v1/${table}?${filter}`, {
    method: 'PATCH',
    headers: {
      apikey: KEY,
      Authorization: `Bearer ${KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${table} patch: ${res.status} ${await res.text()}`);
}

const files = await readdir(dir);
const load = async (t) => {
  const f = files.find((x) => x === `${t}.json`);
  if (!f) return null;
  return JSON.parse(await readFile(path.join(dir, f), 'utf8'));
};

// gcash_settings rows are recomputed by the wallet-sync trigger while
// gcash_transactions are inserted, so we import settings first, let the
// trigger run, then restore the exported balances at the end.
const settings = (await load('gcash_settings')) || [];

for (const table of ORDER) {
  const rows = await load(table);
  if (!rows || rows.length === 0) {
    console.log(`  ${table}: skipped (no data)`);
    continue;
  }
  await insert(table, rows);
}

for (const s of settings) {
  await patch('gcash_settings', `user_id=eq.${s.user_id}`, { wallet_balance: s.wallet_balance });
}
if (settings.length) console.log('  gcash_settings: wallet balances restored to exported values');

console.log('Import complete.');
