// Gestión de Compras de Granos — front-end.
// Navegación por hash (#/reporte/<id>), vista genérica de reporte con KPIs,
// filtros, búsqueda, orden, paginación y exportación a CSV.
// Requiere sesión (js/sesion.js); Administrar solo para el rol admin (js/admin.js).

import { api, getToken, irAlLogin, salir } from './sesion.js';
import { vistaUsuarios, vistaSso } from './admin.js';

const $ = (s, el = document) => el.querySelector(s);
const contenido = $('#contenido');

const fmtNum = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 });
const fmtDec = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtPct = new Intl.NumberFormat('es-AR', { style: 'percent', maximumFractionDigits: 1 });

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function fmtFecha(iso) {
  if (!iso) return '';
  const [y, m, d] = String(iso).slice(0, 10).split('-');
  return d && m && y ? `${d}/${m}/${y}` : String(iso);
}

function fmtFechaHora(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('es-AR') + ' ' + d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
}

export function formatear(v, tipo) {
  if (v === null || v === undefined || v === '') return '';
  switch (tipo) {
    case 'kilos':
    case 'entero':
      return typeof v === 'number' ? fmtNum.format(v) : esc(v);
    case 'decimal':
      return typeof v === 'number' ? fmtDec.format(v) : esc(v);
    case 'pesos':
      return typeof v === 'number' ? '$ ' + fmtDec.format(v) : esc(v);
    case 'dolares':
      return typeof v === 'number' ? 'US$ ' + fmtDec.format(v) : esc(v);
    case 'porcentaje':
      return typeof v === 'number' ? fmtPct.format(v) : esc(v);
    case 'fecha':
      return fmtFecha(v);
    case 'dias':
      return typeof v === 'number' ? fmtNum.format(v) + ' d' : esc(v);
    default:
      return esc(v);
  }
}

const NUMERICOS = new Set(['kilos', 'entero', 'decimal', 'pesos', 'dolares', 'porcentaje', 'dias']);

let yo = null; // usuario de la sesión ({ id, email, nombre, rol, … })

// ---------------- Estado de datos (chip de la topbar) ----------------

let estabaCalculando = false;

async function actualizarChip() {
  try {
    const e = await api('/api/estado');
    // Al terminar un cálculo, se vuelve a pintar la pantalla actual con los datos nuevos.
    if (estabaCalculando && !e.corriendo) setTimeout(router, 0);
    estabaCalculando = e.corriendo;
    const chip = $('#chip-datos');
    if (e.corriendo) {
      setTimeout(actualizarChip, 5000); // seguir de cerca hasta que termine
      chip.textContent = 'Recalculando…';
      chip.className = 'th-chip th-chip--aviso th-topbar__hide-sm';
    } else if (e.ultimo && !e.ultimo.ok) {
      chip.textContent = 'Error al calcular';
      chip.className = 'th-chip th-chip--error th-topbar__hide-sm';
    } else {
      chip.textContent = 'Datos: ' + fmtFechaHora(e.ultimo && e.ultimo.fin);
      chip.className = 'th-chip th-topbar__hide-sm';
    }
    return e;
  } catch {
    return null;
  }
}

$('#btn-refrescar').addEventListener('click', async () => {
  const b = $('#btn-refrescar');
  b.disabled = true;
  $('#chip-datos').textContent = 'Recalculando…';
  try {
    await api('/api/refrescar', { method: 'POST' });
  } finally {
    b.disabled = false;
    await actualizarChip();
    router();
  }
});

// ---------------- Menú ----------------

function marcarMenu(hash) {
  document.querySelectorAll('#menu .th-nav__link[href]').forEach((a) => {
    if (a.getAttribute('href') === hash) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  document.querySelectorAll('#menu .th-nav__group > .th-nav__link').forEach((b) => {
    const activo = !!b.parentElement.querySelector('[aria-current="page"]');
    b.classList.toggle('is-parent-active', activo);
  });
}

function setTitulo(ruta, titulo) {
  $('#ruta').innerHTML = ruta.map((r) => `<span>${esc(r)}</span>`).join('<span>/</span>');
  $('#titulo').textContent = titulo;
  document.title = `${titulo} · Compras de Granos`;
}

// ---------------- Inicio ----------------

async function vistaInicio() {
  setTitulo(['Inicio'], 'Gestión de Compras de Granos');
  let lista;
  try {
    lista = await api('/api/reportes');
  } catch (e) {
    contenido.innerHTML = `<div class="th-alert th-alert--error">${esc(e.message)}</div>`;
    return;
  }
  const grupos = {};
  for (const r of lista) (grupos[r.grupo] ||= []).push(r);
  contenido.innerHTML = Object.entries(grupos)
    .map(
      ([g, rs]) => `
      <h2 class="th-section-title">${esc(g)}</h2>
      <div class="gc-tiles">
        ${rs
          .map(
            (r) => `
          <a class="th-card gc-tile" href="#/reporte/${esc(r.id)}">
            <div class="gc-tile__count">${r.filas === null ? '…' : fmtNum.format(r.filas)}</div>
            <div class="gc-tile__title">${esc(r.titulo)}</div>
            <div class="gc-tile__desc">${esc(r.descripcion || '')}</div>
          </a>`,
          )
          .join('')}
      </div>`,
    )
    .join('');
}

// ---------------- Estado del cálculo ----------------

async function vistaEstado() {
  setTitulo(['Sistema'], 'Estado de los datos');
  const e = await actualizarChip();
  if (!e) {
    contenido.innerHTML = '<div class="th-alert th-alert--error">No se pudo consultar el estado.</div>';
    return;
  }
  const u = e.ultimo;
  contenido.innerHTML = `
    <div class="th-kpis">
      <div class="th-kpi"><div class="th-kpi__label">Último cálculo</div><div class="th-kpi__value gc-kpi-sm">${fmtFechaHora(u && u.fin)}</div>
        <div class="th-kpi__trend">${u ? (u.ok ? 'Correcto' : 'Con error') + ' · ' + fmtDec.format(u.ms / 1000) + ' s' : 'Sin datos'}</div></div>
      <div class="th-kpi"><div class="th-kpi__label">Tablas calculadas</div><div class="th-kpi__value">${e.tablas ? Object.keys(e.tablas).length : 0}</div></div>
    </div>
    ${u && !u.ok ? `<div class="th-alert th-alert--error" role="alert">${esc(u.error)}</div>` : ''}
    <h2 class="th-section-title">Fuentes leídas</h2>
    <div class="th-table-wrap"><table class="th-table">
      <thead><tr><th>Fuente</th><th>Origen</th><th class="num">Registros</th><th class="num">Campos</th><th>Leído / modificado</th><th class="num">Lectura</th></tr></thead>
      <tbody>${(u ? u.lecturas : [])
        .map((l) => `<tr><td>${esc(l.ref)}${l.objeto ? `<br><small class="gc-sub">${esc(l.objeto)}</small>` : ''}</td><td><span class="th-status th-status--${l.origen === 'oracle' ? 'ok' : l.origen === 'qvd' ? 'aviso' : 'neutro'}">${esc(l.origen === 'oracle' ? 'Oracle ALG' : l.origen === 'qvd' ? 'QVD' : 'Excel')}</span></td><td class="num">${fmtNum.format(l.registros)}</td><td class="num">${l.campos}</td><td>${fmtFechaHora(l.modificado)}</td><td class="num">${fmtNum.format(l.ms)} ms</td></tr>`)
        .join('')}</tbody></table></div>
    <h2 class="th-section-title">Tablas resultantes</h2>
    <div class="th-table-wrap"><table class="th-table">
      <thead><tr><th>Tabla</th><th class="num">Filas</th></tr></thead>
      <tbody>${Object.entries(e.tablas || {})
        .map(([k, v]) => `<tr><td>${esc(k)}</td><td class="num">${fmtNum.format(v)}</td></tr>`)
        .join('')}</tbody></table></div>
    <h2 class="th-section-title">Pasos</h2>
    <div class="th-table-wrap"><table class="th-table">
      <thead><tr><th>Paso</th><th class="num">Acumulado</th></tr></thead>
      <tbody>${(u ? u.pasos : []).map((p) => `<tr><td>${esc(p.paso)}</td><td class="num">${fmtNum.format(p.ms)} ms</td></tr>`).join('')}</tbody></table></div>`;
}

// ---------------- Vista de reporte ----------------

const POR_PAGINA = 50;

async function vistaReporte(id) {
  contenido.innerHTML = '<div class="th-empty"><strong>Cargando reporte…</strong></div>';
  let rep;
  try {
    rep = await api('/api/reportes/' + encodeURIComponent(id));
  } catch (e) {
    contenido.innerHTML = `<div class="th-alert th-alert--${e.status === 503 ? 'aviso' : 'error'}" role="status">${esc(e.message)}</div>`;
    if (e.status === 503) setTimeout(() => location.hash === '#/reporte/' + id && router(), 4000);
    return;
  }
  if (rep.datos) rep.filas = rep.datos.map((d) => Object.fromEntries(rep.campos.map((c, i) => [c, d[i]])));
  setTitulo([rep.grupo, rep.titulo], rep.titulo);

  const st = { filtros: { ...(rep.filtrosIniciales || {}) }, buscar: '', orden: rep.orden || null, desc: !!rep.ordenDesc, pagina: 0 };
  const cols = rep.columnas;

  contenido.innerHTML = `
    ${rep.descripcion ? `<p class="gc-desc">${esc(rep.descripcion)}</p>` : ''}
    <div class="th-kpis" id="kpis"></div>
    ${rep.resumen ? `<section class="th-card gc-resumen"><h2 class="gc-resumen__titulo">${esc(rep.resumen.titulo)}</h2><div id="resumen"></div></section>` : ''}
    <section class="th-card gc-filtros">
      <div class="th-toolbar">
        <label class="th-field gc-buscar"><span class="th-label">Buscar</span><input class="th-input" id="f-buscar" placeholder="Texto en cualquier columna…"></label>
        ${rep.filtros
          .map((f) => {
            const c = cols.find((x) => x.campo === f) || { titulo: f };
            const vals = [...new Set(rep.filas.map((r) => r[f]).filter((v) => v !== null && v !== ''))].sort((a, b) => (a > b ? 1 : -1));
            return `<label class="th-field"><span class="th-label">${esc(c.titulo)}</span>
              <select class="th-select" data-filtro="${esc(f)}"><option value="">Todos</option>
              ${vals.map((v) => `<option value="${esc(v)}"${String(st.filtros[f] ?? '') === String(v) ? ' selected' : ''}>${c.tipo === 'fecha' ? fmtFecha(v) : esc(v)}</option>`).join('')}</select></label>`;
          })
          .join('')}
        <div class="th-toolbar__actions">
          <button class="th-btn th-btn--secundario" id="f-limpiar" type="button">Limpiar</button>
          <button class="th-btn th-btn--secundario" id="f-csv" type="button"><svg class="th-icon"><use href="#i-descargar"/></svg>Exportar</button>
        </div>
      </div>
    </section>
    <div class="th-table-wrap">
      <table class="th-table gc-table">
        <thead><tr>${cols
          .map((c) => `<th class="${NUMERICOS.has(c.tipo) ? 'num' : ''}" data-col="${esc(c.campo)}" tabindex="0" aria-sort="none" title="Ordenar">${esc(c.titulo)}</th>`)
          .join('')}</tr></thead>
        <tbody id="filas"></tbody>
        <tfoot id="totales"></tfoot>
      </table>
      <div class="th-table__footer"><span id="pie"></span>
        <div class="th-pager"><button class="th-btn th-btn--secundario th-btn--sm" id="p-ant" type="button">Anterior</button><button class="th-btn th-btn--secundario th-btn--sm" id="p-sig" type="button">Siguiente</button></div>
      </div>
    </div>
    ${rep.notas ? `<div class="th-alert th-alert--info gc-notas" role="note"><svg class="th-icon"><use href="#i-info"/></svg><div>${rep.notas}</div></div>` : ''}`;

  function filtradas() {
    const q = st.buscar.trim().toLowerCase();
    let rows = rep.filas.filter((r) => {
      for (const [f, v] of Object.entries(st.filtros)) if (v !== '' && String(r[f] ?? '') !== v) return false;
      if (q) {
        let ok = false;
        for (const c of cols) {
          const val = r[c.campo];
          if (val !== null && val !== undefined && String(c.tipo === 'fecha' ? fmtFecha(val) : val).toLowerCase().includes(q)) {
            ok = true;
            break;
          }
        }
        if (!ok) return false;
      }
      return true;
    });
    if (st.orden) {
      const k = st.orden;
      const s = st.desc ? -1 : 1;
      rows = [...rows].sort((a, b) => {
        const x = a[k];
        const y = b[k];
        if (x === y) return 0;
        if (x === null || x === undefined) return 1;
        if (y === null || y === undefined) return -1;
        return (x > y ? 1 : -1) * s;
      });
    }
    return rows;
  }

  function celda(c, r) {
    const v = r[c.campo];
    if (c.tipo === 'estado') {
      const cls = (rep.estados && rep.estados[v]) || 'neutro';
      return `<td>${v ? `<span class="th-status th-status--${cls}">${esc(v)}</span>` : ''}</td>`;
    }
    if (c.semaforo && typeof v === 'number') {
      const cls = v >= c.semaforo.rojo ? 'error' : v >= c.semaforo.amarillo ? 'aviso' : 'ok';
      return `<td class="num"><span class="th-status th-status--${cls}">${formatear(v, c.tipo)}</span></td>`;
    }
    return `<td class="${NUMERICOS.has(c.tipo) ? 'num' : ''}">${formatear(v, c.tipo)}</td>`;
  }

  function kpi(k, rows) {
    let v;
    if (k.agg === 'count') v = rows.length;
    else if (k.agg === 'distinct') v = new Set(rows.map((r) => r[k.campo]).filter((x) => x !== null && x !== undefined)).size;
    else if (k.agg === 'sum') v = rows.reduce((s, r) => s + (typeof r[k.campo] === 'number' ? r[k.campo] : 0), 0);
    else if (k.agg === 'avg') {
      const n = rows.filter((r) => typeof r[k.campo] === 'number');
      v = n.length ? n.reduce((s, r) => s + r[k.campo], 0) / n.length : null;
    } else if (k.agg === 'countIf') v = rows.filter((r) => r[k.campo] === k.valor).length;
    const val = v === null ? '—' : k.tipo === 'toneladas' ? fmtNum.format(v / 1000) + ' <small>t</small>' : formatear(v, k.tipo || 'entero');
    return `<div class="th-kpi"><div class="th-kpi__label">${esc(k.titulo)}</div><div class="th-kpi__value">${val}</div>${k.nota ? `<div class="th-kpi__trend">${esc(k.nota)}</div>` : ''}</div>`;
  }

  // Resumen por una dimensión (equivale a las tablas chicas de QlikView: CH99, CH116).
  function resumen(rows) {
    const R = rep.resumen;
    const g = new Map();
    for (const r of rows) {
      const k = r[R.por];
      if (k === null || k === undefined || k === '') continue;
      const a = g.get(k) || { suma: 0, n: 0, prom: 0, filas: 0 };
      if (R.suma && typeof r[R.suma] === 'number') a.suma += r[R.suma];
      if (R.promedio && typeof r[R.promedio] === 'number') (a.prom += r[R.promedio]), a.n++;
      a.filas++;
      g.set(k, a);
    }
    if (!g.size) return '<p class="gc-desc">Sin datos para el filtro actual.</p>';
    const fmtS = (v) => (R.toneladas ? fmtDec.format(v / 1000) : fmtNum.format(v));
    const tot = [...g.values()].reduce((s, a) => s + a.suma, 0);
    const filasHtml = [...g.entries()]
      .sort((a, b) => (a[0] > b[0] ? 1 : -1))
      .map(([k, a]) => {
        const cls = (rep.estados && rep.estados[k]) || 'neutro';
        return `<tr><td><span class="th-status th-status--${cls}">${esc(k)}</span></td><td class="num">${fmtNum.format(a.filas)}</td>
          ${R.suma ? `<td class="num">${fmtS(a.suma)}</td>` : ''}${R.promedio ? `<td class="num">${a.n ? fmtDec.format(a.prom / a.n) : '—'}</td>` : ''}</tr>`;
      })
      .join('');
    return `<table class="th-table gc-table gc-resumen__tabla"><thead><tr><th>${esc((cols.find((c) => c.campo === R.por) || {}).titulo || 'Estado')}</th><th class="num">Filas</th>
      ${R.suma ? `<th class="num">${esc(R.tituloSuma || 'Total')}</th>` : ''}${R.promedio ? `<th class="num">${esc(R.tituloPromedio || 'Promedio')}</th>` : ''}</tr></thead>
      <tbody>${filasHtml}</tbody><tfoot><tr><td>Total</td><td></td>${R.suma ? `<td class="num">${fmtS(tot)}</td>` : ''}${R.promedio ? '<td></td>' : ''}</tr></tfoot></table>`;
  }

  function pintar() {
    const rows = filtradas();
    if (rep.resumen) $('#resumen').innerHTML = resumen(rows);
    const total = rows.length;
    const maxPag = Math.max(0, Math.ceil(total / POR_PAGINA) - 1);
    if (st.pagina > maxPag) st.pagina = maxPag;
    const desde = st.pagina * POR_PAGINA;
    const page = rows.slice(desde, desde + POR_PAGINA);

    $('#kpis').innerHTML = (rep.kpis || []).map((k) => kpi(k, rows)).join('');
    $('#filas').innerHTML = page.length
      ? page.map((r) => `<tr>${cols.map((c) => celda(c, r)).join('')}</tr>`).join('')
      : `<tr><td colspan="${cols.length}"><div class="th-empty"><strong>Sin resultados</strong>Probá quitando filtros o cambiando la búsqueda.</div></td></tr>`;
    const sumables = cols.filter((c) => c.total);
    $('#totales').innerHTML = sumables.length && total
      ? `<tr>${cols
          .map((c, i) => {
            if (c.total) return `<td class="num">${formatear(rows.reduce((s, r) => s + (typeof r[c.campo] === 'number' ? r[c.campo] : 0), 0), c.tipo)}</td>`;
            return i === 0 ? '<td>Total</td>' : '<td></td>';
          })
          .join('')}</tr>`
      : '';
    $('#pie').textContent = total ? `Mostrando ${fmtNum.format(desde + 1)}–${fmtNum.format(desde + page.length)} de ${fmtNum.format(total)}` : '0 filas';
    $('#p-ant').disabled = st.pagina === 0;
    $('#p-sig').disabled = st.pagina >= maxPag;
    contenido.querySelectorAll('th[data-col]').forEach((th) => {
      th.setAttribute('aria-sort', th.dataset.col === st.orden ? (st.desc ? 'descending' : 'ascending') : 'none');
    });
  }

  contenido.querySelectorAll('select[data-filtro]').forEach((s) =>
    s.addEventListener('change', () => {
      st.filtros[s.dataset.filtro] = s.value;
      st.pagina = 0;
      pintar();
    }),
  );
  let t;
  $('#f-buscar').addEventListener('input', (e) => {
    clearTimeout(t);
    t = setTimeout(() => {
      st.buscar = e.target.value;
      st.pagina = 0;
      pintar();
    }, 200);
  });
  $('#f-limpiar').addEventListener('click', () => {
    st.filtros = {};
    st.buscar = '';
    $('#f-buscar').value = '';
    contenido.querySelectorAll('select[data-filtro]').forEach((s) => (s.value = ''));
    st.pagina = 0;
    pintar();
  });
  const ordenar = (th) => {
    const c = th.dataset.col;
    if (st.orden === c) st.desc = !st.desc;
    else {
      st.orden = c;
      st.desc = false;
    }
    pintar();
  };
  contenido.querySelectorAll('th[data-col]').forEach((th) => {
    th.addEventListener('click', () => ordenar(th));
    th.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), ordenar(th)));
  });
  $('#p-ant').addEventListener('click', () => (st.pagina--, pintar()));
  $('#p-sig').addEventListener('click', () => (st.pagina++, pintar()));
  $('#f-csv').addEventListener('click', () => exportarCsv(rep, cols, filtradas()));
  pintar();
}

function exportarCsv(rep, cols, rows) {
  const q = (v) => {
    const s = String(v ?? '');
    return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const val = (v, tipo) => {
    if (v === null || v === undefined) return '';
    if (tipo === 'fecha') return fmtFecha(v);
    if (typeof v === 'number') return String(v).replace('.', ',');
    return v;
  };
  const lineas = [cols.map((c) => q(c.titulo)).join(';')];
  for (const r of rows) lineas.push(cols.map((c) => q(val(r[c.campo], c.tipo))).join(';'));
  const blob = new Blob(['﻿' + lineas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${rep.id}_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------------- Router ----------------

function router() {
  const h = location.hash || '#/';
  marcarMenu(h);
  const m = h.match(/^#\/reporte\/([\w-]+)/);
  if (m) return vistaReporte(m[1]);
  if (h === '#/estado') return vistaEstado();
  if (yo.rol === 'admin' && h === '#/admin/usuarios') {
    setTitulo(['Administrar'], 'Usuarios');
    return vistaUsuarios(contenido, yo);
  }
  if (yo.rol === 'admin' && h === '#/admin/sso') {
    setTitulo(['Administrar'], 'Microsoft (SSO)');
    return vistaSso(contenido);
  }
  return vistaInicio();
}

// ---------------- Sesión ----------------

const NOMBRE_ROL = { admin: 'Administrador', consulta: 'Consulta' };

function pintarUsuario() {
  const inicial = (yo.nombre || yo.email).trim().charAt(0).toUpperCase();
  $('#usuario').innerHTML = `
    <span class="th-avatar" aria-hidden="true">${esc(inicial)}</span>
    <span class="th-user__info"><span class="th-user__name" title="${esc(yo.email)}">${esc(yo.nombre)}</span><span class="th-user__role">${esc(NOMBRE_ROL[yo.rol] || yo.rol)}</span></span>
    <button class="th-iconbtn th-iconbtn--sidebar th-user__action" type="button" id="btn-salir" aria-label="Cerrar sesión" title="Cerrar sesión"><svg class="th-icon"><use href="#i-salir"/></svg></button>`;
  $('#btn-salir').addEventListener('click', salir);
  document.querySelectorAll('[data-solo-admin]').forEach((el) => (el.hidden = yo.rol !== 'admin'));
}

async function iniciar() {
  if (!getToken()) return irAlLogin();
  try {
    yo = await api('/api/me');
  } catch {
    return; // api() ya mandó al ingreso si la sesión no vale
  }
  pintarUsuario();
  window.addEventListener('hashchange', router);
  actualizarChip();
  setInterval(actualizarChip, 60000);
  router();
}

iniciar();
