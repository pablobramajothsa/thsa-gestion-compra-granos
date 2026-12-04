// Acceso a los QVD de origen. Resuelve las carpetas del script de QlikView
// (vBase, vTrf, vStore) desde el .env. Con credenciales de Oracle, lee de la base ALG.

import path from 'node:path';
import { stat, readFile } from 'node:fs/promises';
import { readQvd, qvdInfo } from './qvd.js';
import { consultar, oracleConfigurado } from './oracle.js';
import { ORIGENES, sqlDe } from './origenes.js';

/** 'oracle' (por defecto si hay credenciales) o 'qvd' (forzado con ORIGEN_DATOS=qvd). */
export function origenDatos() {
  if ((process.env.ORIGEN_DATOS || '').toLowerCase() === 'qvd') return 'qvd';
  return oracleConfigurado() ? 'oracle' : 'qvd';
}

// Equivalencias con las variables del script de QlikView:
//   base = vBase / vData, common = vTrf (Main 23), store = vStore / vTransform,
//   ext = vExt, trf = vTrf (Main), interfaces = vCommonInt, int = vInt.
const RAIZ = '\\\\SRV-QV\\D-QV\\QLIKVIEW\\APPS';
const DEFAULTS = {
  base: `${RAIZ}\\COMMON\\DATA\\_BASE`,
  common: `${RAIZ}\\COMMON\\DATA\\_COMMON`,
  store: `${RAIZ}\\COMMON\\DATA\\Acopio\\Gestion de Compra de Granos`,
  ext: `${RAIZ}\\QVD\\EXT`,
  trf: `${RAIZ}\\QVD\\TRF`,
  interfaces: `${RAIZ}\\INTERFACES`,
  int: `${RAIZ}\\INTERFACES\\GESTION DE COMPRA DE GRANOS`,
};

export function carpetas() {
  return {
    base: process.env.QVD_BASE || DEFAULTS.base,
    common: process.env.QVD_COMMON || DEFAULTS.common,
    store: process.env.QVD_STORE || DEFAULTS.store,
    ext: process.env.QVD_EXT || DEFAULTS.ext,
    trf: process.env.QVD_TRF || DEFAULTS.trf,
    interfaces: process.env.INTERFACES || DEFAULTS.interfaces,
    int: process.env.INTERFACES_GCG || DEFAULTS.int,
  };
}

/** 'base:APLICACIONES_ENTREGAS.QVD' → ruta completa. */
export function ruta(ref) {
  const [zona, archivo] = ref.split(':');
  const dir = carpetas()[zona];
  if (!dir) throw new Error(`Zona de QVD desconocida: ${zona}`);
  return path.join(dir, archivo);
}

const cache = new Map(); // clave: origen|ref|campos → { rows }. Vive solo durante un cálculo.
export const lecturas = []; // registro de la última carga (para la pantalla de estado)

/**
 * Lee una fuente del modelo. Con origen Oracle, consulta la vista/tabla equivalente
 * (lib/origenes.js); si la fuente no tiene equivalente, o el origen es 'qvd', lee el QVD.
 * @param {string} ref  'base:ARCHIVO.QVD' | 'common:...' | 'ext:...'
 * @param {string[]} [fields]  campos a leer (todos si se omite)
 * @param {Record<string,string>} [rename]
 */
export async function qvd(ref, fields, rename) {
  const usarOracle = origenDatos() === 'oracle' && ORIGENES[ref];
  const key = (usarOracle ? 'ora:' : 'qvd:') + ref + '|' + (fields ? fields.join(',') : '*') + '|' + JSON.stringify(rename || {});
  const hit = cache.get(key);
  if (hit) return hit.rows; // compartidas: no mutar
  const t0 = Date.now();
  let rows;
  if (usarOracle) {
    const sql = sqlDe(ref, fields);
    rows = await consultar(sql);
    if (rename && Object.keys(rename).length) {
      rows = rows.map((r) => {
        const o = {};
        for (const [k, v] of Object.entries(r)) o[rename[k] || k] = v;
        return o;
      });
    }
    lecturas.push({ ref, origen: 'oracle', objeto: ORIGENES[ref].desde.trim().startsWith('(') ? 'consulta' : ORIGENES[ref].desde, registros: rows.length, campos: rows[0] ? Object.keys(rows[0]).length : (fields || []).length, ms: Date.now() - t0, modificado: new Date().toISOString() });
  } else {
    const p = ruta(ref);
    const s = await stat(p);
    const r = await readQvd(p, { fields, rename });
    rows = r.rows;
    lecturas.push({ ref, origen: 'qvd', registros: r.header.noOfRecords, campos: fields ? fields.length : r.header.fields.length, ms: Date.now() - t0, modificado: s.mtime.toISOString(), creadoQlik: r.header.createUtcTime });
  }
  cache.set(key, { rows });
  return rows; // compartidas: el modelo nunca muta filas de origen
}

/** Libera la cache de lecturas (al terminar cada cálculo). */
export function limpiarCache() {
  cache.clear();
}

/**
 * Lee una hoja de Excel (xlsx o xls) como filas con encabezados embebidos.
 * Si el archivo no existe devuelve [] y lo registra (QlikView fallaría; acá seguimos).
 */
export async function excel(ref, hoja) {
  const p = ruta(ref);
  let s;
  try {
    s = await stat(p);
  } catch {
    lecturas.push({ ref, registros: 0, campos: 0, ms: 0, modificado: null, error: 'No existe' });
    return [];
  }
  const t0 = Date.now();
  const XLSX = (await import('xlsx')).default ?? (await import('xlsx'));
  const buf = await readFile(p);
  const wb = XLSX.read(buf, { type: 'buffer', cellDates: false });
  const nombre = hoja && wb.SheetNames.includes(hoja) ? hoja : wb.SheetNames[0];
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[nombre], { defval: null, raw: true });
  lecturas.push({ ref, origen: 'excel', registros: rows.length, campos: rows[0] ? Object.keys(rows[0]).length : 0, ms: Date.now() - t0, modificado: s.mtime.toISOString() });
  return rows;
}

export async function info(ref) {
  return qvdInfo(ruta(ref));
}
