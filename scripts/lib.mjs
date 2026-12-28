import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
export const root = new URL('..', import.meta.url);
export const read = async (p, fallback) => existsSync(new URL(p, root)) ? JSON.parse(await readFile(new URL(p, root), 'utf8')) : fallback;
export const write = (p, v) => writeFile(new URL(p, root), JSON.stringify(v, null, 1) + '\n');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function getJson(url, init = {}, tries = 3) {
  for (let i = 1; ; i++) {
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(60000) }).catch((e) => ({ ok: false, status: 0, text: async () => String(e) }));
    if (res.ok) return res.json();
    const wait = Number(res.headers?.get?.('retry-after')) || 5 * i;
    if (i >= tries || ![0, 429, 500, 502, 503, 504].includes(res.status)) throw new Error(`${res.status} ${new URL(url).pathname}: ${(await res.text()).slice(0, 200)}`);
    await sleep(wait * 1000);
  }
}
