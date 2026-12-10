// Sesión en el navegador (estándar SSO THSA §4–§6): el JWT propio de la app llega en el fragmento
// de /login (#token=…), se guarda acá y viaja en cada pedido a la API como Authorization: Bearer.

const CLAVE_TOKEN = 'gcg.token';
const CLAVE_VOLVER = 'gcg.volver';
export const CLAVE_SSO_OMITIR = 'gcg.sso-omitir';

export const getToken = () => localStorage.getItem(CLAVE_TOKEN);
export const setToken = (t) => localStorage.setItem(CLAVE_TOKEN, t);

/** Va a la pantalla de ingreso recordando dónde estaba (solo rutas de la app, con #/). */
export function irAlLogin() {
  localStorage.removeItem(CLAVE_TOKEN);
  if (location.hash.startsWith('#/')) sessionStorage.setItem(CLAVE_VOLVER, location.hash);
  location.replace('/login');
}

/** Cerrar sesión: no se reintenta el ingreso automático en esta pestaña (§6). */
export function salir() {
  localStorage.removeItem(CLAVE_TOKEN);
  sessionStorage.setItem(CLAVE_SSO_OMITIR, '1');
  location.replace('/login');
}

/** Después de ingresar: vuelve a la pantalla de antes, solo si es una ruta interna (#/…). */
export function entrar() {
  const v = sessionStorage.getItem(CLAVE_VOLVER) || '';
  sessionStorage.removeItem(CLAVE_VOLVER);
  location.replace('/' + (/^#\/[\w\-/]*$/.test(v) ? v : '#/'));
}

/** fetch a la API con la sesión. Un 401 manda al ingreso. */
export async function api(url, opts = {}) {
  const token = getToken();
  const headers = { ...(opts.headers || {}) };
  if (token) headers.authorization = `Bearer ${token}`;
  if (opts.body !== undefined && typeof opts.body !== 'string') {
    headers['content-type'] = 'application/json';
    opts = { ...opts, body: JSON.stringify(opts.body) };
  }
  const r = await fetch(url, { ...opts, headers });
  const body = await r.json().catch(() => ({}));
  if (r.status === 401 && !url.startsWith('/api/auth/')) {
    irAlLogin();
    throw Object.assign(new Error(body.error || 'Tenés que iniciar sesión.'), { status: 401 });
  }
  if (!r.ok) throw Object.assign(new Error(body.error || `Error ${r.status}`), { status: r.status });
  return body;
}
