// Vistas de reporte: traducen los gráficos de QlikView (docs/analisis-ui.md) a filas
// listas para el navegador. Cada definición dice de qué tablas del modelo sale,
// cómo se arma cada fila y qué columnas, filtros, KPIs y resumen muestra.
//
// Las vistas se calculan una vez por corrida del modelo y quedan en memoria.

import { isoDate, isNull, normKey, today, dayOf, trim, cat } from '../lib/qlik.js';

const ESTADOS = {
  Facturado: 'ok',
  Confirmado: 'info',
  'Pendiente de Confirmar': 'aviso',
  'Pendiente de Condición': 'error',
  'Pendiente de Aplicar': 'aviso',
  Liquidado: 'ok',
  'Pend.De Liquidar': 'aviso',
};

// ---------------------------------------------------------------------------
// Ayudas
// ---------------------------------------------------------------------------

/** Índice ticket → valor (primer valor no nulo), con claves normalizadas como Qlik. */
function indice(filas, campoClave, campoValor, elegir = (a) => a) {
  const m = new Map();
  for (const r of filas || []) {
    const k = r[campoClave];
    if (isNull(k)) continue;
    const v = r[campoValor];
    if (isNull(v)) continue;
    const key = normKey(k);
    m.set(key, m.has(key) ? elegir(m.get(key), v) : v);
  }
  return { get: (k) => (isNull(k) ? null : (m.get(normKey(k)) ?? null)) };
}

const min = (a, b) => (b < a ? b : a);
const diasDesde = (hoy, fecha, menos = 0) => (isNull(fecha) || typeof fecha !== 'number' ? null : Math.max(hoy - dayOf(fecha) - menos, 0));
const kilos = (v) => (typeof v === 'number' ? v : null);
const ticketValido = (t) => !isNull(t) && String(t).trim() !== '';

/** Agrupa filas idénticas (equivale a las dimensiones de una tabla simple de Qlik). */
function agrupar(filas) {
  const vistos = new Set();
  const out = [];
  for (const r of filas) {
    const k = JSON.stringify(r);
    if (vistos.has(k)) continue;
    vistos.add(k);
    out.push(r);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Definiciones
// ---------------------------------------------------------------------------

export const REPORTES = [
  {
    id: 'pendientes-facturar',
    titulo: 'Pendientes de facturar',
    grupo: 'Pendientes',
    icono: 'i-recibo',
    descripcion: 'Tickets entregados que todavía no se facturaron, con su confirmación, condición comercial, estado y antigüedad.',
    tabla: 'PENDIENTES_FACTURAR',
    construir(t, hoy) {
      const estado = indice(t.Estado_Final, 'ESTADO_LINK_TICKET', 'ESTADO_FINAL');
      const fechaMinima = indice(t.SIN_CONDICION, 'SC_TICKET', 'FECHA_MINIMA', min);
      const fechaCondicion = indice(t.SIN_CONDICION, 'SC_TICKET', 'CON_FECHA_CONDICION', min);
      const fechaAplicar = indice(t.PENDIENTES_APLICAR, 'PAP_TICKET', 'PAP_FECHA', min);
      const excluye = indice(t.EXCLUYE_COBRO_GASTOS, 'TPL_TICKET', 'EXCLUYE');
      const filas = [];
      for (const r of t.PENDIENTES_FACTURAR) {
        if (!ticketValido(r.TICKET)) continue;
        const est = estado.get(r.TICKET) ?? 'Facturado';
        const excl = excluye.get(r.TICKET);
        const kTotal = kilos(r.APE_KILOS_NETOS_CONFIRMACION) ?? kilos(r.TIP_KILOS_NETOS);
        const sinKilos = !r.TIP_KILOS_NETOS;
        let antEstado = null;
        if (est === 'Pendiente de Condición') antEstado = sinKilos ? 0 : diasDesde(hoy, fechaMinima.get(r.TICKET), 2);
        else if (est === 'Pendiente de Confirmar') antEstado = sinKilos ? 0 : diasDesde(hoy, fechaCondicion.get(r.TICKET), 1);
        else if (est === 'Pendiente de Aplicar') antEstado = sinKilos ? 0 : diasDesde(hoy, fechaAplicar.get(r.TICKET));
        else if (est === 'Confirmado') {
          const conf = r.PFAC_FECHA_HORA_CONFIRMACION;
          const usarConf = !isNull(r.TIP_FECHA) && !isNull(conf) && r.TIP_FECHA < conf;
          antEstado = sinKilos ? 0 : diasDesde(hoy, usarConf ? conf : r.PFAC_FECHA_MODIFICACION);
        }
        filas.push({
          TIP_FECHA: isoDate(r.TIP_FECHA),
          PFAC_FECHA_HORA_CONFIRMACION: isoDate(r.PFAC_FECHA_HORA_CONFIRMACION),
          PFAC_CNV_NUMERO: r.PFAC_CNV_NUMERO ?? null,
          PFAC_NUMERO_CONDICION: r.PFAC_NUMERO_CONDICION ?? null,
          TICKET: excl === 'Sí' ? null : r.TICKET,
          CP: cat(trim(r.TIP_CODIGO_COMP_EXTERNO), ' ', trim(r.TIP_SUCURSAL_COMP_EXTERNO), ' ', trim(r.TIP_NUMERO_COMP_EXTERNO)).trim() || null,
          ESTADO_FINAL: est,
          TIP_COBRA_ACARREO: r.TIP_COBRA_ACARREO ?? null,
          PRODUCTOR_BALANZA: r.PRODUCTOR_BALANZA ?? null,
          NOMBRE_PRODUCTOR_BALANZA: r.NOMBRE_PRODUCTOR_BALANZA ?? null,
          TIP_ESPECIE: r.TIP_ESPECIE ?? null,
          TIP_COSECHA: r.TIP_COSECHA ?? null,
          TIP_CAMPO: r.TIP_CAMPO ?? null,
          CAM_DESCRIPCION: r.CAM_DESCRIPCION ?? null,
          COD_DESTINO: r.COD_DESTINO ?? null,
          DSC_DESTINO: r.DSC_DESTINO ?? null,
          TIP_PLANTA: r.TIP_PLANTA ?? null,
          PLA_DESCRIPCION: r.PLA_DESCRIPCION ?? null,
          PFAC_OBSERVACIONES: r.PFAC_OBSERVACIONES ?? null,
          ANTIG: !kTotal ? 0 : diasDesde(hoy, r.TIP_FECHA),
          KILOS_TOTAL: kTotal,
          ANTIGUEDAD_ESTADO: antEstado,
          // Resumen (CH99): excluye facturados y tickets que no cobran gastos.
          ESTADO_RESUMEN: excl === 'Sí' || est === 'Facturado' ? null : est,
        });
      }
      return agrupar(filas);
    },
    columnas: [
      { campo: 'TIP_FECHA', titulo: 'Fecha', tipo: 'fecha' },
      { campo: 'PFAC_FECHA_HORA_CONFIRMACION', titulo: 'Fec. conf.', tipo: 'fecha' },
      { campo: 'PFAC_CNV_NUMERO', titulo: 'Nro. confirmación' },
      { campo: 'PFAC_NUMERO_CONDICION', titulo: 'Nro. condición' },
      { campo: 'TICKET', titulo: 'Ticket' },
      { campo: 'CP', titulo: 'CP' },
      { campo: 'ESTADO_FINAL', titulo: 'Estado', tipo: 'estado' },
      { campo: 'TIP_COBRA_ACARREO', titulo: 'Cobra acarreo' },
      { campo: 'PRODUCTOR_BALANZA', titulo: 'Cód.' },
      { campo: 'NOMBRE_PRODUCTOR_BALANZA', titulo: 'Productor' },
      { campo: 'TIP_ESPECIE', titulo: 'Especie' },
      { campo: 'TIP_COSECHA', titulo: 'Cosecha' },
      { campo: 'TIP_CAMPO', titulo: 'Campo' },
      { campo: 'CAM_DESCRIPCION', titulo: 'Descr. campo' },
      { campo: 'COD_DESTINO', titulo: 'Cód. dest.' },
      { campo: 'DSC_DESTINO', titulo: 'Destino' },
      { campo: 'TIP_PLANTA', titulo: 'Planta' },
      { campo: 'PFAC_OBSERVACIONES', titulo: 'Observaciones' },
      { campo: 'ANTIG', titulo: 'Antig.', tipo: 'dias' },
      { campo: 'KILOS_TOTAL', titulo: 'Kilos total', tipo: 'kilos', total: true },
      { campo: 'ANTIGUEDAD_ESTADO', titulo: 'Antigüedad en estado', tipo: 'dias' },
    ],
    filtros: ['ESTADO_FINAL', 'TIP_ESPECIE', 'TIP_COSECHA', 'TIP_PLANTA', 'NOMBRE_PRODUCTOR_BALANZA'],
    kpis: [
      { titulo: 'Tickets', agg: 'distinct', campo: 'TICKET' },
      { titulo: 'Kilos pendientes', agg: 'sum', campo: 'KILOS_TOTAL', tipo: 'toneladas' },
      { titulo: 'Antigüedad promedio', agg: 'avg', campo: 'ANTIG', tipo: 'decimal', nota: 'días desde la entrega' },
    ],
    resumen: { titulo: 'Tickets pendientes de facturar por estado', por: 'ESTADO_RESUMEN', suma: 'KILOS_TOTAL', promedio: 'ANTIGUEDAD_ESTADO', tituloSuma: 'Kilos total', tituloPromedio: 'Ant. promedio (días)' },
    orden: 'TIP_FECHA',
  },

  {
    id: 'pendientes-aplicar',
    titulo: 'Pendientes de aplicar',
    grupo: 'Pendientes',
    icono: 'i-camion',
    descripcion: 'Entregas que todavía no se aplicaron a una confirmación de compra.',
    tabla: 'PENDIENTES_APLICAR',
    construir(t, hoy) {
      const estado = indice(t.Estado_Final, 'ESTADO_LINK_TICKET', 'ESTADO_FINAL');
      return agrupar(
        t.PENDIENTES_APLICAR.map((r) => ({
          PAP_FECHA: isoDate(r.PAP_FECHA),
          PAP_ESPECIE: r.PAP_ESPECIE ?? null,
          PAP_COSECHA: r.PAP_COSECHA ?? null,
          PAP_COMPROBANTE_A_APLICAR: r.PAP_COMPROBANTE_A_APLICAR ?? null,
          PAP_COMPROBANTE_CP: r.PAP_COMPROBANTE_CP ?? null,
          ESTADO_FINAL: estado.get(r.PAP_TICKET) ?? 'Pendiente de Aplicar',
          PAP_PRODUCTOR: r.PAP_PRODUCTOR ?? null,
          PAP_PRODUCTOR_NOMBRE: r.PAP_PRODUCTOR_NOMBRE ?? null,
          PAP_ENT_CODIGO_VENDEDOR: r.PAP_ENT_CODIGO_VENDEDOR ?? null,
          PAP_NOMBRE_VENDEDOR: r.PAP_NOMBRE_VENDEDOR ?? null,
          PAP_PLANTA: r.PAP_PLANTA ?? null,
          PAP_PLANTA_DESCRIPCION: r.PAP_PLANTA_DESCRIPCION ?? null,
          PAP_CODIGO_DESTINO_TK: r.PAP_CODIGO_DESTINO_TK ?? null,
          PAP_DESCRIPCION_DESTINO_TK: r.PAP_DESCRIPCION_DESTINO_TK ?? null,
          PAP_DEST_PRV_NOMBRE: r.PAP_DEST_PRV_NOMBRE ?? null,
          PAP_CAMPO: r.PAP_CAMPO ?? null,
          PAP_CAMPO_DESCRIPCION: r.PAP_CAMPO_DESCRIPCION ?? null,
          PAP_PRV_NOMBRE: r.PAP_PRV_NOMBRE ?? null,
          ANT: diasDesde(hoy, r.PAP_FECHA),
          PAP_KILOS_PENDIENTES: kilos(r.PAP_KILOS_PENDIENTES),
        })),
      ).filter((r) => r.PAP_KILOS_PENDIENTES); // "suprime valores cero"
    },
    columnas: [
      { campo: 'PAP_FECHA', titulo: 'Fecha', tipo: 'fecha' },
      { campo: 'PAP_ESPECIE', titulo: 'Especie' },
      { campo: 'PAP_COSECHA', titulo: 'Cosecha' },
      { campo: 'PAP_COMPROBANTE_A_APLICAR', titulo: 'Compr.' },
      { campo: 'PAP_COMPROBANTE_CP', titulo: 'Compr. CP' },
      { campo: 'ESTADO_FINAL', titulo: 'Estado', tipo: 'estado' },
      { campo: 'PAP_PRODUCTOR', titulo: 'Cód.' },
      { campo: 'PAP_PRODUCTOR_NOMBRE', titulo: 'Productor' },
      { campo: 'PAP_ENT_CODIGO_VENDEDOR', titulo: 'RC' },
      { campo: 'PAP_NOMBRE_VENDEDOR', titulo: 'Resp. comercial' },
      { campo: 'PAP_PLANTA', titulo: 'Cód. planta' },
      { campo: 'PAP_PLANTA_DESCRIPCION', titulo: 'Planta' },
      { campo: 'PAP_CODIGO_DESTINO_TK', titulo: 'Cód. dest.' },
      { campo: 'PAP_DESCRIPCION_DESTINO_TK', titulo: 'Destino' },
      { campo: 'PAP_DEST_PRV_NOMBRE', titulo: 'Dest. pcia.' },
      { campo: 'PAP_CAMPO', titulo: 'Campo' },
      { campo: 'PAP_CAMPO_DESCRIPCION', titulo: 'Campo desc.' },
      { campo: 'PAP_PRV_NOMBRE', titulo: 'Campo pcia.' },
      { campo: 'ANT', titulo: 'Ant.', tipo: 'dias' },
      { campo: 'PAP_KILOS_PENDIENTES', titulo: 'Kilos pendientes', tipo: 'kilos', total: true },
    ],
    filtros: ['PAP_ESPECIE', 'PAP_COSECHA', 'PAP_PLANTA_DESCRIPCION', 'PAP_NOMBRE_VENDEDOR', 'PAP_PRODUCTOR_NOMBRE'],
    kpis: [
      { titulo: 'Comprobantes', agg: 'distinct', campo: 'PAP_COMPROBANTE_A_APLICAR' },
      { titulo: 'Kilos pendientes', agg: 'sum', campo: 'PAP_KILOS_PENDIENTES', tipo: 'toneladas' },
      { titulo: 'Antigüedad promedio', agg: 'avg', campo: 'ANT', tipo: 'decimal', nota: 'días' },
    ],
    orden: 'PAP_FECHA',
  },

  {
    id: 'pendientes-confirmar-condicion',
    titulo: 'Pendientes de confirmar y de condición',
    grupo: 'Pendientes',
    icono: 'i-check',
    descripcion: 'Tickets sin confirmación de compra o sin condición comercial vigente que los cubra.',
    tabla: 'SIN_CONDICION',
    construir(t, hoy) {
      return agrupar(
        t.SIN_CONDICION.map((r) => {
          const excl = r.SC_EXCLUYE_COBRO_GASTOS === 'Sí';
          return {
            SC_TIP_SUCURSAL: r.SC_TIP_SUCURSAL ?? null,
            SC_TIP_NUMERO: excl ? null : (r.SC_TIP_NUMERO ?? null),
            SC_TIP_FECHA: isoDate(r.SC_TIP_FECHA),
            SC_CNV_TIPO_CONFIRMACION: r.SC_CNV_TIPO_CONFIRMACION ?? null,
            SC_CNV_SUCURSAL: r.SC_CNV_SUCURSAL ?? null,
            SC_CNV_NUMERO: r.SC_CNV_NUMERO ?? null,
            CON_ESTADO_CONDICION: r.CON_ESTADO_CONDICION ?? null,
            SC_CNV_PRODUCTOR: r.SC_CNV_PRODUCTOR ?? null,
            SC_ENT_NOMBRE: r.SC_ENT_NOMBRE ?? null,
            CON_PAB_ESTADO: r.CON_PAB_ESTADO ?? null,
            CON_FECHA_CONDICION: isoDate(r.CON_FECHA_CONDICION),
            CON_PAB_FECHA_VIGENCIA: isoDate(r.CON_PAB_FECHA_VIGENCIA),
            CON_PAB_FECHA_VIGENCIA_HASTA: isoDate(r.CON_PAB_FECHA_VIGENCIA_HASTA),
            SC_ENT_CODIGO_VENDEDOR: r.SC_ENT_CODIGO_VENDEDOR ?? null,
            SC_NOMBRE_VENDEDOR: r.SC_NOMBRE_VENDEDOR ?? null,
            SC_TIP_ESPECIE: r.SC_TIP_ESPECIE ?? null,
            SC_TIP_COSECHA: r.SC_TIP_COSECHA ?? null,
            SC_TIP_PLANTA: r.SC_TIP_PLANTA ?? null,
            SC_PLA_DESCRIPCION: r.SC_PLA_DESCRIPCION ?? null,
            SC_CNV_DESTINO: r.SC_CNV_DESTINO ?? null,
            SC_PDE_DESCRIPCION: r.SC_PDE_DESCRIPCION ?? null,
            SC_TIP_CAMPO: r.SC_TIP_CAMPO ?? null,
            SC_CAM_DESCRIPCION: r.SC_CAM_DESCRIPCION ?? null,
            ANT: diasDesde(hoy, r.SC_TIP_FECHA),
            SC_KILOS_NETOS: kilos(r.SC_KILOS_NETOS),
            // Resumen "Tn" (CH116): los tickets que no cobran gastos suman 0.
            KILOS_RESUMEN: excl ? 0 : kilos(r.SC_KILOS_NETOS),
          };
        }),
      ).filter((r) => r.SC_KILOS_NETOS);
    },
    columnas: [
      { campo: 'SC_TIP_SUCURSAL', titulo: 'Suc.' },
      { campo: 'SC_TIP_NUMERO', titulo: 'Ticket' },
      { campo: 'SC_TIP_FECHA', titulo: 'Fecha tk.', tipo: 'fecha' },
      { campo: 'SC_CNV_TIPO_CONFIRMACION', titulo: 'Tipo' },
      { campo: 'SC_CNV_SUCURSAL', titulo: 'Suc. conf.' },
      { campo: 'SC_CNV_NUMERO', titulo: 'Confirm. ventas' },
      { campo: 'CON_ESTADO_CONDICION', titulo: 'Est. cond.', tipo: 'estado' },
      { campo: 'SC_CNV_PRODUCTOR', titulo: 'Cód.' },
      { campo: 'SC_ENT_NOMBRE', titulo: 'Productor' },
      { campo: 'CON_PAB_ESTADO', titulo: 'Est.' },
      { campo: 'CON_FECHA_CONDICION', titulo: 'Fecha condición', tipo: 'fecha' },
      { campo: 'CON_PAB_FECHA_VIGENCIA', titulo: 'Vig. desde', tipo: 'fecha' },
      { campo: 'CON_PAB_FECHA_VIGENCIA_HASTA', titulo: 'Vig. hasta', tipo: 'fecha' },
      { campo: 'SC_ENT_CODIGO_VENDEDOR', titulo: 'RC' },
      { campo: 'SC_NOMBRE_VENDEDOR', titulo: 'Resp. comercial' },
      { campo: 'SC_TIP_ESPECIE', titulo: 'Especie' },
      { campo: 'SC_TIP_COSECHA', titulo: 'Cosecha' },
      { campo: 'SC_TIP_PLANTA', titulo: 'Planta' },
      { campo: 'SC_PLA_DESCRIPCION', titulo: 'Descr. planta' },
      { campo: 'SC_CNV_DESTINO', titulo: 'Dest.' },
      { campo: 'SC_PDE_DESCRIPCION', titulo: 'Descr. destino' },
      { campo: 'SC_TIP_CAMPO', titulo: 'Campo' },
      { campo: 'SC_CAM_DESCRIPCION', titulo: 'Descr. campo' },
      { campo: 'ANT', titulo: 'Ant.', tipo: 'dias' },
      { campo: 'SC_KILOS_NETOS', titulo: 'Kilos netos', tipo: 'kilos', total: true },
    ],
    filtros: ['CON_ESTADO_CONDICION', 'SC_TIP_ESPECIE', 'SC_TIP_COSECHA', 'SC_NOMBRE_VENDEDOR', 'SC_PLA_DESCRIPCION'],
    kpis: [
      { titulo: 'Tickets', agg: 'distinct', campo: 'SC_TIP_NUMERO' },
      { titulo: 'Kilos netos', agg: 'sum', campo: 'SC_KILOS_NETOS', tipo: 'toneladas' },
      { titulo: 'Antigüedad promedio', agg: 'avg', campo: 'ANT', tipo: 'decimal', nota: 'días' },
    ],
    resumen: { titulo: 'Toneladas por estado de condición', por: 'CON_ESTADO_CONDICION', suma: 'KILOS_RESUMEN', tituloSuma: 'Tn', toneladas: true },
    orden: 'SC_TIP_FECHA',
  },

  {
    id: 'detalle-confirmaciones',
    titulo: 'Detalle de confirmaciones',
    grupo: 'Consultas',
    icono: 'i-documento',
    descripcion: 'Confirmaciones de compra a nivel ticket: kilos de la orden, pendientes de liquidar, entregados y facturados.',
    tabla: 'CONFIRMACIONES_VENTAS',
    construir(t) {
      const estado = indice(t.Estado_Final, 'ESTADO_LINK_TICKET', 'ESTADO_FINAL');
      const filas = [];
      for (const r of t.CONFIRMACIONES_VENTAS) {
        const kl = kilos(r.KILOS) ?? 0;
        const est = ticketValido(r.TPL_TICKET) ? (estado.get(r.TPL_TICKET) ?? 'Facturado') : null;
        const fila = {
          ORDEN: r.ORDEN ?? null,
          CNV_TIPO_CONFIRMACION: r.CNV_TIPO_CONFIRMACION ?? null,
          CNV_CONFIRMACION: r.CNV_CONFIRMACION ?? null,
          ESTADO_PENDIENTE_LIQUIDACION: r.ESTADO_PENDIENTE_LIQUIDACION ?? null,
          FECHA_PAGO: isoDate(r.FECHA_PAGO),
          TPL_TICKET: ticketValido(r.TPL_TICKET) ? r.TPL_TICKET : null,
          APE_FECHA: isoDate(r.APE_FECHA),
          ESTADO_FINAL: est,
          CNV_MONEDA: r.CNV_MONEDA ?? null,
          CNV_ESPECIE: r.CNV_ESPECIE ?? null,
          CNV_COSECHA: r.CNV_COSECHA ?? null,
          CNV_DESTINO: r.CNV_DESTINO ?? null,
          CNV_PRODUCTOR: r.CNV_PRODUCTOR ?? null,
          CNV_NOMBRE_PRODUCTOR: r.CNV_NOMBRE_PRODUCTOR ?? null,
          TIP_EXCLUYE_COBRO_GASTOS: r.TIP_EXCLUYE_COBRO_GASTOS ?? null,
          KILOS: kilos(r.KILOS),
          KILOS_SUM: kl === 0 ? 0 : kilos(r.TOT_KILOS),
          KILOS_PENDIENTES_LIQUIDAR: kilos(r.KILOS_PENDIENTES_LIQUIDAR),
          KILOS_NETOS: kilos(r.KILOS_NETOS) ?? 0,
          KILOS_FACTURADOS: est === 'Facturado' ? (kilos(r.KILOS_NETOS) ?? 0) : 0,
        };
        filas.push(fila);
      }
      // "Suprime valores cero": Qlik oculta las filas con todas las medidas en cero.
      return agrupar(filas).filter((r) => r.KILOS || r.KILOS_SUM || r.KILOS_PENDIENTES_LIQUIDAR || r.KILOS_NETOS || r.KILOS_FACTURADOS);
    },
    columnas: [
      { campo: 'ORDEN', titulo: 'Orden' },
      { campo: 'CNV_TIPO_CONFIRMACION', titulo: 'Tipo' },
      { campo: 'CNV_CONFIRMACION', titulo: 'Confirmación' },
      { campo: 'ESTADO_PENDIENTE_LIQUIDACION', titulo: 'Liquidación', tipo: 'estado' },
      { campo: 'FECHA_PAGO', titulo: 'Fecha pago', tipo: 'fecha' },
      { campo: 'TPL_TICKET', titulo: 'Ticket' },
      { campo: 'APE_FECHA', titulo: 'Fecha aplic.', tipo: 'fecha' },
      { campo: 'ESTADO_FINAL', titulo: 'Estado', tipo: 'estado' },
      { campo: 'CNV_MONEDA', titulo: 'Moneda' },
      { campo: 'CNV_ESPECIE', titulo: 'Especie' },
      { campo: 'CNV_COSECHA', titulo: 'Cosecha' },
      { campo: 'CNV_DESTINO', titulo: 'Destino' },
      { campo: 'CNV_PRODUCTOR', titulo: 'Cód.' },
      { campo: 'CNV_NOMBRE_PRODUCTOR', titulo: 'Productor' },
      { campo: 'TIP_EXCLUYE_COBRO_GASTOS', titulo: 'Excluye gastos' },
      { campo: 'KILOS', titulo: 'Kilos', tipo: 'kilos', total: true },
      { campo: 'KILOS_SUM', titulo: 'Kilos orden', tipo: 'kilos' },
      { campo: 'KILOS_PENDIENTES_LIQUIDAR', titulo: 'Pend. liq.', tipo: 'kilos' },
      { campo: 'KILOS_NETOS', titulo: 'Entregado', tipo: 'kilos', total: true },
      { campo: 'KILOS_FACTURADOS', titulo: 'Facturado', tipo: 'kilos', total: true },
    ],
    filtrosIniciales: { ESTADO_PENDIENTE_LIQUIDACION: 'Pend.De Liquidar' },
    filtros: ['ESTADO_PENDIENTE_LIQUIDACION', 'ESTADO_FINAL', 'CNV_TIPO_CONFIRMACION', 'CNV_ESPECIE', 'CNV_COSECHA', 'CNV_MONEDA'],
    kpis: [
      { titulo: 'Confirmaciones', agg: 'distinct', campo: 'CNV_CONFIRMACION' },
      { titulo: 'Tickets', agg: 'distinct', campo: 'TPL_TICKET' },
      { titulo: 'Entregado', agg: 'sum', campo: 'KILOS_NETOS', tipo: 'toneladas' },
      { titulo: 'Facturado', agg: 'sum', campo: 'KILOS_FACTURADOS', tipo: 'toneladas' },
    ],
    orden: 'CNV_CONFIRMACION',
    notas:
      'El universo es el de la pestaña <em>Pend. Liquidar</em> del QlikView: confirmaciones con al menos una orden con kilos pendientes. ' +
      'La hoja completa <strong>Pendientes de Liquidar</strong> (31 columnas con fijaciones, SISA y documentación) llega en la etapa 2.',
  },

  {
    id: 'estado-tickets',
    titulo: 'Estado por ticket',
    grupo: 'Consultas',
    icono: 'i-grafico',
    descripcion: 'Estado final de cada ticket y las marcas que lo determinan (pendiente de aplicar, de condición, de confirmar, liquidación).',
    tabla: 'Estado_Final',
    construir(t) {
      return agrupar(
        t.Estado_Final.filter((r) => ticketValido(r.ESTADO_LINK_TICKET)).map((r) => ({
          ESTADO_LINK_TICKET: r.ESTADO_LINK_TICKET,
          ESTADO_FINAL: r.ESTADO_FINAL ?? null,
          ESTADO_LIQUIDACION: r.ESTADO_LIQUIDACION ?? null,
          ESTADO_SIN_APLICAR: r.ESTADO_SIN_APLICAR ?? null,
          ESTADO_CONDICION: r.ESTADO_CONDICION ?? null,
          ESTADO_CONF_COND: r.ESTADO_CONF_COND ?? null,
          ESTADO_PFAC_PAB_ESTADO: r.ESTADO_PFAC_PAB_ESTADO ?? null,
        })),
      );
    },
    columnas: [
      { campo: 'ESTADO_LINK_TICKET', titulo: 'Ticket' },
      { campo: 'ESTADO_FINAL', titulo: 'Estado final', tipo: 'estado' },
      { campo: 'ESTADO_LIQUIDACION', titulo: 'Liquidación', tipo: 'estado' },
      { campo: 'ESTADO_SIN_APLICAR', titulo: 'Sin aplicar' },
      { campo: 'ESTADO_CONDICION', titulo: 'Sin condición/confirmación' },
      { campo: 'ESTADO_CONF_COND', titulo: 'Estado condición' },
      { campo: 'ESTADO_PFAC_PAB_ESTADO', titulo: 'Estado cond. (pend. facturar)' },
    ],
    filtros: ['ESTADO_FINAL', 'ESTADO_LIQUIDACION'],
    kpis: [
      { titulo: 'Tickets', agg: 'distinct', campo: 'ESTADO_LINK_TICKET' },
      { titulo: 'Pend. de aplicar', agg: 'countIf', campo: 'ESTADO_FINAL', valor: 'Pendiente de Aplicar' },
      { titulo: 'Pend. de condición', agg: 'countIf', campo: 'ESTADO_FINAL', valor: 'Pendiente de Condición' },
      { titulo: 'Pend. de confirmar', agg: 'countIf', campo: 'ESTADO_FINAL', valor: 'Pendiente de Confirmar' },
    ],
    orden: 'ESTADO_LINK_TICKET',
    notas:
      'Regla de QlikView: primero <em>Pendiente de Aplicar</em>; si no, el estado de condición; si tiene condición en pendientes de facturar, ' +
      '<em>Confirmado</em> (estado C) o <em>Pendiente de Confirmar</em>; si no aparece en ningún pendiente, <em>Facturado</em>.',
  },
];

// ---------------------------------------------------------------------------
// Vistas calculadas (cache por corrida del modelo)
// ---------------------------------------------------------------------------

let cacheClave = null;
const cache = new Map();

/**
 * Devuelve la vista lista para el navegador.
 * @param {object} def  definición de REPORTES
 * @param {(nombre:string)=>any[]} getTabla
 * @param {object} ultimo  estado de la última corrida (para la clave de cache y el pie)
 */
export function vistaReporte(def, getTabla, ultimo) {
  const v = vistaInterna(def, getTabla, ultimo);
  v.datos = v.filas.map((r) => v.campos.map((c) => r[c] ?? null));
  delete v.filas;
  return v;
}

function vistaInterna(def, getTabla, ultimo) {
  const clave = ultimo ? String(ultimo.fin) : 'sin-datos';
  if (clave !== cacheClave) {
    cache.clear();
    cacheClave = clave;
  }
  let filas = cache.get(def.id);
  if (!filas) {
    const tablas = new Proxy({}, { get: (_o, nombre) => getTabla(nombre) || [] });
    const hoy = today(ultimo && ultimo.inicio ? new Date(ultimo.inicio) : new Date());
    filas = def.construir(tablas, hoy);
    cache.set(def.id, filas);
  }
  return {
    id: def.id,
    titulo: def.titulo,
    grupo: def.grupo,
    descripcion: def.descripcion,
    columnas: def.columnas,
    filtros: def.filtros || [],
    filtrosIniciales: def.filtrosIniciales || null,
    kpis: def.kpis || [],
    resumen: def.resumen || null,
    orden: def.orden || null,
    ordenDesc: !!def.ordenDesc,
    estados: ESTADOS,
    notas: def.notas || null,
    actualizado: ultimo ? ultimo.fin : null,
    // Formato compacto: nombres de campo una sola vez y cada fila como arreglo.
    campos: def.columnas.map((c) => c.campo).concat(def.resumen ? [def.resumen.por, def.resumen.suma, def.resumen.promedio].filter((c) => c && !def.columnas.some((x) => x.campo === c)) : []),
    datos: null,
    filas,
  };
}

/** Cantidad de filas de la vista (para el inicio), sin armar la respuesta completa. */
export function filasReporte(def, getTabla, ultimo) {
  return vistaInterna(def, getTabla, ultimo).filas.length;
}
