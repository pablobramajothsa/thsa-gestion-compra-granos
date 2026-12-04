// Compara una tabla calculada por la app con un QVD generado por QlikView.
// Uso desde código: compararTablas(nombre, propias, deQlik, campos)
// Reporta filas solo en un lado (por multiconjunto de los campos indicados).

import { normKey } from '../lib/qlik.js';

const clave = (r, campos) => campos.map((c) => (r[c] === null || r[c] === undefined ? '∅' : normKey(r[c]))).join('|');

export function compararTablas(nombre, propias, qlik, campos, muestras = 5) {
  const cuenta = (rows) => {
    const m = new Map();
    for (const r of rows) {
      const k = clave(r, campos);
      m.set(k, (m.get(k) || 0) + 1);
    }
    return m;
  };
  const a = cuenta(propias);
  const b = cuenta(qlik);
  const soloApp = [];
  const soloQlik = [];
  for (const [k, n] of a) {
    const d = n - (b.get(k) || 0);
    if (d > 0) soloApp.push([k, d]);
  }
  for (const [k, n] of b) {
    const d = n - (a.get(k) || 0);
    if (d > 0) soloQlik.push([k, d]);
  }
  const sum = (l) => l.reduce((s, [, n]) => s + n, 0);
  const res = {
    tabla: nombre,
    filasApp: propias.length,
    filasQlik: qlik.length,
    soloApp: sum(soloApp),
    soloQlik: sum(soloQlik),
    coinciden: propias.length - sum(soloApp),
  };
  console.log(JSON.stringify(res));
  if (soloApp.length) console.log('  ejemplos solo en la app:', soloApp.slice(0, muestras).map(([k]) => k));
  if (soloQlik.length) console.log('  ejemplos solo en QlikView:', soloQlik.slice(0, muestras).map(([k]) => k));
  return res;
}
