// Sesión de la app: JWT propio (estándar SSO THSA §5: { id, email, nombre, rol }, 24 h), igual
// para el ingreso con Microsoft y con contraseña. El rol y si está activo se vuelven a leer de la
// base en cada pedido: una baja o un cambio de rol vale en el próximo clic.

import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { SignJWT, jwtVerify } from 'jose';
import { getConfig, setConfig, usuarioPorId } from './db.js';

const scrypt = promisify(scryptCb);
const DURACION = '24h';

let claveCache = null;

/** Clave de firma: JWT_SECRET del .env o, si no hay, una al azar guardada cifrada en la base. */
function claveFirma() {
  if (claveCache) return claveCache;
  let secreto = process.env.JWT_SECRET;
  if (!secreto) {
    secreto = getConfig('jwt_secret');
    if (!secreto) {
      secreto = randomBytes(48).toString('base64url');
      setConfig('jwt_secret', secreto);
    }
  }
  if (secreto.length < 32) throw new Error('JWT_SECRET tiene que tener al menos 32 caracteres.');
  claveCache = new TextEncoder().encode(secreto);
  return claveCache;
}

/** Solo para las pruebas: olvida la clave en memoria. */
export function _reiniciarClave() {
  claveCache = null;
}

export async function emitirToken(u) {
  return new SignJWT({ id: u.id, email: u.email, nombre: u.nombre, rol: u.rol })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(DURACION)
    .sign(claveFirma());
}

async function leerToken(token) {
  const { payload } = await jwtVerify(token, claveFirma(), { algorithms: ['HS256'] });
  return payload;
}

// ---------------------------------------------------------------- contraseñas (scrypt)

export async function hashPassword(password) {
  const sal = randomBytes(16);
  const hash = await scrypt(password, sal, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$8$1$${sal.toString('base64')}$${hash.toString('base64')}`;
}

export async function verificarPassword(password, guardado) {
  if (!guardado || !password) return false;
  const [alg, N, r, p, sal, hash] = guardado.split('$');
  if (alg !== 'scrypt') return false;
  const esperado = Buffer.from(hash, 'base64');
  const calculado = await scrypt(password, Buffer.from(sal, 'base64'), esperado.length, { N: Number(N), r: Number(r), p: Number(p) });
  return timingSafeEqual(esperado, calculado);
}

export function passwordValida(password) {
  return typeof password === 'string' && password.length >= 10;
}

// ---------------------------------------------------------------- middleware

/** Exige sesión válida y usuario activo. Deja el usuario de la base en req.usuario. */
export async function requiereUsuario(req, res, next) {
  const h = req.get('authorization') || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Tenés que iniciar sesión.' });
  let payload;
  try {
    payload = await leerToken(token);
  } catch {
    return res.status(401).json({ error: 'La sesión venció. Volvé a ingresar.' });
  }
  const u = usuarioPorId(Number(payload.id));
  if (!u || !u.activo) return res.status(401).json({ error: 'Tu usuario no está habilitado en la app.' });
  req.usuario = u;
  next();
}

export function requiereRol(...roles) {
  return (req, res, next) => {
    if (!req.usuario || !roles.includes(req.usuario.rol)) return res.status(403).json({ error: 'No tenés permiso para esta acción.' });
    next();
  };
}
