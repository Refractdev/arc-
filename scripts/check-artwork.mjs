import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = process.cwd();
const source = await readFile(resolve(root, 'src/data/universes.ts'), 'utf8');
const entries = [...source.matchAll(/makeUniverseItem\(\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]+)['"]\s*,\s*['"](movie|series|anime)['"]/g)]
  .map(([, id, title, type]) => ({ id, title, type }));

async function responds(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch(url, { signal: controller.signal, headers: { Range: 'bytes=0-0' } });
    return response.ok && (response.headers.get('content-type') || '').startsWith('image/');
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

let next = 0;
const missing = [];
await Promise.all(Array.from({ length: 8 }, async () => {
  while (next < entries.length) {
    const entry = entries[next++];
    const urls = [
      `https://images.metahub.space/poster/small/${encodeURIComponent(entry.id)}/img`,
      `https://images.metahub.space/poster/medium/${encodeURIComponent(entry.id)}/img`,
    ];
    let found = false;
    for (const url of urls) {
      if (await responds(url)) { found = true; break; }
    }
    if (!found) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      try {
        const type = entry.type === 'anime' ? 'series' : entry.type;
        const response = await fetch(`https://v3-cinemeta.strem.io/meta/${type}/${encodeURIComponent(entry.id)}.json`, { signal: controller.signal });
        const payload = response.ok ? await response.json() : null;
        found = Boolean(payload?.meta?.poster);
      } catch {
        found = false;
      } finally { clearTimeout(timer); }
    }
    if (!found) missing.push(entry);
  }
}));

const report = [
  '# Missing universe artwork',
  '',
  `Checked ${entries.length} universe entries against the existing Metahub and Cinemeta sources on ${new Date().toISOString()}.`,
  '',
  ...(missing.length
    ? missing.map(({ title, id }) => `- ${title} (${id})`)
    : ['All listed universe entries resolved to artwork.']),
  '',
];
await writeFile(resolve(root, 'docs/missing-artwork.md'), `${report.join('\n')}\n`, 'utf8');
console.log(`Checked ${entries.length} entries; ${missing.length} unresolved. Wrote docs/missing-artwork.md.`);
if (missing.length > 0) process.exitCode = 1;
