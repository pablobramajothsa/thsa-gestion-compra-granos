// Servidor de Gestión de Compras de Granos: pone a escuchar la app y programa los recálculos.

import './lib/env.js';
import { crearApp } from './app.js';
import { refrescar } from './lib/motor.js';
import * as entra from './lib/entraId.js';

const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 3010);
const REFRESCO_MINUTOS = Number(process.env.REFRESCO_MINUTOS ?? 60);

const app = crearApp();

app.listen(PORT, HOST, () => {
  console.log(`Gestión de Compras de Granos en http://${HOST}:${PORT}`);
  const c = entra.estadoConfig();
  console.log(c.configurado ? `[entra] ingreso con Microsoft activo; URI de retorno ${c.redirect_uri}` : '[entra] ingreso con Microsoft sin configurar: solo usuario y contraseña.');
  if (c.error) console.error('[entra]', c.error);
  refrescar();
  if (REFRESCO_MINUTOS > 0) setInterval(refrescar, REFRESCO_MINUTOS * 60000).unref();
});
