// Pestaña "Pendientes de Liquidar" → CONFIRMACIONES_VENTAS (tabla central del modelo):
// confirmación × orden × ticket aplicado, con estado de liquidación, cotización,
// condiciones de compra y precios. Especificación: docs/analisis-script-parte1.md §4.

import { qvd, excel } from '../lib/fuentes.js';
import { cat, num, isNull, eq, ne, trim, leftJoin, innerJoin, outerJoin, groupBy, agg, today } from '../lib/qlik.js';
import { enUniverso, ticketTxt, aaaammdd, dedupe } from './comunes.js';

const CAMPOS_V2 = [
  'CNV_SUCURSAL', 'CNV_NUMERO', 'CNV_VENTA_CANJE', 'CNV_TIPO_CONFIRMACION', 'CNV_CONFIRMACION', 'CNV_ID_VENTA', 'CNV_ID',
  'CNV_MONEDA', 'CNV_FIRMADA', 'ORDEN', 'CNV_FECHA_EMISION', 'CNV_PRODUCTOR', 'CNV_NOMBRE_PRODUCTOR', 'CNV_ESPECIE',
  'CNV_COSECHA', 'ECO_DESCRIPCION', 'CNV_DESTINO', 'CNV_KILOS', 'KILOS_FIJADOS', 'KILOS_LIQUIDADOS', 'KILOS_FIJADOS_PESOS',
  'KILOS_PENDIENTES_LIQUIDAR', 'KILOS_PEND_FIJAR_PRECIO', 'FECHA_VTA_FIJACION', 'FECHA_FIJACION', 'TIPO_CAMBIO',
  'FECHA_PAGO', 'KILOS', 'PLA_PLANTA', 'CNV_CONDICION_COMPRA', 'CNV_CODIGO_COMPROBANTE', 'CNV_OBSERVACIONES',
];

/** TICKETS_AUX: exclusión de cobro de gastos por ticket ('SSSS NNNNNNNN'). */
export async function excluyeCobroGastos() {
  const tip = (await qvd('ext:DATA_TICKETS.QVD', ['TIP_SUCURSAL', 'TIP_NUMERO', 'TIP_EXCLUYE_COBRO_GASTOS'])).map((r) => ({
    TPL_TICKET: ticketTxt(r.TIP_SUCURSAL, r.TIP_NUMERO),
    TIP_EXCLUYE_COBRO_GASTOS: r.TIP_EXCLUYE_COBRO_GASTOS,
  }));
  const thi = (await qvd('ext:DATA_TICKETS_HISTORICOS.QVD', ['THI_SUCURSAL', 'THI_NUMERO', 'THI_EXCLUYE_COBRO_GASTOS'])).map((r) => ({
    TPL_TICKET: ticketTxt(r.THI_SUCURSAL, r.THI_NUMERO),
    THI_EXCLUYE_COBRO_GASTOS: r.THI_EXCLUYE_COBRO_GASTOS,
  }));
  return outerJoin(tip, thi, ['TPL_TICKET']).map((r) => ({
    TPL_TICKET: r.TPL_TICKET,
    EXCLUYE: eq(r.TIP_EXCLUYE_COBRO_GASTOS, 'Sí') || eq(r.THI_EXCLUYE_COBRO_GASTOS, 'Sí') ? 'Sí' : 'No',
  }));
}

export async function pendLiquidar({ log, hoy, ticketsAux }) {
  const HOY = today(hoy);
  const v2 = await qvd('ext:DATA_VENTAS_NO_LIQUIDADAS_V2.QVD', CAMPOS_V2);
  const universo = v2.filter((r) => enUniverso(r.CNV_TIPO_CONFIRMACION, r.ORDEN, r.CNV_MONEDA));
  const numeroOrden = (r) => cat(num(r.CNV_NUMERO), '-', num(r.ORDEN));

  // PENDIENTES: kilos totales por número-orden y estado de liquidación.
  const pendientes = groupBy(
    universo.map((r) => ({ NUMERO_ORDEN: numeroOrden(r), KILOS: r.KILOS })),
    ['NUMERO_ORDEN'],
    { TOT_KILOS: agg.sum('KILOS') },
  ).map((r) => ({ ...r, ESTADO_PENDIENTE_LIQUIDACION: r.TOT_KILOS === 0 ? 'Liquidado' : 'Pend.De Liquidar' }));

  // CONFIRMACIONES_VENTAS_AUX
  let aux = dedupe(
    universo.map((r) => {
      const esVA = eq(r.CNV_TIPO_CONFIRMACION, 'VA');
      const moneda = trim(r.CNV_MONEDA);
      return {
        NUMERO_ORDEN: numeroOrden(r),
        NVL_SERVICIO: cat(trim(r.CNV_TIPO_CONFIRMACION)?.toUpperCase(), '-', ne(moneda?.toUpperCase(), 'P') ? 'D' : 'P'),
        CNV_SUCURSAL: r.CNV_SUCURSAL,
        CNV_NUMERO: r.CNV_NUMERO,
        CNV_VENTA_CANJE: r.CNV_VENTA_CANJE,
        CNV_TIPO_CONFIRMACION: r.CNV_TIPO_CONFIRMACION,
        CNV_CONFIRMACION: r.CNV_CONFIRMACION,
        CNV_ID_VENTA: r.CNV_ID_VENTA,
        KEY_CNV_ID: r.CNV_ID,
        CNV_MONEDA: r.CNV_MONEDA,
        CNV_FIRMADA: r.CNV_FIRMADA,
        ORDEN: r.ORDEN,
        CNV_FECHA_EMISION: r.CNV_FECHA_EMISION,
        CNV_PRODUCTOR: r.CNV_PRODUCTOR,
        CNV_NOMBRE_PRODUCTOR: r.CNV_NOMBRE_PRODUCTOR,
        CNV_ESPECIE: r.CNV_ESPECIE,
        CNV_COSECHA: r.CNV_COSECHA,
        ECO_DESCRIPCION: r.ECO_DESCRIPCION,
        CNV_DESTINO: r.CNV_DESTINO,
        CNV_KILOS: r.CNV_KILOS,
        KILOS_FIJADOS: r.KILOS_FIJADOS,
        KILOS_LIQUIDADOS: r.KILOS_LIQUIDADOS,
        KILOS_FIJADOS_PESOS: r.KILOS_FIJADOS_PESOS,
        KILOS_PENDIENTES_LIQUIDAR: r.KILOS_PENDIENTES_LIQUIDAR,
        KILOS_PEND_FIJAR_PRECIO: r.KILOS_PEND_FIJAR_PRECIO,
        FECHA_VTA_FIJACION: r.FECHA_VTA_FIJACION,
        FECHA_FIJACION: r.FECHA_FIJACION,
        TIPO_CAMBIO: r.TIPO_CAMBIO,
        FECHA_PAGO: r.FECHA_PAGO,
        FECHA_CAMBIO_TKS: esVA ? HOY : r.FECHA_FIJACION,
        FECHA_CAMBIO_PRUEBA: esVA ? aaaammdd(HOY) : aaaammdd(r.FECHA_FIJACION),
        KILOS: r.KILOS,
        PLA_PLANTA: r.PLA_PLANTA,
        CNV_CONDICION_COMPRA: r.CNV_CONDICION_COMPRA,
        CNV_CODIGO_COMPROBANTE: r.CNV_CODIGO_COMPROBANTE,
        CNV_OBSERVACIONES: r.CNV_OBSERVACIONES,
      };
    }),
  );
  aux = leftJoin(aux, groupBy(aux, ['CNV_CONFIRMACION'], { MAX_FECHA_PAGO: agg.max('FECHA_PAGO') }), ['CNV_CONFIRMACION']);
  aux = leftJoin(aux, groupBy(aux, ['CNV_CONFIRMACION'], { CNV_MAX_ORDEN: agg.max('ORDEN') }), ['CNV_CONFIRMACION']);

  // Cotización del dólar del día (clave: FECHA_CAMBIO_PRUEBA = AAAAMMDD).
  const monedas = (await qvd('ext:monedas_cotizaciones.QVD', ['MCZ_MONEDA', 'MCZ_FECHA', 'MCZ_COTIZACION'])).filter((r) => eq(r.MCZ_MONEDA, 'D'));
  aux = leftJoin(
    aux,
    monedas.map((r) => ({
      KEY_MONEDA: r.MCZ_MONEDA,
      FECHA_CAMBIO_MONEDA: r.MCZ_FECHA,
      FECHA_CAMBIO_PRUEBA: aaaammdd(r.MCZ_FECHA),
      FECHA_CAMBIO_DIA_SIGUIENTE: isNull(r.MCZ_FECHA) ? 0 : r.MCZ_FECHA,
      COTIZACION_DIA_SIGUIENTE: isNull(r.MCZ_COTIZACION) ? 'S/C' : r.MCZ_COTIZACION,
      MCZ_COTIZACION: r.MCZ_COTIZACION,
    })),
    ['FECHA_CAMBIO_PRUEBA'],
  );

  // Tickets aplicados a cada confirmación (producto orden × ticket).
  const tks = await qvd('ext:DATA_TKS_PENDIENTES_LIQUIDAR.QVD', [
    'APE_CNV_SUCURSAL', 'APE_CNV_NUMERO', 'APE_CNV_VENTA_CANJE', 'TICKET', 'TICKET_COMPROBANTE', 'TICKET_SUCURSAL', 'TICKET_NUMERO',
    'APE_FECHA', 'APE_KILOS_BRUTOS', 'APE_KILOS_TARA', 'APE_KILOS_HUMEDAD', 'APE_KILOS_ZARANDEO', 'APE_KILOS_VOLATIL',
    'APE_KILOS_AIREACION', 'APE_KILOS_CALIDAD', 'APE_KILOS_AFORO', 'KILOS_NETOS', 'COMP_INGRESO_EGRESO',
  ]);
  const PREF = new Set(['TK', 'PA', 'PD', 'AN']);
  const aplicados = dedupe(
    tks
      .filter((r) => !isNull(r.TICKET) && PREF.has(String(r.TICKET).slice(0, 2).toUpperCase()))
      .map((r) => ({
        CNV_SUCURSAL: r.APE_CNV_SUCURSAL,
        CNV_NUMERO: r.APE_CNV_NUMERO,
        CNV_VENTA_CANJE: r.APE_CNV_VENTA_CANJE,
        APE_TICKET: r.TICKET,
        TICKET_COMPROBANTE: r.TICKET_COMPROBANTE,
        TICKET_SUCURSAL: r.TICKET_SUCURSAL,
        TICKET_NUMERO: r.TICKET_NUMERO,
        TPL_TICKET: ticketTxt(r.TICKET_SUCURSAL, r.TICKET_NUMERO),
        APE_FECHA: r.APE_FECHA,
        APE_KILOS_BRUTOS: r.APE_KILOS_BRUTOS,
        APE_KILOS_TARA: r.APE_KILOS_TARA,
        APE_KILOS_HUMEDAD: r.APE_KILOS_HUMEDAD,
        APE_KILOS_ZARANDEO: r.APE_KILOS_ZARANDEO,
        APE_KILOS_VOLATIL: r.APE_KILOS_VOLATIL,
        APE_KILOS_AIREACION: r.APE_KILOS_AIREACION,
        APE_KILOS_CALIDAD: r.APE_KILOS_CALIDAD,
        APE_KILOS_AFORO: r.APE_KILOS_AFORO,
        KILOS_NETOS: r.KILOS_NETOS,
        COMP_INGRESO_EGRESO: r.COMP_INGRESO_EGRESO,
      })),
  );
  aux = leftJoin(aux, aplicados, ['CNV_SUCURSAL', 'CNV_NUMERO', 'CNV_VENTA_CANJE']);
  aux = leftJoin(aux, ticketsAux.map((r) => ({ TPL_TICKET: r.TPL_TICKET, TIP_EXCLUYE_COBRO_GASTOS: r.EXCLUYE })), ['TPL_TICKET']);
  aux = dedupe(aux); // CONFIRMACIONES_VENTAS_AUX es LOAD DISTINCT

  // AUX2: órdenes con tickets, o VA firmadas sin entregas.
  let aux2 = dedupe(aux.filter((r) => !isNull(r.APE_TICKET) || (eq(r.CNV_TIPO_CONFIRMACION, 'VA') && ne(r.CNV_FIRMADA, 'No'))));
  const obs = await excel('interfaces:Gestion Compra de Granos - Observaciones.xlsx', 'Sheet1');
  aux2 = leftJoin(aux2, obs.map((r) => ({ CNV_CONFIRMACION: r.Confirmacion ?? null, Observaciones: r.Observaciones ?? null })), ['CNV_CONFIRMACION']);
  aux2 = innerJoin(aux2, pendientes, ['NUMERO_ORDEN']);
  const coc = await qvd('ext:CONDICIONES_COMPRA.QVD', ['COC_CODIGO', 'COC_DESCRIPCION_REDUCIDA', 'COC_DESCRIPCION', 'COC_DESCRIPCION_IMPRESION']);
  aux2 = leftJoin(aux2, coc.map((r) => ({ CNV_CONDICION_COMPRA: r.COC_CODIGO, CNV_COND_COMPRA_DESC: r.COC_DESCRIPCION_REDUCIDA })), ['CNV_CONDICION_COMPRA']);

  // CONFIRMACIONES_VENTAS
  let cv = dedupe(aux2).map((r) => ({
    ...r,
    Confirmacion: eq(r.ESTADO_PENDIENTE_LIQUIDACION, 'Liquidado') || isNull(r.ESTADO_PENDIENTE_LIQUIDACION) ? null : r.CNV_CONFIRMACION,
    KEY_FIJACION_PAGO: cat(r.ORDEN, '-', r.KEY_CNV_ID),
    KEY_CNV_FIJACION_COMPRA: cat(r.ORDEN, '-', r.KEY_CNV_ID),
    KEY_CNV_2: cat(r.CNV_VENTA_CANJE, '-', r.CNV_SUCURSAL, '-', r.CNV_NUMERO),
    PAGO_DESCRIPCION: r.CNV_OBSERVACIONES,
  }));

  const dcv = await qvd('ext:DATA_CONFIRMACIONES_VENTAS.QVD', ['CNV_CONDICION_COMPRA', 'CNV_VENTA_CANJE', 'CNV_SUCURSAL', 'CNV_NUMERO', 'CNV_PREFIJO_CONDICION', 'CNV_NUMERO_CONDICION', 'CNV_TIPO_CONFIRMACION', 'CNV_ORDEN', 'CNV_MONEDA']);
  const condCnv = groupBy(
    dcv
      .filter((r) => enUniverso(r.CNV_TIPO_CONFIRMACION, r.CNV_ORDEN, r.CNV_MONEDA))
      .map((r) => ({ KEY_CNV_2: cat(r.CNV_VENTA_CANJE, '-', r.CNV_SUCURSAL, '-', r.CNV_NUMERO), KEY_CNV_COMPRA: r.CNV_CONDICION_COMPRA, P: r.CNV_PREFIJO_CONDICION, N: r.CNV_NUMERO_CONDICION })),
    ['KEY_CNV_2', 'KEY_CNV_COMPRA'],
    { CNV_PREFIJO_CONDICION: agg.max('P'), CNV_NUMERO_CONDICION: agg.max('N') },
  );
  cv = leftJoin(cv, condCnv, ['KEY_CNV_2']);

  const tipos = await qvd('ext:DATA_CONFIRMACIONES_VENTAS_TIPOS.QVD', ['COT_TIPO_CONFIRMACION', 'COT_A_FIJAR']);
  cv = leftJoin(cv, tipos.map((r) => ({ CNV_TIPO_CONFIRMACION: r.COT_TIPO_CONFIRMACION, COT_A_FIJAR: r.COT_A_FIJAR })), ['CNV_TIPO_CONFIRMACION']);

  const ftc = await qvd('ext:DATA_CONFIRMACIONES_VENTAS_FTC.QVD', ['CFT_ORDEN', 'CFT_ID', 'CFT_CONDICION_COMPRA', 'CFT_OBSERVACIONES']);
  cv = leftJoin(cv, ftc.map((r) => ({ KEY_CNV_FIJACION_COMPRA: cat(r.CFT_ORDEN, '-', r.CFT_ID), KEY_FIJACION_COMPRA: r.CFT_CONDICION_COMPRA })), ['KEY_CNV_FIJACION_COMPRA']);
  cv = leftJoin(cv, coc.map((r) => ({ KEY_FIJACION_COMPRA: r.COC_CODIGO, COMPRA_FIJACION_DESCRIPCION: r.COC_DESCRIPCION, COMPRA_FIJACION_DESCRIPCION_IMPRESION: r.COC_DESCRIPCION_IMPRESION })), ['KEY_FIJACION_COMPRA']);
  cv = leftJoin(cv, coc.map((r) => ({ KEY_CNV_COMPRA: r.COC_CODIGO, COMPRA_DESCRIPCION: r.COC_DESCRIPCION, COC_DESCRIPCION_IMPRESION: r.COC_DESCRIPCION_IMPRESION })), ['KEY_CNV_COMPRA']);
  cv = leftJoin(cv, ftc.map((r) => ({ KEY_FIJACION_PAGO: cat(r.CFT_ORDEN, '-', r.CFT_ID), PAGO_FIJACION_DESCRIPCION: r.CFT_OBSERVACIONES })), ['KEY_FIJACION_PAGO']);

  // Precios por quintal (nuevos en la versión vigente).
  const cnvBase = (await qvd('base:CONFIRMACIONES_VENTAS.QVD', ['CNV_ID', 'CNV_SUCURSAL', 'CNV_NUMERO', 'CNV_PRECIO_QQ', 'CNV_INDICADOR'])).filter((r) => num(r.CNV_INDICADOR) === 1);
  cv = leftJoin(
    cv,
    cnvBase.map((r) => ({ CNV_ID_PL: r.CNV_ID, CFT_ID_PP: r.CNV_ID, CNV_SUCURSAL: r.CNV_SUCURSAL, CNV_NUMERO: r.CNV_NUMERO, CNV_PRECIO_QQ_PL: r.CNV_PRECIO_QQ })),
    ['CNV_SUCURSAL', 'CNV_NUMERO'],
  );
  const ftc2 = await qvd('ext:Confirmaciones_ventas_ftc.QVD', ['CFT_ID', 'CFT_ORDEN', 'CFT_PRECIO_QQ']);
  cv = leftJoin(cv, ftc2.map((r) => ({ CFT_ID_PP: r.CFT_ID, CFT_ORDEN_PL: r.CFT_ORDEN, ORDEN: r.CFT_ORDEN, CFT_PRECIO_QQ_PL: r.CFT_PRECIO_QQ })), ['CFT_ID_PP', 'ORDEN']);
  cv = dedupe(cv); // CONFIRMACIONES_VENTAS es LOAD DISTINCT

  log('Pendientes de Liquidar', { CONFIRMACIONES_VENTAS: cv.length, ordenes: pendientes.length });
  return cv;
}
