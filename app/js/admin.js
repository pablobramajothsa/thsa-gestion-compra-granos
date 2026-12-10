// Administrar (solo rol admin): Usuarios (estándar SSO THSA §10) y Microsoft (SSO) (§8).

import { api } from './sesion.js';

const $ = (s, el = document) => el.querySelector(s);

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

const fmtFechaHora = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('es-AR') + ' ' + d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
};

const NOMBRE_ROL = { admin: 'Administrador', consulta: 'Consulta' };
const opcionesRol = (roles, actual) => roles.map((r) => `<option value="${r}"${r === actual ? ' selected' : ''}>${esc(NOMBRE_ROL[r] || r)}</option>`).join('');

function aviso(el, texto, tipo = 'error') {
  el.className = `th-alert th-alert--${tipo}`;
  el.textContent = texto;
  el.hidden = !texto;
}

// ================================================================ Usuarios

export async function vistaUsuarios(contenido, yo) {
  contenido.innerHTML = '<div class="th-empty"><strong>Cargando usuarios…</strong></div>';
  let datos;
  try {
    datos = await api('/api/usuarios');
  } catch (e) {
    contenido.innerHTML = `<div class="th-alert th-alert--error">${esc(e.message)}</div>`;
    return;
  }
  const { usuarios, roles, sso } = datos;

  contenido.innerHTML = `
    <p class="gc-desc">Solo entra quien tiene alta acá. Con Microsoft configurado, buscá a la persona en el directorio de la empresa:
    el correo lo pone Microsoft y la cuenta queda vinculada desde el alta. Dar de baja corta el acceso en el próximo clic.</p>
    <div class="th-card gc-alta">
      <div class="th-card__header"><h2 class="th-card__title">Dar de alta</h2></div>
      <div class="gc-tabs" role="tablist">
        <button class="gc-tab" role="tab" type="button" data-tab="dir" aria-selected="${sso}" ${sso ? '' : 'disabled title="Configurá Microsoft (SSO) primero"'}>Desde el directorio</button>
        <button class="gc-tab" role="tab" type="button" data-tab="mano" aria-selected="${!sso}">A mano</button>
      </div>
      <div id="alta-msg" hidden></div>
      <div data-panel="dir" ${sso ? '' : 'hidden'}>
        <div class="th-toolbar gc-alta__fila">
          <div class="th-field gc-buscar"><label class="th-label" for="dir-buscar">Buscar en la organización</label>
            <input class="th-input" id="dir-buscar" type="search" placeholder="Nombre, apellido o correo" autocomplete="off"></div>
          <div class="th-field"><label class="th-label" for="dir-rol">Rol</label><select class="th-select" id="dir-rol">${opcionesRol(roles, 'consulta')}</select></div>
        </div>
        <div id="dir-resultados"></div>
      </div>
      <form data-panel="mano" id="form-mano" ${sso ? 'hidden' : ''} novalidate>
        <div class="th-grid th-grid--4">
          <div class="th-field"><label class="th-label" for="m-email">Correo</label><input class="th-input" id="m-email" type="email" required></div>
          <div class="th-field"><label class="th-label" for="m-nombre">Nombre y apellido</label><input class="th-input" id="m-nombre" required></div>
          <div class="th-field"><label class="th-label" for="m-rol">Rol</label><select class="th-select" id="m-rol">${opcionesRol(roles, 'consulta')}</select></div>
          <div class="th-field"><label class="th-label" for="m-pw">Contraseña</label><input class="th-input" id="m-pw" type="password" autocomplete="new-password">
            <span class="th-help">${sso ? 'Opcional: vacía = entra solo con Microsoft.' : 'Obligatoria (mínimo 10 caracteres): Microsoft no está configurado.'}</span></div>
        </div>
        <div class="gc-acciones"><button class="th-btn th-btn--primario" type="submit">Dar de alta</button></div>
      </form>
    </div>

    <h2 class="th-section-title">Usuarios (${usuarios.length})</h2>
    <div class="th-table-wrap"><table class="th-table">
      <thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Estado</th><th>Microsoft</th><th>Contraseña</th><th>Último ingreso</th><th></th></tr></thead>
      <tbody>${usuarios
        .map(
          (u) => `<tr>
          <td>${esc(u.nombre)}${u.id === yo.id ? ' <span class="gc-sub">(vos)</span>' : ''}</td>
          <td>${esc(u.email)}</td>
          <td>${esc(NOMBRE_ROL[u.rol] || u.rol)}</td>
          <td><span class="th-status th-status--${u.activo ? 'ok' : 'neutro'}">${u.activo ? 'Activo' : 'De baja'}</span></td>
          <td><span class="th-status th-status--${u.vinculado_entra ? 'ok' : 'aviso'}">${u.vinculado_entra ? 'Vinculado' : 'Sin vincular'}</span></td>
          <td>${u.tiene_password ? 'Sí' : 'No'}</td>
          <td>${fmtFechaHora(u.ultimo_login)}${u.ultimo_login_entra ? '<br><small class="gc-sub">Microsoft: ' + fmtFechaHora(u.ultimo_login_entra) + '</small>' : ''}</td>
          <td><button class="th-btn th-btn--texto th-btn--sm" type="button" data-editar="${u.id}">Editar</button></td>
        </tr>`,
        )
        .join('')}</tbody></table></div>

    <dialog class="gc-dialogo" id="dlg-usuario" aria-labelledby="dlg-titulo">
      <form method="dialog" id="form-editar" novalidate>
        <h2 class="th-card__title" id="dlg-titulo">Editar usuario</h2>
        <div id="dlg-msg" hidden></div>
        <div class="th-field"><label class="th-label" for="e-nombre">Nombre y apellido</label><input class="th-input" id="e-nombre" required></div>
        <div class="th-field"><label class="th-label" for="e-email">Correo</label><input class="th-input" id="e-email" type="email" required>
          <span class="th-help">Tiene que ser el de su cuenta de Microsoft.</span></div>
        <div class="th-field"><label class="th-label" for="e-rol">Rol</label><select class="th-select" id="e-rol">${opcionesRol(roles)}</select></div>
        <label class="th-check"><input type="checkbox" id="e-activo"> Activo (puede entrar)</label>
        <div class="th-field"><label class="th-label" for="e-pw">Nueva contraseña</label><input class="th-input" id="e-pw" type="password" autocomplete="new-password">
          <span class="th-help">Vacía = no se cambia. Mínimo 10 caracteres.</span></div>
        <label class="th-check" id="e-quitar-wrap"><input type="checkbox" id="e-quitar"> Quitar la contraseña (entra solo con Microsoft)</label>
        <div class="gc-acciones">
          <button class="th-btn th-btn--secundario" type="button" value="cancelar" id="e-cancelar">Cancelar</button>
          <button class="th-btn th-btn--primario" type="submit" id="e-guardar">Guardar</button>
        </div>
      </form>
    </dialog>`;

  const msg = $('#alta-msg', contenido);
  const recargar = (texto) => vistaUsuarios(contenido, yo).then(() => texto && aviso($('#alta-msg', contenido), texto, 'ok'));

  // Pestañas
  contenido.querySelectorAll('.gc-tab').forEach((t) =>
    t.addEventListener('click', () => {
      contenido.querySelectorAll('.gc-tab').forEach((x) => x.setAttribute('aria-selected', String(x === t)));
      contenido.querySelectorAll('[data-panel]').forEach((p) => (p.hidden = p.dataset.panel !== t.dataset.tab));
      aviso(msg, '');
    }),
  );

  // Directorio
  let espera;
  let ultimaBusqueda = '';
  $('#dir-buscar', contenido)?.addEventListener('input', (e) => {
    clearTimeout(espera);
    const q = e.target.value.trim();
    espera = setTimeout(() => buscar(q), 350);
  });
  async function buscar(q) {
    ultimaBusqueda = q;
    const cont = $('#dir-resultados', contenido);
    if (q.length < 2) {
      cont.innerHTML = '';
      return;
    }
    cont.innerHTML = '<div class="th-empty">Buscando…</div>';
    try {
      const personas = await api('/api/admin/entra/directorio?buscar=' + encodeURIComponent(q));
      if (q !== ultimaBusqueda) return;
      cont.innerHTML = personas.length
        ? `<ul class="gc-personas">${personas
            .map(
              (p) => `<li><div><strong>${esc(p.nombre)}</strong><br><span class="gc-sub">${esc(p.email)}</span></div>
              ${p.ya_en_app ? '<span class="th-status th-status--neutro">Ya está en la app</span>' : `<button class="th-btn th-btn--secundario th-btn--sm" type="button" data-oid="${esc(p.oid)}">Dar de alta</button>`}</li>`,
            )
            .join('')}</ul>`
        : '<div class="th-empty">No hay personas de la organización con ese nombre o correo.</div>';
    } catch (e) {
      cont.innerHTML = `<div class="th-alert th-alert--error">${esc(e.message)}</div>`;
    }
  }
  $('#dir-resultados', contenido)?.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-oid]');
    if (!b) return;
    b.disabled = true;
    try {
      const u = await api('/api/usuarios', { method: 'POST', body: { entra_oid: b.dataset.oid, rol: $('#dir-rol', contenido).value } });
      await recargar(`${u.nombre} quedó dado de alta como ${NOMBRE_ROL[u.rol]}.`);
    } catch (err) {
      b.disabled = false;
      aviso(msg, err.message);
    }
  });

  // A mano
  $('#form-mano', contenido).addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const u = await api('/api/usuarios', {
        method: 'POST',
        body: { email: $('#m-email', contenido).value, nombre: $('#m-nombre', contenido).value, rol: $('#m-rol', contenido).value, password: $('#m-pw', contenido).value || undefined },
      });
      await recargar(`${u.nombre} quedó dado de alta como ${NOMBRE_ROL[u.rol]}.`);
    } catch (err) {
      aviso(msg, err.message);
    }
  });

  // Editar
  const dlg = $('#dlg-usuario', contenido);
  let editando = null;
  contenido.querySelectorAll('[data-editar]').forEach((b) =>
    b.addEventListener('click', () => {
      editando = usuarios.find((u) => u.id === Number(b.dataset.editar));
      const propio = editando.id === yo.id;
      $('#dlg-titulo', dlg).textContent = `Editar · ${editando.nombre}`;
      $('#e-nombre', dlg).value = editando.nombre;
      $('#e-email', dlg).value = editando.email;
      $('#e-rol', dlg).value = editando.rol;
      $('#e-rol', dlg).disabled = propio;
      $('#e-activo', dlg).checked = editando.activo;
      $('#e-activo', dlg).disabled = propio;
      $('#e-pw', dlg).value = '';
      $('#e-quitar', dlg).checked = false;
      $('#e-quitar-wrap', dlg).hidden = !editando.tiene_password || !sso;
      aviso($('#dlg-msg', dlg), propio ? 'No podés cambiar tu propio rol ni darte de baja.' : '', 'info');
      dlg.showModal();
    }),
  );
  $('#e-cancelar', dlg).addEventListener('click', () => dlg.close());
  $('#form-editar', dlg).addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = { nombre: $('#e-nombre', dlg).value, email: $('#e-email', dlg).value };
    if (editando.id !== yo.id) {
      body.rol = $('#e-rol', dlg).value;
      body.activo = $('#e-activo', dlg).checked;
    }
    if ($('#e-pw', dlg).value) body.password = $('#e-pw', dlg).value;
    else if ($('#e-quitar', dlg).checked) body.quitar_password = true;
    try {
      await api('/api/usuarios/' + editando.id, { method: 'PUT', body });
      dlg.close();
      await recargar('Cambios guardados.');
    } catch (err) {
      aviso($('#dlg-msg', dlg), err.message);
    }
  });
}

// ================================================================ Microsoft (SSO)

const ORIGEN = { pantalla: 'Cargado en esta pantalla', entorno: 'Del archivo .env del servidor' };

export async function vistaSso(contenido) {
  contenido.innerHTML = '<div class="th-empty"><strong>Cargando…</strong></div>';
  let c;
  try {
    c = await api('/api/admin/entra-config');
  } catch (e) {
    contenido.innerHTML = `<div class="th-alert th-alert--error">${esc(e.message)}</div>`;
    return;
  }
  const origen = (k) => (c.origen[k] ? `<span class="th-help">${esc(ORIGEN[c.origen[k]])}</span>` : '<span class="th-help">Sin cargar</span>');
  let vence = '<span class="th-status th-status--neutro">Sin fecha cargada</span>';
  if (c.dias_para_vencer !== null) {
    const d = c.dias_para_vencer;
    const tipo = d < 0 ? 'error' : d <= 30 ? 'aviso' : 'ok';
    vence = `<span class="th-status th-status--${tipo}">${d < 0 ? `Venció hace ${-d} días` : d === 0 ? 'Vence hoy' : `Vence en ${d} días`}</span>`;
  }

  contenido.innerHTML = `
    <p class="gc-desc">Datos del registro de la app en Microsoft Entra ID. Lo que se carga acá tiene prioridad sobre el archivo .env
    del servidor y vale al instante, sin reiniciar. El secreto se guarda cifrado y nunca se vuelve a mostrar.</p>
    <div id="sso-msg" hidden></div>
    ${c.error ? `<div class="th-alert th-alert--error">${esc(c.error)}</div>` : ''}
    <div class="th-card">
      <div class="th-card__header">
        <h2 class="th-card__title">Registro en Entra</h2>
        <span class="th-status th-status--${c.configurado ? 'ok' : 'aviso'}">${c.configurado ? 'Ingreso con Microsoft activo' : 'Sin configurar: solo usuario y contraseña'}</span>
      </div>
      <form id="form-sso" novalidate>
        <div class="th-grid th-grid--2">
          <div class="th-field"><label class="th-label" for="s-tenant">Id. de directorio (inquilino)</label>
            <input class="th-input" id="s-tenant" value="${esc(c.tenant_id)}" placeholder="00000000-0000-0000-0000-000000000000" spellcheck="false">${origen('entra_tenant_id')}</div>
          <div class="th-field"><label class="th-label" for="s-client">Id. de aplicación (cliente)</label>
            <input class="th-input" id="s-client" value="${esc(c.client_id)}" placeholder="00000000-0000-0000-0000-000000000000" spellcheck="false">${origen('entra_client_id')}</div>
          <div class="th-field"><label class="th-label" for="s-secreto">Secreto de cliente (el Valor, no el Id.)</label>
            <input class="th-input" id="s-secreto" type="password" autocomplete="off" placeholder="${c.secreto ? esc(c.secreto) + ' — dejalo vacío para no cambiarlo' : 'Pegá el Valor del secreto'}">${origen('entra_client_secret')}</div>
          <div class="th-field"><label class="th-label" for="s-vence">Vencimiento del secreto</label>
            <input class="th-input" id="s-vence" type="date" value="${esc(c.secreto_vence || '')}"><span class="th-help">${vence}</span></div>
          <div class="th-field th-col-2"><label class="th-label" for="s-url">URL pública de la app</label>
            <input class="th-input" id="s-url" value="${esc(c.app_base_url)}" placeholder="https://testappgcg.tomashnos.com.ar" spellcheck="false">${origen('app_base_url')}</div>
        </div>
        <div class="th-field gc-redirect"><span class="th-label">URI de redirección para registrar en Entra (tipo Web)</span>
          <code id="s-redirect">${esc(c.redirect_uri || 'Cargá la URL pública de la app')}</code></div>
        <div class="gc-acciones">
          ${c.origen.entra_client_secret === 'pantalla' ? '<button class="th-btn th-btn--texto" type="button" id="s-borrar">Borrar el secreto cargado acá</button>' : ''}
          <button class="th-btn th-btn--secundario" type="button" id="s-probar">Probar configuración</button>
          <button class="th-btn th-btn--primario" type="submit">Guardar</button>
        </div>
      </form>
    </div>`;

  const msg = $('#sso-msg', contenido);
  const guardar = async (body, texto) => {
    try {
      await api('/api/admin/entra-config', { method: 'PUT', body });
      await vistaSso(contenido);
      aviso($('#sso-msg', contenido), texto, 'ok');
    } catch (err) {
      aviso(msg, err.message);
    }
  };
  $('#form-sso', contenido).addEventListener('submit', (e) => {
    e.preventDefault();
    const body = {
      tenant_id: $('#s-tenant', contenido).value,
      client_id: $('#s-client', contenido).value,
      app_base_url: $('#s-url', contenido).value,
      secreto_vence: $('#s-vence', contenido).value,
    };
    const s = $('#s-secreto', contenido).value.trim();
    if (s) body.client_secret = s;
    guardar(body, 'Configuración guardada. Probala con «Probar configuración».');
  });
  $('#s-borrar', contenido)?.addEventListener('click', () => guardar({ client_secret: '' }, 'Se borró el secreto cargado en la pantalla.'));
  $('#s-probar', contenido).addEventListener('click', async (e) => {
    e.target.disabled = true;
    aviso(msg, 'Consultando a Microsoft…', 'info');
    try {
      const r = await api('/api/admin/entra-config/probar', { method: 'POST' });
      aviso(msg, (r.codigo ? r.codigo + ': ' : '') + r.mensaje, r.ok ? 'ok' : 'error');
    } catch (err) {
      aviso(msg, err.message);
    } finally {
      e.target.disabled = false;
    }
  });
}
