// Pantalla de ingreso (estándar SSO THSA §4 y §6).
// 1. Si vuelve de Microsoft con #token=…, lo guarda, limpia la barra de direcciones y entra.
// 2. Si el SSO está configurado, intenta el ingreso silencioso (prompt=none) una vez por pestaña.
// 3. Si no, muestra "Entrar con Microsoft" y el formulario de usuario y contraseña.

import { CLAVE_SSO_OMITIR, api, entrar, getToken, setToken } from './sesion.js';

const $ = (s) => document.querySelector(s);

const MENSAJES = {
  sin_alta: 'Tu cuenta de Microsoft es válida pero no está habilitada en Compras de Granos. Pedile el alta a un administrador de la app.',
  inactivo: 'Tu usuario está dado de baja en Compras de Granos. Hablá con un administrador de la app.',
  estado_invalido: 'El ingreso tardó demasiado o se abrió en otra pestaña. Probá de nuevo.',
  microsoft: 'Microsoft no pudo completar el ingreso. Probá de nuevo.',
  config: 'El ingreso con Microsoft no está bien configurado. Avisá a Sistemas.',
  token: 'No se pudo validar el ingreso con Microsoft. Probá de nuevo; si sigue pasando, avisá a Sistemas.',
};

function mostrarFormulario(error) {
  $('#verificando').hidden = true;
  $('#formulario').hidden = false;
  const m = $('#mensaje');
  m.hidden = !error;
  m.textContent = error || '';
  if (!$('#bloque-ms').hidden) $('#btn-ms').focus();
  else $('#email').focus();
}

async function irAMicrosoft(silencioso) {
  const { url } = await api('/api/auth/entra/inicio' + (silencioso ? '?silencioso=1' : ''));
  location.assign(url);
}

async function iniciar() {
  // Vuelta de Microsoft: el token o el error vienen en el fragmento.
  const frag = new URLSearchParams(location.hash.slice(1));
  history.replaceState(null, '', '/login');
  if (frag.get('token')) {
    setToken(frag.get('token'));
    return entrar();
  }
  let error = null;
  if (frag.get('error')) {
    // Ni el silencioso sin sesión ni un error se reintentan solos en esta pestaña.
    sessionStorage.setItem(CLAVE_SSO_OMITIR, '1');
    if (frag.get('error') !== 'login_required') error = MENSAJES[frag.get('error')] || MENSAJES.microsoft;
  }

  // ¿Ya tiene una sesión vigente?
  if (getToken() && !error) {
    try {
      await api('/api/me');
      return entrar();
    } catch {
      localStorage.removeItem('gcg.token');
    }
  }

  let sso = false;
  try {
    sso = (await api('/api/auth/entra/estado')).configurado;
  } catch {
    sso = false;
  }
  $('#bloque-ms').hidden = !sso;

  if (sso && !error && !sessionStorage.getItem(CLAVE_SSO_OMITIR)) {
    $('#verificando').hidden = false;
    try {
      return await irAMicrosoft(true);
    } catch {
      sessionStorage.setItem(CLAVE_SSO_OMITIR, '1');
    }
  }
  mostrarFormulario(error);
}

$('#btn-ms').addEventListener('click', async () => {
  $('#btn-ms').disabled = true;
  try {
    await irAMicrosoft(false);
  } catch (e) {
    $('#btn-ms').disabled = false;
    mostrarFormulario(e.message);
  }
});

$('#form-pw').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const boton = ev.submitter || $('#form-pw button');
  boton.disabled = true;
  try {
    const { token } = await api('/api/auth/login', { method: 'POST', body: { email: $('#email').value, password: $('#password').value } });
    setToken(token);
    entrar();
  } catch (e) {
    boton.disabled = false;
    $('#password').value = '';
    mostrarFormulario(e.message);
  }
});

iniciar();
