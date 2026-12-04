// Credenciales de Oracle cifradas con DPAPI de Windows (scripts/proteger-credenciales.ps1).
// El .env guarda ORACLE_USER_CIFRADO / ORACLE_PASSWORD_CIFRADO; se descifran en memoria al
// conectar y nunca se escriben en logs ni en disco. Solo la misma cuenta de Windows (ámbito
// Usuario) o la misma PC (ámbito Maquina) puede descifrarlas.

import { spawnSync } from 'node:child_process';

const ENTROPIA = 'thsa-gestion-compras-granos';

function descifrarDpapi(base64, ambito) {
  if (process.platform !== 'win32') throw new Error('Las credenciales cifradas con DPAPI solo se pueden leer en Windows.');
  const scope = ambito === 'Maquina' ? 'LocalMachine' : 'CurrentUser';
  // El texto cifrado viaja por stdin; el resultado vuelve por stdout en base64.
  const script = [
    '$ErrorActionPreference="Stop"',
    'Add-Type -AssemblyName System.Security',
    '$b=[Convert]::FromBase64String([Console]::In.ReadToEnd().Trim())',
    `$e=[Text.Encoding]::UTF8.GetBytes('${ENTROPIA}')`,
    `$p=[Security.Cryptography.ProtectedData]::Unprotect($b,$e,[Security.Cryptography.DataProtectionScope]::${scope})`,
    '[Console]::Out.Write([Convert]::ToBase64String($p))',
  ].join(';');
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
    input: base64,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 30000,
  });
  if (r.status !== 0) {
    throw new Error(
      'No se pudieron descifrar las credenciales de Oracle. Se cifraron con otra cuenta de Windows o en otra PC: ' +
        'volvé a correr scripts\\proteger-credenciales.ps1 en este equipo.',
    );
  }
  return Buffer.from(r.stdout.trim(), 'base64').toString('utf8');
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
