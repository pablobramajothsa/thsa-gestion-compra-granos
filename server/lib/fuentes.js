// Acceso a los QVD de origen. Resuelve las carpetas del script de QlikView
// (vBase, vTrf, vStore) desde el .env. Con credenciales de Oracle, lee de la base ALG.

import path from 'node:path';
import { stat, readFile } from 'node:fs/promises';
import { readQvd, qvdInfo } from './qvd.js';
import { consultar, consultasParalelas, oracleConfigurado } from './oracle.js';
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

const cache = new Map(); // clave: origen|ref|campos|rename → Promise<rows>. Vive solo durante un cálculo.
export const lecturas = []; // registro de la última carga (para la pantalla de estado)

// Lecturas de Oracle en paralelo. Al empezar cada cálculo, precargar() corre el modelo "en seco"
// para saber qué fuentes pide y las lanza todas juntas (de a ORACLE_CONSULTAS_PARALELAS); el
// modelo después las toma de la cache. Las vistas más lentas salen primero.
let descubriendo = null; // [[ref, fields, rename], …] mientras corre el modelo en seco
const msAnterior = new Map(); // ref → ms de la última lectura (para ordenar la próxima)
const LENTAS = ['ext:DATA_TKS_SIN_CONDICION.QVD', 'ext:DATA_TKS_PENDIENTES_APLICAR.QVD']; // hasta tener tiempos medidos

let activas = 0;
const enEspera = [];
async function enTurno(fn) {
  if (activas < consultasParalelas()) activas++;
  else await new Promise((r) => enEspera.push(r)); // el que termina le pasa su lugar
  try {
    return await fn();
  } finally {
    const siguiente = enEspera.shift();
    if (siguiente) siguiente();
    else activas--;
  }
}

function claveDe(usarOracle, ref, fields, rename) {
  return (usarOracle ? 'ora:' : 'qvd:') + ref + '|' + (fields ? fields.join(',') : '*') + '|' + JSON.stringify(rename || {});
}

async function leer(usarOracle, ref, fields, rename) {
  if (usarOracle) {
    return enTurno(async () => {
      const t0 = Date.now();
      let rows = await consultar(sqlDe(ref, fields));
      if (rename && Object.keys(rename).length) {
        rows = rows.map((r) => {
          const o = {};
          for (const [k, v] of Object.entries(r)) o[rename[k] || k] = v;
          return o;
        });
      }
      const ms = Date.now() - t0;
      msAnterior.set(ref, ms);
      lecturas.push({ ref, origen: 'oracle', objeto: ORIGENES[ref].desde.trim().startsWith('(') ? 'consulta' : ORIGENES[ref].desde, registros: rows.length, campos: rows[0] ? Object.keys(rows[0]).length : (fields || []).length, ms, modificado: new Date().toISOString() });
      return rows;
    });
  }
  const t0 = Date.now();
  const p = ruta(ref);
  const s = await stat(p);
  const r = await readQvd(p, { fields, rename });
  lecturas.push({ ref, origen: 'qvd', registros: r.header.noOfRecords, campos: fields ? fields.length : r.header.fields.length, ms: Date.now() - t0, modificado: s.mtime.toISOString(), creadoQlik: r.header.createUtcTime });
  return r.rows;
}

/**
 * Lee una fuente del modelo. Con origen Oracle, consulta la vista/tabla equivalente
 * (lib/origenes.js); si la fuente no tiene equivalente, o el origen es 'qvd', lee el QVD.
 * @param {string} ref  'base:ARCHIVO.QVD' | 'common:...' | 'ext:...'
 * @param {string[]} [fields]  campos a leer (todos si se omite)
 * @param {Record<string,string>} [rename]
 * @returns {Promise<object[]>} filas compartidas: el modelo nunca las muta
 */
export function qvd(ref, fields, rename) {
  if (descubriendo) {
    descubriendo.push([ref, fields, rename]);
    return Promise.resolve([]);
  }
  const usarOracle = !!(origenDatos() === 'oracle' && ORIGENES[ref]);
  const key = claveDe(usarOracle, ref, fields, rename);
  let p = cache.get(key);
  if (!p) {
    p = leer(usarOracle, ref, fields, rename);
    p.catch(() => {}); // si falla una precarga, el error aparece cuando el modelo la pide
    cache.set(key, p);
  }
  return p;
}

/**
 * Corre `modeloEnSeco` con fuentes vacías para saber qué lecturas hace y lanza en paralelo
 * las que van a Oracle. Si el modelo falla con datos vacíos, se precargan las descubiertas
 * hasta ese punto y el resto se lee cuando se pida.
 */
export async function precargar(modeloEnSeco) {
  if (origenDatos() !== 'oracle') return;
  descubriendo = [];
  let llamadas;
  let fallo = null;
  try {
    await modeloEnSeco();
  } catch (err) {
    fallo = err; // seguimos con lo descubierto hasta acá
  } finally {
    llamadas = descubriendo;
    descubriendo = null;
  }
  const peso = ([ref]) => msAnterior.get(ref) ?? (LENTAS.includes(ref) ? 1e9 - LENTAS.indexOf(ref) : 0);
  const aOracle = llamadas.filter(([ref]) => ORIGENES[ref]).sort((a, b) => peso(b) - peso(a));
  for (const [ref, fields, rename] of aOracle) qvd(ref, fields, rename);
  console.log(`[fuentes] precarga: ${aOracle.length} consultas a Oracle, de a ${consultasParalelas()}` + (fallo ? ` (modelo en seco cortó: ${fallo.message})` : ''));
}

/** Espera las lecturas en curso y libera la cache (al terminar cada cálculo). */
export async function limpiarCache() {
  await Promise.allSettled([...cache.values()]);
  cache.clear();
}

/**
 * Lee una hoja de Excel (xlsx o xls) como filas con encabezados embebidos.
 * Si el archivo no existe devuelve [] y lo registra (QlikView fallaría; acá seguimos).
 */
export async function excel(ref, hoja) {
  if (descubriendo) return [];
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
