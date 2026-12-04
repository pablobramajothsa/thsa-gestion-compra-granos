// Pestañas "AUX: Confirmaciones Total" (MAESTRO_CONFIRMACIONES) y "Pendientes de Facturar".
// Especificación: docs/analisis-script-parte1.md §5 y §6.

import { qvd, excel } from '../lib/fuentes.js';
import { cat, num, numFmt, trim, leftJoin, valuesOf } from '../lib/qlik.js';
import { ticketTxt, dedupe } from './comunes.js';

const CAMPOS_PF = [
  'TIP_SUCURSAL', 'TIP_NUMERO', 'TIP_CAMPO', 'TIP_LOTE', 'CAM_DESCRIPCION', 'TIP_ESPECIE', 'TIP_COSECHA', 'ECO_DESCRIPCION',
  'TIP_FECHA', 'TIP_PLANTA', 'PLA_DESCRIPCION', 'TIP_HUMEDAD', 'TIP_MERMA_HUMEDAD', 'TIP_MERMA_ZARANDEO', 'TIP_MERMA_VOLATIL',
  'TIP_KILOS_TOTAL', 'TIP_KILOS_TARA', 'TIP_KILOS_BRUTOS', 'TIP_KILOS_HUMEDAD', 'TIP_KILOS_ZARANDEO', 'TIP_KILOS_VOLATIL',
  'TIP_KILOS_NETOS', 'TIP_TRANSPORTISTA', 'TRANSPORTISTA', 'TIP_EMPRESA_TRANSPORTE', 'EMPRESA_TRANSPORTE', 'TIP_COBRA_ACARREO',
  'TIP_LIQUIDA_VIAJE', 'TIP_KM_ACARREO', 'TIP_CODIGO_TARIFA_ACARREO', 'TIP_TARIFA_ACARREO', 'TIP_CODIGO_TARIFA_FUMIGADA',
  'TIP_TARIFA_FUMIGADA', 'TIP_VERIFICADO', 'TIP_CODIGO_COMP_EXTERNO', 'TIP_SUCURSAL_COMP_EXTERNO', 'TIP_NUMERO_COMP_EXTERNO',
  'TIP_COBRA_FUMIGADA', 'TICKET', 'EXTERNO', 'COD_DESTINO', 'DSC_DESTINO', 'KILOS_AFORO', 'TRANSFIERE_AFORO',
  'NO_USA_FLETE_SEGUN_CALIDAD', 'IPL_APLICA_ZARANDEO', 'DESCRIPCIÓN_LOTE', 'TFL_DESCRIPCION', 'IPL_PATENTE_CAMION',
  'IPL_PATENTE_ACOPLADO', 'SILOBOLSA', 'IPL_PUNTO_INGRESO', 'IPL_NUMERO_INGRESO', 'INDICADOR', 'IPL_GRADO', 'IPL_FACTOR',
  'PRODUCTOR_BALANZA', 'NOMBRE_PRODUCTOR_BALANZA', 'SILO', 'SILO_DESCRIPCION',
];

/** MAESTRO_CONFIRMACIONES: aplicación ticket → confirmación → condición comercial. */
export async function maestroConfirmaciones({ log, ticketsCondiciones, pab }) {
  const ape = await qvd('ext:DATA_APLICACIONES_ENTREGAS.QVD', ['APE_CNV_SUCURSAL', 'APE_CNV_NUMERO', 'APE_CNV_VENTA_CANJE', 'APE_SUCURSAL', 'APE_NUMERO', 'APE_KILOS_NETOS', 'APE_KILOS_BRUTOS']);
  let m = ape.map((r) => ({
    PFAC_CONFIRMACION: cat(numFmt(r.APE_CNV_SUCURSAL, '0000'), '-', numFmt(r.APE_CNV_NUMERO, '00000000'), ' ', trim(r.APE_CNV_VENTA_CANJE)),
    APE_TICKET: ticketTxt(r.APE_SUCURSAL, r.APE_NUMERO),
    PFAC_CNV_NUMERO: r.APE_CNV_NUMERO,
    APE_KILOS_NETOS_CONFIRMACION: r.APE_KILOS_NETOS,
    APE_KILOS_BRUTOS_CONFIRMACION: r.APE_KILOS_BRUTOS,
  }));
  m = leftJoin(
    m,
    ticketsCondiciones.map((r) => ({
      APE_TICKET: ticketTxt(r.SUCURSAL_TICKET, r.NUMERO_TICKET),
      PFAC_CNV_NUMERO: r.CNV_NUMERO,
      PFAC_NUMERO_CONDICION: r.PAB_NUMERO_CONDICION,
      KEY_CONDICION: r.PAB_NUMERO_CONDICION,
    })),
    ['APE_TICKET', 'PFAC_CNV_NUMERO'],
  );
  m = leftJoin(
    m,
    pab.map((r) => ({
      KEY_CONDICION: r.PAB_NUMERO_CONDICION,
      PFAC_PREFIJO_CONDICION: r.PAB_PREFIJO_CONDICION,
      PAB_CAMPO_CONFIRMACION: num(r.PAB_CAMPO),
      PAB_COSECHA_CONFIRMACION: num(r.PAB_COSECHA),
      PAB_PLANTA_CONFIRMACION: num(r.PAB_PLANTA),
    })),
    ['KEY_CONDICION'],
  );
  log('Maestro de confirmaciones', { filas: m.length });
  return m;
}

export async function pendFacturar({ log, maestro, pab }) {
  const src = await qvd('ext:DATA_TKS_PENDIENTES_FACTURAR.QVD', CAMPOS_PF);
  let aux = src.map((r) => {
    const { ECO_DESCRIPCION, ...resto } = r;
    return { ...resto, DESC_ESPECIE: ECO_DESCRIPCION, KEY_TICKET: cat(r.TICKET, '-', num(r.TIP_CAMPO), '-', num(r.TIP_COSECHA), '-', num(r.TIP_PLANTA)) };
  });
  const tickets = valuesOf(aux, 'TICKET');
  aux = leftJoin(aux, maestro.filter((r) => tickets.has(r.APE_TICKET)).map((r) => ({ ...r, TICKET: r.APE_TICKET, APE_TICKET22: r.APE_TICKET })), ['TICKET']);
  const PENDIENTES_FACTURAR_AUX = aux;

  let pf = dedupe(
    aux.map((r) => {
      const o = {
        KEY_CONDICION_VENTA: cat(trim(r.TIP_ESPECIE), '-', trim(r.TIP_COSECHA), '-', trim(r.PRODUCTOR_BALANZA), '-', trim(r.TIP_CAMPO), '-', trim(r.TIP_PLANTA), '-', trim(r.COD_DESTINO)),
      };
      for (const c of CAMPOS_PF) if (c !== 'ECO_DESCRIPCION') o[c] = r[c];
      o.DESC_ESPECIE = r.DESC_ESPECIE;
      o.PFAC_NUMERO_CONDICION = r.PFAC_NUMERO_CONDICION;
      o.PFAC_PREFIJO_CONDICION = r.PFAC_PREFIJO_CONDICION;
      o.PFAC_CNV_NUMERO = r.PFAC_CNV_NUMERO;
      o.APE_KILOS_BRUTOS_CONFIRMACION = r.APE_KILOS_BRUTOS_CONFIRMACION;
      o.APE_KILOS_NETOS_CONFIRMACION = r.APE_KILOS_NETOS_CONFIRMACION;
      o.KEY_TICKET = r.KEY_TICKET;
      return o;
    }),
  );
  pf = leftJoin(
    pf,
    pab.map((r) => ({
      PFAC_PAB_ESTADO: r.PAB_ESTADO,
      PFAC_PREFIJO_CONDICION: r.PAB_PREFIJO_CONDICION,
      PFAC_NUMERO_CONDICION: r.PAB_NUMERO_CONDICION,
      PFAC_FECHA_HORA_CONFIRMACION: r.PAB_FECHA_HORA_CONFIRMACION,
      PFAC_FECHA_HORA_ALTA: r.PAB_FECHA_HORA_ALTA,
      PFAC_FECHA_VIGENCIA: r.PAB_FECHA_VIGENCIA,
      PFAC_FECHA_VIGENCIA_HASTA: r.PAB_FECHA_VIGENCIA_HASTA,
      PFAC_FECHA_MODIFICACION: r.PAB_FECHA_HORA_MODIFICACION,
    })),
    ['PFAC_PREFIJO_CONDICION', 'PFAC_NUMERO_CONDICION'],
  );
  const obs = await excel('interfaces:Gestion Compra de Granos - Pend Facturar.xls', 'Sheet1');
  pf = leftJoin(pf, obs.map((r) => ({ TICKET: r.Ticket ?? null, PFAC_OBSERVACIONES: r.Observaciones ?? null })), ['TICKET']);
  pf = dedupe(pf);
  log('Pendientes de Facturar', { PENDIENTES_FACTURAR: pf.length });
  return { PENDIENTES_FACTURAR: pf, PENDIENTES_FACTURAR_AUX };
}

export async function pendAplicar({ log }) {
  const excl = valuesOf(
    (await excel('int:PendientesAplicarExcluidas.xlsx', 'Hoja1')).map((r) => ({ c: r.Compr ?? null })),
    'c',
  );
  const src = await qvd('ext:DATA_TKS_PENDIENTES_APLICAR.QVD');
  let pa = src
    .filter((r) => !excl.has(r.COMPROBANTE_A_APLICAR))
    .map((r) => ({
      PAP_PRODUCTOR: r.PRODUCTOR,
      PAP_PRODUCTOR_NOMBRE: r.PRODUCTOR_NOMBRE,
      PAP_ESPECIE: r.ESPECIE,
      PAP_ECO_DESCRIPCION: r.ECO_DESCRIPCION,
      PAP_COSECHA: r.COSECHA,
      PAP_FECHA: r.FECHA,
      PAP_COMPROBANTE_A_APLICAR: r.COMPROBANTE_A_APLICAR,
      PAP_TICKET: r.COMPROBANTE_A_APLICAR === null ? null : String(r.COMPROBANTE_A_APLICAR).slice(3),
      PAP_COMPROBANTE_CP: r.COMPROBANTE_CP,
      PAP_PLANTA: r.PLANTA,
      PAP_PLANTA_DESCRIPCION: r.PLANTA_DESCRIPCION,
      PAP_KILOS_TOTAL: r.KILOS_TOTAL,
      PAP_KILOS_NETOS: r.KILOS_NETOS,
      PAP_COMP_A_APLICAR: r.COMP_A_APLICAR,
      PAP_SUCURSAL_A_APLICAR: r.SUCURSAL_A_APLICAR,
      PAP_NUMERO_A_APLICAR: r.NUMERO_A_APLICAR,
      PAP_FECHA_A_APLICAR: r.FECHA_A_APLICAR,
      PAP_KILOS_PENDIENTES: r.KILOS_PENDIENTES,
      PAP_COMP_INGRESO_EGRESO: r.COMP_INGRESO_EGRESO,
      PAP_CODIGO_DESTINO_TK: r.CODIGO_DESTINO_TK,
      PAP_DESCRIPCION_DESTINO_TK: r.DESCRIPCION_DESTINO_TK,
      PAP_APE_KILOS_AJUSTE_REDONDEO: r.APE_KILOS_AJUSTE_REDONDEO,
      PAP_ENT_CODIGO_VENDEDOR: r.ENT_CODIGO_VENDEDOR,
      PAP_NOMBRE_VENDEDOR: r.NOMBRE_VENDEDOR,
      PAP_CAMPO: r.CAMPO,
      PAP_CAMPO_DESCRIPCION: r.CAMPO_DESCRIPCION,
    }));
  const campos = await qvd('ext:Campos_Provincia.QVD', ['CAM_CAMPO', 'CAM_DESCRIPCION', 'CPO_LOCALIDAD', 'CPO_DEPARTAMENTO', 'DEP_NOMBRE', 'DEP_PROVINCIA', 'PRV_NOMBRE']);
  pa = leftJoin(
    pa,
    campos.map((r) => ({ PAP_CAMPO: r.CAM_CAMPO, PAP_CAM_DESC: r.CAM_DESCRIPCION, PAP_CAM_LOCALIDAD: r.CPO_LOCALIDAD, PAP_CAM_DPTO: r.CPO_DEPARTAMENTO, PAP_DPTO_NOMBRE: r.DEP_NOMBRE, PP_PRV: r.DEP_PROVINCIA, PAP_PRV_NOMBRE: r.PRV_NOMBRE })),
    ['PAP_CAMPO'],
  );
  const dest = await qvd('ext:Procedencias_Destinos_Provincia.QVD', ['PDE_CODIGO', 'PDE_DESCRIPCION', 'PDE_CODIGO_POSTAL', 'CPO_LOCALIDAD', 'DEP_DEPARTAMENTO', 'DEP_NOMBRE', 'DEP_PROVINCIA', 'PRV_NOMBRE']);
  pa = leftJoin(
    pa,
    dest.map((r) => ({
      PAP_CODIGO_DESTINO_TK: r.PDE_CODIGO,
      PAP_DESCRIPCION_DESTINO_TK: r.PDE_DESCRIPCION,
      PAP_DEST_COD_POST: r.PDE_CODIGO_POSTAL,
      PAP_DEST_LOCALIDAD: r.CPO_LOCALIDAD,
      PAP_DEST_DPTO: r.DEP_DEPARTAMENTO,
      PAP_DES_DPTO_NOMBRE: r.DEP_NOMBRE,
      PAP_DEST_PRV: r.DEP_PROVINCIA,
      PAP_DEST_PRV_NOMBRE: r.PRV_NOMBRE,
    })),
    ['PAP_CODIGO_DESTINO_TK', 'PAP_DESCRIPCION_DESTINO_TK'],
  );
  log('Pendientes de Aplicar', { PENDIENTES_APLICAR: pa.length });
  return pa;
}
