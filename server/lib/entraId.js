// Servicio Entra ID (estándar SSO THSA §3–§8): configuración, URL de Microsoft, canje del código,
// validación del id_token y búsquedas en el directorio (Graph).
//
// - Flujo Authorization Code + PKCE (S256) con cliente confidencial: el secreto no sale del server.
// - state y nonce de un solo uso, en memoria, 10 minutos.
// - id_token validado con jose: firma RS256 contra las claves del tenant (con rotación por kid),
//   aud, iss, exp, tid y nonce. Se descarta apenas se valida.
// - La configuración se lee en cada uso (base primero, después el .env): cambiarla desde la
//   pantalla vale sin reiniciar.

import { createHash, randomBytes } from 'node:crypto';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { getConfig, hayConfig } from './db.js';
import { descifrar } from './secretos.js';

const AUTORIDAD = () => (process.env.ENTRA_AUTHORITY || 'https://login.microsoftonline.com').replace(/\/$/, '');
const GRAPH = () => (process.env.GRAPH_URL || 'https://graph.microsoft.com').replace(/\/$/, '');
const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TTL_FLUJO = 10 * 60 * 1000;

// ---------------------------------------------------------------- configuración

const ENV = {
  entra_tenant_id: 'ENTRA_TENANT_ID',
  entra_client_id: 'ENTRA_CLIENT_ID',
  entra_client_secret: 'ENTRA_CLIENT_SECRET',
  app_base_url: 'APP_BASE_URL',
};

function secretoDeEntorno() {
  // El instalador lo guarda cifrado con DPAPI (ámbito de la máquina) en ENTRA_CLIENT_SECRET_CIFRADO.
  if (process.env.ENTRA_CLIENT_SECRET_CIFRADO) {
    return descifrar('dpapi:' + process.env.ENTRA_CLIENT_SECRET_CIFRADO, process.env.ORACLE_CIFRADO_AMBITO || 'Usuario');
  }
  return process.env.ENTRA_CLIENT_SECRET || undefined;
}

function origenDe(clave) {
  if (hayConfig(clave)) return 'pantalla';
  if (clave === 'entra_client_secret') return process.env.ENTRA_CLIENT_SECRET_CIFRADO || process.env.ENTRA_CLIENT_SECRET ? 'entorno' : null;
  return process.env[ENV[clave]] ? 'entorno' : null;
}

function valor(clave) {
  const enBase = getConfig(clave);
  if (enBase) return enBase;
  if (clave === 'entra_client_secret') return secretoDeEntorno();
  return process.env[ENV[clave]] || undefined;
}

export function leerConfig() {
  return {
    tenantId: valor('entra_tenant_id'),
    clientId: valor('entra_client_id'),
    secreto: valor('entra_client_secret'),
    baseUrl: (valor('app_base_url') || '').replace(/\/$/, '') || undefined,
    secretoVence: getConfig('entra_secret_vence'),
  };
}

export function configurado() {
  try {
    const c = leerConfig();
    return !!(c.tenantId && c.clientId && c.secreto && c.baseUrl);
  } catch (err) {
    console.error('[entra] no se pudo leer la configuración:', err.message);
    return false;
  }
}

export function redirectUri(baseUrl = leerConfig().baseUrl) {
  return baseUrl ? `${baseUrl}/api/auth/entra/callback` : null;
}

export function esGuid(v) {
  return GUID.test(String(v || ''));
}

/** https, salvo localhost / 127.0.0.1 (Microsoft solo acepta http para localhost). */
export function urlBaseValida(v) {
  try {
    const u = new URL(v);
    if (u.pathname !== '/' || u.search || u.hash) return false;
    if (u.protocol === 'https:') return true;
    return u.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(u.hostname);
  } catch {
    return false;
  }
}

/** Estado para la pantalla de administración. El secreto nunca vuelve en claro. */
export function estadoConfig() {
  let c = {};
  let error = null;
  try {
    c = leerConfig();
  } catch (err) {
    error = err.message;
    c = { tenantId: valor('entra_tenant_id'), clientId: valor('entra_client_id'), baseUrl: valor('app_base_url') };
  }
  const vence = getConfig('entra_secret_vence') || null;
  const diasParaVencer = vence ? Math.ceil((new Date(vence + 'T00:00:00') - new Date(new Date().toDateString())) / 86400000) : null;
  return {
    configurado: !!(c.tenantId && c.clientId && c.secreto && c.baseUrl),
    tenant_id: c.tenantId || '',
    client_id: c.clientId || '',
    app_base_url: c.baseUrl || '',
    secreto: c.secreto ? enmascarar(c.secreto) : '',
    origen: {
      entra_tenant_id: origenDe('entra_tenant_id'),
      entra_client_id: origenDe('entra_client_id'),
      entra_client_secret: origenDe('entra_client_secret'),
      app_base_url: origenDe('app_base_url'),
    },
    secreto_vence: vence,
    dias_para_vencer: diasParaVencer,
    redirect_uri: redirectUri(c.baseUrl ? c.baseUrl.replace(/\/$/, '') : undefined),
    error,
  };
}

function enmascarar(s) {
  return s.length <= 4 ? '••••' : '••••••••' + s.slice(-3);
}

// ---------------------------------------------------------------- errores de Microsoft

const AADSTS = {
  7000215: 'El secreto no es válido: se cargó el Id. del secreto en lugar del Valor. Si ya no se ve el Valor, crear un secreto nuevo en Entra.',
  7000222: 'El secreto venció. Crear uno nuevo en Entra y cargar el Valor.',
  700016: 'No existe una aplicación con ese Id. de aplicación (cliente) en el inquilino.',
  90002: 'No existe ese inquilino. Revisar el Id. de directorio (inquilino).',
  50011: 'La URI de redirección no coincide con la registrada en Entra.',
  500113: 'La app no tiene registrada ninguna URI de redirección en Entra.',
  65001: 'Falta el consentimiento de administrador para los permisos de la app.',
};

export function traducirError(texto) {
  const m = /AADSTS(\d+)/.exec(String(texto || ''));
  if (m && AADSTS[m[1]]) return { codigo: 'AADSTS' + m[1], mensaje: AADSTS[m[1]] };
  if (m) return { codigo: 'AADSTS' + m[1], mensaje: `Microsoft rechazó el pedido (AADSTS${m[1]}). El detalle quedó en el log del servidor.` };
  return { codigo: null, mensaje: 'Microsoft rechazó el pedido. El detalle quedó en el log del servidor.' };
}

// ---------------------------------------------------------------- flujo de ingreso

const flujos = new Map(); // state → { nonce, verifier, silencioso, creado }

function purgarFlujos() {
  const ahora = Date.now();
  for (const [k, f] of flujos) if (ahora - f.creado > TTL_FLUJO) flujos.delete(k);
}

const b64url = (buf) => buf.toString('base64url');

/** URL de Microsoft para iniciar sesión. silencioso = prompt=none (ingreso automático, §6). */
export function urlInicio({ silencioso = false } = {}) {
  const c = leerConfig();
  purgarFlujos();
  const state = b64url(randomBytes(24));
  const nonce = b64url(randomBytes(24));
  const verifier = b64url(randomBytes(48));
  const challenge = b64url(createHash('sha256').update(verifier).digest());
  flujos.set(state, { nonce, verifier, silencioso, creado: Date.now() });
  const q = new URLSearchParams({
    client_id: c.clientId,
    response_type: 'code',
    redirect_uri: redirectUri(c.baseUrl),
    response_mode: 'query',
    scope: 'openid profile email',
    state,
    nonce,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  });
  if (silencioso) q.set('prompt', 'none');
  return `${AUTORIDAD()}/${encodeURIComponent(c.tenantId)}/oauth2/v2.0/authorize?${q}`;
}

/** Consume el state (un solo uso). null si no existe o venció. */
export function consumirFlujo(state) {
  purgarFlujos();
  const f = state ? flujos.get(String(state)) : null;
  if (f) flujos.delete(String(state));
  return f || null;
}

async function postToken(tenantId, cuerpo) {
  const r = await fetch(`${AUTORIDAD()}/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(cuerpo),
    signal: AbortSignal.timeout(20000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const err = new Error(j.error_description || j.error || `HTTP ${r.status}`);
    err.microsoft = true;
    throw err;
  }
  return j;
}

const jwksPorUrl = new Map();
function jwksDe(tenantId) {
  const url = `${AUTORIDAD()}/${encodeURIComponent(tenantId)}/discovery/v2.0/keys`;
  if (!jwksPorUrl.has(url)) jwksPorUrl.set(url, createRemoteJWKSet(new URL(url), { cacheMaxAge: 3600000, cooldownDuration: 30000 }));
  return jwksPorUrl.get(url);
}

/**
 * Canjea el código y valida el id_token. Devuelve { oid, email, nombre }.
 * Lanza un error (con .microsoft si lo rechazó Microsoft) si algo no cierra.
 */
export async function canjearCodigo(code, flujo) {
  const c = leerConfig();
  const tokens = await postToken(c.tenantId, {
    client_id: c.clientId,
    client_secret: c.secreto,
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri(c.baseUrl),
    code_verifier: flujo.verifier,
    scope: 'openid profile email',
  });
  if (!tokens.id_token) throw new Error('Microsoft no devolvió id_token.');
  const { payload } = await jwtVerify(tokens.id_token, jwksDe(c.tenantId), {
    algorithms: ['RS256'],
    audience: c.clientId,
    issuer: `${AUTORIDAD()}/${c.tenantId}/v2.0`,
  });
  if (String(payload.tid).toLowerCase() !== String(c.tenantId).toLowerCase()) throw new Error('El token es de otro inquilino (tid).');
  if (payload.nonce !== flujo.nonce) throw new Error('nonce inválido.');
  if (!payload.oid) throw new Error('El token no trae oid.');
  const email = String(payload.email || payload.preferred_username || payload.upn || '').trim().toLowerCase();
  if (!email) throw new Error('El token no trae correo.');
  return { oid: String(payload.oid), email, nombre: String(payload.name || email) };
}

// ---------------------------------------------------------------- Graph (permisos de aplicación)

let tokenApp = null; // { clave, token, vence }

async function tokenGraph() {
  const c = leerConfig();
  const clave = createHash('sha256').update(`${c.tenantId}|${c.clientId}|${c.secreto}`).digest('hex');
  if (tokenApp && tokenApp.clave === clave && tokenApp.vence > Date.now() + 60000) return tokenApp.token;
  const j = await postToken(c.tenantId, {
    client_id: c.clientId,
    client_secret: c.secreto,
    grant_type: 'client_credentials',
    scope: `${GRAPH()}/.default`,
  });
  tokenApp = { clave, token: j.access_token, vence: Date.now() + Number(j.expires_in || 3600) * 1000 };
  return tokenApp.token;
}

/** "Probar configuración": pide un token de aplicación con el mismo secreto. */
export async function probar() {
  tokenApp = null;
  try {
    await tokenGraph();
    return { ok: true, mensaje: 'Microsoft aceptó el inquilino, la aplicación y el secreto.' };
  } catch (err) {
    console.error('[entra] prueba de configuración:', err.message);
    const t = traducirError(err.message);
    return { ok: false, codigo: t.codigo, mensaje: err.microsoft ? t.mensaje : 'No se pudo llegar a Microsoft. Revisar la conexión a internet del servidor.' };
  }
}

async function graph(ruta) {
  const r = await fetch(`${GRAPH()}/v1.0${ruta}`, {
    headers: { authorization: `Bearer ${await tokenGraph()}`, ConsistencyLevel: 'eventual' },
    signal: AbortSignal.timeout(20000),
  });
  if (r.status === 404) return null;
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const err = new Error(j.error?.message || `Graph respondió ${r.status}`);
    err.status = r.status;
    throw err;
  }
  return j;
}

const SELECT = '$select=id,displayName,mail,userPrincipalName';

function persona(u) {
  return { oid: u.id, nombre: u.displayName || '', email: String(u.mail || u.userPrincipalName || '').toLowerCase(), upn: u.userPrincipalName || '' };
}

const esInvitado = (u) => /#EXT#/i.test(u.userPrincipalName || '');

/** Busca personas del directorio por nombre, apellido o correo (sin invitados externos). */
export async function buscarDirectorio(texto) {
  const t = String(texto || '').replace(/["\\]/g, '').trim();
  if (t.length < 2) return [];
  const search = `"displayName:${t}" OR "mail:${t}" OR "userPrincipalName:${t}"`;
  const j = await graph(`/users?$search=${encodeURIComponent(search)}&${SELECT}&$top=15`);
  return (j?.value || []).filter((u) => !esInvitado(u)).map(persona);
}

/** La persona del directorio con ese oid (pedida a Graph, no tomada del navegador), o null. */
export async function personaPorOid(oid) {
  if (!esGuid(oid)) return null;
  const u = await graph(`/users/${encodeURIComponent(oid)}?${SELECT}`);
  if (!u || esInvitado(u)) return null;
  return persona(u);
}
