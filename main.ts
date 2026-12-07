// RIMBA CUP submission packer. Node 22.18+; no packages, clocks or network access.
import { cpSync, existsSync, mkdirSync, writeFileSync, lstatSync, readdirSync, openSync, readSync, closeSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const source = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
mkdirSync(output, { recursive: true });
cpSync(join(source, 'game'), join(output, 'game'), { recursive: true });
mkdirSync(join(output, 'screenshots'), { recursive: true });
if (existsSync(join(source, 'screenshots'))) cpSync(join(source, 'screenshots'), join(output, 'screenshots'), { recursive: true });
try {
  const dossier = buildDossier(output, caps);
  writeFileSync(join(output, 'dossier.json'), dossier);
  console.log('RIMBA CUP: game, screenshots and dossier.json written.');
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  console.error(refusalReport(output, 'game', caps, error));
  process.exitCode = 1;
}

// Full refusal audit: enumerate every independent cap violation, not just the first.
function dossierRefusals(dir: string, root: 'game' | 'app', limits: DossierCaps): string[] {
  const failures: string[] = [];
  const number = (value: number) => value.toLocaleString('en-US');
  const maxFor = (key: string, fallback: number): number => (limits as unknown as Record<string, number>)[`${root}_${key}`] ?? fallback;
  const directory = (path: string): boolean => {
    try { return lstatSync(path).isDirectory(); } catch { return false; }
  };
  const list = (path: string, display: string) => {
    try { return readdirSync(path, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0); }
    catch { failures.push(`dossier: ${display} cannot be read`); return []; }
  };
  const game = join(dir, root);
  if (!directory(game)) failures.push(`dossier: ${root}/ is missing or not a directory (it is a directory of static files, its index.html at its root)`);
  else {
    const files: { path: string; bytes: number }[] = [], folders: string[] = [], long: string[] = [];
    const counts = new Map<string, number>();
    const pending = [''];
    let entries = 0;
    while (pending.length) {
      const relative = pending.pop()!;
      for (const entry of list(join(game, relative), `${root}/${relative}${relative ? '/' : ''}`)) {
        const path = relative ? `${relative}/${entry.name}` : entry.name;
        const bytes = Buffer.byteLength(path), maximum = maxFor('path_max_bytes', GAME_PATH_MAX_BYTES);
        if (bytes > maximum) long.push(`dossier cap: ${root}/${path} is a path of ${number(bytes)} bytes (max ${number(maximum)})`);
        entries++;
        const top = path.split('/')[0];
        if (relative) counts.set(top, (counts.get(top) ?? 0) + 1);
        const stat = lstatSync(join(game, path));
        if (stat.isDirectory()) { folders.push(path); pending.push(path); }
        else if (stat.isFile()) files.push({ path, bytes: stat.size });
        else failures.push(`dossier: ${root}/${path} is a symbolic link or special file (${root}/ holds plain files and directories only)`);
      }
    }
    failures.push(...long.slice(0, 5));
    if (long.length > 5) failures.push(`dossier cap: ... and ${number(long.length - 5)} more paths under ${root}/ over ${number(maxFor('path_max_bytes', GAME_PATH_MAX_BYTES))} bytes`);
    const maxEntries = maxFor('max_files', Infinity);
    if (entries > maxEntries) {
      const largest = [...counts].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).slice(0, 3).map(([path, count]) => `${root}/${path}/ (${number(count)})`);
      failures.push(`dossier cap: ${root}/ has ${number(entries)} files and directories (max ${number(maxEntries)})${largest.length ? `; the most in ${largest.join(', ')}` : ''}`);
    }
    const total = files.reduce((sum, f) => sum + f.bytes, 0), maxBytes = maxFor('max_bytes', Infinity);
    if (total > maxBytes) {
      const largest = [...files].sort((a, b) => b.bytes - a.bytes || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0)).slice(0, 3).map(f => `${root}/${f.path} (${number(f.bytes)} bytes)`);
      failures.push(`dossier cap: ${root}/'s files come to ${number(total)} bytes (max ${number(maxBytes)}); the largest: ${largest.join(', ')}`);
    }
    const index = files.find(f => f.path === 'index.html');
    if (folders.includes('index.html')) failures.push(`dossier: ${root}/index.html is a directory, not the page`);
    else if (!index) failures.push(`dossier: ${root}/index.html is missing (the page a browser opens, at ${root}/'s root)`);
    else if (index.bytes > INDEX_HTML_MAX_BYTES) failures.push(`dossier cap: ${root}/index.html is ${number(index.bytes)} bytes (max ${number(INDEX_HTML_MAX_BYTES)})`);
  }
  const images = join(dir, 'screenshots');
  const maximumCount = Math.min(limits.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maximumSize = Math.min(limits.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!directory(images)) failures.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  else {
    const names = list(images, 'screenshots/').filter(e => e.isFile() && !e.name.startsWith('.')).map(e => e.name).sort();
    if (!names.length) failures.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (names.length > maximumCount) failures.push(`dossier cap: screenshots/ has ${number(names.length)} files (max ${number(maximumCount)}): ${names.join(', ')}`);
    const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    for (const name of names) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) failures.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      const path = join(images, name), size = lstatSync(path).size;
      if (size > maximumSize) failures.push(`dossier cap: screenshots/${name} is ${number(size)} bytes (max ${number(maximumSize)})`);
      const head = Buffer.alloc(8), handle = openSync(path, 'r');
      try { readSync(handle, head, 0, 8, 0); } finally { closeSync(handle); }
      if (!head.equals(png) && !(head[0] === 255 && head[1] === 216 && head[2] === 255)) failures.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
    }
  }
  return failures;
}

function refusalReport(dir: string, root: 'game' | 'app', limits: DossierCaps, error: Error): string {
  let failures: string[] = [];
  const screenshots: string[] = [];
  try { failures = dossierRefusals(dir, root, limits); } catch { /* Preserve the library's original error if auditing fails. */ }
  try {
    const images = join(dir, 'screenshots');
    for (const entry of readdirSync(images, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) {
      if (entry.isFile() && !entry.name.startsWith('.')) {
        screenshots.push(`  screenshots/${entry.name}: ${lstatSync(join(images, entry.name)).size.toLocaleString('en-US')} bytes`);
      }
    }
  } catch { /* A missing or unreadable screenshot directory is covered by the audit. */ }
  const report = !failures.length
    ? `main.ts: no dossier.json written: ${error.message}`
    : [
      `main.ts: no dossier.json written: buildDossier refuses this entry (${failures.length === 1 ? '1 reason' : `${failures.length} reasons`}):`,
      ...failures.map(failure => `  ${failure}`),
      `(buildDossier stopped at the first it met: ${error.message})`,
    ].join('\n');
  return [report, ...(screenshots.length ? ['Screenshot byte sizes:', ...screenshots] : [])].join('\n');
}
