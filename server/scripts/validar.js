// Corre el modelo completo y lo compara con los QVD que genera QlikView en cada recarga.
// Uso: npm run validar   (o node --max-old-space-size=8192 scripts/validar.js)

import '../lib/env.js';
import { construirModelo } from '../modelo/index.js';
import { qvd, origenDatos, lecturas } from '../lib/fuentes.js';
import { cerrarOracle } from '../lib/oracle.js';
import { compararTablas } from './comparar.js';

console.log('Origen de datos:', origenDatos());
const t0 = Date.now();
const m = await construirModelo({ log: (p, x) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', p, x ? JSON.stringify(x) : '') });

compararTablas('TICKETS_CONDICIONES', m.TICKETS_CONDICIONES, await qvd('store:TICKETS_CONDICIONES_NEW.QVD'),
  ['SUCURSAL_TICKET', 'NUMERO_TICKET', 'PAB_PREFIJO_CONDICION', 'PAB_NUMERO_CONDICION', 'CNV_ID', 'CNV_SUCURSAL', 'CNV_NUMERO']);
compararTablas('MAESTRO_CONFIRMACIONES', m.MAESTRO_CONFIRMACIONES, await qvd('store:MAESTRO_CONFIRMACIONES_NEW.qvd'),
  ['PFAC_CONFIRMACION', 'APE_TICKET', 'PFAC_NUMERO_CONDICION', 'PFAC_PREFIJO_CONDICION', 'PAB_CAMPO_CONFIRMACION', 'APE_KILOS_NETOS_CONFIRMACION']);
compararTablas('PENDIENTES_FACTURAR_AUX', m.PENDIENTES_FACTURAR_AUX, await qvd('store:PENDIENTES_FACTURAR_AUX_new.qvd'),
  ['TICKET', 'KEY_TICKET', 'PFAC_CONFIRMACION', 'PFAC_NUMERO_CONDICION', 'PFAC_PREFIJO_CONDICION', 'TIP_KILOS_NETOS']);
// DATA_PENDIENTE_FACTURAR_CONCILIA_INFO.QVD se guarda con ruta relativa a la .qvw
// (..\QVD\EXT\); si se encuentra, configurar su ruta en QVD_CONCILIA para comparar.
if (process.env.QVD_CONCILIA) {
  const { readQvd } = await import('../lib/qvd.js');
  compararTablas('PENDIENTES_FACTURAR', m.PENDIENTES_FACTURAR, (await readQvd(process.env.QVD_CONCILIA)).rows,
    ['TICKET', 'KEY_CONDICION_VENTA', 'PFAC_NUMERO_CONDICION', 'PFAC_PREFIJO_CONDICION', 'PFAC_PAB_ESTADO', 'PFAC_OBSERVACIONES', 'TIP_KILOS_NETOS']);
}

for (const [k, v] of Object.entries(m)) console.log(k.padEnd(26), v.length);
console.log('Estados:', Object.entries(m.Estado_Final.reduce((a, r) => ((a[r.ESTADO_FINAL] = (a[r.ESTADO_FINAL] || 0) + 1), a), {})));
console.log('Liquidación:', Object.entries(m.CONFIRMACIONES_VENTAS.reduce((a, r) => ((a[r.ESTADO_PENDIENTE_LIQUIDACION] = (a[r.ESTADO_PENDIENTE_LIQUIDACION] || 0) + 1), a), {})));
console.log('Sin condición:', Object.entries(m.SIN_CONDICION.reduce((a, r) => ((a[r.CON_ESTADO_CONDICION] = (a[r.CON_ESTADO_CONDICION] || 0) + 1), a), {})));
console.log('tiempo', ((Date.now() - t0) / 1000).toFixed(1), 's · memoria', Math.round(process.memoryUsage().rss / 1e6), 'MB');
console.log('Lecturas:', lecturas.map((l) => `${l.ref}=${l.origen}`).join(', '));
await cerrarOracle();
