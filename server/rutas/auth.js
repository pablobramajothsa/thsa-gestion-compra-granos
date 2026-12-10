// Ingreso: con Microsoft (estándar SSO THSA §4, rutas /api/auth/entra/*) y con contraseña.
// Las dos formas terminan en el mismo JWT propio de la app.

import { Router } from 'express';
import * as entra from '../lib/entraId.js';
import { crearUsuario, actualizarUsuario, usuarioPorEmail, usuarioPorOid, usuarioPublico } from '../lib/db.js';
import { emitirToken, requiereUsuario, verificarPassword } from '../lib/sesion.js';

export const rutasAuth = Router();

/** Resuelve quién entra con la identidad que validó Microsoft. { usuario } o { error }. */
export function resolverIngreso({ oid, email, nombre }) {
  let u = usuarioPorOid(oid);
  if (!u) {
    const porCorreo = usuarioPorEmail(email);
    if (porCorreo && porCorreo.entra_oid && porCorreo.entra_oid !== oid) {
      // Mismo correo, otra persona de Entra (correo reasignado): no hereda el usuario.
      console.warn(`[entra] ${email} ingresó con un oid distinto al vinculado (usuario ${porCorreo.id}); rechazado.`);
      return { error: 'sin_alta' };
    }
    if (porCorreo) {
      u = actualizarUsuario(porCorreo.id, { entra_oid: oid }); // primer ingreso: se vincula el oid
      console.log(`[entra] usuario ${u.id} (${email}) vinculado a su cuenta de Microsoft.`);
    }
  }
  if (!u) {
    const inicial = (process.env.SUPER_ADMIN_INICIAL || '').trim().toLowerCase();
    if (inicial && inicial === email.toLowerCase()) {
      u = crearUsuario({ email, nombre, rol: 'admin', entra_oid: oid, creado_por: 'SUPER_ADMIN_INICIAL' });
      console.log(`[entra] ${email} entró como primer administrador (SUPER_ADMIN_INICIAL).`);
    }
  }
  if (!u) {
    console.log(`[entra] ${email} se autenticó en Microsoft pero no tiene alta en la app.`);
    return { error: 'sin_alta' };
  }
  if (!u.activo) return { error: 'inactivo' };
  const ahora = new Date().toISOString();
  return { usuario: actualizarUsuario(u.id, { ultimo_login_entra: ahora, ultimo_login: ahora }) };
}

// ---------------------------------------------------------------- Microsoft

rutasAuth.get('/api/auth/entra/estado', (_req, res) => {
  res.json({ configurado: entra.configurado() });
});

// La URL va en el cuerpo, no como redirección: un proxy (IIS/ARR) reescribe el Location (§4).
rutasAuth.get('/api/auth/entra/inicio', (req, res) => {
  if (!entra.configurado()) return res.status(503).json({ error: 'El ingreso con Microsoft no está configurado.' });
  res.json({ url: entra.urlInicio({ silencioso: req.query.silencioso === '1' }) });
});

// Vuelta de Microsoft. Redirecciones relativas, que ningún proxy toca. El token viaja en el fragmento.
rutasAuth.get('/api/auth/entra/callback', async (req, res) => {
  const volver = (frag) => res.redirect(302, '/login#' + new URLSearchParams(frag));
  const flujo = entra.consumirFlujo(req.query.state);
  if (req.query.error) {
    const sinSesion = ['login_required', 'interaction_required', 'consent_required', 'account_selection_required'].includes(req.query.error);
    if (flujo?.silencioso && sinSesion) return volver({ error: 'login_required' });
    console.warn('[entra] Microsoft devolvió error:', req.query.error, String(req.query.error_description || '').slice(0, 300));
    return volver({ error: 'microsoft' });
  }
  if (!flujo) return volver({ error: 'estado_invalido' });
  if (!req.query.code) return volver({ error: 'microsoft' });
  let identidad;
  try {
    identidad = await entra.canjearCodigo(String(req.query.code), flujo);
  } catch (err) {
    console.error('[entra] no se pudo completar el ingreso:', err.message);
    return volver({ error: err.microsoft ? 'config' : 'token' });
  }
  const r = resolverIngreso(identidad);
  if (r.error) return volver({ error: r.error });
  return volver({ token: await emitirToken(r.usuario) });
});

// Datos públicos para MSAL.js en el navegador. Nunca el secreto.
rutasAuth.get('/api/auth/entra/cliente', (_req, res) => {
  if (!entra.configurado()) return res.status(503).json({ error: 'El ingreso con Microsoft no está configurado.' });
  const c = entra.leerConfig();
  res.json({ tenantId: c.tenantId, clientId: c.clientId });
});

// ---------------------------------------------------------------- contraseña

const intentos = new Map(); // ip|email → { n, desde }
const MAX_INTENTOS = 8;
const VENTANA = 15 * 60 * 1000;

rutasAuth.post('/api/auth/login', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const clave = `${req.ip}|${email}`;
  const i = intentos.get(clave);
  if (i && Date.now() - i.desde < VENTANA && i.n >= MAX_INTENTOS) {
    return res.status(429).json({ error: 'Demasiados intentos. Esperá 15 minutos y probá de nuevo.' });
  }
  const u = email ? usuarioPorEmail(email) : null;
  const ok = !!u && u.activo && (await verificarPassword(password, u.password_hash));
  if (!ok) {
    const n = i && Date.now() - i.desde < VENTANA ? i.n + 1 : 1;
    intentos.set(clave, { n, desde: n === 1 ? Date.now() : i.desde });
    return res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
  }
  intentos.delete(clave);
  actualizarUsuario(u.id, { ultimo_login: new Date().toISOString() });
  res.json({ token: await emitirToken(u) });
});

rutasAuth.get('/api/me', requiereUsuario, (req, res) => {
  res.json(usuarioPublico(req.usuario));
});
