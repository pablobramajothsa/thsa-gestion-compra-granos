// Arma la app Express (sin escuchar): API de reportes, ingreso, administración y front estático.
// server.js la pone a escuchar; las pruebas la usan directo.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import { refrescar, getEstado, getTabla } from './lib/motor.js';
import { origenDatos } from './lib/fuentes.js';
import { abrirDb } from './lib/db.js';
import { requiereUsuario } from './lib/sesion.js';
import { REPORTES, vistaReporte, filasReporte } from './reportes/index.js';
import { rutasAuth } from './rutas/auth.js';
import { rutasAdmin } from './rutas/admin.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function crearApp() {
  abrirDb();
  const app = express();
  app.disable('x-powered-by');
  // Detrás de IIS/ARR u otro proxy de la red interna: req.ip es la del navegador.
  app.set('trust proxy', process.env.TRUST_PROXY || 'loopback, uniquelocal');
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: true,
        directives: { 'upgrade-insecure-requests': null },
      },
      hsts: false,
    }),
  );
  app.use(compression());
  app.use(express.json({ limit: '100kb' }));

  app.use(rutasAuth);
  app.use(rutasAdmin);

  // Todo lo demás de /api requiere sesión.
  app.use('/api', requiereUsuario);

  app.get('/api/estado', (_req, res) => res.json({ ...getEstado(), origen: origenDatos() }));

  app.post('/api/refrescar', async (_req, res) => {
    const r = await refrescar();
    res.json(r);
  });

  app.get('/api/reportes', (_req, res) => {
    res.json(
      REPORTES.map((r) => ({
        id: r.id,
        titulo: r.titulo,
        grupo: r.grupo,
        icono: r.icono,
        descripcion: r.descripcion,
        filas: getTabla(r.tabla) ? filasReporte(r, getTabla, getEstado().ultimo) : null,
      })),
    );
  });

  app.get('/api/reportes/:id', (req, res) => {
    const def = REPORTES.find((r) => r.id === req.params.id);
    if (!def) return res.status(404).json({ error: 'Reporte inexistente' });
    if (!getTabla(def.tabla)) return res.status(503).json({ error: 'Los datos todavía se están calculando. Probá en unos segundos.' });
    res.json(vistaReporte(def, getTabla, getEstado().ultimo));
  });

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Ruta inexistente' }));

  app.use(express.static(path.join(__dirname, '..', 'app'), { extensions: ['html'] }));

  app.use((err, _req, res, _next) => {
    console.error(err);
    res.status(500).json({ error: 'Error interno' });
  });
  return app;
}
