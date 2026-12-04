// Para cada fuente con equivalente en Oracle compara columnas, cantidad de filas y
// tipos de valor contra el QVD que genera QlikView. No modifica nada.
//   node scripts/comparar-origenes.js [ref ...]
import '../lib/env.js';
import { readQvdHeader, readQvd } from '../lib/qvd.js';
import { ruta } from '../lib/fuentes.js';
import { consultar, cerrarOracle } from '../lib/oracle.js';
import { ORIGENES } from '../lib/origenes.js';

const tipo = (v) => (v === null || v === undefined ? 'null' : typeof v === 'number' ? 'num' : /\s$/.test(v) ? 'txt+esp' : 'txt');
const refs = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(ORIGENES);
for (const ref of refs) {
  const h = await readQvdHeader(ruta(ref));
  const qf = h.fields.map((f) => f.name);
  const muestra = await consultar(`SELECT * FROM ${ORIGENES[ref].desde} WHERE ROWNUM <= 2000`);
  const cnt = (await consultar(`SELECT COUNT(*) N FROM ${ORIGENES[ref].desde}`))[0].N;
  const of = muestra[0] ? Object.keys(muestra[0]) : [];
  const faltan = qf.filter((f) => !of.includes(f));
  console.log(`\n### ${ref}  QVD ${h.noOfRecords} · Oracle ${cnt} filas (${cnt - h.noOfRecords >= 0 ? '+' : ''}${cnt - h.noOfRecords})`);
  if (faltan.length) console.log('  Campos del QVD que no están en Oracle:', faltan.join(', '));
  // Tipos de valor por campo (QVD solo si es chico, para no tardar)
  if (h.noOfRecords <= 250000) {
    const { rows } = await readQvd(ruta(ref), { fields: qf.filter((f) => of.includes(f)) });
    const dif = [];
    for (const f of qf.filter((x) => of.includes(x))) {
      const tq = new Set(rows.slice(0, 5000).map((r) => tipo(r[f])));
      const to = new Set(muestra.map((r) => tipo(r[f])));
      tq.delete('null');
      to.delete('null');
      const a = [...tq].sort().join('/');
      const b = [...to].sort().join('/');
      if (a !== b) dif.push(`${f} (QVD ${a || '—'} · Oracle ${b || '—'})`);
    }
    if (dif.length) console.log('  Tipos distintos:', dif.join('; '));
  }
}
await cerrarOracle();
