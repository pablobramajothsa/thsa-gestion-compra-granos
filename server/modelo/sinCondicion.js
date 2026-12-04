// Pestañas "Sin Condicion", "Sin Condición: Aux" y "Sin Condición: Concatenación" → SIN_CONDICION,
// y "Estados" → Estado_Final. Especificación: docs/analisis-script-parte1.md §8 y §9.

import { qvd } from '../lib/fuentes.js';
import { cat, num, trim, isNull, eq, leftJoin, innerJoin, outerJoin, valuesOf, concatenate, normKey } from '../lib/qlik.js';
import { ticketTxt, dedupe } from './comunes.js';

const CAMPOS_CON = (r) => ({
  CONTROL_CONDICION: 'Sí',
  CON_PAB_ESPECIE: r.PAB_ESPECIE,
  CON_PAB_COSECHA: r.PAB_COSECHA,
  CON_PRODUCTOR: r.PRODUCTOR,
  CON_CAMPO: r.CAMPO,
  CON_PLANTA: r.PLANTA,
  CON_DESTINO: r.DESTINO,
  CON_PAB_FECHA_VIGENCIA: r.PAB_FECHA_VIGENCIA,
  CON_PAB_PIZARRA: r.PAB_PIZARRA,
  CON_PAB_FUERA_ESTANDAR: r.PAB_FUERA_ESTANDAR,
  CON_PAB_INDICADOR_ACARREO: r.PAB_INDICADOR_ACARREO,
  CON_PAB_INDICADOR_FLETE: r.PAB_INDICADOR_FLETE,
  CON_PAB_FECHA_VIGENCIA_HASTA: r.PAB_FECHA_VIGENCIA_HASTA,
  CON_PAB_OBSERVACIONES_FIJACIONES: r.PAB_OBSERVACIONES_FIJACIONES,
  CON_PAB_TARIFA_ALARGUE: r.PAB_TARIFA_ALARGUE,
  CON_PAB_ESTADO: r.PAB_ESTADO,
  CON_PAB_ACO_USA_TABLA_SECADO: r.PAB_ACO_USA_TABLA_SECADO,
  CON_PAB_COBRA_CP_PROPIA: r.PAB_COBRA_CP_PROPIA,
  CON_ENT_NOMBRE: r.ENT_NOMBRE,
  CON_CAM_DESCRIPCION: r.CAM_DESCRIPCION,
  CON_PDE_DESCRIPCION: r.PDE_DESCRIPCION,
  CON_PLA_DESCRIPCION: r.PLA_DESCRIPCION,
  CON_ESTADO: r.ESTADO,
  CON_NUMERO_CONDICION: r.NUMERO_CONDICION,
  CON_CONDICION_COMPRA_CNV: r.CONDICION_COMPRA_CNV,
  CON_ENT_ZONA: r.ENT_ZONA,
  CON_FECHA_CONDICION: r.PAB_FECHA_HORA_ALTA,
});

const SC_CAMPOS = [
  'SC_TIP_ESPECIE', 'SC_TIP_COSECHA', 'SC_CNV_PRODUCTOR', 'SC_TIP_CAMPO', 'SC_TIP_PLANTA', 'SC_CNV_DESTINO', 'SC_ECO_DESCRIPCION',
  'SC_ENT_NOMBRE', 'SC_CAM_DESCRIPCION', 'SC_PLA_DESCRIPCION', 'SC_PDE_DESCRIPCION', 'SC_INDICADOR', 'SC_ENT_CODIGO_VENDEDOR',
  'SC_NOMBRE_VENDEDOR', 'SC_TIP_FECHA', 'SC_TIP_SUCURSAL', 'SC_TIP_NUMERO', 'SC_TICKET', 'SC_CNV_TIPO_CONFIRMACION',
  'SC_CNV_SUCURSAL', 'SC_CNV_NUMERO', 'SC_PREFIJO_CONDICION', 'SC_NUMERO_CONDICION', 'SC_FACTURADA', 'SC_PAB_CAMPO',
  'SC_PAB_CAM_DESCRIPCION', 'SC_PAB_PLANTA', 'SC_PAB_PLA_DESCRIPCION', 'SC_PAB_DESTINO', 'SC_PAB_PDE_DESCRIPCION',
  'SC_PAB_FECHA_VIGENCIA', 'SC_PAB_FECHA_VIGENCIA_HASTA', 'SC_KILOS_NETOS', 'SC_EXCLUYE_COBRO_GASTOS', 'FECHA_MINIMA',
];

// Comparación >= / <= de Qlik: falsa si algún lado es NULL.
const ge = (a, b) => !isNull(a) && !isNull(b) && num(a) >= num(b);
const le = (a, b) => !isNull(a) && !isNull(b) && num(a) <= num(b);
const vigente = (fecha, desde, hasta) => ge(fecha, desde) && le(fecha, hasta);
// Dimensión "genérica" en la pasada 2: TRIM(x) = 0 OR ISNULL(x) OR x = ' '
const generico = (x) => isNull(x) || x === ' ' || num(trim(x)) === 0;

export async function sinCondicion({ log, ticketsAux }) {
  const src = await qvd('ext:DATA_TKS_SIN_CONDICION.QVD');
  let aux = src.map((r) => ({
    KEY_SIN_CONDICION: cat(trim(r.TIP_ESPECIE), '-', trim(r.TIP_COSECHA), '-', trim(r.CNV_PRODUCTOR), '-', trim(r.TIP_CAMPO), '-', trim(r.TIP_PLANTA), '-', trim(r.CNV_DESTINO)),
    SC_TIP_ESPECIE: r.TIP_ESPECIE,
    SC_TIP_COSECHA: r.TIP_COSECHA,
    SC_CNV_PRODUCTOR: r.CNV_PRODUCTOR,
    SC_TIP_CAMPO: r.TIP_CAMPO,
    SC_TIP_PLANTA: r.TIP_PLANTA,
    SC_CNV_DESTINO: r.CNV_DESTINO,
    SC_ECO_DESCRIPCION: r.ECO_DESCRIPCION,
    SC_ENT_NOMBRE: r.ENT_NOMBRE,
    SC_CAM_DESCRIPCION: r.CAM_DESCRIPCION,
    SC_PLA_DESCRIPCION: r.PLA_DESCRIPCION,
    SC_PDE_DESCRIPCION: r.PDE_DESCRIPCION,
    SC_INDICADOR: r.INDICADOR,
    SC_ENT_CODIGO_VENDEDOR: r.ENT_CODIGO_VENDEDOR,
    SC_NOMBRE_VENDEDOR: r.NOMBRE_VENDEDOR,
    SC_TIP_FECHA: r.TIP_FECHA,
    SC_TIP_SUCURSAL: r.TIP_SUCURSAL,
    SC_TIP_NUMERO: r.TIP_NUMERO,
    SC_TICKET: ticketTxt(r.TIP_SUCURSAL, r.TIP_NUMERO),
    SC_CNV_TIPO_CONFIRMACION: r.CNV_TIPO_CONFIRMACION,
    SC_CNV_SUCURSAL: r.CNV_SUCURSAL,
    SC_CNV_NUMERO: r.CNV_NUMERO,
    SC_PREFIJO_CONDICION: r.PREFIJO_CONDICION,
    SC_NUMERO_CONDICION: r.NUMERO_CONDICION,
    SC_FACTURADA: r.FACTURADA,
    SC_PAB_CAMPO: r.PAB_CAMPO,
    SC_PAB_CAM_DESCRIPCION: r.PAB_CAM_DESCRIPCION,
    SC_PAB_PLANTA: r.PAB_PLANTA,
    SC_PAB_PLA_DESCRIPCION: r.PAB_PLA_DESCRIPCION,
    SC_PAB_DESTINO: r.PAB_DESTINO,
    SC_PAB_PDE_DESCRIPCION: r.PAB_PDE_DESCRIPCION,
    SC_PAB_FECHA_VIGENCIA: r.PAB_FECHA_VIGENCIA,
    SC_PAB_FECHA_VIGENCIA_HASTA: r.PAB_FECHA_VIGENCIA_HASTA,
    SC_KILOS_NETOS: r.TIP_KILOS_NETOS,
  }));

  const generales = await qvd('ext:DATA_CONDICIONES_GENERALES.QVD');
  aux = leftJoin(
    aux,
    generales.map((r) => ({
      KEY_SIN_CONDICION: cat(trim(r.PAB_ESPECIE), '-', trim(r.PAB_COSECHA), '-', trim(r.PRODUCTOR), '-', trim(r.CAMPO), '-', trim(r.PLANTA), '-', trim(r.DESTINO)),
      ...CAMPOS_CON(r),
    })),
    ['KEY_SIN_CONDICION'],
  );

  // Fecha de la primera entrega aplicada por número de confirmación (con el detalle
  // de PREVIOUS(): el primer registro de la tabla queda afuera, como en QlikView).
  const apl = (await qvd('ext:DATA_APLICACIONES_ENTREGAS.QVD', ['APE_CNV_NUMERO', 'APE_FECHA'])).map((r) => ({ CONF_VENTA: r.APE_CNV_NUMERO, FECHA_MINIMA: r.APE_FECHA }));
  apl.sort((a, b) => cmp(a.CONF_VENTA, b.CONF_VENTA) || cmp(a.FECHA_MINIMA, b.FECHA_MINIMA));
  const aplicaciones = [];
  for (let i = 1; i < apl.length; i++) {
    const prev = apl[i - 1].CONF_VENTA;
    const cur = apl[i].CONF_VENTA;
    if (!isNull(cur) && !isNull(prev) && normKey(cur) !== normKey(prev)) aplicaciones.push(apl[i]);
  }

  let aux2 = aux.map((r) => ({
    ...r,
    CON_ESTADO_CONDICION: eq(r.CONTROL_CONDICION, 'Sí') && vigente(r.SC_TIP_FECHA, r.CON_PAB_FECHA_VIGENCIA, r.CON_PAB_FECHA_VIGENCIA_HASTA) ? 'Pendiente de Confirmar' : 'Pendiente de Condición',
  }));
  aux2 = leftJoin(aux2, ticketsAux.map((r) => ({ SC_TICKET: r.TPL_TICKET, SC_EXCLUYE_COBRO_GASTOS: r.EXCLUYE })), ['SC_TICKET']);
  aux2 = leftJoin(aux2, dedupe(aplicaciones).map((r) => ({ SC_CNV_NUMERO: r.CONF_VENTA, FECHA_MINIMA: r.FECHA_MINIMA })), ['SC_CNV_NUMERO']);

  // Si el ticket tiene alguna condición exacta vigente, quedan solo esas filas.
  const pendConf = aux2.filter((r) => r.CON_ESTADO_CONDICION === 'Pendiente de Confirmar');
  const aConfirmar = valuesOf(pendConf, 'SC_TICKET');
  aux2 = concatenate(pendConf, aux2.filter((r) => !aConfirmar.has(r.SC_TICKET)));

  // Pasada 2: condiciones genéricas por especie-cosecha-productor.
  let pend2 = aux2
    .filter((r) => r.CON_ESTADO_CONDICION === 'Pendiente de Condición')
    .map((r) => {
      const o = { KEY_SIN_CONDICION_2: cat(trim(r.SC_TIP_ESPECIE), '-', trim(r.SC_TIP_COSECHA), '-', trim(r.SC_CNV_PRODUCTOR)) };
      for (const c of SC_CAMPOS) o[c] = r[c] ?? null;
      o.CON_ESTADO_CONDICION = 'Pendiente de Confirmar';
      return o;
    });
  pend2 = innerJoin(
    pend2,
    generales
      .filter((r) => generico(r.CAMPO) || generico(r.PLANTA) || generico(r.DESTINO))
      .map((r) => ({ KEY_SIN_CONDICION_2: cat(trim(r.PAB_ESPECIE), '-', trim(r.PAB_COSECHA), '-', trim(r.PRODUCTOR)), ...CAMPOS_CON(r) })),
    ['KEY_SIN_CONDICION_2'],
  );
  const conFinal = pend2
    .filter((r) => vigente(r.SC_TIP_FECHA, r.CON_PAB_FECHA_VIGENCIA, r.CON_PAB_FECHA_VIGENCIA_HASTA))
    .map((r) => ({ ...r, SC_TICKET_A_CONFIRMAR_2: r.SC_TICKET }));
  const genericos = valuesOf(conFinal, 'SC_TICKET');
  const SIN_CONDICION = concatenate(aux2.filter((r) => !genericos.has(r.SC_TICKET)), conFinal);

  log('Sin Condición', { SIN_CONDICION: SIN_CONDICION.length, tickets: valuesOf(SIN_CONDICION, 'SC_TICKET').size });
  return SIN_CONDICION;
}

function cmp(a, b) {
  if (a === b) return 0;
  if (isNull(a)) return -1;
  if (isNull(b)) return 1;
  const na = num(a);
  const nb = num(b);
  if (na !== null && nb !== null) return na - nb;
  return String(a) < String(b) ? -1 : 1;
}

export function estados({ log, PENDIENTES_FACTURAR, PENDIENTES_APLICAR, SIN_CONDICION, CONFIRMACIONES_VENTAS }) {
  let a1 = dedupe(PENDIENTES_FACTURAR.map((r) => ({ ESTADO_LINK_TICKET: r.TICKET, ESTADO_PFAC_PAB_ESTADO: r.PFAC_PAB_ESTADO })));
  a1 = outerJoin(a1, dedupe(PENDIENTES_APLICAR.map((r) => ({ ESTADO_LINK_TICKET: r.PAP_TICKET, ESTADO_SIN_APLICAR: 'Si' }))), ['ESTADO_LINK_TICKET']);
  let a2 = dedupe(a1.map((r) => ({ ESTADO_LINK_TICKET: r.ESTADO_LINK_TICKET, ESTADO_PFAC_PAB_ESTADO: r.ESTADO_PFAC_PAB_ESTADO ?? null, ESTADO_SIN_APLICAR: isNull(r.ESTADO_SIN_APLICAR) ? 'No' : 'Sí' })));
  a2 = dedupe(
    outerJoin(
      a2,
      SIN_CONDICION.map((r) => ({ ESTADO_LINK_TICKET: ticketTxt(r.SC_TIP_SUCURSAL, r.SC_TIP_NUMERO), ESTADO_CONF_COND: r.CON_ESTADO_CONDICION, ESTADO_CONDICION: 'Sí' })),
      ['ESTADO_LINK_TICKET'],
    ),
  );
  const a3 = a2.map((r) => ({
    ...r,
    ESTADO_1: eq(r.ESTADO_SIN_APLICAR, 'Sí')
      ? 'Pendiente de Aplicar'
      : eq(r.ESTADO_CONDICION, 'Sí')
        ? r.ESTADO_CONF_COND
        : !isNull(r.ESTADO_PFAC_PAB_ESTADO)
          ? eq(r.ESTADO_PFAC_PAB_ESTADO, 'C')
            ? 'Confirmado'
            : 'Pendiente de Confirmar'
          : 'Pendiente de Condición',
  }));
  let a4 = dedupe(CONFIRMACIONES_VENTAS.map((r) => ({ ESTADO_LINK_TICKET: ticketTxt(r.TICKET_SUCURSAL, r.TICKET_NUMERO), ESTADO_LIQUIDACION: r.ESTADO_PENDIENTE_LIQUIDACION })));
  a4 = outerJoin(a4, dedupe(a3), ['ESTADO_LINK_TICKET']);
  const Estado_Final = dedupe(a4.map((r) => ({ ...r, ESTADO_FINAL: isNull(r.ESTADO_1) ? 'Facturado' : r.ESTADO_1 })));
  log('Estados', { Estado_Final: Estado_Final.length });
  return Estado_Final;
}
