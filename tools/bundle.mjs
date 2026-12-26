// Ver- und entschlüsselt data/cockpit.enc.json. Schlüssel nur über HYROX_KEY, nie ins Repo.
//   node tools/bundle.mjs pack <ordner>     page.html + <dataset>.json → data/cockpit.enc.json
//   node tools/bundle.mjs unpack <ordner>   umgekehrt (Ordner außerhalb des Repos wählen)
import { createHash, createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join, basename } from 'node:path';
const OUT = new URL('../data/cockpit.enc.json', import.meta.url);
const [, , cmd, dir] = process.argv;
const k = (process.env.HYROX_KEY || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
if (k.length < 25 || !dir) throw new Error('HYROX_KEY (25 Zeichen) und Ordner nötig');
const key = createHash('sha256').update(k).digest();
if (cmd === 'pack') {
  const data = {};
  for (const f of readdirSync(dir)) if (f.endsWith('.json')) data[basename(f, '.json')] = JSON.parse(readFileSync(join(dir, f), 'utf8'));
  for (const n of ['sessions', 'plan', 'weeks', 'milestones', 'phases', 'forecast', 'lifts', 'ergs', 'race_split']) if (!data[n]?.length) throw new Error('fehlt: ' + n);
  const page = readFileSync(join(dir, 'page.html'), 'utf8');
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([c.update(JSON.stringify({ updated: new Date().toISOString(), page, data }), 'utf8'), c.final(), c.getAuthTag()]);
  writeFileSync(OUT, JSON.stringify({ v: 1, alg: 'AES-256-GCM', iv: iv.toString('base64'), data: enc.toString('base64') }) + '\n');
} else if (cmd === 'unpack') {
  const e = JSON.parse(readFileSync(OUT, 'utf8')), b = Buffer.from(e.data, 'base64');
  const d = createDecipheriv('aes-256-gcm', key, Buffer.from(e.iv, 'base64')); d.setAuthTag(b.subarray(-16));
  const o = JSON.parse(Buffer.concat([d.update(b.subarray(0, -16)), d.final()]).toString('utf8'));
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'page.html'), o.page);
  for (const [n, r] of Object.entries(o.data)) writeFileSync(join(dir, n + '.json'), JSON.stringify(r));
} else throw new Error('pack oder unpack');
