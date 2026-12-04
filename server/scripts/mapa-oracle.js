// Cruza las fuentes QVD que usa el modelo con los extractores QlikView que las generan
// (docs/oracle/extractores-*.json, producidos por sql-extractores.js) y muestra el SQL Oracle.
//   node scripts/mapa-oracle.js
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const docs = [];
for (const k of ['ext', 'base', 'transform']) {
  try {
    docs.push(...JSON.parse(await readFile(path.join(raiz, 'docs', 'oracle', `extractores-${k}.json`), 'utf8')));
  } catch {
    /* archivo opcional */
  }
}
const md = path.join(raiz, 'server', 'modelo');
let src = '';
for (const f of await readdir(md)) src += await readFile(path.join(md, f), 'utf8');
const refs = [...new Set([...src.matchAll(/qvd\('([a-z]+:[^']+)'/g)].map((m) => m[1]))].sort();
const base = (s) => s.split(/[\\/]/).pop().toLowerCase();

for (const ref of refs) {
  const f = ref.split(':')[1].toLowerCase();
  const ds = docs.filter((d) => d.store.some((s) => base(s) === f));
  console.log(ref, '<=', ds.map((d) => path.basename(d.documento)).join(' | ') || '¿?');
  const d = ds.find((x) => !/copy|copia|bkp|dammed|mediodia|acopiadas/i.test(x.documento)) || ds[0];
  if (d) for (const s of d.sql) console.log('     ', s.replace(/\s+/g, ' ').slice(0, 170));
  if (d && !d.sql.length) console.log('      lee:', d.lee.map((x) => base(x)).join(', ').slice(0, 300));
}
