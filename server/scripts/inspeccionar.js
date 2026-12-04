// Muestra campos, cantidad de registros y ejemplos de valores de un QVD o Excel.
// Uso: node scripts/inspeccionar.js ext:DATA_TKS_PENDIENTES_FACTURAR.QVD [campo1,campo2] [n]

import 'dotenv/config';
import { readQvd } from '../lib/qvd.js';
import { ruta, excel } from '../lib/fuentes.js';

const [ref, camposArg, nArg] = process.argv.slice(2);
if (!ref) {
  console.error('Uso: node scripts/inspeccionar.js zona:ARCHIVO [campos] [n]');
  process.exit(1);
}
const n = Number(nArg || 3);
const campos = camposArg && camposArg !== '*' ? camposArg.split(',') : undefined;

if (/\.xlsx?$/i.test(ref)) {
  const rows = await excel(ref);
  console.log(`${ref}: ${rows.length} filas`);
  console.log(rows.slice(0, n));
} else {
  const { header, rows } = await readQvd(ruta(ref), { fields: campos });
  console.log(`${header.tableName}: ${header.noOfRecords} registros, creado ${header.createUtcTime}`);
  const fs = campos ? header.fields.filter((f) => campos.includes(f.name)) : header.fields;
  for (const f of fs) {
    const ej = [];
    for (const r of rows) {
      const v = r[f.name];
      if (v !== null && !ej.includes(v)) ej.push(v);
      if (ej.length >= n) break;
    }
    console.log(`  ${f.name} [${f.numberFormatType || '-'}; ${f.noOfSymbols} valores] ${ej.map((v) => JSON.stringify(v)).join(' | ')}`);
  }
}
