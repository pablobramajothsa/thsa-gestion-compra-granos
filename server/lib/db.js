// Base propia de la app (SQLite incluido en Node): usuarios y configuración.
// Modelo del estándar SSO de THSA (§9): entra_oid único cuando no es nulo, password_hash opcional,
// ultimo_login_entra para seguir la migración, rol y activo (baja lógica).
// Archivo: DATA_DIR/gcg.db (por defecto server/data). Los datos de Oracle no se guardan acá.

import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { cifrar, descifrar } from './secretos.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const ROLES = ['admin', 'consulta'];
export const NOMBRE_ROL = { admin: 'Administrador', consulta: 'Consulta' };

let db = null;

export function dirDatos() {
  return process.env.DATA_DIR || path.join(__dirname, '..', 'data');
}

const MIGRACIONES = [
  `CREATE TABLE usuarios (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     email TEXT NOT NULL COLLATE NOCASE UNIQUE,
     nombre TEXT NOT NULL,
     rol TEXT NOT NULL,
     activo INTEGER NOT NULL DEFAULT 1,
     password_hash TEXT,
     entra_oid TEXT,
     ultimo_login_entra TEXT,
     ultimo_login TEXT,
     creado TEXT NOT NULL,
     creado_por TEXT
   );
   CREATE UNIQUE INDEX ux_usuarios_entra_oid ON usuarios(entra_oid) WHERE entra_oid IS NOT NULL;
   CREATE TABLE config (clave TEXT PRIMARY KEY, valor TEXT);`,
];

/** Abre (y crea o migra) la base. */
export function abrirDb() {
  if (db) return db;
  const dir = dirDatos();
  const archivo = dir === ':memory:' ? ':memory:' : path.join(dir, 'gcg.db');
  if (archivo !== ':memory:') mkdirSync(dir, { recursive: true });
  db = new DatabaseSync(archivo);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const version = db.prepare('PRAGMA user_version').get().user_version;
  for (let v = version; v < MIGRACIONES.length; v++) {
    db.exec('BEGIN');
    try {
      db.exec(MIGRACIONES[v]);
      db.exec(`PRAGMA user_version = ${v + 1}`);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }
  return db;
}

export function cerrarDb() {
  if (db) db.close();
  db = null;
}

// ---------------------------------------------------------------- config

// Claves cuyo valor se guarda cifrado y nunca vuelve en claro por la API.
export const CLAVES_SECRETAS = new Set(['entra_client_secret', 'jwt_secret']);

/** Valor guardado en la tabla config (descifrado si es secreto), o undefined si no está. */
export function getConfig(clave) {
  const r = abrirDb().prepare('SELECT valor FROM config WHERE clave = ?').get(clave);
  if (!r || r.valor === null) return undefined;
  return CLAVES_SECRETAS.has(clave) ? descifrar(r.valor) : r.valor;
}

/** ¿Hay un valor guardado en la base para esa clave? (sin descifrarlo) */
export function hayConfig(clave) {
  const r = abrirDb().prepare('SELECT valor FROM config WHERE clave = ?').get(clave);
  return !!(r && r.valor);
}

/** Guarda un valor; null o '' lo borra (y vuelve a valer la variable de entorno). */
export function setConfig(clave, valor) {
  const d = abrirDb();
  if (valor === null || valor === undefined || valor === '') {
    d.prepare('DELETE FROM config WHERE clave = ?').run(clave);
    return;
  }
  const guardado = CLAVES_SECRETAS.has(clave) ? cifrar(String(valor)) : String(valor);
  d.prepare('INSERT INTO config (clave, valor) VALUES (?, ?) ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor').run(clave, guardado);
}

// ---------------------------------------------------------------- usuarios

const COLUMNAS = 'id, email, nombre, rol, activo, password_hash, entra_oid, ultimo_login_entra, ultimo_login, creado, creado_por';

export function usuarioPorId(id) {
  return abrirDb().prepare(`SELECT ${COLUMNAS} FROM usuarios WHERE id = ?`).get(id);
}
export function usuarioPorEmail(email) {
  return abrirDb().prepare(`SELECT ${COLUMNAS} FROM usuarios WHERE email = ?`).get(String(email).trim());
}
export function usuarioPorOid(oid) {
  return abrirDb().prepare(`SELECT ${COLUMNAS} FROM usuarios WHERE entra_oid = ?`).get(oid);
}
export function listarUsuarios() {
  return abrirDb().prepare(`SELECT ${COLUMNAS} FROM usuarios ORDER BY nombre COLLATE NOCASE`).all();
}
export function contarAdminsActivos() {
  return abrirDb().prepare("SELECT COUNT(*) n FROM usuarios WHERE rol = 'admin' AND activo = 1").get().n;
}

export function crearUsuario({ email, nombre, rol, password_hash = null, entra_oid = null, creado_por = null }) {
  const r = abrirDb()
    .prepare('INSERT INTO usuarios (email, nombre, rol, activo, password_hash, entra_oid, creado, creado_por) VALUES (?, ?, ?, 1, ?, ?, ?, ?)')
    .run(String(email).trim(), nombre, rol, password_hash, entra_oid, new Date().toISOString(), creado_por);
  return usuarioPorId(Number(r.lastInsertRowid));
}

const EDITABLES = new Set(['email', 'nombre', 'rol', 'activo', 'password_hash', 'entra_oid', 'ultimo_login_entra', 'ultimo_login']);

export function actualizarUsuario(id, cambios) {
  const campos = Object.keys(cambios).filter((k) => EDITABLES.has(k));
  if (!campos.length) return usuarioPorId(id);
  abrirDb()
    .prepare(`UPDATE usuarios SET ${campos.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`)
    .run(...campos.map((c) => cambios[c]), id);
  return usuarioPorId(id);
}

/** Lo que se puede mostrar de un usuario (sin hash de contraseña). */
export function usuarioPublico(u) {
  return {
    id: u.id,
    email: u.email,
    nombre: u.nombre,
    rol: u.rol,
    activo: !!u.activo,
    tiene_password: !!u.password_hash,
    vinculado_entra: !!u.entra_oid,
    ultimo_login_entra: u.ultimo_login_entra,
    ultimo_login: u.ultimo_login,
    creado: u.creado,
    creado_por: u.creado_por,
  };
}
