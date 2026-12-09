# De QVD a Oracle ALG: origen de cada fuente del modelo

Objetivo: que la app lea directamente de la base Oracle de ALG (alias TNS `BASE`,
192.168.16.4:1521, servicio `BASE`) en lugar de los QVD que generan los extractores QlikView.

Cómo se armó: cada extractor `EXT_*.qvw` guarda en su resumen el linaje (SQL ejecutado y QVD
generado). `server/scripts/sql-extractores.js` lo lee sin imprimir líneas de conexión y deja el
resultado en `docs/oracle/extractores-*.json`; `server/scripts/mapa-oracle.js` cruza esos datos
con las fuentes que usa el modelo.

## Fuentes con consulta conocida

| Fuente del modelo | Extractor QlikView | Consulta Oracle |
|---|---|---|
| `ext:DATA_TKS_PENDIENTES_FACTURAR` | EXT_TKS_PENDIENTES_FACTURAR | `SELECT * FROM QLIKVIEW.VW_TICKETS_PEND_FACTURAR` |
| `ext:DATA_TKS_PENDIENTES_APLICAR` | EXT_TKS_PENDIENTES_APLICAR | `SELECT * FROM QLIKVIEW.VW_TICKETS_PEND_APLICAR` |
| `ext:DATA_TKS_PENDIENTES_LIQUIDAR` | EXT_TKS_PENDIENTES_LIQUIDAR | `SELECT * FROM QLIKVIEW.VW_TICKETS_PEND_LIQUIDAR` |
| `ext:DATA_TKS_SIN_CONDICION` | EXT_TKS_SIN_CONDICION | `SELECT * FROM QLIKVIEW.VW_TICKETS_SIN_CONDICION` |
| `ext:DATA_APLICACIONES_ENTREGAS` | EXT_APLICACIONES_ENTREGAS | `SELECT * FROM QLIKVIEW.VW_APLICACIONES_ENTREGAS` |
| `ext:DATA_CONFIRMACIONES_VENTAS` | EXT_CONFIRMACIONES_VENTAS | `SELECT * FROM QLIKVIEW.VW_CONFIRMACIONES_VENTAS` |
| `ext:DATA_CONFIRMACIONES_VENTAS_CONDS` | EXT_CONFIRMACIONES_VENTAS_CONDS | `SELECT * FROM QLIKVIEW.VW_CONFIRMACIONES_VENTAS_CONDS` |
| `ext:DATA_CONFIRMACIONES_VENTAS_FTC` | EXT_CONFIRMACIONES_VENTAS_FTC | `SELECT * FROM QLIKVIEW.VW_CONFIRMACIONES_VENTAS_FTC` |
| `ext:DATA_CONFIRMACIONES_VENTAS_TIPOS` | EXT_DATA_CONFIRMACIONES_VENTAS_TIPOS | `SELECT cot_tipo_confirmacion, cot_descripcion, cot_a_fijar FROM SYSADMIN.CONFIRMACIONES_VENTAS_TIPOS` |
| `ext:DATA_CONDICIONES_GENERALES` | EXT_CONDICIONES_GENERALES | `SELECT * FROM QLIKVIEW.VW_CONDICIONES_GENERALES` |
| `ext:DATA_PARAMETROS_GASTOS_ABC` | EXT_PARAMETROS_GASTOS_ABC | `SELECT * FROM QLIKVIEW.VW_PARAMETROS_GASTOS_ABC` |
| `ext:DATA_VENTAS_NO_LIQUIDADAS_V2` | EXT_VENTAS_NO_LIQUIDADAS_V2 | `SELECT * FROM QLIKVIEW.VW_VENTAS_NO_LIQUIDADAS_V2` |
| `ext:DATA_TICKETS` | EXT_TICKETS | `SELECT TIP_… FROM` tickets (lista de columnas explícita, ver JSON) |
| `ext:DATA_TICKETS_HISTORICOS` | EXT_TICKETS_HISTORICOS | `SELECT THI_… FROM` tickets históricos (ver JSON) |
| `ext:DATA_HISTORICO_COMP_CV_TICKETS` | EXT_HISTORICO_COMP_CV_TICKETS | `SELECT HTV_… FROM` histórico comprobantes CV / tickets (ver JSON) |
| `ext:monedas_cotizaciones` | EXT_DIMENSIONES_GENERALES | `SELECT MCZ_MONEDA, MCZ_FECHA, MCZ_COTIZACION FROM SYSADMIN.MONEDAS_COTIZACIONES` |

## Copias directas de tablas (extractores incrementales de `COMMON\Extract\_base`)

Los documentos `SYSADMIN.<TABLA>_.qvw` copian la tabla del mismo nombre. No guardan el SQL en
el linaje; se asume `SELECT <campos usados> FROM SYSADMIN.<TABLA>` (a confirmar al conectar):

| Fuente del modelo | Tabla Oracle |
|---|---|
| `base:APLICACIONES_ENTREGAS` | `SYSADMIN.APLICACIONES_ENTREGAS` |
| `base:CONFIRMACIONES_VENTAS` | `SYSADMIN.CONFIRMACIONES_VENTAS` |
| `base:CONFIRMACIONES_VENTAS_CONDS` | `SYSADMIN.CONFIRMACIONES_VENTAS_CONDS` |
| `base:INGRESOS_PLANTAS` | `SYSADMIN.INGRESOS_PLANTAS` |
| `base:PARAMETROS_GASTOS_ABC` | `SYSADMIN.PARAMETROS_GASTOS_ABC` |

## Transformaciones traducidas a SQL (lib/origenes.js)

| Fuente del modelo | Consulta |
|---|---|
| `common:Tickets Union` | `SYSADMIN.TICKETS` UNION ALL `SYSADMIN.TICKETS_HISTORICO` (columnas sin prefijo) |
| `ext:Campos_Provincia` | `CAMPOS` ⟕ `CODIGOS_POSTALES` (código + sufijo) ⟕ `DEPARTAMENTOS` ⟕ `PROVINCIAS` |
| `ext:Procedencias_Destinos_Provincia` | `PROCEDENCIAS_DESTINOS` ⟕ `CODIGOS_POSTALES` ⟕ `DEPARTAMENTOS` ⟕ `PROVINCIAS` |
| `ext:Confirmaciones_ventas_ftc` | `SYSADMIN.CONFIRMACIONES_VENTAS_FTC` |
| `ext:CONDICIONES_COMPRA` | `SYSADMIN.CONDICIONES_COMPRA` |

## Diferencias de formato resueltas

- QlikView recorta espacios al inicio y al final de los textos al cargar (Verbatim = 0); Oracle
  devuelve CHAR con relleno. `lib/oracle.js` recorta igual que QlikView.
- Fechas: Oracle devuelve `Date`; se convierten al serial de Qlik (días desde 30/12/1899).
- Columnas calculadas por los extractores y ausentes en Oracle (`*_COTIZ_DOLAR_FECHA_CC`,
  `IPL_KEY`, `IP_FECHA_HORA`, `FECHA_ALTA`): el modelo no las usa.

## Validación

`npm run validar` con origen Oracle (04/12/2026): `TICKETS_CONDICIONES` coincide en las 505.892
filas de QlikView (+16 tickets nuevos); `MAESTRO_CONFIRMACIONES` 537.023 de 537.039 (el resto,
tickets que recibieron condición después de la recarga de QlikView); `PENDIENTES_FACTURAR_AUX`
176 de 203 (tickets que cambiaron de estado). Cálculo completo: ~170 s con las consultas de a una; ~60 s con las consultas en paralelo
(09/12/2026, `ORACLE_CONSULTAS_PARALELAS=4`), ~4,5 GB de memoria. Las vistas más lentas son
`VW_TICKETS_SIN_CONDICION` (~40 s, ~380 filas) y `VW_TICKETS_PEND_APLICAR` (~20 s, ~200 filas):
el tiempo se va en la lógica de la vista, no en traer datos.

Las planillas Excel manuales (observaciones, pendientes de aplicar excluidas) no están en Oracle:
se siguen leyendo de `INTERFACES` hasta que se reemplacen por un ABM.
