// Pestaña "Main 23" del LoadScript: asigna a cada ticket aplicado la condición comercial
// (PARAMETROS_GASTOS_ABC) de la confirmación a la que se aplicó, buscando de la
// coincidencia más específica (nivel 5) a la menos específica (nivel 2).
// Resultado = lo que QlikView guarda en TICKETS_CONDICIONES_NEW.QVD.
// Especificación: docs/analisis-script-parte1.md §1.

import { qvd } from '../lib/fuentes.js';
import { cat, numFmt, num, isNull, innerJoin, leftJoin, normKey } from '../lib/qlik.js';

const f = (x) => (isNull(x) ? '' : (num(x) ?? ''));

export async function main23({ log }) {
  // --- Paso 1: TICKETS ---
  const ticketsUnion = await qvd('common:Tickets Union.qvd', ['SUCURSAL', 'NUMERO', 'FECHA', 'ESPECIE', 'COSECHA', 'CAMPO', 'PLANTA']);
  let tickets = ticketsUnion.map((r) => ({ '%TICKET': cat(numFmt(r.SUCURSAL, '0000'), '-', numFmt(r.NUMERO, '00000000')), ...r }));

  const ape = (await qvd('base:APLICACIONES_ENTREGAS.QVD', ['APE_CNV_VENTA_CANJE', 'APE_CNV_SUCURSAL', 'APE_CNV_NUMERO', 'APE_SUCURSAL', 'APE_NUMERO'])).map((r) => ({
    ...r,
    '%TICKET': cat(numFmt(r.APE_SUCURSAL, '0000'), '-', numFmt(r.APE_NUMERO, '00000000')),
    '%CNV': cat(numFmt(r.APE_CNV_SUCURSAL, '0000'), '-', numFmt(r.APE_CNV_NUMERO, '00000000')),
  }));
  tickets = innerJoin(tickets, ape, ['%TICKET']);

  const ipl = (await qvd('base:INGRESOS_PLANTAS.QVD', ['IPL_SUCURSAL_TICKET', 'IPL_NUMERO_TICKET', 'IPL_PRODUCTOR'])).map((r) => ({
    '%TICKET': cat(numFmt(r.IPL_SUCURSAL_TICKET, '0000'), '-', numFmt(r.IPL_NUMERO_TICKET, '00000000')),
    PRODUCTOR: r.IPL_PRODUCTOR,
  }));
  tickets = leftJoin(tickets, ipl, ['%TICKET']);
  log('Main 23: tickets aplicados', { filas: tickets.length });

  // --- Paso 2: condiciones por confirmación (primarias + secundarias) ---
  const cnvLoad = await qvd('base:CONFIRMACIONES_VENTAS.QVD', ['CNV_ID', 'CNV_SUCURSAL', 'CNV_NUMERO', 'CNV_PREFIJO_CONDICION', 'CNV_NUMERO_CONDICION', 'CNV_INDICADOR']);
  const condKey = (p, n) => cat(numFmt(p, '0000'), '-', numFmt(n, '00000000'));
  const cvc = [];
  for (const r of cnvLoad) {
    if (!isNull(r.CNV_NUMERO_CONDICION) && num(r.CNV_INDICADOR) === 1) {
      cvc.push({ CNV_ID: r.CNV_ID, '%CONDICION': condKey(r.CNV_PREFIJO_CONDICION, r.CNV_NUMERO_CONDICION), CNC_TIPO_CONDICION: 'Primaria' });
    }
  }
  const todosCnvId = new Set(cnvLoad.map((r) => normKey(r.CNV_ID)));
  const conds = await qvd('base:CONFIRMACIONES_VENTAS_CONDS.QVD', ['CNC_ID', 'CNC_PREFIJO_CONDICION', 'CNC_NUMERO_CONDICION']);
  for (const r of conds) {
    if (!isNull(r.CNC_ID) && todosCnvId.has(normKey(r.CNC_ID)) && !isNull(r.CNC_PREFIJO_CONDICION) && !isNull(r.CNC_NUMERO_CONDICION)) {
      cvc.push({ CNV_ID: r.CNC_ID, '%CONDICION': condKey(r.CNC_PREFIJO_CONDICION, r.CNC_NUMERO_CONDICION), CNC_TIPO_CONDICION: 'Secundaria' });
    }
  }

  // --- Paso 3: CONDICIONES ---
  const pab = await qvd('base:PARAMETROS_GASTOS_ABC.QVD', ['PAB_PREFIJO_CONDICION', 'PAB_NUMERO_CONDICION', 'PAB_ESPECIE', 'PAB_COSECHA', 'PAB_PRODUCTOR', 'PAB_CAMPO', 'PAB_PLANTA']);
  let condiciones = pab.map((r) => ({ '%CONDICION': condKey(r.PAB_PREFIJO_CONDICION, r.PAB_NUMERO_CONDICION), ...r }));
  condiciones = leftJoin(
    condiciones,
    cvc.map((r) => ({ '%CONDICION': r['%CONDICION'], CNV_ID: r.CNV_ID, PAB_TIPO_CONDICION: r.CNC_TIPO_CONDICION })),
    ['%CONDICION'],
  );
  const cnv1 = cnvLoad
    .filter((r) => num(r.CNV_INDICADOR) === 1)
    .map((r) => ({ CNV_ID: r.CNV_ID, PAB_CNV: cat(numFmt(r.CNV_SUCURSAL, '0000'), '-', numFmt(r.CNV_NUMERO, '00000000')), CNV_SUCURSAL: r.CNV_SUCURSAL, CNV_NUMERO: r.CNV_NUMERO }));
  condiciones = leftJoin(condiciones, cnv1, ['CNV_ID']);
  log('Main 23: condiciones', { filas: condiciones.length });

  // --- Pasos 4-6: matching jerárquico y elección de condición por ticket ---
  const nivel = (cnv, esp, cos, prod, campo, planta, n) => {
    const partes = [cnv, esp ?? '', cos ?? '', f(prod), f(campo), f(planta)];
    return partes.slice(0, n + 1).map((p) => String(p)).join('-');
  };
  // Índices por nivel: clave → lista de %CONDICION
  const idx = { 5: new Map(), 4: new Map(), 3: new Map(), 2: new Map() };
  for (const c of condiciones) {
    const cnv = c.PAB_CNV ?? '';
    for (const n of [5, 4, 3, 2]) {
      const k = nivel(cnv, c.PAB_ESPECIE, c.PAB_COSECHA, c.PAB_PRODUCTOR, c.PAB_CAMPO, c.PAB_PLANTA, n);
      let arr = idx[n].get(k);
      if (!arr) idx[n].set(k, (arr = []));
      arr.push(c['%CONDICION']);
    }
  }
  // Por ticket: máximo (MAXSTRING) de las condiciones encontradas en cada nivel.
  const porTicket = new Map();
  for (const t of tickets) {
    const cnv = t['%CNV'];
    let e = porTicket.get(t['%TICKET']);
    if (!e) porTicket.set(t['%TICKET'], (e = { 5: null, 4: null, 3: null, 2: null }));
    for (const n of [5, 4, 3, 2]) {
      const k = nivel(cnv, t.ESPECIE, t.COSECHA, t.PRODUCTOR, t.CAMPO, t.PLANTA, n);
      const m = idx[n].get(k);
      if (m) for (const c of m) if (c !== null && c !== '' && (e[n] === null || c > e[n])) e[n] = c;
    }
  }

  // --- Paso 7: condición elegida y datos de la condición de la misma confirmación ---
  const condIdx = new Map(); // CONDICION|suc|num → filas
  for (const c of condiciones) {
    if (isNull(c.CNV_SUCURSAL) || isNull(c.CNV_NUMERO)) continue;
    const k = c['%CONDICION'] + '|' + normKey(c.CNV_SUCURSAL) + '|' + normKey(c.CNV_NUMERO);
    let arr = condIdx.get(k);
    if (!arr) condIdx.set(k, (arr = []));
    arr.push(c);
  }

  const final = [];
  for (const t of tickets) {
    const e = porTicket.get(t['%TICKET']);
    const condicion = e ? e[5] ?? e[4] ?? e[3] ?? e[2] : null;
    if (isNull(condicion)) continue; // FINAL: WHERE NOT ISNULL(CONDICION)
    const base = { SUCURSAL_TICKET: t.SUCURSAL, NUMERO_TICKET: t.NUMERO, CNV_SUCURSAL: t.APE_CNV_SUCURSAL, CNV_NUMERO: t.APE_CNV_NUMERO };
    const m = isNull(t.APE_CNV_SUCURSAL) || isNull(t.APE_CNV_NUMERO) ? null : condIdx.get(condicion + '|' + normKey(t.APE_CNV_SUCURSAL) + '|' + normKey(t.APE_CNV_NUMERO));
    if (!m) final.push({ ...base, PAB_PREFIJO_CONDICION: null, PAB_NUMERO_CONDICION: null, CNV_ID: null });
    else for (const c of m) final.push({ ...base, PAB_PREFIJO_CONDICION: c.PAB_PREFIJO_CONDICION, PAB_NUMERO_CONDICION: c.PAB_NUMERO_CONDICION, CNV_ID: c.CNV_ID });
  }
  log('Main 23: TICKETS_CONDICIONES', { filas: final.length });
  return final;
}
