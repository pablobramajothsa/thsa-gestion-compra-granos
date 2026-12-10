// Pruebas del ingreso con Microsoft y la gestión de usuarios, contra un Microsoft falso
// (autoridad OIDC + Graph en un servidor local). No usan red ni Oracle.
//   npm test

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createHash, randomUUID } from 'node:crypto';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';

const TENANT = randomUUID();
const CLIENT = randomUUID();
const SECRETO = 'secreto-de-prueba';
const OTRO_TENANT = randomUUID();

// ---------------------------------------------------------------- Microsoft falso

const codigos = new Map(); // code → { identidad, nonce, challenge, firmaFalsa, tid, aud }
const directorio = [
  { id: randomUUID(), displayName: 'Ana Admin', mail: 'ana@tomashnos.com.ar', userPrincipalName: 'ana@tomashnos.com.ar' },
  { id: randomUUID(), displayName: 'Bruno Consulta', mail: 'bruno@tomashnos.com.ar', userPrincipalName: 'bruno@tomashnos.com.ar' },
  { id: randomUUID(), displayName: 'Ana Invitada', mail: 'ana@externo.com', userPrincipalName: 'ana_externo.com#EXT#@tomashnos.onmicrosoft.com' },
];
let claves;
let clavesFalsas;
let msBase;
let msServer;

function leerCuerpo(req) {
  return new Promise((r) => {
    let s = '';
    req.on('data', (d) => (s += d));
    req.on('end', () => r(s));
  });
}

async function idToken(c) {
  const k = c.firmaFalsa ? clavesFalsas : claves;
  return new SignJWT({ oid: c.identidad.oid, tid: c.tid || TENANT, email: c.identidad.email, name: c.identidad.nombre, nonce: c.nonce })
    .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .setIssuer(`${msBase}/${c.tid || TENANT}/v2.0`)
    .setAudience(c.aud || CLIENT)
    .setIssuedAt()
    .setExpirationTime('10m')
    .sign(k.privateKey);
}

async function microsoft(req, res) {
  const u = new URL(req.url, msBase);
  const json = (st, o) => (res.writeHead(st, { 'content-type': 'application/json' }), res.end(JSON.stringify(o)));
  if (u.pathname === `/${TENANT}/discovery/v2.0/keys`) {
    return json(200, { keys: [{ ...(await exportJWK(claves.publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' }] });
  }
  if (u.pathname === `/${TENANT}/oauth2/v2.0/token` && req.method === 'POST') {
    const f = new URLSearchParams(await leerCuerpo(req));
    if (f.get('client_id') !== CLIENT || f.get('client_secret') !== SECRETO) {
      return json(401, { error: 'invalid_client', error_description: 'AADSTS7000215: Invalid client secret provided.' });
    }
    if (f.get('grant_type') === 'client_credentials') return json(200, { access_token: 'token-app', expires_in: 3600 });
    const c = codigos.get(f.get('code'));
    codigos.delete(f.get('code'));
    const challenge = createHash('sha256').update(f.get('code_verifier') || '').digest('base64url');
    if (!c || challenge !== c.challenge) return json(400, { error: 'invalid_grant', error_description: 'AADSTS50148: PKCE inválido.' });
    return json(200, { id_token: await idToken(c), access_token: 'x', token_type: 'Bearer' });
  }
  if (u.pathname.startsWith('/v1.0/users')) {
    if (req.headers.authorization !== 'Bearer token-app') return json(401, { error: { message: 'sin token' } });
    const oid = decodeURIComponent(u.pathname.slice('/v1.0/users/'.length));
    if (oid) {
      const p = directorio.find((d) => d.id === oid);
      return p ? json(200, p) : json(404, { error: { message: 'no existe' } });
    }
    const term = /displayName:([^"]+)"/.exec(u.searchParams.get('$search') || '')?.[1]?.toLowerCase() || '';
    return json(200, { value: directorio.filter((d) => d.displayName.toLowerCase().includes(term) || d.mail.includes(term)) });
  }
  json(404, {});
}

// ---------------------------------------------------------------- la app

let base;
let appServer;

before(async () => {
  claves = await generateKeyPair('RS256');
  clavesFalsas = await generateKeyPair('RS256');
  msServer = http.createServer((req, res) => microsoft(req, res).catch((e) => (res.writeHead(500), res.end(String(e)))));
  await new Promise((r) => msServer.listen(0, '127.0.0.1', r));
  msBase = `http://127.0.0.1:${msServer.address().port}`;
  Object.assign(process.env, {
    NODE_ENV: 'test',
    DATA_DIR: ':memory:',
    ENTRA_AUTHORITY: msBase,
    GRAPH_URL: msBase,
    ENTRA_TENANT_ID: TENANT,
    ENTRA_CLIENT_ID: CLIENT,
    ENTRA_CLIENT_SECRET: SECRETO,
    APP_BASE_URL: 'http://localhost:3010',
    SUPER_ADMIN_INICIAL: 'ana@tomashnos.com.ar',
    ORIGEN_DATOS: 'qvd',
  });
  delete process.env.ENTRA_CLIENT_SECRET_CIFRADO;
  delete process.env.JWT_SECRET;
  const { crearApp } = await import('../app.js');
  appServer = crearApp().listen(0, '127.0.0.1');
  await new Promise((r) => appServer.once('listening', r));
  base = `http://127.0.0.1:${appServer.address().port}`;
});

after(() => {
  appServer?.close();
  msServer?.close();
});

async function api(ruta, { token, method = 'GET', body } = {}) {
  const r = await fetch(base + ruta, {
    method,
    redirect: 'manual',
    headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const texto = await r.text();
  let datos = null;
  try {
    datos = JSON.parse(texto);
  } catch {
    datos = texto;
  }
  return { status: r.status, datos, location: r.headers.get('location') };
}

/** Simula el navegador: /inicio → "Microsoft" autentica a `persona` → /callback. Devuelve el fragmento. */
async function ingresar(persona, opciones = {}) {
  const { datos } = await api('/api/auth/entra/inicio' + (opciones.silencioso ? '?silencioso=1' : ''));
  const url = new URL(datos.url);
  const state = url.searchParams.get('state');
  const code = randomUUID();
  codigos.set(code, {
    identidad: { oid: persona.id, email: persona.mail, nombre: persona.displayName },
    nonce: opciones.nonce ?? url.searchParams.get('nonce'),
    challenge: url.searchParams.get('code_challenge'),
    ...opciones,
  });
  const q = opciones.error ? `error=${opciones.error}&state=${state}` : `code=${code}&state=${opciones.state ?? state}`;
  const r = await api('/api/auth/entra/callback?' + q);
  assert.equal(r.status, 302);
  assert.ok(r.location.startsWith('/login#'), r.location);
  return Object.fromEntries(new URLSearchParams(r.location.slice('/login#'.length)));
}

const [ANA, BRUNO, INVITADA] = directorio;

// ---------------------------------------------------------------- pruebas

test('sin sesión la API de datos responde 401', async () => {
  assert.equal((await api('/api/estado')).status, 401);
  assert.equal((await api('/api/reportes')).status, 401);
  assert.equal((await api('/api/me')).status, 401);
});

test('estado e inicio: URL de Microsoft en el cuerpo, con PKCE S256, state y nonce', async () => {
  assert.deepEqual((await api('/api/auth/entra/estado')).datos, { configurado: true });
  const { status, datos } = await api('/api/auth/entra/inicio');
  assert.equal(status, 200);
  const u = new URL(datos.url);
  assert.equal(u.origin + u.pathname, `${msBase}/${TENANT}/oauth2/v2.0/authorize`);
  assert.equal(u.searchParams.get('client_id'), CLIENT);
  assert.equal(u.searchParams.get('scope'), 'openid profile email');
  assert.equal(u.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(u.searchParams.get('redirect_uri'), 'http://localhost:3010/api/auth/entra/callback');
  assert.ok(u.searchParams.get('state') && u.searchParams.get('nonce'));
  assert.equal(u.searchParams.get('prompt'), null);
  const s = new URL((await api('/api/auth/entra/inicio?silencioso=1')).datos.url);
  assert.equal(s.searchParams.get('prompt'), 'none');
  const cli = (await api('/api/auth/entra/cliente')).datos;
  assert.deepEqual(cli, { tenantId: TENANT, clientId: CLIENT });
});

let tokenAna;

test('SUPER_ADMIN_INICIAL entra como administrador en su primer ingreso', async () => {
  const f = await ingresar(ANA);
  assert.ok(f.token, JSON.stringify(f));
  tokenAna = f.token;
  const me = (await api('/api/me', { token: tokenAna })).datos;
  assert.equal(me.email, 'ana@tomashnos.com.ar');
  assert.equal(me.rol, 'admin');
  assert.equal(me.vinculado_entra, true);
  assert.equal((await api('/api/estado', { token: tokenAna })).status, 200);
});

test('alguien sin alta se autentica en Microsoft pero no entra', async () => {
  const f = await ingresar(BRUNO);
  assert.equal(f.error, 'sin_alta');
  assert.equal(f.token, undefined);
});

test('state desconocido o reusado no crea sesión', async () => {
  assert.equal((await ingresar(ANA, { state: 'inventado' })).error, 'estado_invalido');
});

test('id_token inválido: nonce, audiencia, inquilino o firma', async () => {
  assert.equal((await ingresar(ANA, { nonce: 'otro' })).error, 'token');
  assert.equal((await ingresar(ANA, { aud: randomUUID() })).error, 'token');
  assert.equal((await ingresar(ANA, { tid: OTRO_TENANT })).error, 'token');
  assert.equal((await ingresar(ANA, { firmaFalsa: true })).error, 'token');
});

test('ingreso silencioso sin sesión de Microsoft vuelve con login_required', async () => {
  assert.equal((await ingresar(ANA, { silencioso: true, error: 'login_required' })).error, 'login_required');
});

let tokenBruno;

test('alta desde el directorio: busca sin invitados, la persona se pide a Graph y entra con su rol', async () => {
  const r = await api('/api/admin/entra/directorio?buscar=ana', { token: tokenAna });
  assert.equal(r.status, 200);
  assert.deepEqual(r.datos.map((p) => p.email), ['ana@tomashnos.com.ar']);
  assert.equal(r.datos[0].ya_en_app, true);
  const alta = await api('/api/usuarios', { token: tokenAna, method: 'POST', body: { entra_oid: BRUNO.id, rol: 'consulta', nombre: 'Nombre trucho', email: 'trucho@x.com' } });
  assert.equal(alta.status, 201, JSON.stringify(alta.datos));
  assert.equal(alta.datos.email, 'bruno@tomashnos.com.ar'); // lo que dice Microsoft, no el navegador
  assert.equal(alta.datos.nombre, 'Bruno Consulta');
  assert.equal((await api('/api/usuarios', { token: tokenAna, method: 'POST', body: { entra_oid: BRUNO.id, rol: 'consulta' } })).status, 409);
  assert.equal((await api('/api/usuarios', { token: tokenAna, method: 'POST', body: { entra_oid: INVITADA.id, rol: 'consulta' } })).status, 404);
  const f = await ingresar(BRUNO);
  assert.ok(f.token);
  tokenBruno = f.token;
  assert.equal((await api('/api/me', { token: tokenBruno })).datos.rol, 'consulta');
  assert.equal((await api('/api/usuarios', { token: tokenBruno })).status, 403);
  assert.equal((await api('/api/admin/entra-config', { token: tokenBruno })).status, 403);
});

test('correo reasignado (mismo correo, otro oid) no hereda el usuario', async () => {
  const f = await ingresar({ ...BRUNO, id: randomUUID() });
  assert.equal(f.error, 'sin_alta');
});

test('alta a mano con contraseña; después entra con Microsoft y queda vinculado por correo', async () => {
  const nueva = { id: randomUUID(), displayName: 'Carla Manual', mail: 'carla@tomashnos.com.ar', userPrincipalName: 'carla@tomashnos.com.ar' };
  const corta = await api('/api/usuarios', { token: tokenAna, method: 'POST', body: { email: nueva.mail, nombre: 'Carla', rol: 'consulta', password: 'corta' } });
  assert.equal(corta.status, 400);
  const alta = await api('/api/usuarios', { token: tokenAna, method: 'POST', body: { email: nueva.mail, nombre: 'Carla', rol: 'consulta', password: 'una-clave-larga' } });
  assert.equal(alta.status, 201);
  assert.equal(alta.datos.vinculado_entra, false);
  assert.equal((await api('/api/auth/login', { method: 'POST', body: { email: nueva.mail, password: 'mal-mal-mal' } })).status, 401);
  const pw = await api('/api/auth/login', { method: 'POST', body: { email: 'CARLA@tomashnos.com.ar', password: 'una-clave-larga' } });
  assert.equal(pw.status, 200);
  const f = await ingresar(nueva);
  assert.ok(f.token);
  const lista = (await api('/api/usuarios', { token: tokenAna })).datos.usuarios;
  const carla = lista.find((u) => u.email === nueva.mail);
  assert.equal(carla.vinculado_entra, true);
  assert.ok(carla.ultimo_login_entra);
  assert.equal(JSON.stringify(lista).includes('scrypt'), false); // nunca sale el hash
});

test('baja lógica: corta en el próximo pedido y no deja volver a entrar', async () => {
  const lista = (await api('/api/usuarios', { token: tokenAna })).datos.usuarios;
  const bruno = lista.find((u) => u.email === BRUNO.mail);
  assert.equal((await api(`/api/usuarios/${bruno.id}`, { token: tokenAna, method: 'PUT', body: { activo: false } })).status, 200);
  assert.equal((await api('/api/estado', { token: tokenBruno })).status, 401);
  assert.equal((await ingresar(BRUNO)).error, 'inactivo');
  assert.equal((await api(`/api/usuarios/${bruno.id}`, { token: tokenAna, method: 'PUT', body: { activo: true } })).status, 200);
  assert.equal((await api('/api/estado', { token: tokenBruno })).status, 200);
});

test('nadie se cambia el rol ni se da de baja a sí mismo', async () => {
  const me = (await api('/api/me', { token: tokenAna })).datos;
  assert.equal((await api(`/api/usuarios/${me.id}`, { token: tokenAna, method: 'PUT', body: { rol: 'consulta' } })).status, 400);
  assert.equal((await api(`/api/usuarios/${me.id}`, { token: tokenAna, method: 'PUT', body: { activo: false } })).status, 400);
});

test('configuración: valida datos, no devuelve el secreto y la prueba traduce el error de Microsoft', async () => {
  const c = (await api('/api/admin/entra-config', { token: tokenAna })).datos;
  assert.equal(c.configurado, true);
  assert.equal(c.origen.entra_client_secret, 'entorno');
  assert.equal(JSON.stringify(c).includes(SECRETO), false);
  assert.equal(c.redirect_uri, 'http://localhost:3010/api/auth/entra/callback');
  assert.equal((await api('/api/admin/entra-config', { token: tokenAna, method: 'PUT', body: { tenant_id: 'no-es-guid' } })).status, 400);
  assert.equal((await api('/api/admin/entra-config', { token: tokenAna, method: 'PUT', body: { app_base_url: 'http://testappgcg.tomashnos.com.ar' } })).status, 400);
  assert.equal((await api('/api/admin/entra-config/probar', { token: tokenAna, method: 'POST' })).datos.ok, true);

  // Un secreto equivocado cargado desde la pantalla tiene prioridad sobre el .env
  const put = await api('/api/admin/entra-config', { token: tokenAna, method: 'PUT', body: { client_secret: 'el-id-del-secreto', secreto_vence: '2028-12-01' } });
  assert.equal(put.status, 200);
  assert.equal(put.datos.origen.entra_client_secret, 'pantalla');
  assert.equal(JSON.stringify(put.datos).includes('el-id-del-secreto'), false);
  assert.ok(put.datos.dias_para_vencer > 0);
  const p = (await api('/api/admin/entra-config/probar', { token: tokenAna, method: 'POST' })).datos;
  assert.equal(p.ok, false);
  assert.equal(p.codigo, 'AADSTS7000215');
  assert.match(p.mensaje, /Id\. del secreto en lugar del Valor/);

  // Cadena vacía explícita lo borra y vuelve a valer el del .env
  const borra = await api('/api/admin/entra-config', { token: tokenAna, method: 'PUT', body: { client_secret: '' } });
  assert.equal(borra.datos.origen.entra_client_secret, 'entorno');
  assert.equal((await api('/api/admin/entra-config/probar', { token: tokenAna, method: 'POST' })).datos.ok, true);
});
