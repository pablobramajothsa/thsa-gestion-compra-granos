// Recorre los documentos QlikView (EXT_*.qvw y otros) y, a partir del linaje guardado en
// su resumen, arma el mapa QVD generado → sentencias SQL contra Oracle.
// Nunca imprime discriminadores de conexión ni credenciales.
//   node scripts/sql-extractores.js [carpeta ...]  > ../docs/oracle/extractores.json
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

const carpetas = process.argv.slice(2);
if (!carpetas.length) carpetas.push('//SRV-QV/D-QV/QLIKVIEW/APPS/EXT');
const sensible = /connect|pwd|password|xpassword|user\s*id|uid\s*=|provider\s*=|data source/i;
const dec = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

const salida = [];
for (const dir of carpetas) {
  for (const f of (await readdir(dir)).filter((n) => /\.qvw$/i.test(n))) {
    let txt;
    try {
      txt = (await readFile(path.join(dir, f))).toString('utf8');
    } catch {
      continue;
    }
    const sqls = [];
    const stores = [];
    const loads = [];
    for (const m of txt.matchAll(/<LineageInfo>\s*<Discriminator>([\s\S]*?)<\/Discriminator>\s*<Statement>([\s\S]*?)<\/Statement>/g)) {
      const disc = dec(m[1]);
      const st = dec(m[2]);
      if (/^STORE - /i.test(disc)) stores.push(disc.replace(/^STORE - /i, '').replace(/;$/, ''));
      else if (st && /\bSELECT\b/i.test(st) && !sensible.test(st)) sqls.push(st.trim());
      else if (!sensible.test(disc) && /\.qvd/i.test(disc)) loads.push(disc.replace(/;$/, ''));
    }
    if (sqls.length || stores.length) salida.push({ documento: path.join(dir, f), sql: [...new Set(sqls)], store: [...new Set(stores)], lee: [...new Set(loads)] });
  }
}
console.log(JSON.stringify(salida, null, 1));
