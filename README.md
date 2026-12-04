# Gestión de Compras de Granos

Reemplazo web del tablero QlikView **"Gestión de Compras de Granos"**. Lee los mismos QVD que
QlikView en `\\SRV-QV\D-QV\QLIKVIEW\APPS`, rehace el cálculo del LoadScript en Node.js y muestra
los pendientes con la estructura estándar de las apps de Tomás Hnos. (menú lateral, paleta TH,
formatos es-AR).

## Estado

**Etapa 1 (esta versión):** Parte 1 del LoadScript (pestañas *Main 23* a *Estados*) y estas pantallas:

| Pantalla | Hoja QlikView | Tabla del modelo |
|---|---|---|
| Pendientes de facturar (con resumen por estado) | SH03 · CH02 / CH99 | `PENDIENTES_FACTURAR` |
| Pendientes de aplicar | SH04 · CH03 | `PENDIENTES_APLICAR` |
| Pendientes de confirmar y de condición (con Tn por estado) | SH05 · CH04 / CH116 | `SIN_CONDICION` |
| Detalle de confirmaciones | SH02 · CH01 | `CONFIRMACIONES_VENTAS` |
| Estado por ticket | (tabla `Estado_Final`) | `Estado_Final` |
| Estado de los datos | — | QVD leídos, tiempos, filas |

Cada pantalla tiene KPIs, filtros, búsqueda, orden por columna, totales y exportación a CSV
(separado por `;`, abre directo en Excel).

**Paridad con QlikView** (comparando contra los QVD que QlikView escribe en cada recarga):

| Tabla | Esta app | QlikView | Diferencia |
|---|---|---|---|
| `TICKETS_CONDICIONES` | 505.896 | 505.892 | +4 tickets nuevos, cargados después de la recarga de QlikView |
| `MAESTRO_CONFIRMACIONES` | 537.032 | 537.039 | 7 filas, mismos datos actualizados entre corridas |
| `PENDIENTES_FACTURAR_AUX` | 195 | 203 | tickets facturados entre la recarga de QlikView y la de la app |

Para repetir la validación: `npm run validar` (dentro de `server/`).

## Cómo correrla

Requisitos: Node 20 o superior y acceso de lectura a `\\SRV-QV\D-QV\QLIKVIEW\APPS`.

```powershell
cd server
npm install
copy .env.example .env
npm start
```

Abrir <http://127.0.0.1:3010>. Al arrancar calcula todo (unos 2 minutos) y después recalcula
cada `REFRESCO_MINUTOS` (60 por defecto) o con el botón **Recalcular ahora** de la barra superior.
Usa hasta ~4 GB de memoria durante el cálculo; el `start` ya reserva 8 GB de heap.

Variables de `.env` (todas opcionales, los valores por defecto son las rutas de producción):
`HOST`, `PORT`, `REFRESCO_MINUTOS`, `QVD_BASE`, `QVD_COMMON`, `QVD_STORE`, `QVD_EXT`, `QVD_TRF`,
`INTERFACES`, `INTERFACES_GCG`.

## Arquitectura

```
server/
  server.js            Express: /api/estado, /api/refrescar, /api/reportes, /api/reportes/:id y la app estática
  lib/qvd.js           Lector de QVD (encabezado XML, tablas de símbolos, índice por bits)
  lib/qlik.js          Semántica de Qlik: joins por campos comunes, NULL, &, Num(), fechas seriales…
  lib/fuentes.js       Rutas de QVD/Excel (equivalentes a vBase, vTrf, vStore, vExt…) y cache por corrida
  lib/motor.js         Corre el modelo, guarda en memoria solo las tablas que usan las pantallas
  modelo/*.js          Traducción del LoadScript, una función por pestaña
  reportes/index.js    Definición de cada pantalla (columnas, filtros, KPIs, resumen) a partir de los gráficos de QlikView
  scripts/validar.js   Compara el resultado con los QVD que genera QlikView
  scripts/inspeccionar.js  Muestra encabezado y primeras filas de un QVD
app/
  index.html, js/app.js, css/app.css   Front-end sin dependencias (shell TH)
  th/                  th-app.css, th-app.js, logos y fuente Catamaran
docs/
  analisis-script-parte1.md   LoadScript líneas 1-1686 (lo implementado)
  analisis-script-parte2.md   LoadScript líneas 1687-3370 (etapa 2)
  analisis-ui.md              Las 23 hojas del QlikView: dimensiones, expresiones, filtros
```

Criterio: se replica el comportamiento de QlikView tal cual (incluidos los errores conocidos,
documentados en `docs/analisis-script-parte1.md`) para poder validar contra el tablero actual.
Las correcciones se deciden con negocio una vez aceptada la paridad.

## Próximas etapas

1. **Parte 2 del script:** Pend. Fijar Precio y TC, Pend. Certificar, CTG / cartas de porte AFIP,
   Liquidaciones finales y parciales, Nivel de servicio (con `Circuito SLA.xlsx`), LINK
   (productor, responsable comercial, SISA, documentación) y RESUMEN.
2. **Pantallas que dependen de eso:** Pendientes de Liquidar completa (CH92, 31 columnas),
   Resumen Nivel de Gestión, Gestión Nivel de Servicio, Calidad de Servicio, Fijar Precio y TC,
   Liquidaciones, Pend. Certificar.
3. **ABM** para reemplazar las planillas manuales (observaciones, pendientes de facturar,
   pendientes de aplicar excluidas).
4. **Acceso con usuario** (SSO como en las otras apps TH) y despliegue en servidor.
5. Reemplazo de las salidas que hoy consumen otros procesos (QVD `*_NEW`,
   `DATA_PENDIENTE_FACTURAR_CONCILIA_INFO`, el Excel "PENDIENTE DE LIQUIDAR.xls").

## Dudas abiertas

Detalle en `docs/analisis-script-parte1.md` §12. Las principales:

- ¿Se corrigen los errores del script original o se mantienen?
- Significado de los códigos de tipo de confirmación, `PAB_ESTADO` y el prefijo `AN`.
- ¿Una condición con vigencia hasta vacía debe considerarse vigente?
- ¿Qué cotización usar si no hay la del día de fijación?
- ¿Quién consume hoy los QVD y el Excel que genera el tablero?
