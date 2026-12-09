// Motor de cálculo: corre el modelo (traducción del LoadScript) y guarda en memoria
// las tablas resultantes. Evita corridas simultáneas y registra tiempos y errores.

import { construirModelo } from '../modelo/index.js';
import { lecturas, limpiarCache } from './fuentes.js';

// Tablas que usan las pantallas. El resto (maestros intermedios de cientos de miles de
// filas) se descarta al terminar cada corrida para no ocupar memoria.
const EN_MEMORIA = new Set([
  'PENDIENTES_FACTURAR', 'PENDIENTES_APLICAR', 'SIN_CONDICION', 'CONFIRMACIONES_VENTAS', 'Estado_Final', 'EXCLUYE_COBRO_GASTOS',
]);

const estado = {
  corriendo: null, // Promise
  ultimo: null, // { inicio, fin, ms, ok, error, pasos, lecturas }
  tablas: null, // { NOMBRE: rows }
  conteos: null, // { NOMBRE: filas } de todas las tablas de la corrida
};

export function getEstado() {
  return {
    corriendo: !!estado.corriendo,
    ultimo: estado.ultimo,
    tablas: estado.conteos,
  };
}

export function getTabla(nombre) {
  return estado.tablas ? estado.tablas[nombre] : undefined;
}

export function refrescar() {
  if (estado.corriendo) return estado.corriendo;
  const inicio = new Date();
  lecturas.length = 0;
  const pasos = [];
  const log = (paso, extra) => {
    pasos.push({ paso, ms: Date.now() - inicio.getTime(), ...extra });
    console.log(`[motor] ${paso}`, extra ? JSON.stringify(extra) : '');
  };
  estado.corriendo = (async () => {
    try {
      const tablas = await construirModelo({ log, hoy: new Date() });
      estado.conteos = Object.fromEntries(Object.entries(tablas).map(([k, v]) => [k, v.length]));
      estado.tablas = Object.fromEntries(Object.entries(tablas).filter(([k]) => EN_MEMORIA.has(k)));
      estado.ultimo = { inicio, fin: new Date(), ms: Date.now() - inicio.getTime(), ok: true, pasos, lecturas: [...lecturas] };
    } catch (err) {
      console.error('[motor] error', err);
      estado.ultimo = {
        inicio,
        fin: new Date(),
        ms: Date.now() - inicio.getTime(),
        ok: false,
        error: String(err && err.message ? err.message : err),
        pasos,
        lecturas: [...lecturas],
      };
    } finally {
      await limpiarCache();
      estado.corriendo = null;
    }
    return estado.ultimo;
  })();
  return estado.corriendo;
}
