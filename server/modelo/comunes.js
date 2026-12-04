// Reglas que el LoadScript repite en varias pestañas.

import { eq, ne, isNull, numFmt, cat, serialToDate } from '../lib/qlik.js';

const TIPOS_MADRE = ['VA', 'VF', 'VX', 'VQ', 'VB', 'VM', 'VD'];

/**
 * Universo de confirmaciones/órdenes (LoadScript L627-638, L714-725, L857-868):
 * ( NOT( tipo ∈ {VA,VF,VX,VQ,VB,VM,VD} AND orden = 1 AND moneda <> 'P' ) AND tipo <> 'LC' )
 * OR ( tipo = 'VM' AND orden = 1 ), con la semántica de NULL de Qlik.
 */
export function enUniverso(tipo, orden, moneda) {
  const madre = TIPOS_MADRE.some((t) => eq(tipo, t)) && eq(orden, 1) && ne(moneda, 'P');
  return (!madre && ne(tipo, 'LC')) || (eq(tipo, 'VM') && eq(orden, 1));
}

/** 'SSSS NNNNNNNN' */
export const ticketTxt = (suc, nro) => cat(numFmt(suc, '0000'), ' ', numFmt(nro, '00000000'));

/** YEAR(f)*10000 + MONTH(f)*100 + DAY(f) */
export function aaaammdd(serial) {
  if (isNull(serial) || typeof serial !== 'number') return null;
  const d = serialToDate(Math.floor(serial));
  return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
}

/** LOAD DISTINCT: deduplica filas completas (mantiene el orden). */
export function dedupe(rows) {
  const seen = new Set();
  const out = [];
  for (const r of rows) {
    const k = JSON.stringify(r, Object.keys(r).sort());
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(r);
  }
  return out;
}
