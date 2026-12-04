// Prueba la conexión a Oracle ALG y el acceso a las vistas/tablas que reemplazan a los QVD.
// Toma usuario, contraseña y cadena de conexión del .env; nunca los imprime.
//   node scripts/probar-oracle.js
import '../lib/env.js';
import oracledb from 'oracledb';
import { credencialesOracle } from '../lib/secretos.js';

const cred = credencialesOracle();
if (!cred) {
  console.error('Faltan credenciales de Oracle en server/.env (ORACLE_CONNECT y ORACLE_*_CIFRADO).');
  process.exit(1);
}
console.log('Credenciales', cred.cifradas ? 'cifradas (DPAPI)' : 'EN TEXTO PLANO');
const { user: ORACLE_USER, password: ORACLE_PASSWORD, connectString: ORACLE_CONNECT } = cred;

const OBJETOS = [
  'QLIKVIEW.VW_TICKETS_PEND_FACTURAR',
  'QLIKVIEW.VW_TICKETS_PEND_APLICAR',
  'QLIKVIEW.VW_TICKETS_PEND_LIQUIDAR',
  'QLIKVIEW.VW_TICKETS_SIN_CONDICION',
  'QLIKVIEW.VW_APLICACIONES_ENTREGAS',
  'QLIKVIEW.VW_CONFIRMACIONES_VENTAS',
  'QLIKVIEW.VW_CONFIRMACIONES_VENTAS_CONDS',
  'QLIKVIEW.VW_CONFIRMACIONES_VENTAS_FTC',
  'QLIKVIEW.VW_CONDICIONES_GENERALES',
  'QLIKVIEW.VW_PARAMETROS_GASTOS_ABC',
  'QLIKVIEW.VW_VENTAS_NO_LIQUIDADAS_V2',
  'SYSADMIN.CONFIRMACIONES_VENTAS_TIPOS',
  'SYSADMIN.MONEDAS_COTIZACIONES',
  'SYSADMIN.APLICACIONES_ENTREGAS',
  'SYSADMIN.CONFIRMACIONES_VENTAS',
  'SYSADMIN.CONFIRMACIONES_VENTAS_CONDS',
  'SYSADMIN.INGRESOS_PLANTAS',
  'SYSADMIN.PARAMETROS_GASTOS_ABC',
  'SYSADMIN.CONDICIONES_COMPRA',
];

let con;
try {
  con = await oracledb.getConnection({ user: ORACLE_USER, password: ORACLE_PASSWORD, connectString: ORACLE_CONNECT });
} catch (e) {
  // Bases anteriores a 12.1 no aceptan el modo "thin": reintenta con el cliente Oracle instalado.
  if (/NJS-138|NJS-116|thin mode/i.test(e.message)) {
    oracledb.initOracleClient(process.env.ORACLE_CLIENT_DIR ? { libDir: process.env.ORACLE_CLIENT_DIR } : undefined);
    con = await oracledb.getConnection({ user: ORACLE_USER, password: ORACLE_PASSWORD, connectString: ORACLE_CONNECT });
  } else {
    console.error('No se pudo conectar:', e.message);
    process.exit(1);
  }
}
console.log('Conectado. Versión de la base:', con.oracleServerVersionString, '· modo', oracledb.thin ? 'thin' : 'thick');
for (const o of OBJETOS) {
  const t0 = Date.now();
  try {
    const r = await con.execute(`SELECT COUNT(*) FROM ${o}`);
    console.log(`  OK  ${o.padEnd(42)} ${String(r.rows[0][0]).padStart(9)} filas  ${Date.now() - t0} ms`);
  } catch (e) {
    console.log(`  --  ${o.padEnd(42)} ${e.message.split('\n')[0]}`);
  }
}
await con.close();
