// Administración (solo rol admin): ABM de usuarios (estándar SSO THSA §10) y configuración de
// Microsoft (§8): /api/usuarios, /api/admin/entra-config, /api/admin/entra/directorio.

import { Router } from 'express';
import * as entra from '../lib/entraId.js';
import {
  ROLES, actualizarUsuario, contarAdminsActivos, crearUsuario, listarUsuarios, setConfig, usuarioPorEmail, usuarioPorId, usuarioPorOid, usuarioPublico,
} from '../lib/db.js';
import { hashPassword, passwordValida, requiereRol, requiereUsuario } from '../lib/sesion.js';

export const rutasAdmin = Router();
rutasAdmin.use(['/api/usuarios', '/api/admin'], requiereUsuario, requiereRol('admin'));

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const MSJ_PASSWORD = 'La contraseña tiene que tener al menos 10 caracteres.';

function errorGraph(res, err) {
  console.error('[entra] Graph:', err.message);
  if (err.status === 403 || err.status === 401) {
    return res.status(502).json({ error: 'Microsoft no deja buscar en el directorio: falta el permiso de aplicación User.ReadBasic.All con consentimiento de administrador.' });
  }
  if (err.microsoft) return res.status(502).json({ error: entra.traducirError(err.message).mensaje });
  return res.status(502).json({ error: 'No se pudo consultar el directorio de Microsoft. Probá de nuevo en unos minutos.' });
}

// ---------------------------------------------------------------- usuarios

rutasAdmin.get('/api/usuarios', (_req, res) => {
  res.json({ usuarios: listarUsuarios().map(usuarioPublico), roles: ROLES, sso: entra.configurado() });
});

rutasAdmin.post('/api/usuarios', async (req, res) => {
  const b = req.body || {};
  const rol = String(b.rol || '');
  if (!ROLES.includes(rol)) return res.status(400).json({ error: 'Elegí un rol válido.' });
  const password = b.password ? String(b.password) : '';
  if (password && !passwordValida(password)) return res.status(400).json({ error: MSJ_PASSWORD });

  let email;
  let nombre;
  let oid = null;
  if (b.entra_oid) {
    // Alta desde el directorio: la persona se vuelve a pedir a Microsoft por oid.
    if (!entra.configurado()) return res.status(400).json({ error: 'El ingreso con Microsoft no está configurado.' });
    let p;
    try {
      p = await entra.personaPorOid(String(b.entra_oid));
    } catch (err) {
      return errorGraph(res, err);
    }
    if (!p) return res.status(404).json({ error: 'Esa persona no está en el directorio de la empresa.' });
    if (usuarioPorOid(p.oid)) return res.status(409).json({ error: `${p.nombre} ya tiene usuario en la app.` });
    ({ email, nombre, oid } = p);
  } else {
    email = String(b.email || '').trim().toLowerCase();
    nombre = String(b.nombre || '').trim();
    if (!EMAIL.test(email)) return res.status(400).json({ error: 'Ingresá un correo válido.' });
    if (!nombre) return res.status(400).json({ error: 'Ingresá el nombre.' });
    // Sin SSO, un usuario sin contraseña no tendría forma de entrar.
    if (!password && !entra.configurado()) return res.status(400).json({ error: 'Sin el ingreso con Microsoft configurado, la contraseña es obligatoria.' });
  }
  if (usuarioPorEmail(email)) return res.status(409).json({ error: `Ya existe un usuario con el correo ${email}.` });
  const u = crearUsuario({ email, nombre, rol, entra_oid: oid, password_hash: password ? await hashPassword(password) : null, creado_por: req.usuario.email });
  console.log(`[usuarios] ${req.usuario.email} dio de alta a ${u.email} (${u.rol}).`);
  res.status(201).json(usuarioPublico(u));
});

rutasAdmin.put('/api/usuarios/:id', async (req, res) => {
  const u = usuarioPorId(Number(req.params.id));
  if (!u) return res.status(404).json({ error: 'El usuario no existe.' });
  const b = req.body || {};
  const yo = u.id === req.usuario.id;
  const cambios = {};

  if (b.nombre !== undefined) {
    const n = String(b.nombre).trim();
    if (!n) return res.status(400).json({ error: 'El nombre no puede quedar vacío.' });
    cambios.nombre = n;
  }
  if (b.email !== undefined) {
    const e = String(b.email).trim().toLowerCase();
    if (!EMAIL.test(e)) return res.status(400).json({ error: 'Ingresá un correo válido.' });
    const otro = usuarioPorEmail(e);
    if (otro && otro.id !== u.id) return res.status(409).json({ error: `Ya existe un usuario con el correo ${e}.` });
    cambios.email = e;
  }
  if (b.rol !== undefined && b.rol !== u.rol) {
    if (yo) return res.status(400).json({ error: 'No podés cambiar tu propio rol.' });
    if (!ROLES.includes(b.rol)) return res.status(400).json({ error: 'Elegí un rol válido.' });
    cambios.rol = b.rol;
  }
  if (b.activo !== undefined && !!b.activo !== !!u.activo) {
    if (yo) return res.status(400).json({ error: 'No podés darte de baja a vos mismo.' });
    cambios.activo = b.activo ? 1 : 0;
  }
  const dejaDeSerAdmin = u.rol === 'admin' && u.activo && (cambios.rol && cambios.rol !== 'admin' || cambios.activo === 0);
  if (dejaDeSerAdmin && contarAdminsActivos() <= 1) return res.status(400).json({ error: 'Tiene que quedar al menos un administrador activo.' });

  if (b.password) {
    if (!passwordValida(String(b.password))) return res.status(400).json({ error: MSJ_PASSWORD });
    cambios.password_hash = await hashPassword(String(b.password));
  } else if (b.quitar_password) {
    if (!entra.configurado()) return res.status(400).json({ error: 'Sin el ingreso con Microsoft configurado, el usuario necesita contraseña.' });
    cambios.password_hash = null;
  }
  const nuevo = actualizarUsuario(u.id, cambios);
  console.log(`[usuarios] ${req.usuario.email} modificó a ${nuevo.email}: ${Object.keys(cambios).map((k) => (k === 'password_hash' ? 'contraseña' : k)).join(', ') || 'sin cambios'}.`);
  res.json(usuarioPublico(nuevo));
});

// ---------------------------------------------------------------- configuración de Microsoft

rutasAdmin.get('/api/admin/entra-config', (_req, res) => {
  res.json(entra.estadoConfig());
});

rutasAdmin.put('/api/admin/entra-config', (req, res) => {
  const b = req.body || {};
  const texto = (v) => (v === undefined || v === null ? undefined : String(v).trim());
  const tenant = texto(b.tenant_id);
  const client = texto(b.client_id);
  const base = texto(b.app_base_url)?.replace(/\/$/, '');
  const vence = texto(b.secreto_vence);
  if (tenant && !entra.esGuid(tenant)) return res.status(400).json({ error: 'El Id. de directorio (inquilino) tiene que ser un GUID.' });
  if (client && !entra.esGuid(client)) return res.status(400).json({ error: 'El Id. de aplicación (cliente) tiene que ser un GUID.' });
  if (base && !entra.urlBaseValida(base + '/')) return res.status(400).json({ error: 'La URL de la app tiene que ser https://… (http solo para localhost), sin ruta.' });
  if (vence && !FECHA.test(vence)) return res.status(400).json({ error: 'El vencimiento va como AAAA-MM-DD.' });

  if (tenant !== undefined) setConfig('entra_tenant_id', tenant);
  if (client !== undefined) setConfig('entra_client_id', client);
  if (base !== undefined) setConfig('app_base_url', base);
  if (vence !== undefined) setConfig('entra_secret_vence', vence);
  // Secreto: ausente = no se toca; cadena vacía explícita = se borra.
  if (b.client_secret !== undefined && b.client_secret !== null) setConfig('entra_client_secret', String(b.client_secret).trim());
  console.log(`[entra] ${req.usuario.email} cambió la configuración de Microsoft.`);
  res.json(entra.estadoConfig());
});

rutasAdmin.post('/api/admin/entra-config/probar', async (_req, res) => {
  if (!entra.configurado()) return res.json({ ok: false, mensaje: 'Faltan datos: inquilino, aplicación, secreto y URL de la app.' });
  res.json(await entra.probar());
});

rutasAdmin.get('/api/admin/entra/directorio', async (req, res) => {
  if (!entra.configurado()) return res.status(400).json({ error: 'El ingreso con Microsoft no está configurado.' });
  try {
    const personas = await entra.buscarDirectorio(req.query.buscar);
    res.json(personas.map((p) => ({ ...p, ya_en_app: !!(usuarioPorOid(p.oid) || usuarioPorEmail(p.email)) })));
  } catch (err) {
    errorGraph(res, err);
  }
});
