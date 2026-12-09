// Orquesta el modelo en el mismo orden que el LoadScript de QlikView.
// Etapa 1: pestañas de la Parte 1 (Main 23 → Estados).
// Pendientes para la etapa 2: Fijar Precio / TC, Certificar, Liquidaciones,
// Nivel de Servicio, LINK, RESUMEN, Cartas de Porte y Documentación.

import { main23 } from './main23.js';
import { adicionales } from './adicionales.js';
import { pendLiquidar, excluyeCobroGastos } from './pendLiquidar.js';
import { maestroConfirmaciones, pendFacturar, pendAplicar } from './pendFacturar.js';
import { sinCondicion, estados } from './sinCondicion.js';
import { precargar } from '../lib/fuentes.js';

export async function construirModelo({ log, hoy = new Date() }) {
  // Lanza todas las consultas a Oracle juntas; calcular() las va tomando a medida que las necesita.
  await precargar(() => calcular({ log: () => {}, hoy }));
  return calcular({ log, hoy });
}

async function calcular({ log, hoy }) {
  const ticketsCondiciones = await main23({ log });
  const ad = await adicionales({ log });
  const ticketsAux = await excluyeCobroGastos();
  const CONFIRMACIONES_VENTAS = await pendLiquidar({ log, hoy, ticketsAux });
  const maestro = await maestroConfirmaciones({ log, ticketsCondiciones, pab: ad._pab });
  const { PENDIENTES_FACTURAR, PENDIENTES_FACTURAR_AUX } = await pendFacturar({ log, maestro, pab: ad._pab });
  const PENDIENTES_APLICAR = await pendAplicar({ log });
  const SIN_CONDICION = await sinCondicion({ log, ticketsAux });
  const Estado_Final = estados({ log, PENDIENTES_FACTURAR, PENDIENTES_APLICAR, SIN_CONDICION, CONFIRMACIONES_VENTAS });

  return {
    TICKETS_CONDICIONES: ticketsCondiciones,
    CFV: ad.CFV,
    PARAMETROS_GASTOS: ad.PARAMETROS_GASTOS,
    CONDICIONES_SECUNDARIAS: ad.CONDICIONES_SECUNDARIAS,
    TICKETS_FACTURADOS: ad.TICKETS_FACTURADOS,
    CONFIRMACIONES_VENTAS,
    MAESTRO_CONFIRMACIONES: maestro,
    PENDIENTES_FACTURAR_AUX,
    PENDIENTES_FACTURAR,
    PENDIENTES_APLICAR,
    SIN_CONDICION,
    Estado_Final,
    // Tickets marcados "excluye cobro de gastos" (los reportes ocultan su número).
    EXCLUYE_COBRO_GASTOS: ticketsAux.filter((r) => r.EXCLUYE === 'Sí'),
  };
}
