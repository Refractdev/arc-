import assert from 'node:assert/strict';
import { exportArcBackup } from '../src/services/storage';

const stores: Record<string, unknown[]> = {
  library: [{ mediaId: 'tt1', mediaType: 'movie', title: 'Example', savedAt: 1000, favorite: true }],
  watchHistory: [{ mediaId: 'tt1', currentTime: 40, duration: 100 }],
  addons: [
    { transportUrl: 'https://torrentio.strem.fun/realdebrid=SECRET/manifest.json', enabled: true },
    { transportUrl: 'https://example.com/token=SECRET/manifest.json', enabled: true },
    { transportUrl: 'https://user:SECRET@example.com/manifest.json', enabled: true },
    { transportUrl: 'not-a-url', enabled: true },
    { transportUrl: 'https://example.com/public/manifest.json', enabled: false },
  ],
  settings: [{ key: 'app_settings', settings: { debridApiKey: 'SECRET', streamingServerUrl: 'https://user:SECRET@example.com', unknownSecret: 'SECRET', defaultQuality: '4K' } }],
};
const db = { transaction: () => ({ objectStore: (name: string) => ({ getAll() {
  const request: any = { result: stores[name] ?? [] };
  queueMicrotask(() => request.onsuccess?.()); return request;
} }) }) };
(globalThis as any).indexedDB = { open() {
  const request: any = { result: db }; queueMicrotask(() => request.onsuccess?.()); return request;
} };
let blob: Blob | undefined;
let clicked = false;
URL.createObjectURL = (value: Blob) => { blob = value; return 'blob:test'; };
URL.revokeObjectURL = () => {};
(globalThis as any).document = { createElement: () => ({ click: () => { clicked = true; } }) };
await exportArcBackup();
assert.ok(clicked && blob);
const text = await blob!.text();
assert.ok(!text.includes('SECRET'));
const result = JSON.parse(text);
assert.equal(result.format, 'arc-backup'); assert.equal(result.version, 1);
assert.equal(result.library[0].favorite, true);
assert.equal(result.history[0].currentTime, 40);
assert.equal(result.settings.defaultQuality, '4K');
assert.equal(result.addons.length, 2);
assert.equal(result.addons[1].enabled, false);
console.log('Backup export: data preserved; credentials excluded; invalid addon URLs skipped.');
