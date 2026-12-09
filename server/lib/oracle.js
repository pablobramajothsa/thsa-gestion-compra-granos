// Acceso de solo lectura a la base Oracle de ALG.
// Credenciales cifradas con DPAPI en el .env (lib/secretos.js) y cadena de conexión ORACLE_CONNECT.
// La base es 11.2, que no admite el modo "thin" del driver: se usa el cliente Oracle instalado
// (ORACLE_CLIENT_DIR, o el que esté en el PATH).

import oracledb from 'oracledb';
import { dateToSerial } from './qlik.js';
import { credencialesOracle, hayCredenciales } from './secretos.js';

let pool = null;
let clienteIniciado = false;

/** Cuántas consultas a Oracle corren a la vez en cada cálculo (ORACLE_CONSULTAS_PARALELAS, 4 por defecto). */
export function consultasParalelas() {
  const n = Number(process.env.ORACLE_CONSULTAS_PARALELAS);
  return Number.isInteger(n) && n >= 1 ? n : 4;
}

export function oracleConfigurado() {
  return hayCredenciales();
}

async function obtenerPool() {
  if (pool) return pool;
  if (!clienteIniciado) {
    oracledb.initOracleClient(process.env.ORACLE_CLIENT_DIR ? { libDir: process.env.ORACLE_CLIENT_DIR } : undefined);
    clienteIniciado = true;
  }
  const cred = credencialesOracle();
  pool = await oracledb.createPool({
    user: cred.user,
    password: cred.password,
    connectString: cred.connectString,
    poolMin: 0,
    poolMax: Math.max(4, consultasParalelas()),
    poolIncrement: 1,
  });
  return pool;
}

/** Fecha/hora de Oracle → número serial de Qlik (días desde 30/12/1899, con fracción horaria). */
function serialDe(d) {
  const dia = dateToSerial(d);
  const frac = (d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds() + d.getMilliseconds() / 1000) / 86400;
  return dia + frac;
}

/**
 * Ejecuta una consulta y devuelve filas como objetos { COLUMNA: valor }.
 * Las fechas se devuelven como serial de Qlik (igual que en los QVD), los textos sin espacios
 * en los extremos (como QlikView) y los NULL como null.
 */
export async function consultar(sql, binds = {}) {
  const p = await obtenerPool();
  const con = await p.getConnection();
  try {
    const r = await con.execute(sql, binds, {
      outFormat: oracledb.OUT_FORMAT_OBJECT,
      fetchArraySize: 5000,
      prefetchRows: 5000,
    });
    const filas = r.rows;
    // QlikView recorta los espacios al principio y al final de cada texto al cargar (Verbatim = 0).
    const textos = r.metaData.filter((m) => m.dbType === oracledb.DB_TYPE_CHAR || m.dbType === oracledb.DB_TYPE_VARCHAR || m.dbType === oracledb.DB_TYPE_NCHAR || m.dbType === oracledb.DB_TYPE_NVARCHAR).map((m) => m.name);
    if (textos.length) {
      for (const f of filas) for (const c of textos) if (typeof f[c] === 'string') f[c] = f[c].trim();
    }
    const fechas = r.metaData.filter((m) => m.dbType === oracledb.DB_TYPE_DATE || m.dbType === oracledb.DB_TYPE_TIMESTAMP).map((m) => m.name);
    if (fechas.length) {
      for (const f of filas) for (const c of fechas) if (f[c] instanceof Date) f[c] = serialDe(f[c]);
    }
    return filas;
  } finally {
    await con.close();
  }
}

export async function cerrarOracle() {
  if (pool) {
    await pool.close(5);
    pool = null;
  }
}
