// Secretos cifrados con DPAPI de Windows.
// - Credenciales de Oracle (scripts/proteger-credenciales.ps1): el .env guarda ORACLE_USER_CIFRADO /
//   ORACLE_PASSWORD_CIFRADO; se descifran en memoria al conectar y nunca se escriben en logs ni en disco.
// - Secretos que la app guarda en su base (secreto de Entra, clave de firma de sesiones): cifrar() /
//   descifrar() con el mismo ámbito.
// Solo la misma cuenta de Windows (ámbito Usuario) o la misma PC (ámbito Maquina) puede descifrarlos.

import { spawnSync } from 'node:child_process';

const ENTROPIA = 'thsa-gestion-compras-granos';

/** Corre ProtectedData.Protect/Unprotect en PowerShell. Entrada y salida en base64 por stdin/stdout. */
function dpapi(operacion, base64, ambito) {
  if (process.platform !== 'win32') throw new Error('Los secretos cifrados con DPAPI solo se pueden usar en Windows.');
  const scope = ambito === 'Maquina' ? 'LocalMachine' : 'CurrentUser';
  const script = [
    '$ErrorActionPreference="Stop"',
    'Add-Type -AssemblyName System.Security',
    '$b=[Convert]::FromBase64String([Console]::In.ReadToEnd().Trim())',
    `$e=[Text.Encoding]::UTF8.GetBytes('${ENTROPIA}')`,
    `$p=[Security.Cryptography.ProtectedData]::${operacion}($b,$e,[Security.Cryptography.DataProtectionScope]::${scope})`,
    '[Console]::Out.Write([Convert]::ToBase64String($p))',
  ].join(';');
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
    input: base64,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 30000,
  });
  if (r.status !== 0) return null;
  return r.stdout.trim();
}

function descifrarDpapi(base64, ambito) {
  const r = dpapi('Unprotect', base64, ambito);
  if (r === null) {
    throw new Error(
      'No se pudieron descifrar las credenciales de Oracle. Se cifraron con otra cuenta de Windows o en otra PC: ' +
        'volvé a correr scripts\\proteger-credenciales.ps1 en este equipo.',
    );
  }
  return Buffer.from(r, 'base64').toString('utf8');
}

/** Ámbito DPAPI de los secretos que guarda la app: el mismo de las credenciales de Oracle. */
function ambitoApp() {
  return process.env.ORACLE_CIFRADO_AMBITO || 'Usuario';
}

// Fuera de Windows (o en las pruebas) no hay DPAPI: se guarda marcado como "plano:".
const SIN_DPAPI = () => process.platform !== 'win32' || process.env.NODE_ENV === 'test';

/** Cifra un texto para guardarlo en la base. Devuelve "dpapi:<base64>". */
export function cifrar(texto) {
  if (SIN_DPAPI()) return 'plano:' + Buffer.from(texto, 'utf8').toString('base64');
  const r = dpapi('Protect', Buffer.from(texto, 'utf8').toString('base64'), ambitoApp());
  if (r === null) throw new Error('No se pudo cifrar el secreto con DPAPI.');
  return 'dpapi:' + r;
}

// Descifrar con DPAPI lanza un PowerShell (~0,3 s): se recuerda el resultado por texto cifrado.
const descifrados = new Map();

/**
 * Descifra lo que devolvió cifrar() ("dpapi:…" o "plano:…"). Lanza un error claro si se cifró en
 * otra PC o con otra cuenta. `ambito` permite leer valores del .env cifrados por el instalador.
 */
export function descifrar(guardado, ambito = ambitoApp()) {
  const clave = ambito + '|' + guardado;
  if (descifrados.has(clave)) return descifrados.get(clave);
  const [tipo, datos] = String(guardado).split(/:(.*)/s);
  let texto;
  if (tipo === 'plano') texto = Buffer.from(datos, 'base64').toString('utf8');
  else if (tipo === 'dpapi') {
    const r = dpapi('Unprotect', datos, ambito);
    if (r === null) throw new Error('No se pudo descifrar un secreto guardado: se cifró con otra cuenta de Windows o en otra PC. Volvé a cargarlo.');
    texto = Buffer.from(r, 'base64').toString('utf8');
  } else throw new Error('Formato de secreto desconocido.');
  descifrados.set(clave, texto);
  return texto;
}

let cache = null;

/** { user, password, connectString } o null si no hay credenciales configuradas. */
export function credencialesOracle() {
  if (cache) return cache;
  const e = process.env;
  if (!e.ORACLE_CONNECT) return null;
  if (e.ORACLE_USER_CIFRADO && e.ORACLE_PASSWORD_CIFRADO) {
    const ambito = e.ORACLE_CIFRADO_AMBITO || 'Usuario';
    cache = {
      user: descifrarDpapi(e.ORACLE_USER_CIFRADO, ambito),
      password: descifrarDpapi(e.ORACLE_PASSWORD_CIFRADO, ambito),
      connectString: e.ORACLE_CONNECT,
      cifradas: true,
    };
    return cache;
  }
  if (e.ORACLE_USER && e.ORACLE_PASSWORD) {
    console.warn('[oracle] Atención: credenciales en texto plano en el .env. Cifralas con scripts\\proteger-credenciales.ps1');
    cache = { user: e.ORACLE_USER, password: e.ORACLE_PASSWORD, connectString: e.ORACLE_CONNECT, cifradas: false };
    return cache;
  }
  return null;
}

/** Hay credenciales (cifradas o no) sin necesidad de descifrarlas. */
export function hayCredenciales() {
  const e = process.env;
  return !!(e.ORACLE_CONNECT && ((e.ORACLE_USER_CIFRADO && e.ORACLE_PASSWORD_CIFRADO) || (e.ORACLE_USER && e.ORACLE_PASSWORD)));
}
