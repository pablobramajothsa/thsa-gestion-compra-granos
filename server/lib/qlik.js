// Operaciones de tabla con la semántica del script de QlikView, para traducir el
// LoadScript sin cambiar resultados. Una "tabla" es un array de objetos planos.
//
// Diferencias de Qlik que se respetan:
//  - JOIN sin campos explícitos: une por TODOS los campos con el mismo nombre.
//  - LEFT JOIN multiplica filas si la derecha tiene varias coincidencias.
//  - CONCATENATE: une filas; los campos faltantes quedan en null.
//  - Los nulos no coinciden en un JOIN (null ≠ null).
//  - ApplyMap toma el PRIMER valor cargado para cada clave.

const SEP = '\u0001';

function fieldsOf(table) {
  const s = new Set();
  for (const r of table) for (const k in r) s.add(k);
  return [...s];
}

function keyOf(row, keys) {
  let k = '';
  for (let i = 0; i < keys.length; i++) {
    const v = row[keys[i]];
    if (v === null || v === undefined) return null;
    k += (i ? SEP : '') + normKey(v);
  }
  return k;
}

// Qlik compara valores "dual" por su número: 20, '20' y '0020' (código leído de un QVD
// con texto y valor numérico) coinciden. Textos no numéricos se comparan tal cual.
export function normKey(v) {
  if (typeof v === 'number') return 'n' + v;
  if (typeof v === 'string' && v !== '' && /^-?\d+(\.\d+)?$/.test(v)) return 'n' + Number(v);
  return 's' + v;
}

export function commonFields(a, b) {
  const fb = new Set(fieldsOf(b));
  return fieldsOf(a).filter((f) => fb.has(f));
}

function index(table, keys) {
  const m = new Map();
  for (const r of table) {
    const k = keyOf(r, keys);
    if (k === null) continue;
    let arr = m.get(k);
    if (!arr) m.set(k, (arr = []));
    arr.push(r);
  }
  return m;
}

/** LEFT JOIN (left) LOAD ... ; keys por defecto = campos en común. */
export function leftJoin(left, right, keys) {
  keys = keys || commonFields(left, right);
  if (!keys.length) throw new Error('leftJoin: sin campos en común (sería un producto cartesiano)');
  const extra = fieldsOf(right).filter((f) => !keys.includes(f));
  const idx = index(right, keys);
  const out = [];
  for (const l of left) {
    const k = keyOf(l, keys);
    const matches = k === null ? undefined : idx.get(k);
    if (!matches) {
      const r = { ...l };
      for (const f of extra) if (!(f in r)) r[f] = null;
      out.push(r);
    } else {
      for (const m of matches) {
        const r = { ...l };
        for (const f of extra) r[f] = m[f];
        out.push(r);
      }
    }
  }
  return out;
}

/** INNER JOIN */
export function innerJoin(left, right, keys) {
  keys = keys || commonFields(left, right);
  const extra = fieldsOf(right).filter((f) => !keys.includes(f));
  const idx = index(right, keys);
  const out = [];
  for (const l of left) {
    const k = keyOf(l, keys);
    const matches = k === null ? undefined : idx.get(k);
    if (!matches) continue;
    for (const m of matches) {
      const r = { ...l };
      for (const f of extra) r[f] = m[f];
      out.push(r);
    }
  }
  return out;
}

/** JOIN (outer) de Qlik. */
export function outerJoin(left, right, keys) {
  keys = keys || commonFields(left, right);
  const lf = fieldsOf(left);
  const extra = fieldsOf(right).filter((f) => !keys.includes(f));
  const idx = index(right, keys);
  const used = new Set();
  const out = [];
  for (const l of left) {
    const k = keyOf(l, keys);
    const matches = k === null ? undefined : idx.get(k);
    if (!matches) {
      const r = { ...l };
      for (const f of extra) if (!(f in r)) r[f] = null;
      out.push(r);
    } else {
      used.add(k);
      for (const m of matches) {
        const r = { ...l };
        for (const f of extra) r[f] = m[f];
        out.push(r);
      }
    }
  }
  for (const m of right) {
    const k = keyOf(m, keys);
    if (k !== null && used.has(k)) continue;
    const r = {};
    for (const f of lf) r[f] = null;
    Object.assign(r, m);
    out.push(r);
  }
  return out;
}

/** WHERE Exists(campo, valor): set de valores existentes de un campo. */
export function valuesOf(table, field) {
  const s = new Set();
  for (const r of table) {
    const v = r[field];
    if (v !== null && v !== undefined) s.add(normKey(v));
  }
  return { has: (v) => v !== null && v !== undefined && s.has(normKey(v)), size: s.size };
}

/** CONCATENATE */
export function concatenate(...tables) {
  const all = new Set();
  for (const t of tables) for (const f of fieldsOf(t)) all.add(f);
  const out = [];
  for (const t of tables) {
    for (const r of t) {
      const o = {};
      for (const f of all) o[f] = r[f] === undefined ? null : r[f];
      out.push(o);
    }
  }
  return out;
}

/** LOAD DISTINCT */
export function distinct(table) {
  const seen = new Set();
  const out = [];
  for (const r of table) {
    const k = JSON.stringify(r);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(r);
  }
  return out;
}

/** MAPPING LOAD + ApplyMap. */
export function mapping(table, keyField, valueField) {
  const m = new Map();
  for (const r of table) {
    const k = r[keyField];
    if (k === null || k === undefined) continue;
    const nk = normKey(k);
    if (!m.has(nk)) m.set(nk, r[valueField]);
  }
  return (k, def = k) => {
    if (k === null || k === undefined) return def;
    const nk = normKey(k);
    return m.has(nk) ? m.get(nk) : def;
  };
}

/** GROUP BY con agregadores: aggs = { CAMPO: rows => valor } */
export function groupBy(table, keys, aggs) {
  const groups = new Map();
  for (const r of table) {
    const k = keys.map((f) => normKey(r[f] ?? '')).join(SEP);
    let g = groups.get(k);
    if (!g) groups.set(k, (g = { rows: [], first: r }));
    g.rows.push(r);
  }
  const out = [];
  for (const { rows, first } of groups.values()) {
    const o = {};
    for (const f of keys) o[f] = first[f] ?? null;
    for (const [name, fn] of Object.entries(aggs)) o[name] = fn(rows);
    out.push(o);
  }
  return out;
}

export const agg = {
  sum: (f) => (rows) => rows.reduce((s, r) => s + (num(r[f]) ?? 0), 0),
  count: (f) => (rows) => (f ? rows.filter((r) => r[f] !== null && r[f] !== undefined).length : rows.length),
  max: (f) => (rows) => rows.reduce((m, r) => (r[f] !== null && r[f] !== undefined && (m === null || r[f] > m) ? r[f] : m), null),
  min: (f) => (rows) => rows.reduce((m, r) => (r[f] !== null && r[f] !== undefined && (m === null || r[f] < m) ? r[f] : m), null),
  only: (f) => (rows) => {
    const s = new Set(rows.map((r) => r[f]).filter((v) => v !== null && v !== undefined));
    return s.size === 1 ? [...s][0] : null;
  },
  concat: (f, sep = ', ') => (rows) => [...new Set(rows.map((r) => r[f]).filter((v) => v !== null && v !== undefined))].join(sep),
};

/** Proyección: LOAD a, b as c, expr as d RESIDENT t */
export function select(table, spec, where) {
  const out = [];
  for (const r of table) {
    if (where && !where(r)) continue;
    const o = {};
    for (const [k, v] of Object.entries(spec)) o[k] = typeof v === 'function' ? v(r) : v === true ? r[k] ?? null : r[v] ?? null;
    out.push(o);
  }
  return out;
}

export function dropFields(table, ...fields) {
  for (const r of table) for (const f of fields) delete r[f];
  return table;
}

// ---------- Funciones escalares de Qlik ----------

export function num(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

/** Alt(a, b, ...): primer valor numérico válido. */
export function alt(...vals) {
  for (const v of vals) {
    const n = num(v);
    if (n !== null) return n;
  }
  return vals.length ? vals[vals.length - 1] : null;
}

export const isNull = (v) => v === null || v === undefined;

/** NUM(v, '0000'): número con ceros a la izquierda; NULL si v no es numérico. */
export function numFmt(v, mascara) {
  const n = num(v);
  if (n === null) return null;
  if (!mascara) return n;
  const ancho = mascara.trim().length;
  const s = String(Math.trunc(Math.abs(n))).padStart(ancho, '0');
  return (n < 0 ? '-' : '') + (mascara.startsWith(' ') ? ' ' : '') + s;
}

/** Concatenación con & de Qlik: NULL cuenta como ''. */
export function cat(...partes) {
  let s = '';
  for (const p of partes) if (p !== null && p !== undefined) s += String(p);
  return s;
}

/** TRIM(): NULL se mantiene NULL. */
export const trim = (v) => (v === null || v === undefined ? null : String(v).trim());

/** Comparación relacional de Qlik: con NULL nunca es verdadera. */
export const eq = (a, b) => !isNull(a) && !isNull(b) && normKey(a) === normKey(b);
export const ne = (a, b) => !isNull(a) && !isNull(b) && normKey(a) !== normKey(b);
export const len = (v) => (v === null || v === undefined ? 0 : String(v).trim().length);

// Fechas: Qlik usa número de serie (días desde 30/12/1899), como Excel.
const EPOCH = Date.UTC(1899, 11, 30);
const DAY = 86400000;

export function serialToDate(serial) {
  if (serial === null || serial === undefined) return null;
  return new Date(EPOCH + serial * DAY);
}

export function dateToSerial(d) {
  return (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - EPOCH) / DAY;
}

/** Today() de Qlik como serial entero (fecha local del servidor). */
export function today(now = new Date()) {
  return dateToSerial(now);
}

/** Floor(fecha) / DayStart. */
export const dayOf = (serial) => (serial === null || serial === undefined ? null : Math.floor(serial));

/** Serial → 'AAAA-MM-DD' (para JSON). */
export function isoDate(serial) {
  if (serial === null || serial === undefined || typeof serial !== 'number') return serial ?? null;
  const d = serialToDate(Math.floor(serial));
  return d.toISOString().slice(0, 10);
}

/** NetWorkDays(desde, hasta): días hábiles lunes–viernes, inclusivo, como Qlik. */
export function netWorkDays(from, to) {
  if (from === null || to === null || from === undefined || to === undefined) return null;
  from = Math.floor(from);
  to = Math.floor(to);
  if (to < from) return -netWorkDays(to, from);
  let n = 0;
  for (let s = from; s <= to; s++) {
    const wd = serialToDate(s).getUTCDay();
    if (wd !== 0 && wd !== 6) n++;
  }
  return n;
}

/** MonthStart, YearStart, etc. sobre seriales. */
export function monthStart(serial) {
  const d = serialToDate(Math.floor(serial));
  return (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - EPOCH) / DAY;
}
