// Servidor de Gestión de Compras de Granos: sirve la app (../app) y la API de reportes.

import './lib/env.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import { refrescar, getEstado, getTabla } from './lib/motor.js';
import { origenDatos } from './lib/fuentes.js';
import { REPORTES, vistaReporte, filasReporte } from './reportes/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 3010);
const REFRESCO_MINUTOS = Number(process.env.REFRESCO_MINUTOS ?? 60);

const app = express();
app.disable('x-powered-by');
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
app.use(express.json());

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

app.use(express.static(path.join(__dirname, '..', 'app'), { extensions: ['html'] }));

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Error interno' });
});

app.listen(PORT, HOST, () => {
  console.log(`Gestión de Compras de Granos en http://${HOST}:${PORT}`);
  refrescar();
  if (REFRESCO_MINUTOS > 0) setInterval(refrescar, REFRESCO_MINUTOS * 60000).unref();
});
