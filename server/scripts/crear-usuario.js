// Alta de un usuario desde la consola del servidor, para cuando todavía no hay ningún administrador
// (por ejemplo, sin el ingreso con Microsoft configurado). Pide la contraseña sin mostrarla.
//
//   node scripts/crear-usuario.js <correo> "<Nombre y apellido>" [--rol admin|consulta] [--sin-password]
//
// --sin-password: el usuario entra solo con Microsoft (requiere el SSO configurado).
// --password-stdin: lee la contraseña de la entrada estándar (lo usa instalar-servidor.ps1).
// Si el correo ya existe, le cambia la contraseña (y el rol, si se pasa --rol).

import '../lib/env.js';
import readline from 'node:readline';
import { ROLES, abrirDb, actualizarUsuario, crearUsuario, usuarioPorEmail } from '../lib/db.js';
import { hashPassword, passwordValida } from '../lib/sesion.js';

const args = process.argv.slice(2);
const opcion = (n) => {
  const i = args.indexOf(n);
  return i >= 0 ? args.splice(i, 2)[1] : undefined;
};
const sinPassword = args.includes('--sin-password') ? (args.splice(args.indexOf('--sin-password'), 1), true) : false;
const desdeStdin = args.includes('--password-stdin') ? (args.splice(args.indexOf('--password-stdin'), 1), true) : false;
const rol = opcion('--rol');
const [email, nombre] = args;

if (!email || !email.includes('@')) {
  console.error('Uso: node scripts/crear-usuario.js <correo> "<Nombre>" [--rol admin|consulta] [--sin-password]');
  process.exit(1);
}
if (rol && !ROLES.includes(rol)) {
  console.error(`Rol inválido. Opciones: ${ROLES.join(', ')}`);
  process.exit(1);
}

function pedirOculto(pregunta) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => {
      if (s.includes(pregunta)) process.stdout.write(s);
    };
    rl.question(pregunta, (r) => {
      rl.close();
      process.stdout.write('\n');
      resolve(r);
    });
  });
}

async function leerStdin() {
  let s = '';
  for await (const d of process.stdin) s += d;
  return s.replace(/\r?\n$/, '');
}

abrirDb();
let hash = null;
if (!sinPassword && desdeStdin) {
  const p = await leerStdin();
  if (!passwordValida(p)) {
    console.error('La contraseña tiene que tener al menos 10 caracteres.');
    process.exit(1);
  }
  hash = await hashPassword(p);
} else if (!sinPassword) {
  const p1 = await pedirOculto('Contraseña (mínimo 10 caracteres): ');
  const p2 = await pedirOculto('Repetila: ');
  if (p1 !== p2) {
    console.error('Las contraseñas no coinciden.');
    process.exit(1);
  }
  if (!passwordValida(p1)) {
    console.error('La contraseña tiene que tener al menos 10 caracteres.');
    process.exit(1);
  }
  hash = await hashPassword(p1);
}

const existente = usuarioPorEmail(email);
if (existente) {
  const cambios = { activo: 1 };
  if (hash) cambios.password_hash = hash;
  if (rol) cambios.rol = rol;
  actualizarUsuario(existente.id, cambios);
  console.log(`Usuario ${existente.email} actualizado.`);
} else {
  if (!nombre) {
    console.error('Falta el nombre.');
    process.exit(1);
  }
  const u = crearUsuario({ email: email.toLowerCase(), nombre, rol: rol || 'admin', password_hash: hash, creado_por: 'consola' });
  console.log(`Usuario ${u.email} creado con rol ${u.rol}.`);
}
