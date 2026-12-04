# Gestión de Compras de Granos — Especificación de la interfaz (QlikView)

> Documento generado a partir del proyecto QlikView exportado `Gestion de Compras de Granos nueva-PRJ`
> (QlikView 12.50, archivos `SHnn.xml`, `CHnn.xml`, `MBnn.xml`, `QlikViewProject.xml`, `AllProperties.xml`,
> `DocProperties.xml`, `LoadScript.txt`, `Module.txt`). Objetivo: servir de especificación funcional para
> reproducir la UI en la nueva aplicación web.

## Cómo leer este documento

- **Fórmulas literales.** Todas las dimensiones calculadas y expresiones se copian tal cual están en QlikView
  (incluidos comentarios `//` y `/* */`). Las que se repiten idénticas en otro objeto se indican como
  “idéntica a CHxx·En” para no duplicarlas.
- **`[Etiqueta]` dentro de una fórmula** es una *referencia a otra columna de la misma tabla* (por su etiqueta),
  no un campo del modelo. Ej.: en CH92, `LIQUIDAR` usa `[Kilos Pesificado Pend Liquidar]`, `[Kilos Entregados]`,
  etc. En la web esto implica calcular las columnas por fila en orden de dependencia (o, mejor, en el backend).
- **`$(vNombre)`** es expansión de variable (la fórmula de la variable se inserta textual).
- **Semántica Qlik a respetar:** cada fila de una tabla es la combinación de valores de *todas* sus dimensiones;
  `sum(...)` agrega dentro de esa combinación; `aggr(expr, d1, d2…)` calcula una tabla virtual por esas
  dimensiones; `{<CAMPO -= {'X'}>}` es *set analysis* (filtro que excluye X); las selecciones del usuario
  (filtros) se aplican a todas las hojas a la vez (estado de selección global).
- **Formatos:** `#.##0` = separador de miles “.” y sin decimales; `#.##0,00` = 2 decimales con coma; fechas
  `DD/MM/YYYY`.
- **Dimensiones `[NOT_PRESENT]`/“inexistente”**: el objeto apunta a un campo que ya no está en el modelo (columna vacía en Qlik).
- **Totales:** “total de expresión” (default Qlik) recalcula la fórmula sobre todas las filas; “suma de filas” suma lo que se ve.
- Coordenadas de disposición en píxeles QlikView (resolución de diseño ~1920 px de ancho; varias tablas son más anchas y se desplazan horizontalmente).


## Índice de hojas

| Orden | ID | Hoja | Visibilidad | Gráficos/tablas | Dim.+expr. | Filtros | Clasificación |
|---|---|---|---|---|---|---|---|
| 1 | SH12 | [Resumen Nivel de Gestión](#1-resumen-nivel-de-gestión) | siempre | 13 | 29 | 0 | Tablero resumen (landing) |
| 2 | SH01 | [Pendientes de Liquidar](#2-pendientes-de-liquidar) | siempre | 5 | 52 | 1 | Operativa núcleo |
| 3 | SH10 | [Gestión de Nivel de Servicio](#3-gestión-de-nivel-de-servicio) | siempre | 2 | 53 | 1 | Nivel de servicio (control de plazos) |
| 4 | SH03 | [Pendientes de Facturar](#4-pendientes-de-facturar) | siempre | 2 | 28 | 1 | Operativa (pendientes) |
| 5 | SH04 | [Pendientes de Aplicar](#5-pendientes-de-aplicar) | siempre | 1 | 20 | 1 | Operativa (pendientes) |
| 6 | SH05 | [Pendientes de Confirmar y de Condición](#6-pendientes-de-confirmar-y-de-condición) | siempre | 2 | 27 | 1 | Operativa (pendientes) |
| 7 | SH02 | [Detalle de Confimaciones de Ventas](#7-detalle-de-confimaciones-de-ventas) | siempre | 1 | 18 | 2 | Consulta de detalle |
| 8 | SH06 | [Pendiente de Certificar](#8-pendiente-de-certificar) | siempre | 7 | 58 | 1 | Operativa (pendientes) |
| 9 | SH07 | [Pendiente de Fijar Precio y TC](#9-pendiente-de-fijar-precio-y-tc) | siempre | 3 | 45 | 1 | Operativa (pendientes) |
| 10 | SH08 | [Liquidaciones Parciales y Finales](#10-liquidaciones-parciales-y-finales) | siempre | 2 | 28 | 2 | Operativa (liquidaciones) |
| 11 | SH11 | [Tabla de Nivel de Servicio](#11-tabla-de-nivel-de-servicio) | siempre | 1 | 0 | 0 | Parametría / referencia |
| 12 | SH09 | [Control](#12-control) | siempre | 2 | 0 | 0 | Control / depuración |
| 13 | SH14 | [Hoja13](#13-hoja13) | siempre | 1 | 0 | 0 | Prueba (ignorar) |
| 14 | SH15 | [Hoja13](#14-hoja13) | siempre | 5 | 0 | 0 | Prueba (ignorar) |
| 15 | SH16 | [Hoja14](#15-hoja14) | siempre | 5 | 8 | 0 | Prueba (ignorar) |
| 16 | SH18 | [Calidad de Servicio - Pendiente Facturar](#16-calidad-de-servicio---pendiente-facturar) | siempre | 5 | 31 | 1 | Calidad de servicio (KPIs) |
| 17 | SH19 | [Calidad de Servicio - Pendiente Certificar](#17-calidad-de-servicio---pendiente-certificar) | siempre | 10 | 38 | 1 | Calidad de servicio (KPIs) |
| 18 | SH17 | [Calidad de Servicio - Pendiente de Liquidar](#18-calidad-de-servicio---pendiente-de-liquidar) | siempre | 4 | 45 | 1 | Calidad de servicio (KPIs) |
| 19 | SH20 | [Calidad de Servicio - Pendiente de Final](#19-calidad-de-servicio---pendiente-de-final) | siempre | 5 | 33 | 1 | Calidad de servicio (KPIs) |
| 20 | SH21 | [Plazo para liquidar](#20-plazo-para-liquidar) | `1=0` (oculta) | 2 | 43 | 3 | Oculta (análisis técnico) |
| 21 | SH22 | [Control Proceso de Descargas](#21-control-proceso-de-descargas) | siempre | 5 | 16 | 1 | Control operativo |
| 22 | SH25 | [Resúmen Pendiente de Fijar TC](#22-resúmen-pendiente-de-fijar-tc) | siempre | 3 | 19 | 4 | Resumen gerencial |
| 23 | SH26 | [Testing](#23-testing) | siempre | 12 | 58 | 3 | Prueba (ignorar) — salvo CH111 |

## Elementos comunes a todas las hojas

- **Barra de pestañas** (una pestaña por hoja, en el orden del índice; la hoja activa al abrir es *Resumen Nivel de Gestión*).
- **Encabezado:** texto fijo “Gestión de Compras de Granos” (TX01 / TX2396_531402953) y texto calculado
  `=' Ultima Recarga = ' & ReloadTime( )` (fecha/hora de la última recarga de datos) arriba a la derecha.
  En *Resúmen Pendiente de Fijar TC* y *Testing* el formato es `=' Ultima Recarga: ' & DATE( ReloadTime( ), 'DD/MM/YYYY HH:mm:ss' )`.
- **Cuadro de Selecciones actuales (CSnn)** en casi todas las hojas: lista los filtros activos y permite borrarlos.
- **Multibox de filtros estándar** (columna izquierda). Hay dos variantes que se repiten:
  - *Variante A (circuito confirmaciones):* Estado `ESTADO_FINAL`, Especie `CNV_ESPECIE`, Cosecha `CNV_COSECHA`,
    Tipo Confirm. `CNV_TIPO_CONFIRMACION`, Conf. de Ventas `CNV_CONFIRMACION`, Ticket `LINK_TICKET`,
    Cod. Productor `CNV_PRODUCTOR`, Productor `NOMBRE_PRODUCTOR`, RC `RESP_COMERCIAL`, Resp. Comercial `NOMB_RESP_COMERCIAL`.
  - *Variante B (circuito tickets):* Estado `ESTADO_FINAL`, Especie, Cosecha, Sucursal `CNV_SUCURSAL`,
    Conf. Ventas `CNV_NUMERO`, Ticket `LINK_TICKET`, Cod. Productor `CNV_PRODUCTOR`.
  En la web conviene un **panel de filtros global** con estos campos, persistente entre pestañas.
- Todas las tablas permiten exportar a Excel / imprimir (íconos XL / impresora en el título).


---

## 1. Resumen Nivel de Gestión

- **ID:** SH12  
- **Visibilidad de la hoja:** siempre visible
- **Clasificación:** Tablero resumen (landing)
- **Triggers de hoja:** ninguno

**Propósito.** Tablero de inicio con el **nivel de gestión** de todo el circuito de compra, expresado en toneladas. Se organiza en bloques enmarcados por líneas: (1) **Pendientes de Liquidar (Tn)** — barras horizontales con kilos/1000 disponibles para liquidar *En Fecha* vs *Vencidas* (total y desglosado por observación del contrato), Liquidar SI/NO; (2) **No Disponible para Liquidar** — tres barras superpuestas como filas: *Falta Entregar*, *Pend. de Fijar Precio*, *Pend. Fijar TC*; (3) **Tickets para Certificar en Tn** — por rango de antigüedad (0-1, 1-2, 2-3, Más de 3 meses), Pendiente de certificar SI/NO, Analizados SI/NO, Facturados SI/NO y No facturados por motivo; (4) **Tickets Pendientes de Facturar** — Tn faltantes de facturar y Tn por `ESTADO_FINAL`.

**Filtros disponibles**

- Ninguno en la hoja (aplican las selecciones hechas en otras hojas).

**Botones y acciones**

- Ninguno.

**Textos**

- **TX2396_783838515**: `=' Ultima Recarga = ' & ReloadTime( )`
- **TX2396_531402953**: “Gestión de Compras de Granos”
- **TX2396_827112752**: `= 'Pendientes de Liquidar (' & if(vMuestra_Tn_Cant='T','Tn','Cant') &')'`
- **TX2396_653232952**: “Tickets para Certificar en Tn”
- **TX2396_157789730**: “No Disponible para Liquidar”

<details><summary>Disposición en pantalla (orden de lectura; x,y = px desde arriba-izquierda; w×h)</summary>

TX2396_783838515 (3128,-3 1069×91), TX2396_531402953 (491,59 931×75), TX2396_827112752 (63,231 2119×84), TX2396_653232952 (2316,228 1800×78), CH115_191803391 (63,334 869×328), CH115_121960192 (969,334 1184×728), CH115_498060175 (2322,347 888×303), CH115_379239048 (3241,347 888×303), CH115_777883643 (2322,681 888×303), CH115_283052082 (3241,681 888×303), CH115_333889817 (63,731 869×334), CH115_379307333 (2322,1019 1803×563), CH115_827446941 (-122,1184 1934×272), TX2396_157789730 (63,1141 2119×84), CH115_201246979 (66,1275 1934×275), CH115_340950382 (178,1353 1934×278), CH115_346988856 (63,1653 841×375), CH115_246645819 (909,1656 1338×441)

10 objetos línea/flecha (LA) decorativos usados como marcos de sección.

</details>

**Notas de migración.** Los gráficos del bloque Liquidar sólo se ven si `vMuestra_Tn_Cant = 'T'` (no hay en esta versión ningún botón que cambie la variable: existían versiones en *cantidad* — CH36/CH37/CH43/CH51, TX2366 — que quedaron huérfanas). Las barras se ordenan por `RES_ORDEN_ESTADO`. Todos los valores se muestran con formato `#.##0` en Tn. CH115_827446941 empieza en x=-122 (parcialmente fuera de pantalla) y los tres gráficos de “No disponible” se solapan a propósito para verse como una sola tabla de barras. Sugerencia web: tarjetas KPI + barras horizontales apiladas En Fecha/Vencidas.

### Objetos de datos

#### CH115_191803391 — Gráfico de barras horizontal (estilo tubo): “SI”

- Título del gráfico: “Liquidar”
- **Visible si:** `vMuestra_Tn_Cant = 'T'`

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Pend. Liquidar | `='Pend. Liquidar'` | orden: texto desc |

**Expresiones / medidas**

**E1 · SI** — número `#.##0`

`sum(IF(RES_LIQUIDAR = 1,(RES_KILOS_PENDIENTES_LIQUIDAR)/1000,0))`


**E2 · NO** — número `#.##0`

`sum(IF(RES_LIQUIDAR = 0,(RES_KILOS_PENDIENTES_LIQUIDAR)/1000,0))`


#### CH115_121960192 — Gráfico de barras horizontal (estilo tubo): “En Fecha”

- Título del gráfico: “Liquidar”
- **Visible si:** `vMuestra_Tn_Cant = 'T'`
- Suprime valores cero

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Estado | (ver D1) | orden: expresión asc; orden por expr: `RES_ORDEN_ESTADO` |

*D1* (CH115_121960192):
```qlik
=if(RES_ESTADO_FINAL_TICKET_2='Liquidar',capitalize(IF(RES_OBSERVACIONES='' OR ISNULL(RES_OBSERVACIONES),'Sin Observación',RES_OBSERVACIONES)),null())
```

**Expresiones / medidas**

**E1 · En Fecha** — número `#.##0`

`sum(RES_KILOS_DISPONIBLES_LIQUIDAR_EN_FECHA)/1000`


**E2 · Vencidas** — número `#.##0`

`sum(RES_KILOS_DISPONIBLES_LIQUIDAR_VENCIDO)/1000`


#### CH115_498060175 — Gráfico de barras horizontal (estilo tubo): “Tkts . para Certificar”

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Rango Ant. | (ver D1) | orden: texto asc |

*D1* (CH115_498060175):
```qlik
=
If(-(PCERT_TIP_FECHA - today())<30,'0-1',
IF(-(PCERT_TIP_FECHA - today())>=30 and -(PCERT_TIP_FECHA - today()) < 60,'1-2',
IF(-(PCERT_TIP_FECHA - today())>=60 and -(PCERT_TIP_FECHA - today()) < 90,'2-3','Más de 3')))
```

**Expresiones / medidas**

**E1 · Tn** — número `#.##0`

`SUM(PCERT_APE_KILOS_NETOS/1000)`


#### CH115_379239048 — Gráfico de barras horizontal (estilo tubo): “Tkts. para Certificar”

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | TK P Certificar | `PC_PEND_CERTIFICAR` | orden: texto asc |

**Expresiones / medidas**

**E1 · Tn** — número `#.##0`

`sum(PCERT_APE_KILOS_NETOS/1000)`


#### CH115_777883643 — Gráfico de barras horizontal (estilo tubo): “Tkts. para Certificar”

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | TK Analizados | `=IF(IF(PCERT_IPL_FACTOR=0, 'NO','SI')='NO','NO','SI')` | orden: texto asc |

**Expresiones / medidas**

**E1 · Tn** — número `#.##0`

`sum(PCERT_APE_KILOS_NETOS/1000)`


#### CH115_283052082 — Gráfico de barras horizontal (estilo tubo): “Tkts. para Certificar”

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | TK Facturados | `PC_FACTURADO` | orden: texto asc |

**Expresiones / medidas**

**E1 · Tn** — número `#.##0`

`sum(PCERT_TIP_KILOS_NETOS/1000)`


#### CH115_333889817 — Gráfico de barras horizontal (estilo tubo): “En Fecha”

- Título del gráfico: “Liquidar”
- **Visible si:** `vMuestra_Tn_Cant = 'T'`

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Estado | `=if(RES_ESTADO_FINAL_TICKET_2='Liquidar','Disp. Liquidar',null())` | orden: expresión asc; orden por expr: `RES_ORDEN_ESTADO` |

**Expresiones / medidas**

**E1 · En Fecha** — número `#.##0`

`sum(RES_KILOS_DISPONIBLES_LIQUIDAR_EN_FECHA)/1000`


**E2 · Vencidas** — número `#.##0`

`sum(RES_KILOS_DISPONIBLES_LIQUIDAR_VENCIDO)/1000`


#### CH115_379307333 — Gráfico de barras horizontal (estilo tubo): “Tkts. para Certificar”

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | TK NO Facturados | (ver D1) | orden: texto asc |

*D1* (CH115_379307333):
```qlik
=IF(PC_FACTURADO = 'NO',if(trim(PC_MOTIVO)='-' and (PCERT_CALIDAD = 'NO' or PCERT_IPL_FACTOR = 0),'Factor=0 o Calidad=NO',PC_MOTIVO),null())
```

**Expresiones / medidas**

**E1 · Tn** — número `#.##0`

`sum(PCERT_APE_KILOS_NETOS/1000)`


#### CH115_827446941 — Gráfico de barras horizontal (estilo tubo): “Liquidar”

- Título del gráfico: “Liquidar”
- **Visible si:** `vMuestra_Tn_Cant = 'T'`

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Estado | (ver D1) | orden: expresión asc; orden por expr: `RES_ORDEN_ESTADO` |

*D1* (CH115_827446941):
```qlik
=
if(RES_ESTADO_FINAL_TICKET_2='Falta Entregar' ,RES_ESTADO_FINAL_TICKET_2,null())
```

**Expresiones / medidas**

**E1 · (sin etiqueta)** — número `#.##0`

`SUM(if(RES_ESTADO_FINAL_TICKET_2='Falta Entregar',RES_KILOS_PENDIENTE_ENTREGA_EN_FECHA/1000,0))`


#### CH115_201246979 — Gráfico de barras horizontal (estilo tubo): “Pendientes de Fijar Precio”

- Suprime valores cero

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | — | `=IF(PFP_ESTADO_LIQUIDACION='Pend.De Liquidar','Pend. de Fijar Precio',null())` |  |

**Expresiones / medidas**

**E1 · Kg Pend. Fijar Precio** — número `#.##0`; total = suma de filas

`sum(distinct PFP_KILOS_PEND_FIJAR_PRECIO/1000)`


#### CH115_340950382 — Gráfico de barras horizontal (estilo tubo): “Pendientes de Fijar TC”

- Suprime valores cero

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | — | `=IF(trim(PFTC_ESTADO_LIQUIDACION)='Pend.De Liquidar','Pend. Fijar TC',null())` | orden: texto asc |

**Expresiones / medidas**

**E1 · Tn** — número `#.##0`; total = suma de filas

`sum(distinct PFTC_KILOS/1000)`


#### CH115_346988856 — Gráfico de barras horizontal (estilo tubo): “Tickets Pendientes de Facturar”

- Suprime valores cero

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Estado | `=if(TIP_EXCLUYE_COBRO_GASTOS='Sí',null(),'Falta Facturar')` | orden: texto asc; Formato de texto: `='<B>'` |

**Expresiones / medidas**

**E1 · Tn** — número `#.##0`

```qlik
//APE_KILOS_NETOS_CONFIRMACION
sum(aggr((if(isnull(APE_KILOS_NETOS_CONFIRMACION), TIP_KILOS_NETOS/1000,APE_KILOS_NETOS_CONFIRMACION/1000) ),TIP_NUMERO_COMP_EXTERNO))
//(TIP_KILOS_NETOS)
```


#### CH115_246645819 — Gráfico de barras horizontal (estilo tubo): “Tickets Pendientes de Facturar”

- Suprime valores cero

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | *(ESTADO_FINAL)* | `ESTADO_FINAL` | orden: estado asc, texto asc |

**Expresiones / medidas**

**E1 · Tn** — número `#.##0`

Fórmula idéntica a CH115_346988856·E1.


---

## 2. Pendientes de Liquidar

- **ID:** SH01  
- **Visibilidad de la hoja:** siempre visible
- **Clasificación:** Operativa núcleo
- **Triggers de hoja:** ninguno

**Propósito.** Hoja principal de trabajo: **contratos (confirmaciones de venta) pendientes de liquidar**. La tabla CH92 “Análisis de Gestión” lista cada confirmación/orden con fecha de pago, productor, responsable comercial, especie, cosecha, tipo, moneda, precios, condiciones de pago/compra y calcula: plazo para liquidar, alerta de vencimiento, si corresponde **LIQUIDAR (SI/NO)**, kilos del contrato, entregados, facturados, fijados, pesificados, liquidados y pendientes, estado de pesificación/entrega/facturación, fechas de fijación y documentación (SISA, CM05). CH101 resume los kilos pendientes de liquidar por LIQUIDAR SI/NO.

**Filtros disponibles**

- **CS05**: cuadro de *Selecciones actuales* (muestra los filtros aplicados).
- **MB02** (multibox): Estado → `ESTADO_FINAL`; Especie → `CNV_ESPECIE`; Cosecha → `CNV_COSECHA`; Tipo Confirm. → `CNV_TIPO_CONFIRMACION`; Conf. de Ventas → `CNV_CONFIRMACION`; Ticket → `LINK_TICKET`; Cod. Productor → `CNV_PRODUCTOR`; Productor → `NOMBRE_PRODUCTOR`; RC → `RESP_COMERCIAL`; Resp. Comercial → `NOMB_RESP_COMERCIAL`

**Botones y acciones**

- Ninguno.

**Textos**

- **TX01**: “Gestión de Compras de Granos”
- **TX2341**: `=' Ultima Recarga = ' & ReloadTime( )`

<details><summary>Disposición en pantalla (orden de lectura; x,y = px desde arriba-izquierda; w×h)</summary>

TX01 (491,59 1481×75), TX2341 (3144,6 1069×91), CS05 (44,213 819×325), CH92 (916,219 6434×1478), MB02 (47,578 800×481), CH101 (47,1166 1059×931), TB13 (59,1472 1500×900), TB24_310820650 (1756,2050 1500×900), TB24_776946513 (3522,2341 4675×900)

</details>

**Notas de migración.** Es la hoja con más lógica de negocio: las columnas se referencian entre sí (`[Kilos Pesificado Pend Liquidar]`, `[Facturado]`, `[Ajustar Kilos]`…). Umbral fijo: *Ajustar kilos* si quedan < 10.000 kg pendientes de entrega. TB13, TB24_310820650 (tabla de sistema `$Field/$Table`) y TB24_776946513 (volcado crudo de CONFIRMACIONES_VENTAS) están ubicadas debajo/derecha de la tabla principal y son de **depuración**: no migrar. CH101 usa `$(vLiquidar)`, cuyo valor no está en el PRJ (ver Variables).

### Objetos de datos

#### CH92 — Tabla simple: “Análisis de Gestión”

- Totales en primera fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Fecha Pago | `=DATE(FECHA_PAGO,'DD/MM/YYYY')` | orden: numérico desc |
| D2 | Confirmacion | (ver D2) | orden: numérico asc |
| D3 | Cod | `LINK_PRODUCTOR` |  |
| D4 | Productor | `NOMBRE_PRODUCTOR` |  |
| D5 | RC | `RESP_COMERCIAL` |  |
| D6 | Resp. Comercial | `NOMB_RESP_COMERCIAL` |  |
| D7 | Especie | `CNV_ESPECIE` |  |
| D8 | Cosecha | `CNV_COSECHA` |  |
| D9 | Tipo | `CNV_TIPO_CONFIRMACION` |  |
| D10 | Orden | (ver D10) | orden: numérico asc |
| D11 | Moneda | `CNV_MONEDA` |  |
| D12 | *(CNV_PRECIO_QQ_PL)* | `CNV_PRECIO_QQ_PL` | orden: estado asc, numérico asc; Color de fondo: `=rgb(135,206,235)`; Color de texto: `=rgb(0,0,0)` |
| D13 | *(CFT_PRECIO_QQ_PL)* | `CFT_PRECIO_QQ_PL` | orden: estado asc, numérico asc; Color de fondo: `=rgb(135,206,235)`; Color de texto: `=rgb(0,0,0)` |
| D14 | Observaciones | `=if(isnull(Observaciones),'',Observaciones)` |  |
| D15 | Condición de Pago | (ver D15) |  |
| D16 | Condición de Compra | (ver D16) |  |
| D17 | A Fijar | `COT_A_FIJAR` | orden: texto asc |
| D18 | *(CNV_NO_LIQUIDAR)* | `CNV_NO_LIQUIDAR` | orden: estado asc, texto asc |
| D19 | Firmado | `CNV_FIRMADA` | orden: estado asc, texto asc |

*D2* (CH92):
```qlik
=IF( ESTADO_PENDIENTE_LIQUIDACION ='Liquidado' OR ISNULL( ESTADO_PENDIENTE_LIQUIDACION ),
	NULL(),
	CNV_CONFIRMACION
)
```

*D10* (CH92):
```qlik
=IF( CNV_TIPO_CONFIRMACION <> 'VM',
	ORDEN,
//	IF( ORDEN <> CNV_MAX_ORDEN,
if(ORDEN = 1 and CNV_MONEDA<>'P',
		//NULL(),
		Null(),
		ORDEN
	)
)
```

*D15* (CH92):
```qlik
=IF( UPPER( COT_A_FIJAR ) = 'SÍ' OR CNV_MONEDA <> 'P',
	PAGO_FIJACION_DESCRIPCION,
	IF( CNV_MONEDA = 'P' AND UPPER( COT_A_FIJAR ) = 'NO',
		PAGO_DESCRIPCION,
		NULL()
	)
)
```

*D16* (CH92):
```qlik
=IF( UPPER( COT_A_FIJAR ) = 'SÍ' OR CNV_MONEDA <> 'P',
	COMPRA_FIJACION_DESCRIPCION,
	IF( CNV_MONEDA='P' AND UPPER( COT_A_FIJAR ) = 'NO',
		COMPRA_DESCRIPCION,
		NULL()
	)
)
```

**Expresiones / medidas**

**E1 · Plazo para Liquidar** — fecha `DD/MM/YYYY`

```qlik
IF([LIQUIDAR] = 'NO'
	,null()
	,IF(match(CNV_TIPO_CONFIRMACION, 'VM', 'VF', 'VX', 'VQ')
		,if(wildmatch(CNV_COND_COMPRA_DESC,'*Cierta*')
			,DATE(FECHA_PAGO,'DD/MM/YYYY')
			,if(match(CNV_CONDICION_COMPRA,'1','2','4','7','8','9','10','13','19','20','21','22','25','26','27')
				,lastworkdate(date(RangeMax(aggr(max(APE_FECHA),CNV_CONFIRMACION),alt(FECHA_FIJACION,''),FECHA_VTA_FIJACION),'DD/MM/YYYY'),8)-1
				,if(left(CNV_COND_COMPRA_DESC,1)='5'
					,lastworkdate(date(RangeMax(aggr(max(APE_FECHA),CNV_CONFIRMACION),alt(FECHA_FIJACION,''),FECHA_VTA_FIJACION),'DD/MM/YYYY'),5)-1
					,date(RangeMax(aggr(max(APE_FECHA),CNV_CONFIRMACION),alt(FECHA_FIJACION,''),FECHA_VTA_FIJACION),'DD/MM/YYYY')+
						if(wildmatch(CNV_COND_COMPRA_DESC,'*corrido')
							,num(left(CNV_COND_COMPRA_DESC,2))-2
							,if(CNV_CONDICION_COMPRA=5
								,28
								,if(CNV_CONDICION_COMPRA=6
									,58
								)
							)
						)
					)
			)
		)
		,IF(match(CNV_TIPO_CONFIRMACION, 'AF','AI','FF','AB','VD', 'AQ')
			,if(wildmatch(CNV_COND_COMPRA_DESC,'*Cierta*')
				,DATE(FECHA_PAGO,'DD/MM/YYYY')
				,if(match(CNV_CONDICION_COMPRA,'1','2','4','7','8','9','10','13','19','20','21','22','25','26','27')
					,lastworkdate(date(RangeMax(aggr(max(APE_FECHA),CNV_CONFIRMACION),alt(FECHA_FIJACION,''),FECHA_VTA_FIJACION),'DD/MM/YYYY'),8)-1
					,if(left(CNV_COND_COMPRA_DESC,1)='5'
						,lastworkdate(date(RangeMax(aggr(max(APE_FECHA),CNV_CONFIRMACION),alt(FECHA_FIJACION,''),FECHA_VTA_FIJACION),'DD/MM/YYYY'),5)-1
						,date(RangeMax(aggr(max(APE_FECHA),CNV_CONFIRMACION),alt(FECHA_FIJACION,''),FECHA_VTA_FIJACION),'DD/MM/YYYY')+
							if(wildmatch(CNV_COND_COMPRA_DESC,'*corrido')
								,num(left(CNV_COND_COMPRA_DESC,2))-2
								,if(CNV_CONDICION_COMPRA=5
									,28
									,if(CNV_CONDICION_COMPRA=6
										,58
									)
								)
							)
						)
				)
			)
		)
	)
)
/*
IF([LIQUIDAR] = 'NO',
	null(),
	IF(match(CNV_TIPO_CONFIRMACION,'AF','FF','AI','AB')
		,DATE(lastworkdate(IF(CNV_MONEDA = 'P', FECHA_VTA_FIJACION,FECHA_FIJACION),4),'DD/MM/YYYY')
		,DATE(lastworkdate(
			IF(CNV_MONEDA = 'P',
				IF(aggr(max(APE_FECHA),CNV_CONFIRMACION) > FECHA_VTA_FIJACION AND [Entregado] = 'SI' or isnull(FECHA_VTA_FIJACION),
					aggr(max(APE_FECHA),CNV_CONFIRMACION)
					,FECHA_VTA_FIJACION
				)
				,IF(aggr(max(APE_FECHA),CNV_CONFIRMACION) > FECHA_FIJACION AND [Entregado] = 'SI' or isnull(FECHA_FIJACION),
					aggr(max(APE_FECHA),CNV_CONFIRMACION)
					,FECHA_FIJACION
				)
			)
			,4)
		)
	)
)
*/
```


**E2 · Alerta Liq. prox. a Vencer**

```qlik
if([Plazo para Liquidar]=0 or isnull([Plazo para Liquidar]),
	if( FECHA_PAGO<=today()
		,'Alerta',
		if((networkdays(Today(), FECHA_PAGO)-1)<=3
			,'Alerta'
		)
	)
)
```


**E3 · TC para Canjes**

`=if(CNV_MONEDA<>'P', COTIZACION_DIA_SIGUIENTE, 0)`


**E4 · Excluye**

`if(sum(if(TIP_EXCLUYE_COBRO_GASTOS='Sí',0,1))> 0,'No','Sí')`


**E5 · LIQUIDAR**

```qlik
=IF([Kilos Pesificado Pend Liquidar] <> 0
	AND [Kilos Pesificado Pend Liquidar] <= [Kilos Entregados]
	AND [Kilos Pesificado Pend Liquidar] <= [Kilos Facturados]
	AND CNV_MONEDA = 1
	AND (NOT isnull(FECHA_PAGO) or (not FECHA_PAGO = 0))
	,'SI'
	,IF (NVL_TIPO_CONTRATO ='NO','NO',
		IF([Pesificado] = 'NO' AND CNV_MONEDA = 1 AND [Facturado]='SI' AND [Entregado]='SI' AND CNV_TIPO_CONFIRMACION='VM',
			'NO'
			,IF([Pesificado] = 'NO','NO',
				IF([Facturado]='NO','NO',
					IF([Kilos Fijados]=0,'NO',
						IF([Kilos Fijados]<[Kilos Entregados],'SI',
							IF([Kilos Fijados]=[Kilos Entregados],'SI',
								IF([Ajustar Kilos]='Ajustar kilos'
									,'SI'
									,'NO'
								))))))
		)
	)
)
```

- Alertas visuales (visual cues): valor > 0: texto rgb(0,127,0) fondo rgb(203,230,183); normal: fondo rgb(203,230,183); texto: fondo rgb(203,230,183)

**E6 · Ajustar Kilos**

```qlik
=IF([Kilos Pend. Entrega]=0,'',IF([Kilos Pend. Entrega]<10000,'Ajustar kilos',''))
//Modificado 20170830 - MAG: =IF([Kilos Pend. Entrega]=0,'',IF([Kilos Pend. Entrega]<6000,'Ajustar kilos',''))
```


**E7 · Kilos Ctto.** — número `#.##0`

`CNV_KILOS`


**E8 · Kilos Disponibles para liquidar** — número `#.##0`

```qlik
IF([Kilos Pesificado Pend Liquidar] <> 0 AND
[Kilos Pesificado Pend Liquidar] <= [Kilos Entregados] AND [Kilos Pesificado Pend Liquidar] <= [Kilos Facturados] AND CNV_MONEDA = 1 AND NOT isnull(FECHA_PAGO),
[Kilos Pesificado Pend Liquidar],IF (NVL_TIPO_CONTRATO ='NO',0,
IF([Facturado]='NO',0,

if([Kilos Pend. Liquidar]=[Kilos Pesificado Pend Liquidar],[Kilos Pend. Liquidar],
if([Kilos Pend. Liquidar]>[Kilos Pesificado Pend Liquidar],[Kilos Pesificado Pend Liquidar],0)))))
```


**E9 · Kilos Liquidados** — número `#.##0`

`sum(distinct alt(KILOS_LIQUIDADOS,0))`


**E10 · Kilos Pend. Liquidar** — número `#.##0`

`KILOS_PENDIENTES_LIQUIDAR`


**E11 · Kilos Entregados** — número `#.##0`

`SUM( alt(KILOS_NETOS,0))`


**E12 · Kilos Pend. Entrega** — número `#.##0`

`CNV_KILOS - SUM( alt(KILOS_NETOS,0))`


**E13 · Kilos Fijados** — número `#.##0`

`KILOS_FIJADOS`


**E14 · Kilos Pend. Fijar Precio** — número `#.##0`

`KILOS_PEND_FIJAR_PRECIO`


**E15 · Kilos Pesificados** — número `#.##0`

`KILOS_FIJADOS_PESOS`


**E16 · Kilos Pesificado Pend Liquidar** — número `#.##0`

```qlik
[Kilos Pesificados]-
if(isnull([Kilos Liquidados]),0,[Kilos Liquidados])
```


**E17 · Kilos Facturados** — número `#.##0`

`sum( if(ESTADO_FINAL = 'Facturado' and left(APE_TICKET, 2) <> 'AN',KILOS_NETOS,0))`


**E18 · Kilos Pend. de Confirmación** — número `#.##0`

`sum(if(ESTADO_FINAL='Pendiente de Confirmar',SC_KILOS_NETOS,0))`


**E19 · Kilos Pend. de Condición** — número `#.##0`

`sum(if(ESTADO_FINAL='Pendiente de Condición',SC_KILOS_NETOS,0))`


**E20 · Kilos Confirmados** — número `#.##0`

`sum(if(ESTADO_FINAL='Confirmada',KILOS_NETOS,0))`


**E21 · Pesificado**

```qlik
=if(CNV_MONEDA = 1 ,
IF(ISNULL(FECHA_FIJACION),'NO','SI'),'SI')
```


**E22 · Entregado**

`= IF([Kilos Pend. Entrega]<=0,'SI','NO')`


**E23 · Facturado**

```qlik
IF([Excluye] = 'Sí','SI',
IF([Kilos Facturados]-[Kilos Liquidados]>=[Kilos Pend. Liquidar],'SI',
if([Ajustar Kilos] = 'Ajustar kilos' and [Kilos Facturados]=[Kilos Entregados],'SI','NO')))
```


**E24 · Fecha Fijación TC**

```qlik
=IF(ISNULL(FECHA_FIJACION),'',date(FECHA_FIJACION,'DD/MM/YYYY'))

//=IF(ISNULL(FECHA_CAMBIO_DIA_SIGUIENTE),'',date(FECHA_CAMBIO_DIA_SIGUIENTE,'DD/MM/YYYY'))
```


**E25 · Fecha Fijación**

`=date(FECHA_VTA_FIJACION,'DD/MM/YYYY')`


**E26 · Fecha Fijación Día Siguiente** — **DESHABILITADA**

`=IF(ISNULL(FECHA_CAMBIO_DIA_SIGUIENTE),'',date(FECHA_CAMBIO_DIA_SIGUIENTE,'DD/MM/YYYY'))`


**E27 · Ult Fecha Entrega**

```qlik
=DATE(AGGR(
      MAX({<TICKET_COMPROBANTE -= {'AN'}>} APE_FECHA),CNV_CONFIRMACION),'DD/MM/YYYY')
```


**E28 · Doc. Vencida**

```qlik
IF( ISNULL( END_NUMERO ),
	'No',
	'Si'
)
```

- Color de fondo:
```qlik
IF( ISNULL( END_NUMERO ),
	NULL(),
	RED()
)
```
- Color de texto:
```qlik
IF( ISNULL( END_NUMERO ),
	NULL(),
	WHITE()
)
```

**E29 · CM05 Venc.**

```qlik
IF( NOT ISNULL( END_VENCIMIENTO ),
	DATE( END_VENCIMIENTO, 'DD-MM-YYYY' ),
	''
)
```


**E30 · SISA** — entero `#.##0`

```qlik
=IF( ISNULL( SISA ),
	'N/D',
	SISA
)
```


**E31 · Fecha SISA** — fecha `DD/MM/YYYY`

```qlik
IF( ISNULL( SISA_FECHA ),
	'N/D',
	SISA_FECHA
)
```


#### CH101 — Tabla simple: “Análisis de Gestión”

- Totales en primera fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | LIQUIDAR | `=$(vLiquidar)` |  |

**Expresiones / medidas**

**E1 · Kilos Pend. Liquidar** — número `#.##0`

```qlik
sum(
	aggr( (KILOS_PENDIENTES_LIQUIDAR)
		,FECHA_PAGO, Confirmacion, LINK_PRODUCTOR, RESP_COMERCIAL, CNV_ESPECIE, CNV_COSECHA, CNV_TIPO_CONFIRMACION, CNV_MONEDA, ORDEN, Observaciones
	)
)
```


#### TB13 — Table box (3 columnas)

Columnas: `COT_TIPO_CONFIRMACION` ⚠ inexistente, `COT_A_FIJAR`, `COT_DESCRIPCION` ⚠ inexistente

#### TB24_310820650 — Table box (3 columnas)

Volcado de depuración (no migrar); columnas omitidas.

#### TB24_776946513 — Table box (84 columnas)

Volcado de depuración (no migrar); columnas omitidas.

---

## 3. Gestión de Nivel de Servicio

- **ID:** SH10  
- **Visibilidad de la hoja:** siempre visible
- **Clasificación:** Nivel de servicio (control de plazos)
- **Triggers de hoja:** OnActivate: alterna selección en `ESTADO_PENDIENTE_LIQUIDACION` = `Pend.De Liquidar`; OnDeactivate: Atrás (deshace la última selección)

**Propósito.** **Gestión del nivel de servicio** de cada contrato pendiente de liquidar: para cada confirmación muestra el estado del circuito (Falta Entregar / Falta Condición / Falta Confirmación / Falta Facturar / Falta Fijar Precio / Falta Fijar Tipo de Cambio / Liquidar), las fechas reales de cada hito (condición, confirmación, facturación, fijación, fijación TC, última entrega) contra sus **fechas tope** según la tabla de nivel de servicio, y alertas por hito (imagen ok/admiración y semáforos verde/rojo). CH20 cubre el circuito 2 (contratos fijos) y CH21 los contratos a fijar (circuito 1).

**Filtros disponibles**

- **CS09**: cuadro de *Selecciones actuales* (muestra los filtros aplicados).
- **MB10** (multibox): Estado → `=ESTADO_PENDIENTE_LIQUIDACION`; Especie → `CNV_ESPECIE`; Cosecha → `CNV_COSECHA`; Tipo Confirm. → `CNV_TIPO_CONFIRMACION`; Conf. de Ventas → `CNV_CONFIRMACION`; Ticket → `LINK_TICKET`; Cod. Productor → `CNV_PRODUCTOR`; Productor → `NOMBRE_PRODUCTOR`; RC → `RESP_COMERCIAL`; Resp. Comercial → `NOMB_RESP_COMERCIAL`

**Botones y acciones**

- Ninguno.

<details><summary>Disposición en pantalla (orden de lectura; x,y = px desde arriba-izquierda; w×h)</summary>

CS09 (31,209 903×325), CH20 (972,209 3109×731), MB10 (44,578 888×481), CH21 (969,972 3488×691)

</details>

**Notas de migración.** Usa imágenes `..\Imagenes\ok.jpg` y `..\Imagenes\admira.jpg` devueltas por fórmula y semáforos (0=blanco, 1=verde, 2=rojo). **Triggers:** al activar la hoja se selecciona `ESTADO_PENDIENTE_LIQUIDACION = 'Pend.De Liquidar'` y al salir se ejecuta *Atrás* (en la web: filtro por defecto propio de esta vista, sin alterar el filtro global). Umbrales fijos 6.000 kg (Falta Entregar) y 60.000 kg (alertas de condición/confirmación). Recomendado calcular estado y fechas tope en el backend.

### Objetos de datos

#### CH20 — Tabla simple: “Análisis de Gestión”

- Suprime valores cero
- Totales en primera fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Confirmacion | `=if(ESTADO_PENDIENTE_LIQUIDACION='Pend.De Liquidar' ,LINK_CONFIRMACION,null())` | orden: texto asc |
| D2 | — | `=if(ESTADO_PENDIENTE_LIQUIDACION='Pend.De Liquidar' AND NVL_CIRCUITO=2,ORDEN,null())` | orden: numérico asc |
| D3 | Moneda | `=if(ESTADO_PENDIENTE_LIQUIDACION='Pend.De Liquidar' AND NVL_CIRCUITO=2,CNV_MONEDA,null())` |  |
| D4 | Tipo | `=CNV_TIPO_CONFIRMACION` | orden: texto asc |
| D5 | Observaciones | `=if(isnull(Observaciones),'',Observaciones)` | orden: texto asc |

**Expresiones / medidas**

**E1 · EC** — total = suma de filas

`PAB_ESTADO`


**E2 · Kilos Contrato** — total = suma de filas

`CNV_KILOS`


**E3 · Estado** — total = suma de filas

```qlik
IF([Kilos Pesificado Pend Liquidar] <> 0 AND
[Kilos Pesificado Pend Liquidar] <= [Kilos Entregados] AND [Kilos Pesificado Pend Liquidar] <= [Kilos Facturados] AND CNV_MONEDA = 1 AND (NOT isnull(FECHA_PAGO)),'Liquidar',


IF([Kilos Pend. Entrega] > 6000,'Falta Entregar',
if(NVL_CIRCUITO = 1,IF(floor(FECHA_VTA_FIJACION)> 0 ,
			if(NVL_MONEDA='P', 'Liquidar',
			if(FECHA_FIJACION > 0,'Liquidar',  'Falta Fijar Tipo de Cambio')
			),'Falta Fijar Precio'),

		if((PAB_ESTADO = 'C' or [Fecha Confirmación] > 0) and [Fecha Confirmación] <> 'Falta Confirmación',
			if([Excluye] <> 'Sí',
			if([Fecha Facturado] <= 0 or [Fecha Facturado] = 'Falta Facturar','Falta Facturar',
					if(NVL_MONEDA = 'P' ,
						if(floor(FECHA_VTA_FIJACION) > 0, 'Liquidar','Falta Fijar Precio'),
							if(floor(FECHA_VTA_FIJACION) > 0 and floor(FECHA_FIJACION) > 0, 'Liquidar','Falta Fijar Tipo de Cambio'))),
				'Liquidar'),

			if(floor([Fecha Condición]) > 0 ,'Falta Confirmación','Falta Condición')))))
```


**E4 · Kilos Pend. Entrega** — número `#.##0`; total = suma de filas

`[Kilos Contrato] - [Kilos Entregados]`


**E5 · Kilos Entregados** — número `#.##0`; total = suma de filas

`SUM( if(isnull(KILOS_NETOS),0,KILOS_NETOS))`


**E6 · Kilos Facturados**

`sum( if(ESTADO_FINAL = 'Facturado',KILOS_NETOS,0))`


**E7 · (sin etiqueta)** — total = suma de filas; se muestra como **imagen** (ruta devuelta por la fórmula)

```qlik
if(NVL_CIRCUITO=1,'',
if([Kilos Pend. Entrega] <= 60000 and floor([Fecha Condición]) > 0,
if(floor([Fecha Condición]) <=floor([Fecha tope Condicion]) ,'..\Imagenes\ok.jpg','..\Imagenes\admira.jpg'),''))
```


**E8 · Ult. fecha Entrega** — fecha `DD/MM/YYYY`; total = suma de filas

`max(APE_FECHA)`


**E9 · (sin etiqueta)** — total = suma de filas; se muestra como **imagen** (ruta devuelta por la fórmula)

```qlik
if(NVL_CIRCUITO=1,'',
if([Kilos Pend. Entrega] <= 60000 and (floor([Fecha Confirmación]) > 0 or PAB_ESTADO = 'C'),
if(floor([Fecha Confirmación]) <= floor([Fecha tope Confirmación]) , '..\Imagenes\ok.jpg','..\Imagenes\admira.jpg'),''))
```


**E10 · Fecha Condición** — fecha `DD/MM/YYYY`; total = suma de filas

```qlik
if(NVL_CIRCUITO = 2,
if(isnull(PAB_FECHA_HORA_ALTA) AND ISNULL(CFV_NUMERO_CONDICION) and ESTADO_FINAL = 'Pendiente de Condición','Falta Condición',
IF(isnull(PAB_FECHA_HORA_ALTA) ,max(APE_FECHA)+(NVL_CONDICION/24),
PAB_FECHA_HORA_ALTA))
,' ')
```

- Color de texto:
```qlik
if(isnull(PAB_FECHA_HORA_ALTA) AND ISNULL(CFV_NUMERO_CONDICION) AND [Kilos Pend. Entrega] <= 60000,lightred(),black())
```

**E11 · Fecha tope Condicion** — fecha `DD/MM/YYYY`; total = suma de filas

```qlik
if(NVL_CIRCUITO = 1,'',
if([Kilos Pend. Entrega] > 6000,'',

(floor(max(APE_FECHA))+(NVL_CONDICION/24))))
```


**E12 · Fecha Confirmación** — fecha `DD/MM/YYYY`; total = suma de filas

```qlik
if(NVL_CIRCUITO = 2,
if(floor([Fecha Condición]) > 0,

if((PAB_ESTADO = 'C' or PAB_FECHA_HORA_CONFIRMACION > 0) and ESTADO_FINAL <> 'Pendiente de Confirmar' ,
if(isnull(PAB_FECHA_HORA_CONFIRMACION),[Fecha Condición]+(NVL_CONDICION/24),
PAB_FECHA_HORA_CONFIRMACION)

,'Falta Confirmación'))
,'')
```


**E13 · Fecha tope Confirmación** — fecha `DD/MM/YYYY`; total = suma de filas

```qlik
if(NVL_CIRCUITO = 1,' ',
if([Fecha Condición] = 'Falta Condición',' ',

(floor([Fecha Condición])+(NVL_CONFIRMAR/24))))
```


**E14 · Alerta Conf** — total = suma de filas; se muestra como **semáforo**

```qlik
if(NVL_CIRCUITO=1,'',
if((trim([Fecha Confirmación]) = 'Falta Confirmación'),
if(floor(today()) <=floor([Fecha tope Confirmación]) , 1,2),' '))
```

- Semáforo: min 0, max 2; segmentos: desde 0 → rgb(255,255,255) blanco; desde 1 → rgb(69,234,21) verde; desde 2 → rgb(234,21,21) rojo

**E15 · Fecha Facturado** — fecha `DD/MM/YYYY`; total = suma de filas

```qlik
if(NVL_CIRCUITO = 2,
if(floor([Fecha Confirmación]) > 0 ,
IF([Excluye] = 'Sí', 'No cobra gastos',
if(isnull(max(APE_FECHA_FACTURADO)),'Falta Facturar',

max(APE_FECHA_FACTURADO))), ''))
```


**E16 · Tope Fact** — total = suma de filas

`if(NVL_CIRCUITO=1,'',(NVL_FACTURAR/24))`


**E17 · Fecha tope Facturación** — fecha `DD/MM/YYYY`; total = suma de filas

```qlik
if(NVL_CIRCUITO = 1,' ',
if([Fecha Confirmación] = 'Falta Confirmación' or [Excluye] = 'Sí',' ',

(if([Fecha tope Confirmación] > [Fecha Confirmación],
floor([Fecha tope Confirmación]),floor([Fecha Confirmación]))
+(NVL_FACTURAR/24))))
```


**E18 · Alerta Fact** — total = suma de filas; se muestra como **semáforo**

```qlik
if(NVL_CIRCUITO=1,'',
if([Excluye] = 'Sí','',
if([Fecha Facturado] = 'Falta Facturar',
if(floor(today()) <=floor([Fecha tope Facturación]) , 1,2),
'')))
```

- Semáforo: min 0, max 2; segmentos: desde 0 → rgb(69,234,21) verde; desde 2 → rgb(69,234,21) verde; desde 1 → rgb(234,21,21) rojo

**E19 · (sin etiqueta)** — total = suma de filas; se muestra como **imagen** (ruta devuelta por la fórmula)

```qlik
if(NVL_CIRCUITO=1,'',
if([Kilos Pend. Entrega] > 60000 or [Excluye] = 'Sí','',
if([Fecha Facturado] = 'Falta Facturar',
'',if(floor([Fecha Facturado]) > 0,if(floor([Fecha Facturado])<=floor([Fecha tope Facturación]) , '..\Imagenes\ok.jpg','..\Imagenes\admira.jpg'),''))))
```


**E20 · Fecha Fijación** — fecha `DD/MM/YYYY`; total = suma de filas

`FECHA_VTA_FIJACION`


**E21 · tope Cond** — número `#.##0`; total = suma de filas

`if(NVL_CIRCUITO=1,'',(NVL_CONDICION/24))`


**E22 · Fecha Fijación TC** — fecha `DD/MM/YYYY`; total = suma de filas

`FECHA_FIJACION`


**E23 · Tope Liq** — total = suma de filas

`if(NVL_CIRCUITO=1,'',(NVL_LIQUIDAR/24))`


**E24 · Fecha tope Liquidación** — fecha `DD/MM/YYYY`; total = suma de filas

```qlik
if(NVL_CIRCUITO = 2
and ([Fecha Facturado] > 0 or [Excluye] = 'Sí'),
if(CNV_MONEDA <> 'P' and floor([Fecha Fijación TC] ) > 0,floor([Fecha Fijación TC]),
if([Excluye] = 'Sí',[Fecha Confirmación],[Fecha Facturado])) + (NVL_LIQUIDAR / 24),' ')
```


**E25 · Alerta Cond** — número `#.##0`; total = suma de filas; se muestra como **semáforo**

```qlik
if(NVL_CIRCUITO=1,'',
if([Kilos Pend. Entrega] <= 60000 and trim([Fecha Condición]) = 'Falta Condición',
if(floor(today()) <=floor([Fecha tope Condicion]) ,1,2),''))
```

- Semáforo: min 0, max 2; segmentos: desde 0 → rgb(255,255,255) blanco; desde 1 → rgb(0,255,0) verde; desde 2 → rgb(255,0,0) rojo

**E26 · Excluye** — total = suma de filas

`=if(sum(if(TIP_EXCLUYE_COBRO_GASTOS='Sí',0,1))> 0,'No','Sí')`


**E27 · Alerta Liquid** — total = suma de filas; se muestra como **semáforo**

```qlik
IF(trim(upper(Observaciones)) = 'SIN SALDO DE GRANOS',0,
if(floor([Fecha tope Liquidación]) > 0,
if(floor(today()) <=floor([Fecha tope Liquidación]),1,2)  , ''))
```

- Semáforo: min 1, max 2; segmentos: desde 1 → rgb(69,234,21) verde; desde 2 → rgb(234,21,21) rojo

**E28 · Kilos Pesificado Pend Liquidar**

```qlik
[Kilos Pesificados]-
if(isnull([Kilos Liquidados]),0,[Kilos Liquidados])
```


**E29 · Kilos Pesificados**

`KILOS_FIJADOS_PESOS`


**E30 · Kilos Liquidados**

`sum(distinct if(isnull(KILOS_LIQUIDADOS),0,KILOS_LIQUIDADOS))`


#### CH21 — Tabla simple: “Análisis de Gestión - A fijar”

- Suprime valores cero
- Totales en primera fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | C | `=if(NVL_CIRCUITO=2,null(),NVL_CIRCUITO)` | orden: numérico asc |
| D2 | Confirmacion | `=if(ESTADO_PENDIENTE_LIQUIDACION<>'Liquidado',LINK_CONFIRMACION,null())` | orden: texto asc |
| D3 | *(ORDEN)* | `ORDEN` | orden: numérico asc |
| D4 | Tipo | `CNV_TIPO_CONFIRMACION` | orden: texto asc |
| D5 | Moneda | `CNV_MONEDA` |  |

**Expresiones / medidas**

**E1 · Excluye**

`=if(isnull(LINK_CONFIRMACION),null(),if(sum(if(TIP_EXCLUYE_COBRO_GASTOS='Sí',0,1))> 0,'No','Sí'))`


**E2 · Ant.**

`today() - [Plazo]`


**E3 · Kilos Contrato**

`CNV_KILOS`


**E4 · Kilos Entregados** — número `#.##0`

`SUM( if(isnull(KILOS_NETOS),0,KILOS_NETOS))`


**E5 · Kilos Pend. Entrega** — número `#.##0`

`CNV_KILOS - SUM( if(isnull(KILOS_NETOS),0,KILOS_NETOS))`


**E6 · Estado** — fecha `DD/MM/YYYY`

```qlik
if(isnull(LINK_CONFIRMACION),null(),

IF([Kilos Pend. Entrega] > 60000,'Falta Entregar',
//if([Fecha Facturado] = 'No cobra gastos','No cobra gastos',
if([Fecha Facturado] = 'Falta Facturar','Falta Facturar',
IF(floor(FECHA_VTA_FIJACION)> 0 ,
			if(NVL_MONEDA='P', 'Liquidar',
			if(FECHA_FIJACION > 0,'Liquidar',  'Falta Fijar Tipo de Cambio')
			),'Falta Fijar Precio'))))
			//)
```


**E7 · Ult. fecha Entrega** — fecha `DD/MM/YYYY`

`max(APE_FECHA)`


**E8 · Fecha Facturado** — fecha `DD/MM/YYYY`

```qlik
if(isnull(LINK_CONFIRMACION),null(),

IF([Excluye] = 'Sí', 'No cobra gastos',
if(isnull(max(APE_FECHA_FACTURADO)),'Falta Facturar',
max(APE_FECHA_FACTURADO))))
```


**E9 · Fecha Fijación** — fecha `DD/MM/YYYY`

`max(FECHA_VTA_FIJACION)`


**E10 · Fecha Fijación TC** — fecha `DD/MM/YYYY`

`max(FECHA_FIJACION)`


**E11 · Tope Liq**

`if(NVL_CIRCUITO=2,'',(NVL_LIQUIDAR/24))`


**E12 · Fecha tope Liquidación** — fecha `DD/MM/YYYY`

```qlik
if(NVL_CIRCUITO = 1 and [Kilos Pend. Entrega] <= 60000 and [Estado] = 'Liquidar',
if(CNV_MONEDA = 'P' and floor([Fecha Fijación] ) > 0,floor([Fecha Fijación])+ (NVL_LIQUIDAR / 24),
if(floor([Fecha Fijación]) > 0 and floor([Fecha Fijación TC] ) > 0,

if(floor([Fecha Fijación]) > floor([Fecha Fijación TC]),floor([Fecha Fijación]),floor([Fecha Fijación TC]))) + (NVL_LIQUIDAR / 24)),' ')
```


**E13 · Alerta Liquid** — se muestra como **semáforo**

```qlik
if(NVL_CIRCUITO = 1 and [Kilos Pend. Entrega] <= 60000 and floor([Fecha tope Liquidación]) > 0 and [Estado] = 'Liquidar',
if(floor(today()) <=floor([Fecha tope Liquidación]),1,2), '')
```

- Semáforo: min 1, max 2; segmentos: desde 1 → rgb(69,234,21) verde; desde 2 → rgb(234,21,21) rojo

---

## 4. Pendientes de Facturar

- **ID:** SH03  
- **Visibilidad de la hoja:** siempre visible
- **Clasificación:** Operativa (pendientes)
- **Triggers de hoja:** ninguno

**Propósito.** **Tickets pendientes de facturar**: CH99 resume kilos y antigüedad promedio por estado; CH02 detalla cada ticket (fecha, confirmación y condición, carta de porte, estado, cobra acarreo, productor de balanza, RC, especie, cosecha, campo, destino, planta, observaciones) con antigüedad en días, kilos y alertas de documentación vencida / CM05.

**Filtros disponibles**

- **CS02**: cuadro de *Selecciones actuales* (muestra los filtros aplicados).
- **MB03** (multibox): Estado → `ESTADO_FINAL`; Especie → `CNV_ESPECIE`; Cosecha → `CNV_COSECHA`; Sucursal → `CNV_SUCURSAL`; Conf. Ventas → `CNV_NUMERO`; Nro. Confirmación → `PFAC_CNV_NUMERO`; Ticket → `LINK_TICKET`; Cod. Productor → `CNV_PRODUCTOR`

**Botones y acciones**

- Ninguno.

**Textos**

- **TX2378**: `=' Ultima Recarga = ' & ReloadTime( )`

<details><summary>Disposición en pantalla (orden de lectura; x,y = px desde arriba-izquierda; w×h)</summary>

TX2378 (3144,6 1069×91), CS02 (31,209 1050×325), MB03 (1116,206 847×391), CH99 (2094,219 4509×288), CH02 (34,622 6625×1025)

</details>

**Notas de migración.** Los colores de fondo/texto de CH02 dependen de `DIMENSIONALITY()` (resaltan la fila de total).

### Objetos de datos

#### CH99 — Tabla simple: “Tickets Pendientes de Facturar”

- Totales en primera fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Estado | (ver D1) | orden: texto asc |

*D1* (CH99):
```qlik
=if(TIP_EXCLUYE_COBRO_GASTOS='Sí' OR ESTADO_FINAL = 'Facturado'
	,null()
	,if(ESTADO_FINAL='Pendiente de Aplicar'
		,if(not isnull(TICKET),'Pendiente de Aplicar',null())
		,ESTADO_FINAL
	)
)
```

**Expresiones / medidas**

**E1 · Kilos Total** — número `#.##0`; total = suma de filas

```qlik
//SUM(AGGR( if(isnull(APE_KILOS_NETOS_CONFIRMACION), sum(TIP_KILOS_NETOS), sum(APE_KILOS_NETOS_CONFIRMACION)) , TICKET))
=SUM(AGGR( if(isnull(APE_KILOS_NETOS_CONFIRMACION), TIP_KILOS_NETOS, APE_KILOS_NETOS_CONFIRMACION) ,TIP_NUMERO_COMP_EXTERNO))
//sum(TIP_KILOS_NETOS)
//if(isnull(APE_KILOS_NETOS_CONFIRMACION), sum(TIP_KILOS_NETOS), sum(APE_KILOS_NETOS_CONFIRMACION))
```


**E2 · Ant. Promedio** — número `#.##0,00` (2 dec)

```qlik
if(ESTADO_FINAL='Pendiente de Condición'
	,if([Kilos Total] = 0,0,avg(aggr(RangeMax((date(today()))-floor(date(FECHA_MINIMA))-2, 0), RESP_COMERCIAL, TICKET)))
	,if(ESTADO_FINAL='Pendiente de Confirmar'
		,avg(if(TIP_KILOS_NETOS = 0,0,aggr(RangeMax((date(today()))-floor(date(CON_FECHA_CONDICION))-1, 0), RESP_COMERCIAL, TICKET)))
		,if(ESTADO_FINAL='Pendiente de Aplicar'
			,avg(if([Kilos Total] = 0 and isnull(TICKET),0,RangeMax((date(today()))-floor(date(PAP_FECHA)), 0)))
			,if(ESTADO_FINAL='Confirmado'
				,avg(
					if(TIP_FECHA<PFAC_FECHA_HORA_CONFIRMACION,
						if(TIP_KILOS_NETOS = 0,0,RangeMax((date(today()))-floor(date(date(PFAC_FECHA_HORA_CONFIRMACION))), 0))
						,
						if(TIP_KILOS_NETOS = 0,0,RangeMax((date(today()))-floor(date(date(PFAC_FECHA_MODIFICACION))), 0))
					)
				)
			)
		)
	)
)
```


#### CH02 — Tabla simple: “Tickets Pendientes de Facturar”

- Totales en primera fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Fecha | `=date(TIP_FECHA,'DD/MM/YYYY')` |  |
| D2 | Fec. conf. | `=date(PFAC_FECHA_HORA_CONFIRMACION)` | orden: numérico asc |
| D3 | Nro. Confirmación | `PFAC_CNV_NUMERO` | orden: numérico asc |
| D4 | Nro. Condición | `PFAC_NUMERO_CONDICION` | orden: numérico asc |
| D5 | Ticket | `=if(TIP_EXCLUYE_COBRO_GASTOS='Sí',null(),TICKET)` | orden: texto asc |
| D6 | CP | `=trim(TIP_CODIGO_COMP_EXTERNO) & ' '& trim(TIP_SUCURSAL_COMP_EXTERNO) & ' ' & trim(TIP_NUMERO_COMP_EXTERNO)` |  |
| D7 | Estado | `ESTADO_FINAL` | orden: texto asc |
| D8 | Cobra Acarreo | `TIP_COBRA_ACARREO` | orden: estado asc, texto asc |
| D9 | Cod. | `PRODUCTOR_BALANZA` |  |
| D10 | Productor | `NOMBRE_PRODUCTOR_BALANZA` |  |
| D11 | RC | `RESP_COMERCIAL` | orden: numérico asc |
| D12 | Resp. Comercial | `NOMB_RESP_COMERCIAL` | orden: texto asc |
| D13 | Especie | `TIP_ESPECIE` |  |
| D14 | Cosecha | `TIP_COSECHA` |  |
| D15 | Campo | `TIP_CAMPO` | orden: numérico asc |
| D16 | Descr. Campo | `CAM_DESCRIPCION` | orden: texto asc |
| D17 | Cod Dest | `COD_DESTINO` |  |
| D18 | Destino | `DSC_DESTINO` |  |
| D19 | Planta | `TIP_PLANTA` |  |
| D20 | Observaciones | `PFAC_OBSERVACIONES` | orden: texto asc |

**Expresiones / medidas**

**E1 · Antig.** — número `#.##0`

`if([Kilos Total] = 0,0,today() - TIP_FECHA)`


**E2 · Kilos Total** — número `#.##0`; total = suma de filas

```qlik
//APE_KILOS_NETOS_CONFIRMACION
aggr((if(isnull(APE_KILOS_NETOS_CONFIRMACION), TIP_KILOS_NETOS,APE_KILOS_NETOS_CONFIRMACION) ),TIP_NUMERO_COMP_EXTERNO)
//(TIP_KILOS_NETOS)
```


**E3 · Antigüedad**

```qlik
if(ESTADO_FINAL='Pendiente de Condición',
	(if(TIP_KILOS_NETOS = 0,0,RangeMax((date(today()))-floor(date(FECHA_MINIMA))-2, 0))),
	if(ESTADO_FINAL='Pendiente de Confirmar',
		(if(TIP_KILOS_NETOS = 0,0,RangeMax((date(today()))-floor(date(CON_FECHA_CONDICION))-1, 0))),
		if(ESTADO_FINAL='Pendiente de Aplicar',
			(if(TIP_KILOS_NETOS = 0,0,RangeMax((date(today()))-floor(date(PAP_FECHA)), 0))),
			if(ESTADO_FINAL='Confirmado',
				(
					if(TIP_FECHA<PFAC_FECHA_HORA_CONFIRMACION,
						if(TIP_KILOS_NETOS = 0,0,RangeMax((date(today()))-floor(date(date(PFAC_FECHA_HORA_CONFIRMACION))), 0))
						,
						if(TIP_KILOS_NETOS = 0,0,RangeMax((date(today()))-floor(date(date(PFAC_FECHA_MODIFICACION))), 0))
					)
				)
			)
		)
	)
)
```


**E4 · Doc. Vencida**

```qlik
IF( DIMENSIONALITY() = 0,
	'',
	IF( ISNULL( END_NUMERO ),
		'No',
		'Si'
	)
)
```

- Color de fondo:
```qlik
IF( DIMENSIONALITY() = 0,
	NULL(),
	IF( ISNULL( END_NUMERO ),
		NULL(),
		RED()
	)
)
```
- Color de texto:
```qlik
IF( DIMENSIONALITY() = 0,
	NULL(),
	IF( ISNULL( END_NUMERO ),
		NULL(),
		WHITE()
	)
)
```

**E5 · CM05 Venc.**

```qlik
IF( NOT ISNULL( END_VENCIMIENTO ),
	DATE( END_VENCIMIENTO, 'DD-MM-YYYY' ),
	''
)
```


---

## 5. Pendientes de Aplicar

- **ID:** SH04  
- **Visibilidad de la hoja:** siempre visible
- **Clasificación:** Operativa (pendientes)
- **Triggers de hoja:** ninguno

**Propósito.** **Entregas pendientes de aplicar** a una confirmación: detalle por comprobante (fecha, especie, cosecha, comprobante a aplicar y carta de porte, estado, productor, RC, planta, destino, provincia, campo) con antigüedad y kilos pendientes.

**Filtros disponibles**

- **CS03**: cuadro de *Selecciones actuales* (muestra los filtros aplicados).
- **MB04** (multibox): Estado → `ESTADO_FINAL`; Especie → `CNV_ESPECIE`; Cosecha → `CNV_COSECHA`; Sucursal → `CNV_SUCURSAL`; Conf. Ventas → `CNV_NUMERO`; Ticket → `LINK_TICKET`; Cod. Productor → `CNV_PRODUCTOR`

**Botones y acciones**

- Ninguno.

**Textos**

- **TX2379**: `=' Ultima Recarga = ' & ReloadTime( )`

<details><summary>Disposición en pantalla (orden de lectura; x,y = px desde arriba-izquierda; w×h)</summary>

TX2379 (3144,6 1069×91), CS03 (31,209 1050×325), MB04 (1116,206 994×334), CH03 (41,553 5344×1006)

</details>

### Objetos de datos

#### CH03 — Tabla simple: “Pendientes de Aplicar”

- Suprime valores cero
- Totales en primera fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Fecha | `=date(PAP_FECHA,'DD/MM/YYYY')` | orden: numérico asc |
| D2 | Especie | `PAP_ESPECIE` | orden: texto asc |
| D3 | Cosecha | `PAP_COSECHA` | orden: numérico asc |
| D4 | Compr | `PAP_COMPROBANTE_A_APLICAR` | orden: texto asc |
| D5 | Compr CP | `PAP_COMPROBANTE_CP` | orden: texto asc |
| D6 | Estado | `ESTADO_FINAL` | orden: texto asc |
| D7 | Cod | `PAP_PRODUCTOR` | orden: numérico asc |
| D8 | Productor | `PAP_PRODUCTOR_NOMBRE` | orden: texto asc |
| D9 | RC | `RESP_COMERCIAL` | orden: numérico asc |
| D10 | Resp Comercial | `NOMB_RESP_COMERCIAL` | orden: texto asc |
| D11 | Cod. Planta | `PAP_PLANTA` | orden: numérico asc |
| D12 | Planta | `PAP_PLANTA_DESCRIPCION` | orden: texto asc |
| D13 | Cod Dest | `PAP_CODIGO_DESTINO_TK` | orden: numérico asc |
| D14 | Destino | `PAP_DESCRIPCION_DESTINO_TK` | orden: texto asc |
| D15 | Dest. Pcia. | `PAP_DEST_PRV_NOMBRE` | orden: texto asc |
| D16 | Campo | `PAP_CAMPO` | orden: numérico asc |
| D17 | Campo Desc. | `PAP_CAMPO_DESCRIPCION` | orden: texto asc |
| D18 | Campo Pcia. | `PAP_PRV_NOMBRE` | orden: texto asc |

**Expresiones / medidas**

**E1 · Ant.** — número `#.##0`

`today()-PAP_FECHA`


**E2 · Kilos Pendientes** — número `#.##0`

`SUM(PAP_KILOS_PENDIENTES)`


---

## 6. Pendientes de Confirmar y de Condición

- **ID:** SH05  
- **Visibilidad de la hoja:** siempre visible
- **Clasificación:** Operativa (pendientes)
- **Triggers de hoja:** ninguno

**Propósito.** **Tickets pendientes de confirmar y pendientes de condición**: CH116 resume Tn por estado de condición; CH04 detalla ticket, confirmación de venta, estado y fechas de la condición (vigencia desde/hasta), productor, vendedor, especie, cosecha, planta, destino y campo, con antigüedad y kilos netos.

**Filtros disponibles**

- **CS04**: cuadro de *Selecciones actuales* (muestra los filtros aplicados).
- **MB05** (multibox): Estado → `ESTADO_FINAL`; Especie → `CNV_ESPECIE`; Cosecha → `CNV_COSECHA`; Sucursal → `CNV_SUCURSAL`; Conf. Ventas → `=SC_CNV_NUMERO`; Ticket → `LINK_TICKET`; Cod. Productor → `CNV_PRODUCTOR`

**Botones y acciones**

- Ninguno.

**Textos**

- **TX2380**: `=' Ultima Recarga = ' & ReloadTime( )`

<details><summary>Disposición en pantalla (orden de lectura; x,y = px desde arriba-izquierda; w×h)</summary>

TX2380 (3144,6 1069×91), CS04 (31,209 1050×325), MB05 (1116,206 994×334), CH116_226853571 (2016,213 1184×281), CH04 (31,544 7594×1141)

</details>

### Objetos de datos

#### CH116_226853571 — Tabla simple: “Tn”

- Suprime valores cero
- Totales en primera fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Estado | `CON_ESTADO_CONDICION` | orden: estado asc |

**Expresiones / medidas**

**E1 · Tn** — número `#.##0,00` (2 dec)

```qlik
sum(aggr(sum(distinct if(SC_EXCLUYE_COBRO_GASTOS='Sí',0,SC_KILOS_NETOS/1000)), SC_TIP_NUMERO,SC_TIP_SUCURSAL,SC_CNV_NUMERO, SC_CNV_TIPO_CONFIRMACION))
```


#### CH04 — Tabla simple: “Pendientes de Confirmar y de Condición”

- Suprime valores cero
- Totales en primera fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Suc | `SC_TIP_SUCURSAL` | orden: numérico asc |
| D2 | Ticket | `=if(SC_EXCLUYE_COBRO_GASTOS='Sí',null(),SC_TIP_NUMERO)` | orden: numérico asc |
| D3 | Fecha Tk | `=date(SC_TIP_FECHA,'DD/MM/YYYY')` | orden: numérico asc |
| D4 | Tipo | `SC_CNV_TIPO_CONFIRMACION` | orden: texto asc |
| D5 | Suc | `SC_CNV_SUCURSAL` |  |
| D6 | Confirm Ventas | `SC_CNV_NUMERO` | orden: numérico asc |
| D7 | Est. Cond. | `CON_ESTADO_CONDICION` |  |
| D8 | Cod | `SC_CNV_PRODUCTOR` | orden: numérico asc |
| D9 | Productor | `SC_ENT_NOMBRE` | orden: texto asc |
| D10 | Est | `CON_PAB_ESTADO` |  |
| D11 | Fecha Condicion | `=date(CON_FECHA_CONDICION,'DD/MM/YYYY')` | orden: numérico asc |
| D12 | Fecha Vig. Desde | `=date(CON_PAB_FECHA_VIGENCIA,'DD/MM/YYYY')` | orden: numérico asc |
| D13 | Fecha Vig. Hasta | `=date(CON_PAB_FECHA_VIGENCIA_HASTA,'DD/MM/YYYY')` | orden: numérico asc |
| D14 | RC | `SC_ENT_CODIGO_VENDEDOR` | orden: numérico asc |
| D15 | Resp. Comercial | `SC_NOMBRE_VENDEDOR` | orden: texto asc |
| D16 | Especie | `SC_TIP_ESPECIE` | orden: texto asc |
| D17 | Cosecha | `SC_TIP_COSECHA` | orden: numérico asc |
| D18 | Planta | `SC_TIP_PLANTA` | orden: numérico asc |
| D19 | Descrip Planta | `SC_PLA_DESCRIPCION` | orden: texto asc |
| D20 | Dest | `SC_CNV_DESTINO` | orden: numérico asc |
| D21 | Descripcion Destino | `SC_PDE_DESCRIPCION` | orden: texto asc |
| D22 | Campo | `SC_TIP_CAMPO` | orden: numérico asc |
| D23 | Descripcion Campo | `SC_CAM_DESCRIPCION` | orden: texto asc |

**Expresiones / medidas**

**E1 · Ant.** — número `#.##0`

`today() - SC_TIP_FECHA`


**E2 · Kilos Netos** — número `#.##0`; total = suma de filas

`SC_KILOS_NETOS`


---

## 7. Detalle de Confimaciones de Ventas

- **ID:** SH02  
- **Visibilidad de la hoja:** siempre visible
- **Clasificación:** Consulta de detalle
- **Triggers de hoja:** ninguno

**Propósito.** **Detalle de confirmaciones de venta** a nivel ticket: para cada confirmación muestra tickets aplicados, fecha de pago, fecha de aplicación, estado, moneda, especie, cosecha, destino y productor, con kilos, kilos pendientes de liquidar y flags Entregado/Facturado. Incluye un listbox para filtrar por `ORDEN` (número de fijación/orden del contrato).

**Filtros disponibles**

- **CS01**: cuadro de *Selecciones actuales* (muestra los filtros aplicados).
- **MB01** (multibox): Estado → `ESTADO_FINAL`; Especie → `CNV_ESPECIE`; Cosecha → `CNV_COSECHA`; Sucursal → `CNV_SUCURSAL`; Conf. Ventas → `CNV_NUMERO`; Ticket → `LINK_TICKET`; Cod. Productor → `CNV_PRODUCTOR`
- **LB01** (listbox “ORDEN”): `ORDEN`

**Botones y acciones**

- Ninguno.

**Textos**

- **TX2381**: `=' Ultima Recarga = ' & ReloadTime( )`

<details><summary>Disposición en pantalla (orden de lectura; x,y = px desde arriba-izquierda; w×h)</summary>

TX2381 (3144,6 1069×91), CS01 (31,209 1050×325), MB01 (1116,206 994×334), LB01 (3913,203 247×372), CH01 (147,609 5425×928)

</details>

### Objetos de datos

#### CH01 — Tabla simple: “Tickets Pendientes de Liquidar”

- Suprime valores cero
- Totales en primera fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | *(CNV_TIPO_CONFIRMACION)* | `CNV_TIPO_CONFIRMACION` | orden: texto asc |
| D2 | Conf. Ventas | `CNV_CONFIRMACION` | orden: texto asc |
| D3 | *(FECHA_PAGO)* | `FECHA_PAGO` | orden: numérico asc |
| D4 | *(TPL_TICKET)* | `TPL_TICKET` | orden: numérico asc |
| D5 | *(APE_FECHA)* | `APE_FECHA` | orden: numérico asc |
| D6 | Estado | `ESTADO_FINAL` | orden: texto asc |
| D7 | *(CNV_MONEDA)* | `CNV_MONEDA` |  |
| D8 | Especie | `CNV_ESPECIE` |  |
| D9 | Cosecha | `CNV_COSECHA` |  |
| D10 | Destino | `CNV_DESTINO` |  |
| D11 | Cod | `CNV_PRODUCTOR` |  |
| D12 | Productor | `CNV_NOMBRE_PRODUCTOR` |  |
| D13 | *(TIP_EXCLUYE_COBRO_GASTOS)* | `TIP_EXCLUYE_COBRO_GASTOS` |  |

**Expresiones / medidas**

**E1 · KILOS** — número `#.##0`

`sum(KILOS)`


**E2 · Kilos Sum** — número `#.##0`

`if(if(isnull(KILOS),0,KILOS) = 0,0,TOT_KILOS)`


**E3 · Pend Liq** — número `#.##0`

```qlik
KILOS_PENDIENTES_LIQUIDAR
//if(if(isnull(KILOS),0,KILOS) = 0,0,KILOS_PENDIENTES_LIQUIDAR)
```


**E4 · Entregado** — total = suma de filas

`sum(distinct  if(isnull(KILOS_NETOS),0,KILOS_NETOS))`


**E5 · Facturado** — total = suma de filas

`SUM(distinct if(ESTADO_FINAL = 'Facturado',KILOS_NETOS,0))`


---

## 8. Pendiente de Certificar

- **ID:** SH06  
- **Visibilidad de la hoja:** siempre visible
- **Clasificación:** Operativa (pendientes)
- **Triggers de hoja:** ninguno

**Propósito.** **Tickets pendientes de certificar** (al día de hoy). Seis tablas pivote chicas resumen Tn por: rango de antigüedad, clientes (producción propia `PCERT_PRODUCTOR = 100000` vs productores), pendiente de certificar SI/NO (con promedio de días), analizados (factor de calidad ≠ 0), facturados y motivo de no facturación. CH07 es el detalle por ticket con validaciones (CP/CTG, especie, cosecha, estado, tipo, remitente) coloreadas en rojo/verde.

**Filtros disponibles**

- **CS06**: cuadro de *Selecciones actuales* (muestra los filtros aplicados).
- **MB08** (multibox): Estado → `ESTADO_FINAL`; Especie → `CNV_ESPECIE`; Cosecha → `CNV_COSECHA`; Tipo Confirm. → `CNV_TIPO_CONFIRMACION`; Conf. de Ventas → `CNV_CONFIRMACION`; Ticket → `LINK_TICKET`; Cod. Productor → `CNV_PRODUCTOR`; Productor → `NOMBRE_PRODUCTOR`; RC → `RESP_COMERCIAL`; Resp. Comercial → `NOMB_RESP_COMERCIAL`

**Botones y acciones**

- Ninguno.

**Textos**

- **TX2342**: `='Tickets Pendientes de Certificar al ' & date(today(),'DD/MM/YYYY')`
- **TX2382**: `=' Ultima Recarga = ' & ReloadTime( )`

<details><summary>Disposición en pantalla (orden de lectura; x,y = px desde arriba-izquierda; w×h)</summary>

TX2342 (491,59 1431×75), TX2382 (3144,6 1069×91), CS06 (31,206 888×325), CH09 (953,206 4244×363), CH10 (1656,206 4244×284), MB08 (31,578 888×481), CH12 (950,578 4244×366), CH08 (1694,578 4244×238), CH13 (2359,578 4244×238), CH61 (3069,578 863×709), CH07 (63,1200 10172×1019)

</details>

**Notas de migración.** Producción propia se identifica con código de productor fijo 100000. Los rangos de antigüedad son 0-1/1-2/2-3/Más de 3 (meses de 30 días).

### Objetos de datos

#### CH09 — Tabla pivote: “Pendiente de Certificar”

- Totales pivote: abajo

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Rango Ant. | (ver D1) | orden: texto asc |

*D1* (CH09):
```qlik
=IF( ISNULL( PCERT_TIP_FECHA ),
	'0-1',
	IF( -( PCERT_TIP_FECHA - TODAY() ) < 30,
		'0-1',
		IF( -( PCERT_TIP_FECHA - TODAY() ) >= 30 AND -( PCERT_TIP_FECHA - TODAY() ) < 60,
			'1-2',
			IF( -( PCERT_TIP_FECHA - TODAY() ) >=60 AND -( PCERT_TIP_FECHA - TODAY() ) < 90,
				'2-3',
				'Más de 3'
			)
		)
	)
)
```

**Expresiones / medidas**

**E1 · Tn** — número `#.##0`; **DESHABILITADA**

```qlik
sum(if(ESTADO_FINAL='Pendiente de Aplicar',TIP_KILOS_NETOS
,PCERT_APE_KILOS_NETOS))
```


**E2 · Tn** — número `#.##0`

```qlik
SUM( PCERT_APE_KILOS_NETOS ) / 1000
/*
SUM(
	IF( ESTADO_FINAL = 'Pendiente de Aplicar',
		PAP_KILOS_PENDIENTES / 1000,
		PCERT_APE_KILOS_NETOS / 1000
	)
)
*/
```


#### CH10 — Tabla pivote: “Pendiente de Certificar”

- Totales pivote: abajo

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Clientes | (ver D1) | orden: texto asc |

*D1* (CH10):
```qlik
=IF( PCERT_PRODUCTOR = 100000,
	'Prod.Propia',
	'Productores'
)
```

**Expresiones / medidas**

**E1 · Tn** — número `#.##0`

`SUM( PCERT_APE_KILOS_NETOS / 1000)`


**E2 · Tn** — número `#.##0`; **DESHABILITADA**

`sum( PCERT_APE_KILOS_NETOS)`


#### CH12 — Tabla pivote: “Pendiente de Certificar”

- Totales pivote: abajo

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | TK P Certificar | (ver D1) | orden: texto asc |

*D1* (CH12):
```qlik
=IF( PC_PEND_CERTIFICAR = 'SI',
	'SI',
	'NO'
)
```

**Expresiones / medidas**

**E1 · Tn** — número `#.##0`

`SUM( PCERT_APE_KILOS_NETOS / 1000 )`


**E2 · Tn** — número `#.##0`; **DESHABILITADA**

`sum( PCERT_APE_KILOS_NETOS/1000)`


**E3 · Promedio Dias** — número `#.##0`

`avg(today()-DATE(PCERT_TIP_FECHA,'DD/MM/YYYY'))`


#### CH08 — Tabla pivote: “Pendiente de Certificar”

- Totales pivote: abajo

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | TK Analizados | (ver D1) | orden: texto asc |

*D1* (CH08):
```qlik
=IF( PCERT_IPL_FACTOR = 0,
	'NO',
	'SI'
)
```

**Expresiones / medidas**

**E1 · Tn** — número `#.##0`

`SUM( PCERT_APE_KILOS_NETOS / 1000 )`


**E2 · Tn** — número `#.##0`; **DESHABILITADA**

`sum( PCERT_APE_KILOS_NETOS/1000)`


#### CH13 — Tabla pivote: “Pendiente de Certificar”

- Totales pivote: abajo

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | TK Facturados | (ver D1) | orden: texto asc |

*D1* (CH13):
```qlik
=IF( PC_FACTURADO='SI',
	'SI',
	'NO'
)
```

**Expresiones / medidas**

**E1 · Tn** — número `#.##0`

`SUM( PCERT_APE_KILOS_NETOS / 1000 )`


**E2 · Tn** — número `#.##0`; **DESHABILITADA**

`sum( PCERT_APE_KILOS_NETOS/1000)`


#### CH61 — Tabla pivote: “Pendiente de Certificar”

- Totales pivote: abajo

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | TK NO Facturados | (ver D1) | orden: texto asc |

*D1* (CH61):
```qlik
=IF( ESTADO_FINAL = 'Pendiente de Aplicar',
	ESTADO_FINAL,
	IF( PC_FACTURADO = 'NO',
		IF( TRIM( PC_MOTIVO ) = '-' AND ( PCERT_CALIDAD = 'NO' OR PCERT_IPL_FACTOR = 0 ),
			'Factor=0 o Calidad=NO',
			PC_MOTIVO
		),
		NULL()
	)
)
```

**Expresiones / medidas**

**E1 · Tn v2** — número `#.##0`; **DESHABILITADA**

`=sum(if(ESTADO_FINAL='Pendiente de Aplicar',TIP_KILOS_NETOS/1000,PCERT_APE_KILOS_NETOS/1000))`


**E2 · Tn** — número `#.##0`

`=SUM( PCERT_APE_KILOS_NETOS / 1000 )`


#### CH07 — Tabla simple: “Pendiente de Certificar”

- Suprime valores cero
- Totales en primera fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Ant. | `= - ( PCERT_TIP_FECHA - TODAY() )` | orden: numérico desc |
| D2 | Rango | (ver D2) |  |
| D3 | Fecha Ticket | `=DATE( PCERT_TIP_FECHA, 'DD/MM/YYYY' )` |  |
| D4 | Sucursal | `=NUM( PCERT_TIP_SUCURSAL )` | orden: numérico asc |
| D5 | Conf.Ventas | `CNV_TKS_CONFIRMACION` | orden: texto asc |
| D6 | Tipo CV | `PCERT_TIPO_CONFIRMACION` | orden: texto asc |
| D7 | Estado Final | (ver D7) | orden: texto asc |
| D8 | Ticket | `=TRIM( PCERT_TICKET )` |  |
| D9 | Cod. | `PCERT_PRODUCTOR` | orden: numérico asc |
| D10 | Productor | `NOMBRE_PRODUCTOR` | orden: numérico asc |
| D11 | Resp. Comercial | `NOMB_RESP_COMERCIAL` | orden: texto asc |
| D12 | Especie | `PCERT_TIP_ESPECIE` | orden: numérico asc |
| D13 | Cosecha | `PCERT_TIP_COSECHA` | orden: numérico asc |
| D14 | Campo | `=NUM( PCERT_TIP_CAMPO )` | orden: numérico asc |
| D15 | Descrip. Campo | `PCERT_CAM_DESCRIPCION` | orden: texto asc |
| D16 | Planta | `=NUM( PCERT_TIP_PLANTA )` | orden: texto asc |
| D17 | Descr. Planta | `PCERT_PLA_DESCRIPCION` | orden: texto asc |
| D18 | TK P Certificar | `PC_PEND_CERTIFICAR` | orden: texto desc; Color de fondo: `=IF( MATCH( PC_PEND_CERTIFICAR, 'SI' ), GREEN(), RED() )`; Color de texto: `=WHITE()` |
| D19 | Kgs. Pend. Entrega | `=NUM( PCERT_KILOS_PENDIENTES, '#.##0' )` | orden: numérico asc |
| D20 | Motivo | `PC_MOTIVO` |  |
| D21 | Grado | `PCERT_IPL_GRADO` | orden: texto asc |
| D22 | Factor | `PCERT_IPL_FACTOR` |  |
| D23 | Facturado | `PC_FACTURADO` | orden: texto asc |
| D24 | Calidad | `PCERT_CALIDAD` |  |
| D25 | Excluye Cobro Gastos | `PCERT_EXCLUYE_COBRO_GASTOS` | orden: texto asc |
| D26 | CP | (ver D26) |  |
| D27 | CTG | (ver D27) | orden: numérico asc |
| D28 | Observaciones | `PCERT_OBSERVACIONES` |  |
| D29 | Obs. Acnd. | `PCERT_OBSERVACIONES_ACONDICIONADORA` | orden: estado asc, texto asc |

*D2* (CH07):
```qlik
=IF( ISNULL( PCERT_TIP_FECHA ),
	'0-1',
	IF( - ( PCERT_TIP_FECHA - TODAY() ) < 30,
		'0-1',
		IF( - ( PCERT_TIP_FECHA - TODAY() ) >= 30 AND - ( PCERT_TIP_FECHA - TODAY() ) < 60,
			'1-2',
			IF( - ( PCERT_TIP_FECHA - TODAY() ) >=60 AND - ( PCERT_TIP_FECHA - TODAY() ) < 90,
				'2-3',
				'Más de 3'
			)
		)
	)
)
```

*D7* (CH07):
```qlik
=IF( ISNULL( ESTADO_FINAL_TICKET ),
	IF( ISNULL( PCERT_ESTADO_TICKET ),
		'Facturado',
		PCERT_ESTADO_TICKET
	),
	ESTADO_FINAL_TICKET
)
```

*D26* (CH07):
```qlik
=TRIM( PCERT_TIP_CODIGO_COMP_EXTERNO ) & ' ' & NUM( PCERT_TIP_SUCURSAL_COMP_EXTERNO, '0000' ) & ' ' & NUM( PCERT_TIP_NUMERO_COMP_EXTERNO, '00000000' )
```

*D27* (CH07):
```qlik
=PC_CTG
/*
=IF( PCERT_TIP_PLANTA > 9990,
	EPL_CTG,
	IPL_CTG
)
*/
```

**Expresiones / medidas**

**E1 · Kilos Netos** — entero `#.##0`; **DESHABILITADA**

`SUM( PCERT_APE_KILOS_NETOS )`


**E2 · Kilos Netos Original** — número `#.##0`; total = suma de filas

`=SUM(PCERT_APE_KILOS_NETOS)`


**E3 · Val. CP/CTG**

```qlik
=IF( ISNULL( CTG_STATUS ) AND ISNULL( CP_STATUS ),
	'No se encuentra CTG',
	'Ok'
)
```


**E4 · Val. Especie**

```qlik
=IF( NOT ISNULL( CTG_STATUS ) OR NOT ISNULL( CP_STATUS ),
	IF( IF( ISNULL( CTG_SPECIES_ALG ), CP_SPECIES_ALG, CTG_SPECIES_ALG ) = PCERT_TIP_ESPECIE,
		'Ok',
		PCERT_TIP_ESPECIE & ' <> ' & IF( ISNULL( CTG_SPECIES_ALG ), CP_SPECIES_ALG, CTG_SPECIES_ALG )
	),
	'N/A'
)
```


**E5 · Val. Cosecha**

```qlik
=IF( NOT ISNULL( CTG_STATUS ) OR NOT ISNULL( CP_STATUS ),
	IF( IF( ISNULL( CTG_SEASON ), CP_SEASON, CTG_SEASON ) = PCERT_TIP_COSECHA,
		'Ok',
		PCERT_TIP_COSECHA & ' <> ' & IF( ISNULL( CTG_SEASON ), CP_SEASON, CTG_SEASON )
	),
	'N/A'
)
```

- Color de fondo:
```qlik
=IF( NOT ISNULL( CTG_STATUS ) OR NOT ISNULL( CP_STATUS ),
	IF( IF( ISNULL( CTG_SEASON ), CP_SEASON, CTG_SEASON ) = PCERT_TIP_COSECHA,
		NULL(),
		RED()
	),
	NULL()
)
```
- Color de texto:
```qlik
=IF( NOT ISNULL( CTG_STATUS ) OR NOT ISNULL( CP_STATUS ),
	IF( IF( ISNULL( CTG_SEASON ), CP_SEASON, CTG_SEASON ) = PCERT_TIP_COSECHA,
		NULL(),
		WHITE()
	),
	NULL()
)
```

**E6 · Val. Estado**

```qlik
=IF( NOT ISNULL( CTG_STATUS ) OR NOT ISNULL( CP_STATUS ),
	IF( IF( ISNULL( CTG_STATUS ), CP_STATUS, CTG_STATUS ) = 2,
		'Ok',
		'CTG Status: ' & IF( ISNULL( CTG_STATUS ), CP_STATUS, CTG_STATUS )
	),
	'N/A'
)
```

- Color de fondo:
```qlik
=IF( NOT ISNULL( CTG_STATUS ) OR NOT ISNULL( CP_STATUS ),
	IF( IF( ISNULL( CTG_STATUS ), CP_STATUS, CTG_STATUS ) = 2,
		NULL(),
		RED()
	),
	NULL()
)
```
- Color de texto:
```qlik
=IF( NOT ISNULL( CTG_STATUS ) OR NOT ISNULL( CP_STATUS ),
	IF( IF( ISNULL( CTG_STATUS ), CP_STATUS, CTG_STATUS ) = 2,
		NULL(),
		WHITE()
	),
	NULL()
)
```

**E7 · Val. CTG**

```qlik
=IF( NOT ISNULL( CTG_STATUS ) OR NOT ISNULL( CP_STATUS ),
	IF( ISNULL( CTG_STATUS ) AND NOT ISNULL( CP_STATUS ),
		'Error CTG, debe ser: ' & NUM( CP_CTG ),
		'Ok'
	),
	'N/A'
)
```

- Color de fondo:
```qlik
=IF( NOT ISNULL( CTG_STATUS ) OR NOT ISNULL( CP_STATUS ),
	IF( ISNULL( CTG_STATUS ) AND NOT ISNULL( CP_STATUS ),
		RED(),
		NULL()
	)
)
```
- Color de texto:
```qlik
=IF( NOT ISNULL( CTG_STATUS ) OR NOT ISNULL( CP_STATUS ),
	IF( ISNULL( CTG_STATUS ) AND NOT ISNULL( CP_STATUS ),
		WHITE(),
		NULL()
	)
)
```

**E8 · Val. CP**

```qlik
=IF( NOT ISNULL( CTG_STATUS ) OR NOT ISNULL( CP_STATUS ),
	IF( NOT ISNULL( CTG_STATUS ) AND ISNULL( CP_STATUS ),
		'Error CP, debe ser: ' & NUM( CTG_CP ),
		'Ok'
	),
	'N/A'
)
```

- Color de fondo:
```qlik
=IF( NOT ISNULL( CTG_STATUS ) OR NOT ISNULL( CP_STATUS ),
	IF( NOT ISNULL( CTG_STATUS ) AND ISNULL( CP_STATUS ),
		RED(),
		NULL()
	)
)
```
- Color de texto:
```qlik
=IF( NOT ISNULL( CTG_STATUS ) OR NOT ISNULL( CP_STATUS ),
	IF( NOT ISNULL( CTG_STATUS ) AND ISNULL( CP_STATUS ),
		WHITE(),
		NULL()
	)
)
```

**E9 · Val. Tipo**

```qlik
=IF( NOT ISNULL( CTG_STATUS ) OR NOT ISNULL( CP_STATUS ),
	IF( MATCH( IF( ISNULL( CTG_CODE ), CP_CODE, CTG_CODE ), 'A' ),
		'Productor',
		'Operador'
	),
	'N/A'
)
```

- Color de fondo:
```qlik
=IF( NOT ISNULL( CTG_STATUS ) OR NOT ISNULL( CP_STATUS ),
	IF( MATCH( IF( ISNULL( CTG_CODE ), CP_CODE, CTG_CODE ), 'A',
		NULL(),
		RED()
	)
)
```
- Color de texto:
```qlik
=IF( NOT ISNULL( CTG_STATUS ) OR NOT ISNULL( CP_STATUS ),
	IF( MATCH( IF( ISNULL( CTG_CODE ), CP_CODE, CTG_CODE ), 'A',
		NULL(),
		WHITE()
	)
)
```

**E10 · Val. Rte.**

```qlik
=IF( NOT ISNULL( CTG_STATUS ) OR NOT ISNULL( CP_STATUS ),
	IF( MATCH( IF( ISNULL( CTG_EXCHANGER ), CP_EXCHANGER, CTG_EXCHANGER ), '30537721274' ),
		'Ok',
		'Error, rte com: ' & IF( ISNULL( CTG_EXCHANGER ), CP_EXCHANGER, CTG_EXCHANGER )
	),
	'N/A'
)
```

- Color de fondo:
```qlik
=IF( NOT ISNULL( CTG_STATUS ) OR NOT ISNULL( CP_STATUS ),
	IF( MATCH( IF( ISNULL( CTG_EXCHANGER ), CP_EXCHANGER, CTG_EXCHANGER ), '30537721274' ),
		NULL(),
		RED()
	),
	NULL()
)
```
- Color de texto:
```qlik
=IF( NOT ISNULL( CTG_STATUS ) OR NOT ISNULL( CP_STATUS ),
	IF( MATCH( IF( ISNULL( CTG_EXCHANGER ), CP_EXCHANGER, CTG_EXCHANGER ), '30537721274' ),
		NULL(),
		WHITE()
	),
	NULL()
)
```

---

## 9. Pendiente de Fijar Precio y TC

- **ID:** SH07  
- **Visibilidad de la hoja:** siempre visible
- **Clasificación:** Operativa (pendientes)
- **Triggers de hoja:** ninguno

**Propósito.** **Contratos pendientes de fijar precio** (CH114: plazo de fijación desde/hasta, kilos pendientes de fijar, disponibles de clientes y entregados) y **pendientes de fijar tipo de cambio / pesificar** (CH14: kilos vendidos, fijados, pendientes de fijar TC, entregados, importe en USD pendiente, kilos pesificados).

**Filtros disponibles**

- **CS07**: cuadro de *Selecciones actuales* (muestra los filtros aplicados).
- **MB07** (multibox): Estado → `ESTADO_FINAL`; Especie → `CNV_ESPECIE`; Cosecha → `CNV_COSECHA`; Tipo Confirm. → `CNV_TIPO_CONFIRMACION`; Conf. de Ventas → `CNV_CONFIRMACION`; Ticket → `LINK_TICKET`; Cod. Productor → `CNV_PRODUCTOR`; Productor → `NOMBRE_PRODUCTOR`; RC → `RESP_COMERCIAL`; Resp. Comercial → `NOMB_RESP_COMERCIAL`; Entregado → `PFTC_ENTREGADO`

**Botones y acciones**

- Ninguno.

**Textos**

- **TX2383**: `=' Ultima Recarga = ' & ReloadTime( )`

<details><summary>Disposición en pantalla (orden de lectura; x,y = px desde arriba-izquierda; w×h)</summary>

TX2383 (3144,6 1069×91), CS07 (31,209 903×325), CH114 (950,213 4981×850), MB07 (31,578 888×528), CH14 (34,1150 5853×447), TB25_545864133 (778,2084 4763×900)

</details>

**Notas de migración.** TB25_545864133 es un volcado de la tabla PEND_FIJAR_PRECIO (depuración).

### Objetos de datos

#### CH114 — Tabla simple: “Pendientes de Fijar Precio”

- Totales en primera fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Cod. RC | `RESP_COMERCIAL` | orden: numérico asc |
| D2 | Resp. Comercial | `NOMB_RESP_COMERCIAL` | orden: texto asc |
| D3 | Cod | `LINK_PRODUCTOR` | orden: numérico asc |
| D4 | Productor | `NOMBRE_PRODUCTOR` |  |
| D5 | TC | `PFP_CNV_TIPO_CONFIRMACION` | orden: texto asc |
| D6 | Confirmación | `PFP_CONFIRMACION` | orden: texto asc |
| D7 | Fecha | `=date(PFP_CNV_FECHA_EMISION,'DD/MM/YYYY')` |  |
| D8 | Especie | `PFP_CNV_ESPECIE` |  |
| D9 | Cosecha | `PFP_CNV_COSECHA` | orden: numérico asc |
| D10 | Destino | `PFP_CNV_DESTINO` | orden: numérico asc |
| D11 | descripcion | `PFP_PDE_DESCRIPCION` |  |

**Expresiones / medidas**

**E1 · Plazo desde**

`=max(CVF_FECHA_DESDE)`


**E2 · Plazo Hasta**

`=max(CVF_FECHA_HASTA)`


**E3 · Kg Pend. Fijar Precio** — número `#.##0`

```qlik
//sum(if(PFP_KILOS_FIJADOS>PFP_KILOS_ENTREGADOS,0,PFP_KILOS_ENTREGADOS-PFP_KILOS_FIJADOS))
(PFP_KILOS_PEND_FIJAR_PRECIO)
```


**E4 · Disponible de clientes** — número `#.##0`

```qlik
if(PFP_KILOS_FIJADOS>=PFP_KILOS_ENTREGADOS,0,if(isnull(PFP_KILOS_ENTREGADOS),0,PFP_KILOS_ENTREGADOS)  -if(isnull(PFP_KILOS_FIJADOS), 0,PFP_KILOS_FIJADOS))
//(PFP_KILOS_PEND_FIJAR_PRECIO)
```


**E5 · Kilos Entregados** — número `#.##0`

`PFP_KILOS_ENTREGADOS`


#### CH14 — Tabla simple: “Pendientes de Fijar TC”

- Suprime valores cero
- Totales en primera fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Cod. RC | `RESP_COMERCIAL` | orden: numérico asc |
| D2 | Resp. Comercial | `NOMB_RESP_COMERCIAL` | orden: texto asc |
| D3 | Cod | `LINK_PRODUCTOR` | orden: numérico asc |
| D4 | Productor | `NOMBRE_PRODUCTOR` |  |
| D5 | TC | `PFTC_CNV_TIPO_CONFIRMACION` | orden: texto asc |
| D6 | Confirmación | `PFTC_CONFIRMACION` | orden: texto asc |
| D7 | Fecha | `=DATE( PFTC_CNV_FECHA_EMISION, 'DD/MM/YYYY' )` |  |
| D8 | Especie | `PFTC_CNV_ESPECIE` |  |
| D9 | Cosecha | `PFTC_CNV_COSECHA` | orden: numérico asc |
| D10 | Destino | `PFTC_CNV_DESTINO` | orden: numérico asc |
| D11 | descripcion | `PFTC_PDE_DESCRIPCION` |  |
| D12 | Orden | `=PFTC_ORDEN` | orden: numérico asc |
| D13 | Precio | `=PFTC_PRECIO` | orden: numérico asc |
| D14 | Plazo Desde | `CVF_FECHA_DESDE` | orden: numérico asc |
| D15 | Plazo Hasta | `CVF_FECHA_HASTA` | orden: numérico asc |
| D16 | Moneda | `CNV_MONEDA` |  |
| D17 | Entregado | `PFTC_ENTREGADO` | orden: estado asc, texto asc |

**Expresiones / medidas**

**E1 · Kg Vendidos** — número `#.##0`; total = suma de filas

`PFTC_CNV_KILOS`


**E2 · Kg Fijados** — número `#.##0`; total = suma de filas

`/*SUM( */PFTC_KILOS_FIJADOS/* )*/`


**E3 · Kg Pend. Fijar TC** — número `#.##0`; total = suma de filas

`PFTC_KILOS_PENDIENTES_FIJAR_TC`


**E4 · Kg. Pend. Fijar TC Entregados** — número `#.##0`

`SUM(if(PTFC_KILOS_PESIFICADOS < PFTC_KILOS_ENTREGADOS, 0, PFTC_KILOS_ENTREGADOS))`


**E5 · Kg Entregados** — número `#.##0`; total = suma de filas

`sum(PFTC_KILOS_ENTREGADOS) //sum(aggr(distinct PFTC_APE_KILOS_NETOS, PFTC_APE_NUMERO))`


**E6 · K. Fijados - K. entregados** — número `#.##0`; total = suma de filas

`[Kg Fijados]-[Kg Entregados]`


**E7 · Importe en USD** — número `#.##0`; total = suma de filas

`[Kg Pend. Fijar TC]/100 * PFTC_PRECIO`


**E8 · Importe USD Pend Fijar TC Entregados** — número `#.##0`

`SUM(PFTC_KG_PENDIENTES_FIJAR_TC_ENTREGADO*PFTC_PRECIO)/100`


**E9 · Kilos Pesificados**

`sum(PTFC_KILOS_PESIFICADOS)`


**E10 · Kg. Pend. Fijar TC Entregados nueva** — número `#.##0`

`SUM(if(PTFC_KILOS_PESIFICADOS > PFTC_KILOS_ENTREGADOS, 0, PFTC_KILOS_ENTREGADOS - PTFC_KILOS_PESIFICADOS))`


**E11 · Kilos Entregados Ajustados** — **DESHABILITADA**

`sum(PFTC_KILOS_ENTREGADOS_REAL1)`


**E12 · Kilos Entregados Reales** — número `#.##0`

`sum(PFTC_KILOS_ENTREGADOS_REAL2)`


#### TB25_545864133 — Table box (65 columnas)

Volcado de depuración (no migrar); columnas omitidas.

---

## 10. Liquidaciones Parciales y Finales

- **ID:** SH08  
- **Visibilidad de la hoja:** siempre visible
- **Clasificación:** Operativa (liquidaciones)
- **Triggers de hoja:** ninguno

**Propósito.** **Liquidaciones parciales y finales**: CH52 resume por productor/especie/cosecha/confirmación los kilos vendidos, pendientes de liquidación final, liquidados en final, para certificar SI/NO, certificados y pendientes de entrega; CH55 detalla cada liquidación (fecha, RC, productor, tipo, confirmación, parcial, observaciones) con kilos, importe bruto, % e importe. El input box “Para Certificar?” filtra por la variable `vParaCertificar` (Todos / SI / NO / Certificado).

**Filtros disponibles**

- **CS08**: cuadro de *Selecciones actuales* (muestra los filtros aplicados).
- **MB09** (multibox): Estado → `ESTADO_FINAL`; Especie → `CNV_ESPECIE`; Cosecha → `CNV_COSECHA`; Tipo Confirm. → `CNV_TIPO_CONFIRMACION`; Conf. de Ventas → `=LINK_CONFIRMACION`; Ticket → `LINK_TICKET`; Cod. Productor → `CNV_PRODUCTOR`; Productor → `NOMBRE_PRODUCTOR`; RC → `RESP_COMERCIAL`; Resp. Comercial → `NOMB_RESP_COMERCIAL`
- **IB01** (input box “Para Certificar?”): “Para Certificar?” edita `vParaCertificar` (lista desplegable: Todos, SI, NO, Certificado). Afecta las dimensiones *Confirmacion* de CH52 y CH55: `substringcount(LPF_PENDIENTE_CERTIFICAR, vParaCertificar) > 0 or vParaCertificar = 'Todos'`.

**Botones y acciones**

- Ninguno.

**Textos**

- **TX2384**: `=' Ultima Recarga = ' & ReloadTime( )`

<details><summary>Disposición en pantalla (orden de lectura; x,y = px desde arriba-izquierda; w×h)</summary>

TX2384 (3144,6 1069×91), CS08 (25,209 903×325), CH52 (963,219 3281×553), MB09 (25,578 903×481), CH55 (966,813 4175×1200), IB01 (25,1109 4147×53)

</details>

### Objetos de datos

#### CH52 — Tabla simple: “Resumen Liquidaciones Parciales y Finales”

- Totales en primera fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Cod | `LPF_HBC_PRODUCTOR` | orden: numérico asc |
| D2 | Productor | `NOMBRE_PRODUCTOR` | orden: texto asc |
| D3 | Especie | `LPF_HBC_ESPECIE` | orden: texto asc |
| D4 | Cosecha | `LPF_HBC_COSECHA` | orden: numérico asc |
| D5 | Confirmacion | (ver D5) | orden: numérico asc |
| D6 | Tipo | `LPF_CNV_TIPO_CONFIRMACION` | orden: texto asc |

*D5* (CH52):
```qlik
=if(substringcount ( LPF_PENDIENTE_CERTIFICAR, vParaCertificar) > 0 or vParaCertificar = 'Todos', LINK_CONFIRMACION,null())
```

**Expresiones / medidas**

**E1 · Kilos Vendidos** — número `#.##0`; total = suma de filas

`(LPF_CNV_KILOS)`


**E2 · Kilos Pend Liq Final** — número `#.##0`; total = suma de filas

```qlik
//MAG 20180301: se agregó el distinct porque no coincidia n los valores don el detalle
sum(  distinct LPF_HBC_PESO_NETO)
```


**E3 · Kilos Liq. Final** — número `#.##0`

`SUM(LIQ_PESO_NETO)`


**E4 · P Certificar SI** — número `#.##0`; total = suma de filas

`(LPF_PARA_CERT_SI)`


**E5 · P Certificar NO** — número `#.##0`; total = suma de filas

`(LPF_PARA_CERT_NO)`


**E6 · Certificado** — número `#.##0`; total = suma de filas

`(LPF_CERTIFICADO)`


**E7 · Kilos Pend. Entrega** — número `#.##0`; total = suma de filas

`LPF_KILOS_PENDIENTES`


#### CH55 — Tabla simple: “Detalle Liquidaciones Parciales y Finales”

- Suprime valores cero
- Totales en primera fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Fecha | `=date(LPF_HBC_FECHA,'DD/MM/YYYY')` |  |
| D2 | Resp. Comercial | `NOMB_RESP_COMERCIAL` |  |
| D3 | Cod. | `LPF_HBC_PRODUCTOR` |  |
| D4 | Productor | `NOMBRE_PRODUCTOR` |  |
| D5 | Especie | `LPF_HBC_ESPECIE` |  |
| D6 | Cosecha | `LPF_HBC_COSECHA` |  |
| D7 | TC | `LPF_CNV_TIPO_CONFIRMACION` |  |
| D8 | Confirmacion | (ver D8) | orden: numérico asc |
| D9 | Parcial | `LPF_PARCIAL` |  |
| D10 | Observaciones | `LPF_OBSERVACIONES` |  |

*D8* (CH55):
```qlik
=if(substringcount ( LPF_PENDIENTE_CERTIFICAR, vParaCertificar) > 0 or vParaCertificar = 'Todos', LPF_CONFIRMACION,null())
```

**Expresiones / medidas**

**E1 · Kilos Pend Liq Final** — número `#.##0`; total = suma de filas

`(LPF_HBC_PESO_NETO)`


**E2 · Kilos Pendientes** — número `#.##0`

`LPF_KILOS_PENDIENTES`


**E3 · Importe Bruto** — número `#.##0`; total = suma de filas

`LPF_HBC_IMPORTE_BRUTO`


**E4 · %** — número `#.##0,00` (2 dec)

`LPF_PORCENTAJE`


**E5 · Importe** — número `#.##0`; total = suma de filas

`([Importe Bruto] / ([%]/100)) - [Importe Bruto]`


---

## 11. Tabla de Nivel de Servicio

- **ID:** SH11  
- **Visibilidad de la hoja:** siempre visible
- **Clasificación:** Parametría / referencia
- **Triggers de hoja:** ninguno

**Propósito.** **Tabla de nivel de servicio** (parametría que define los plazos/hitos por tipo de contrato, circuito, moneda y estado) y texto explicativo de los circuitos. Es la regla de negocio que alimenta las fechas tope de *Gestión de Nivel de Servicio*.

**Filtros disponibles**

- Ninguno en la hoja (aplican las selecciones hechas en otras hojas).

**Botones y acciones**

- Ninguno.

**Textos**

- **TX2343**:

```text
Circuito 1: Contratos a Fijar
	En Pesos
		Con el estado Entregado a partir de la Fecha de Fijacion 72hs para Liquidar
	En Dolares
		Con el estado Entregado a partir de la Fecha de Fijacion y Pesificación 72hs para Liquidar

Circuito 2: Contratos de Venta
	En Pesos
		A partir de la Entrega Total,72 hs para poner Condición
		A partir de la fecha de Condición, 24 hs para Confirmar
		A partir de la fecha de Confirmación, 24 hs para Facturar
		A partir de la fecha de Facturación, 24 hs para Liquidar
	
	En Dolares
		A partir de la Entrega Total,72 hs para poner Condición
		A partir de la fecha de Condición, 24 hs para Confirmar
		A partir de la fecha de Confirmación, 24 hs para Facturar
		A partir de la fecha de Pesificación, 72 hs para Liquidar
```

<details><summary>Disposición en pantalla (orden de lectura; x,y = px desde arriba-izquierda; w×h)</summary>

TB03 (109,231 3488×1428), TX2343 (2603,234 1594×1072)

</details>

**Notas de migración.** En la web debería ser una pantalla de consulta (o ABM) de la tabla `NIVEL_SERVICIO`.

### Objetos de datos

#### TB03 — Table box: “Tabla de Nivel de Servicio” (10 columnas)

Columnas: `NVL_TIPO_CONTRATO` “Tipo Contrato”, `NVL_CIRCUITO` “Circuito”, `NVL_MONEDA` “Moneda”, `NVL_ENTREGADO` “Entregado”, `NVL_CONDICION` “Condicion”, `NVL_CONFIRMAR` “Confirmar”, `NVL_FACTURAR` “Facturar”, `NVL_FIJACION` “Fijacion”, `NVL_PESIFICADO` “Pesificado”, `NVL_LIQUIDAR` “Liquidar”

---

## 12. Control

- **ID:** SH09  
- **Visibilidad de la hoja:** siempre visible
- **Clasificación:** Control / depuración
- **Triggers de hoja:** ninguno

**Propósito.** Hoja de **control técnico**: TB02 cruza confirmaciones presentes en cada conjunto (pendiente de liquidar, finales, pendiente fijar precio, pendiente fijar TC, para certificar) y el estado final del ticket; TB04 apunta a campos de RES_CONFIRMACIONES_VENTAS que ya no existen.

**Filtros disponibles**

- Ninguno en la hoja (aplican las selecciones hechas en otras hojas).

**Botones y acciones**

- Ninguno.

<details><summary>Disposición en pantalla (orden de lectura; x,y = px desde arriba-izquierda; w×h)</summary>

TB02 (34,213 3066×506), TB04 (34,775 3453×522)

</details>

**Notas de migración.** Uso interno de sistemas; no es necesaria para usuarios finales.

### Objetos de datos

#### TB02 — Table box (6 columnas)

Columnas: `CNV_CONFIRMACION` “Pend. Liquidar”, `LPF_CONFIRMACION` “Finales”, `PFP_CONFIRMACION` “Pend. Fijar Precio”, `PFTC_CONFIRMACION` “Pend Fijar TC”, `PC_PEND_CERTIFICAR` “Para Certificar”, `ESTADO_FINAL_TICKET`

#### TB04 — Table box (8 columnas)

Columnas: `RES_CONFIRMACIONES_VENTAS.RES_KILOS_PENDIENTES_CONDICION` ⚠ inexistente, `RES_CONFIRMACIONES_VENTAS.RES_KILOS_PENDIENTES_CONFIRMACION` ⚠ inexistente, `RES_CONFIRMACIONES_VENTAS.RES_ESTADO_FINAL_TICKET` ⚠ inexistente, `RES_CONFIRMACIONES_VENTAS.RES_FECHA_FACTURADO` ⚠ inexistente, `RES_CONFIRMACIONES_VENTAS.RES_KILOS_PENDIENTES_FACTURAR` ⚠ inexistente, `RES_CONFIRMACIONES_VENTAS.RES_KILOS_PENDIENTES_LIQUIDAR` ⚠ inexistente, `RES_CONFIRMACIONES_VENTAS.RES_KILOS_PEND_FIJAR_PRECIO` ⚠ inexistente, `RES_CONFIRMACIONES_VENTAS.RES_CNV_CLAVE` ⚠ inexistente

---

## 13. Hoja13

- **ID:** SH14  
- **Visibilidad de la hoja:** siempre visible
- **Clasificación:** Prueba (ignorar)
- **Triggers de hoja:** ninguno

**Propósito.** Hoja de prueba (“Hoja13”) con una sola table box de depuración (TB05).

**Filtros disponibles**

- Ninguno en la hoja (aplican las selecciones hechas en otras hojas).

**Botones y acciones**

- Ninguno.

<details><summary>Disposición en pantalla (orden de lectura; x,y = px desde arriba-izquierda; w×h)</summary>

TB05 (78,228 3794×438)

</details>

### Objetos de datos

#### TB05 — Table box (20 columnas)

Volcado de depuración (no migrar); columnas omitidas.

---

## 14. Hoja13

- **ID:** SH15  
- **Visibilidad de la hoja:** siempre visible
- **Clasificación:** Prueba (ignorar)
- **Triggers de hoja:** ninguno

**Propósito.** Hoja de prueba (segunda “Hoja13”) con cinco table boxes de depuración (TB06–TB10).

**Filtros disponibles**

- Ninguno en la hoja (aplican las selecciones hechas en otras hojas).

**Botones y acciones**

- Ninguno.

<details><summary>Disposición en pantalla (orden de lectura; x,y = px desde arriba-izquierda; w×h)</summary>

TB06 (84,241 3706×241), TB07 (194,531 3091×900), TB08 (2272,541 1500×900), TB09 (188,1466 3672×900), TB10 (1794,1469 2409×900)

</details>

### Objetos de datos

#### TB06 — Table box (42 columnas)

Volcado de depuración (no migrar); columnas omitidas.

#### TB07 — Table box (5 columnas)

Volcado de depuración (no migrar); columnas omitidas.

#### TB08 — Table box (2 columnas)

Volcado de depuración (no migrar); columnas omitidas.

#### TB09 — Table box (7 columnas)

Volcado de depuración (no migrar); columnas omitidas.

#### TB10 — Table box (6 columnas)

Volcado de depuración (no migrar); columnas omitidas.

---

## 15. Hoja14

- **ID:** SH16  
- **Visibilidad de la hoja:** siempre visible
- **Clasificación:** Prueba (ignorar)
- **Triggers de hoja:** ninguno

**Propósito.** Hoja de prueba (“Hoja14”) con copias de tablas de pendientes de facturar/certificar (CH56–CH60).

**Filtros disponibles**

- **CS10**: cuadro de *Selecciones actuales* (muestra los filtros aplicados).

**Botones y acciones**

- Ninguno.

<details><summary>Disposición en pantalla (orden de lectura; x,y = px desde arriba-izquierda; w×h)</summary>

CH56 (275,644 1922×478), CH59 (594,644 1922×478), CH58 (1653,644 4244×709), CH57 (2616,644 4244×709), CS10 (3834,644 1050×450), CH60 (1656,1106 4244×709)

</details>

### Objetos de datos

#### CH56 — Tabla simple: “Tickets Pendientes de Facturar”

- Totales en primera fila

#### CH59 — Tabla simple: “Tickets Pendientes de Facturar”

- Totales en primera fila

#### CH58 — Tabla pivote: “Pendiente de Certificar”

- Totales pivote: abajo

#### CH57 — Tabla pivote: “Pendiente de Certificar”

- Totales pivote: abajo

#### CH60 — Tabla pivote: “Pendiente de Certificar”

- Totales pivote: abajo

---

## 16. Calidad de Servicio - Pendiente Facturar

- **ID:** SH18  
- **Visibilidad de la hoja:** siempre visible
- **Clasificación:** Calidad de servicio (KPIs)
- **Triggers de hoja:** ninguno

**Propósito.** **Calidad de servicio del circuito previo a facturar**: para cada estado (Confirmado, Pendiente de Aplicar, Pendiente de Confirmar, Pendiente de Condición, Pendiente de Facturar) muestra por responsable comercial los kilos y la antigüedad promedio/mínima/máxima en días.

**Filtros disponibles**

- **CS12**: cuadro de *Selecciones actuales* (muestra los filtros aplicados).
- **MB12** (multibox): Estado → `ESTADO_FINAL`; Especie → `CNV_ESPECIE`; Cosecha → `CNV_COSECHA`; Sucursal → `CNV_SUCURSAL`; Conf. Ventas → `CNV_NUMERO`; Ticket → `LINK_TICKET`; Cod. Productor → `CNV_PRODUCTOR`

**Botones y acciones**

- Ninguno.

**Textos**

- **TX2373**: “Calidad de Servicio - Pendiente Facturar”

<details><summary>Disposición en pantalla (orden de lectura; x,y = px desde arriba-izquierda; w×h)</summary>

TX2373 (491,59 1481×75), CS12 (31,209 1050×325), MB12 (1116,206 994×334), CH73 (2094,219 4509×288), CH72 (81,609 1616×1866), CH71 (2038,609 1616×944), CH70 (109,1588 1747×1072), CH69 (2038,1588 1747×1072)

</details>

### Objetos de datos

#### CH73 — Tabla simple: “Tickets Pendientes de Facturar”

- Totales en primera fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Estado | idéntica a CH99·D1 | orden: texto asc |

**Expresiones / medidas**

**E1 · Kilos Total** — número `#.##0`

`sum(TIP_KILOS_NETOS)`


**E2 · Ant. Promedio** — número `#.##0,00` (2 dec)

Fórmula idéntica a CH99·E2.


#### CH72 — Tabla simple: “Pendiente de Condición”

- Suprime valores cero
- Totales en primera fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Estado | `=if(ESTADO_FINAL='Pendiente de Condición', ESTADO_FINAL)` | orden: texto asc |
| D2 | RC | `RESP_COMERCIAL` | orden: numérico asc |
| D3 | Resp. Comercial | `NOMB_RESP_COMERCIAL` | orden: texto asc |
| D4 | Para eliminar nulos | (ver D4) |  |

*D4* (CH72):
```qlik
=if(not isnull(TICKET)
		,'SI'
)
```

**Expresiones / medidas**

**E1 · Kilos Total** — número `#.##0`; total = suma de filas

`sum(TIP_KILOS_NETOS)`


**E2 · Antigüedad** — número `#.##0,00` (2 dec); modo de total 10 (≠ total de expresión; verificar)

```qlik
if([Kilos Total] = 0
	,0
	,avg(aggr(RangeMax((date(today()))-floor(date(FECHA_MINIMA))-2, 0), RESP_COMERCIAL, TICKET))
)
```


**E3 · Ant. Min**

```qlik
if([Kilos Total] = 0
	,0
	,min(aggr(RangeMax((date(today()))-floor(date(FECHA_MINIMA))-2, 0), RESP_COMERCIAL, TICKET))
)
```


**E4 · Ant. Max**

```qlik
if([Kilos Total] = 0
	,0
	,max(aggr(RangeMax((date(today()))-floor(date(FECHA_MINIMA))-2, 0), RESP_COMERCIAL, TICKET))
)
```


#### CH71 — Tabla simple: “Pendiente de Confirmar”

- Totales en primera fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Estado | `=if(ESTADO_FINAL='Pendiente de Confirmar', ESTADO_FINAL)` | orden: texto asc |
| D2 | RC | `RESP_COMERCIAL` | orden: numérico asc |
| D3 | Resp. Comercial | `NOMB_RESP_COMERCIAL` | orden: texto asc |
| D4 | Sirve para eliminar nulos | `=if(not isnull(TICKET), 'SI')` |  |

**Expresiones / medidas**

**E1 · Kilos Total** — número `#.##0`; total = suma de filas

`sum(TIP_KILOS_NETOS)`


**E2 · Antigüedad** — número `#.##0,00` (2 dec); modo de total 10 (≠ total de expresión; verificar)

```qlik
avg(if(TIP_KILOS_NETOS = 0
	,0
	,aggr(RangeMax((date(today()))-floor(date(CON_FECHA_CONDICION))-1, 0), RESP_COMERCIAL, TICKET)
	)
)
```


**E3 · Ant. Min**

```qlik
min(if(TIP_KILOS_NETOS = 0
	,0
	,aggr(RangeMax((date(today()))-floor(date(CON_FECHA_CONDICION))-1, 0), RESP_COMERCIAL, TICKET)
	)
)
```


**E4 · Ant. Max**

```qlik
max(if(TIP_KILOS_NETOS = 0
	,0
	,aggr(RangeMax((date(today()))-floor(date(CON_FECHA_CONDICION))-1, 0), RESP_COMERCIAL, TICKET)
	)
)
```


#### CH70 — Tabla simple: “Pendiente de Aplicar”

- Suprime valores cero
- Totales en primera fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Estado | `=if(ESTADO_FINAL='Pendiente de Aplicar', ESTADO_FINAL)` | orden: texto asc |
| D2 | RC | `RESP_COMERCIAL` | orden: numérico asc |
| D3 | Resp. Comercial | `NOMB_RESP_COMERCIAL` | orden: texto asc |
| D4 | Para eliminar nulos | `=if(not isnull(TICKET), 'SI')` | orden: numérico asc |

**Expresiones / medidas**

**E1 · Kilos Total** — número `#.##0`; total = suma de filas

```qlik
sum(TIP_KILOS_NETOS)
//sum(PAP_KILOS_PENDIENTES)
```


**E2 · Antigüedad** — número `#.##0,00` (2 dec); modo de total 10 (≠ total de expresión; verificar)

`avg(if([Kilos Total] = 0,0,RangeMax((date(today()))-floor(date(PAP_FECHA)), 0)))`


#### CH69 — Tabla simple: “Confirmado”

- Totales en primera fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Estado | `=if(ESTADO_FINAL='Confirmado', ESTADO_FINAL)` | orden: texto asc |
| D2 | RC | `RESP_COMERCIAL` | orden: numérico asc |
| D3 | Resp. Comercial | `NOMB_RESP_COMERCIAL` | orden: texto asc |
| D4 | Para eliminar nulos | `=if(not isnull(TICKET), 'SI')` |  |

**Expresiones / medidas**

**E1 · Kilos Total** — número `#.##0`; total = suma de filas

`sum(TIP_KILOS_NETOS)`


**E2 · Antigüedad** — número `#.##0,00` (2 dec); modo de total 10 (≠ total de expresión; verificar)

```qlik
avg(
	if(TIP_FECHA<PFAC_FECHA_HORA_CONFIRMACION,
		if(TIP_KILOS_NETOS = 0,0,RangeMax((date(today()))-floor(date(date(PFAC_FECHA_HORA_CONFIRMACION))), 0))
		,
		if(TIP_KILOS_NETOS = 0,0,RangeMax((date(today()))-floor(date(date(PFAC_FECHA_MODIFICACION))), 0))
	)
)
```


---

## 17. Calidad de Servicio - Pendiente Certificar

- **ID:** SH19  
- **Visibilidad de la hoja:** siempre visible
- **Clasificación:** Calidad de servicio (KPIs)
- **Triggers de hoja:** ninguno

**Propósito.** **Calidad de servicio de certificación**: Tn pendientes de certificar por rango de antigüedad, cliente, pendiente SI/NO (con promedio, mínimo y máximo de días), analizados, facturados, no facturados por motivo; y análisis por planta de tickets con *Calidad = NO* y *Facturado = NO* (kilos y antigüedad por rango).

**Filtros disponibles**

- **CS13**: cuadro de *Selecciones actuales* (muestra los filtros aplicados).
- **MB13** (multibox): Estado → `ESTADO_FINAL`; Especie → `CNV_ESPECIE`; Cosecha → `CNV_COSECHA`; Tipo Confirm. → `CNV_TIPO_CONFIRMACION`; Conf. de Ventas → `CNV_CONFIRMACION`; Ticket → `LINK_TICKET`; Cod. Productor → `CNV_PRODUCTOR`; Productor → `NOMBRE_PRODUCTOR`; RC → `RESP_COMERCIAL`; Resp. Comercial → `NOMB_RESP_COMERCIAL`

**Botones y acciones**

- Ninguno.

**Textos**

- **TX2374**: “Calidad de Servicio - Pendiente Certificar”

<details><summary>Disposición en pantalla (orden de lectura; x,y = px desde arriba-izquierda; w×h)</summary>

TX2374 (491,59 1431×75), CS13 (31,206 888×325), CH78 (953,206 4244×363), CH79 (1656,206 4244×284), CH77 (2666,206 950×709), MB13 (31,578 888×481), CH82 (947,622 4244×366), CH76 (2072,622 4244×238), CH80 (2756,622 4244×238), CH83 (978,941 1694×1422), CH84 (2469,941 1694×1422), CH85 (978,1672 1694×1422), CH86 (2469,1672 1972×1422)

</details>

### Objetos de datos

#### CH78 — Tabla pivote: “Pendiente de Certificar”

- Totales pivote: abajo

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Rango Ant. | (ver D1) | orden: texto asc |

*D1* (CH78):
```qlik
=if(isnull(PCERT_TIP_FECHA),'0-1',
If(-(PCERT_TIP_FECHA - today())<30,'0-1',
IF(-(PCERT_TIP_FECHA - today())>=30 and -(PCERT_TIP_FECHA - today()) < 60,'1-2',
IF(-(PCERT_TIP_FECHA - today())>=60 and -(PCERT_TIP_FECHA - today()) < 90,'2-3','Más de 3')))
)
```

**Expresiones / medidas**

**E1 · Tn** — número `#.##0`

`sum(if(ESTADO_FINAL='Pendiente de Aplicar',TIP_KILOS_NETOS/1000,PCERT_APE_KILOS_NETOS/1000))`


**E2 · Tn** — **DESHABILITADA**

`SUM( PCERT_APE_KILOS_NETOS/1000)`


#### CH79 — Tabla pivote: “Pendiente de Certificar”

- Totales pivote: abajo

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Clientes | `=IF(PCERT_PRODUCTOR=100000,'Prod.Propia','Productores')` | orden: texto asc |

**Expresiones / medidas**

**E1 · Tn** — número `#.##0`

Fórmula idéntica a CH78·E1.


**E2 · Tn** — **DESHABILITADA**

`sum( PCERT_APE_KILOS_NETOS/1000)`


#### CH77 — Tabla pivote: “Pendiente de Certificar”

- Totales pivote: abajo

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | TK NO Facturados | (ver D1) | orden: texto asc |

*D1* (CH77):
```qlik
=if(ESTADO_FINAL='Pendiente de Aplicar', ESTADO_FINAL, IF(PC_FACTURADO = 'NO',if(trim(PC_MOTIVO)='-' and (PCERT_CALIDAD = 'NO' or PCERT_IPL_FACTOR = 0),'Factor=0 o Calidad=NO',PC_MOTIVO),null()))
```

**Expresiones / medidas**

**E1 · Tn** — número `#.##0`

Fórmula idéntica a CH61·E1.


#### CH82 — Tabla pivote: “Pendiente de Certificar”

- Totales pivote: abajo

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | TK P Certificar | `=If(PC_PEND_CERTIFICAR='SI', 'SI', 'NO')` | orden: texto asc |

**Expresiones / medidas**

**E1 · Tn** — número `#.##0`

Fórmula idéntica a CH78·E1.


**E2 · Tn** — **DESHABILITADA**

`sum( PCERT_APE_KILOS_NETOS/1000)`


**E3 · Promedio Dias** — número `#.##0`

`avg(today()-DATE(PCERT_TIP_FECHA,'DD/MM/YYYY'))`


**E4 · Min Ant**

`min(today()-DATE(PCERT_TIP_FECHA,'DD/MM/YYYY'))`


**E5 · Max Ant**

`max(today()-DATE(PCERT_TIP_FECHA,'DD/MM/YYYY'))`


#### CH76 — Tabla pivote: “Pendiente de Certificar”

- Totales pivote: abajo

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | TK Analizados | `=IF(IF(PCERT_IPL_FACTOR=0, 'NO','SI')='NO','NO','SI')` | orden: texto asc |

**Expresiones / medidas**

**E1 · Tn** — número `#.##0`

Fórmula idéntica a CH78·E1.


**E2 · Tn** — número `#.##0`; **DESHABILITADA**

`sum( PCERT_APE_KILOS_NETOS/1000)`


#### CH80 — Tabla pivote: “Pendiente de Certificar”

- Totales pivote: abajo

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | TK Facturados | `=If(PC_FACTURADO='SI', 'SI', 'NO')` | orden: texto asc |

**Expresiones / medidas**

**E1 · Tn** — número `#.##0`

Fórmula idéntica a CH78·E1.


**E2 · Tn** — número `#.##0`; **DESHABILITADA**

`sum( PCERT_APE_KILOS_NETOS/1000)`


#### CH83 — Tabla simple: “Calidad - NO”

- Suprime valores cero
- Totales en primera fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Calidad | `=if(PCERT_CALIDAD='NO',PCERT_CALIDAD)` |  |
| D2 | Desc Planta | `PCERT_PLA_DESCRIPCION` |  |

**Expresiones / medidas**

**E1 · Kilos Netos Original** — número `#.##0`; **DESHABILITADA**

`=sum(if(ESTADO_FINAL='Pendiente de Aplicar',TIP_KILOS_NETOS,PCERT_APE_KILOS_NETOS))`


**E2 · Min Ant**

`min(today()-DATE(PCERT_TIP_FECHA,'DD/MM/YYYY'))`


**E3 · Max Ant**

`max(today()-DATE(PCERT_TIP_FECHA,'DD/MM/YYYY'))`


**E4 · Kilos Netos** — número `#.##0`; total = suma de filas

`=sum(PCERT_KILOS_TICKET)`


#### CH84 — Tabla simple: “Facturado - NO”

- Suprime valores cero
- Totales en primera fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Calidad | `=if(PC_FACTURADO='NO',PC_FACTURADO)` |  |
| D2 | Desc Planta | idéntica a CH77·D1 |  |

**Expresiones / medidas**

**E1 · Kilos Netos Original** — número `#.##0`; **DESHABILITADA**

`=sum(if(ESTADO_FINAL='Pendiente de Aplicar',TIP_KILOS_NETOS,PCERT_APE_KILOS_NETOS))`


**E2 · Min Ant**

`min(today()-DATE(PCERT_TIP_FECHA,'DD/MM/YYYY'))`


**E3 · Max Ant**

`max(today()-DATE(PCERT_TIP_FECHA,'DD/MM/YYYY'))`


**E4 · Kilos Netos** — número `#.##0`; total = suma de filas

`=sum(PCERT_KILOS_TICKET)`


#### CH85 — Tabla pivote: “Calidad - NO”

- Suprime valores cero
- Totales pivote: abajo

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Desc Planta | `PCERT_PLA_DESCRIPCION` |  |
| D2 | Rango | (ver D2) |  |

*D2* (CH85):
```qlik
=If(-(PCERT_TIP_FECHA - today())<30,'0-1',
IF(-(PCERT_TIP_FECHA - today())>=30 and -(PCERT_TIP_FECHA - today()) < 60,'1-2',
IF(-(PCERT_TIP_FECHA - today())>=60 and -(PCERT_TIP_FECHA - today()) < 90,'2-3','Más de 3')))
```

**Expresiones / medidas**

**E1 · Kilos Netos** — número `#.##0`; total = suma de filas

`=sum({<PCERT_CALIDAD={'NO'}>}PCERT_KILOS_TICKET)`


#### CH86 — Tabla pivote: “Facturado - NO”

- Suprime valores cero
- Totales pivote: abajo

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Desc Planta | idéntica a CH77·D1 |  |
| D2 | Rango | idéntica a CH85·D2 |  |

**Expresiones / medidas**

**E1 · Kilos Netos** — número `#.##0`; total = suma de filas

`=sum({<PC_FACTURADO={'NO'}>}PCERT_KILOS_TICKET)`


---

## 18. Calidad de Servicio - Pendiente de Liquidar

- **ID:** SH17  
- **Visibilidad de la hoja:** siempre visible
- **Clasificación:** Calidad de servicio (KPIs)
- **Triggers de hoja:** ninguno

**Propósito.** **Calidad de servicio de liquidación**: CH87 kilos pendientes de liquidar por LIQUIDAR SI/NO; CH91 lo abre por estado (Vencida / A Vencer según plazo de liquidación) y por observación, con kilos disponibles para liquidar y plazo promedio de vencido. El botón *Mostrar/Ocultar Detalle* muestra CH98, réplica del análisis de gestión de *Pendientes de Liquidar*.

**Filtros disponibles**

- **CS11**: cuadro de *Selecciones actuales* (muestra los filtros aplicados).
- **MB11** (multibox): Estado → `ESTADO_FINAL`; Especie → `CNV_ESPECIE`; Cosecha → `CNV_COSECHA`; Tipo Confirm. → `CNV_TIPO_CONFIRMACION`; Conf. de Ventas → `CNV_CONFIRMACION`; Ticket → `LINK_TICKET`; Cod. Productor → `CNV_PRODUCTOR`; Productor → `NOMBRE_PRODUCTOR`; RC → `RESP_COMERCIAL`; Resp. Comercial → `NOMB_RESP_COMERCIAL`

**Botones y acciones**

- **BU02** botón con texto `=if(vMostrarDetalleLiqPyF=0, 'Mostrar Detalle', 'Ocultar Detalle')`: asigna variable `vMostrarDetalleLiqPyF` = `=if(vMostrarDetalleLiqPyF=0,1,0)`

**Textos**

- **TX2372**: “Calidad de Servicio - Pendiente de Liquidar”
- **TX2371**: `=' Ultima Recarga = ' & ReloadTime( )`

<details><summary>Disposición en pantalla (orden de lectura; x,y = px desde arriba-izquierda; w×h)</summary>

TX2372 (491,59 1481×75), TX2371 (3144,6 1069×91), CS11 (34,209 819×325), CH87 (1047,256 1059×931), CH91 (1897,256 1884×631), BU02 (3744,241 519×219), MB11 (47,578 800×481), CH98 (1047,816 3788×1684), TB26_095123455 (922,1463 1500×900)

</details>

**Notas de migración.** CH87/CH91 dependen de `$(vLiquidar)` y `$(vKgDispLiquidar)` (definición no incluida en el PRJ). TB26_095123455 es un volcado de LIQ_PARCIALES_FINALES (depuración).

### Objetos de datos

#### CH87 — Tabla simple: “Análisis de Gestión”

- Totales en primera fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | LIQUIDAR | `=$(vLiquidar)` |  |

**Expresiones / medidas**

**E1 · Kilos Pend. Liquidar** — número `#.##0`

Fórmula idéntica a CH101·E1.


#### CH91 — Tabla simple: “Análisis de Gestión”

- Totales en primera fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | LIQUIDAR | `=$(vLiquidar)` | orden: texto desc |
| D2 | Estado | (ver D2) | orden: texto desc |
| D3 | Observacion | (ver D3) |  |

*D2* (CH91):
```qlik
=aggr(
	if(
		IF($(vLiquidar) = 'NO',
			null(),
			IF(match(CNV_TIPO_CONFIRMACION,'AF','FF','AI','AB')
				,DATE(lastworkdate(IF(CNV_MONEDA = 'P', FECHA_VTA_FIJACION,FECHA_FIJACION),4),'DD/MM/YYYY')
				,DATE(lastworkdate(
					IF(CNV_MONEDA = 'P',
						IF(aggr(max(APE_FECHA),CNV_CONFIRMACION) > FECHA_VTA_FIJACION AND  IF(CNV_KILOS - SUM( alt(KILOS_NETOS,0))<=0,'SI','NO') = 'SI' or isnull(FECHA_VTA_FIJACION),
							aggr(max(APE_FECHA),CNV_CONFIRMACION)
							,FECHA_VTA_FIJACION
						)
						,IF(aggr(max(APE_FECHA),CNV_CONFIRMACION) > FECHA_FIJACION AND  IF(CNV_KILOS - SUM( alt(KILOS_NETOS,0))<=0,'SI','NO') = 'SI' or isnull(FECHA_FIJACION),
							aggr(max(APE_FECHA),CNV_CONFIRMACION)
							,FECHA_FIJACION
						)
					)
					,4)
				)
			)
		)<today()
		,'Vencida'
		,'A Vencer'
	)
	,FECHA_PAGO, Confirmacion, LINK_PRODUCTOR, RESP_COMERCIAL, CNV_ESPECIE, CNV_COSECHA, CNV_TIPO_CONFIRMACION, CNV_MONEDA, ORDEN, Observaciones
)
```

*D3* (CH91):
```qlik
=if(isnull(aggr( Observaciones,FECHA_PAGO, Confirmacion, LINK_PRODUCTOR, RESP_COMERCIAL, CNV_ESPECIE, CNV_COSECHA, CNV_TIPO_CONFIRMACION, CNV_MONEDA, ORDEN))
	or aggr(Observaciones,FECHA_PAGO, Confirmacion, LINK_PRODUCTOR, RESP_COMERCIAL, CNV_ESPECIE, CNV_COSECHA, CNV_TIPO_CONFIRMACION, CNV_MONEDA, ORDEN)=''
	, 'Sin Observacion'
	, 'Con Observacion'

)
```

**Expresiones / medidas**

**E1 · Kilos Pend. Liquidar** — número `#.##0`

Fórmula idéntica a CH101·E1.


**E2 · Kilos Disponibles Liquidar** — número `#.##0`

```qlik
sum(
	aggr( $(vKgDispLiquidar)
		,FECHA_PAGO, Confirmacion, LINK_PRODUCTOR, RESP_COMERCIAL, CNV_ESPECIE, CNV_COSECHA, CNV_TIPO_CONFIRMACION, CNV_MONEDA, ORDEN, Observaciones
	)
)
```


**E3 · Plazo Promedio de Vencido** — número `#.##0`

```qlik
avg(
	today()-aggr(
		IF($(vLiquidar) = 'NO',
			null(),
			IF(match(CNV_TIPO_CONFIRMACION,'AF','FF','AI','AB', 'AQ')
				,DATE(lastworkdate(IF(CNV_MONEDA = 'P', FECHA_VTA_FIJACION,FECHA_FIJACION),4),'DD/MM/YYYY')
				,DATE(lastworkdate(
					IF(CNV_MONEDA = 'P',
						IF(aggr(max(APE_FECHA),CNV_CONFIRMACION) > FECHA_VTA_FIJACION AND  IF(CNV_KILOS - SUM( alt(KILOS_NETOS,0))<=0,'SI','NO') = 'SI' or isnull(FECHA_VTA_FIJACION),
							aggr(max(APE_FECHA),CNV_CONFIRMACION)
							,FECHA_VTA_FIJACION
						)
						,IF(aggr(max(APE_FECHA),CNV_CONFIRMACION) > FECHA_FIJACION AND  IF(CNV_KILOS - SUM( alt(KILOS_NETOS,0))<=0,'SI','NO') = 'SI' or isnull(FECHA_FIJACION),
							aggr(max(APE_FECHA),CNV_CONFIRMACION)
							,FECHA_FIJACION
						)
					)
					,4)
				)
			)
		)
		,FECHA_PAGO, Confirmacion, LINK_PRODUCTOR, RESP_COMERCIAL, CNV_ESPECIE, CNV_COSECHA, CNV_TIPO_CONFIRMACION, CNV_MONEDA, ORDEN, Observaciones
	)
)
```


#### CH98 — Tabla simple: “Análisis de Gestión - Detalle”

- **Visible si:** `vMostrarDetalleLiqPyF=1`
- Totales en primera fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Fecha Pago | `=DATE(FECHA_PAGO,'DD/MM/YYYY')` | orden: numérico desc |
| D2 | Confirmacion | `=if(ESTADO_PENDIENTE_LIQUIDACION='Liquidado' or isnull(ESTADO_PENDIENTE_LIQUIDACION),null(),CNV_CONFIRMACION)` | orden: numérico asc |
| D3 | Cod | `LINK_PRODUCTOR` |  |
| D4 | Productor | `NOMBRE_PRODUCTOR` |  |
| D5 | RC | `RESP_COMERCIAL` |  |
| D6 | Resp. Comercial | `NOMB_RESP_COMERCIAL` |  |
| D7 | Especie | `CNV_ESPECIE` |  |
| D8 | Cosecha | `CNV_COSECHA` |  |
| D9 | Tipo | `CNV_TIPO_CONFIRMACION` |  |
| D10 | Moneda | `CNV_MONEDA` |  |
| D11 | Orden | `ORDEN` | orden: numérico asc |
| D12 | Observaciones | `=if(isnull(Observaciones),'',Observaciones)` |  |

**Expresiones / medidas**

**E1 · Plazo para Liquidar** — fecha `DD/MM/YYYY`

```qlik
IF([LIQUIDAR] = 'NO',
	null(),
	IF(match(CNV_TIPO_CONFIRMACION,'AF','FF','AI','AB', 'AQ')
		,DATE(lastworkdate(IF(CNV_MONEDA = 'P', FECHA_VTA_FIJACION,FECHA_FIJACION),4),'DD/MM/YYYY')
		,DATE(lastworkdate(
			IF(CNV_MONEDA = 'P',
				IF(aggr(max(APE_FECHA),CNV_CONFIRMACION) > FECHA_VTA_FIJACION AND [Entregado] = 'SI' or isnull(FECHA_VTA_FIJACION),
					aggr(max(APE_FECHA),CNV_CONFIRMACION)
					,FECHA_VTA_FIJACION
				)
				,IF(aggr(max(APE_FECHA),CNV_CONFIRMACION) > FECHA_FIJACION AND [Entregado] = 'SI' or isnull(FECHA_FIJACION),
					aggr(max(APE_FECHA),CNV_CONFIRMACION)
					,FECHA_FIJACION
				)
			)
			,4)
		)
	)
)
```


**E2 · Alerta Liq. prox. a Vencer**

Fórmula idéntica a CH92·E2.


**E3 · Excluye**

`if(sum(if(TIP_EXCLUYE_COBRO_GASTOS='Sí',0,1))> 0,'No','Sí')`


**E4 · LIQUIDAR**

```qlik
=IF([Kilos Pesificado Pend Liquidar] <> 0
	AND [Kilos Pesificado Pend Liquidar] <= [Kilos Entregados]
	AND [Kilos Pesificado Pend Liquidar] <= [Kilos Facturados]
	AND CNV_MONEDA = 1
	AND (NOT isnull(FECHA_PAGO) or (not FECHA_PAGO = 0))
	,'SI'
	,IF (NVL_TIPO_CONTRATO ='NO','NO',
		IF([Pesificado] = 'NO' AND CNV_MONEDA = 1 AND [Facturado]='SI' AND [Entregado]='SI' AND CNV_TIPO_CONFIRMACION='VM',
			'SI'
			,IF([Pesificado] = 'NO','NO',
				IF([Facturado]='NO','NO',
					IF([Kilos Fijados]=0,'NO',
						IF([Kilos Fijados]<[Kilos Entregados],'SI',
							IF([Kilos Fijados]=[Kilos Entregados],'SI',
								IF([Ajustar Kilos]='Ajustar kilos'
									,'SI'
									,'NO'
								))))))
		)
	)
)
```

- Alertas visuales (visual cues): valor > 0: texto rgb(0,127,0) fondo rgb(203,230,183); normal: fondo rgb(203,230,183); texto: fondo rgb(203,230,183)

**E5 · Ajustar Kilos**

Fórmula idéntica a CH92·E6.


**E6 · Kilos Ctto.** — número `#.##0`

`CNV_KILOS`


**E7 · Kilos Disponibles para liquidar** — número `#.##0`

Fórmula idéntica a CH92·E8.


**E8 · Kilos Liquidados** — número `#.##0`

`sum(distinct alt(KILOS_LIQUIDADOS,0))`


**E9 · Kilos Pend. Liquidar** — número `#.##0`

`KILOS_PENDIENTES_LIQUIDAR`


**E10 · Kilos Entregados** — número `#.##0`

`SUM( alt(KILOS_NETOS,0))`


**E11 · Kilos Pend. Entrega** — número `#.##0`

`CNV_KILOS - SUM( alt(KILOS_NETOS,0))`


**E12 · Kilos Fijados** — número `#.##0`

`KILOS_FIJADOS`


**E13 · Kilos Pend. Fijar Precio** — número `#.##0`

`KILOS_PEND_FIJAR_PRECIO`


**E14 · Kilos Pesificados** — número `#.##0`

`KILOS_FIJADOS_PESOS`


**E15 · Kilos Pesificado Pend Liquidar** — número `#.##0`

```qlik
[Kilos Pesificados]-
if(isnull([Kilos Liquidados]),0,[Kilos Liquidados])
```


**E16 · Kilos Facturados** — número `#.##0`

`sum( if(ESTADO_FINAL = 'Facturado',KILOS_NETOS,0))`


**E17 · Kilos Pend. de Confirmación** — número `#.##0`

`sum(if(ESTADO_FINAL='Pendiente de Confirmar',SC_KILOS_NETOS,0))`


**E18 · Kilos Pend. de Condición** — número `#.##0`

`sum(if(ESTADO_FINAL='Pendiente de Condición',SC_KILOS_NETOS,0))`


**E19 · Kilos Confirmados** — número `#.##0`

`sum(if(ESTADO_FINAL='Confirmada',KILOS_NETOS,0))`


**E20 · Pesificado**

```qlik
=if(CNV_MONEDA = 1 ,
IF(ISNULL(FECHA_FIJACION),'NO','SI'),'SI')
```


**E21 · Entregado**

`= IF([Kilos Pend. Entrega]<=0,'SI','NO')`


**E22 · Facturado**

Fórmula idéntica a CH92·E23.


**E23 · Fecha Fijación TC**

`=IF(ISNULL(FECHA_FIJACION),'',date(FECHA_FIJACION,'DD/MM/YYYY'))`


**E24 · Fecha Fijación**

`=date(FECHA_VTA_FIJACION,'DD/MM/YYYY')`


**E25 · Ult Fecha Entrega**

`=DATE(aggr(max(APE_FECHA),CNV_CONFIRMACION),'DD/MM/YYYY')`


#### TB26_095123455 — Table box (17 columnas)

Volcado de depuración (no migrar); columnas omitidas.

---

## 19. Calidad de Servicio - Pendiente de Final

- **ID:** SH20  
- **Visibilidad de la hoja:** siempre visible
- **Clasificación:** Calidad de servicio (KPIs)
- **Triggers de hoja:** ninguno

**Propósito.** **Calidad de servicio de liquidaciones finales pendientes**: kilos pendientes de liquidación final por estado (Vencido > 30 días desde la liquidación parcial / A Vencer), por especie, con demora y antigüedad promedio, y una pivote de kilos por antigüedad (> 30 días) y especie. El botón *Mostrar/Ocultar Detalle* despliega CH90 (detalle por liquidación).

**Filtros disponibles**

- **CS14**: cuadro de *Selecciones actuales* (muestra los filtros aplicados).
- **MB14** (multibox): Estado → `ESTADO_FINAL`; Especie → `CNV_ESPECIE`; Cosecha → `CNV_COSECHA`; Sucursal → `CNV_SUCURSAL`; Conf. Ventas → `CNV_NUMERO`; Ticket → `LINK_TICKET`; Cod. Productor → `CNV_PRODUCTOR`

**Botones y acciones**

- **BU01** botón con texto `=if(vMostrarDetalleLiqPyF=0, 'Mostrar Detalle', 'Ocultar Detalle')`: asigna variable `vMostrarDetalleLiqPyF` = `=if(vMostrarDetalleLiqPyF=0,1,0)`

**Textos**

- **TX2376**: “Calidad de Servicio - Pendiente de Final”

<details><summary>Disposición en pantalla (orden de lectura; x,y = px desde arriba-izquierda; w×h)</summary>

TX2376 (491,59 1481×75), CS14 (31,209 1050×325), MB14 (1116,206 994×334), CH88 (2147,216 1572×506), BU01 (3747,241 519×219), CH94 (1116,597 5238×588), CH95 (2356,613 5238×991), CH93 (1116,950 5238×1272), CH90 (191,1388 5238×1066)

</details>

### Objetos de datos

#### CH88 — Tabla simple: “Detalle Liquidaciones Parciales y Finales”

- Suprime valores cero
- Totales en última fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Estado | `=IF( ( ( TODAY() - LPF_HBC_FECHA ) - 30 ) > 0, 'Vencido', 'A Vencer' )` | orden: numérico asc |
| D2 | Observacion | (ver D2) |  |

*D2* (CH88):
```qlik
=IF( ISNULL( AGGR( LPF_OBSERVACIONES, LPF_HBC_FECHA, RESP_COMERCIAL, LPF_HBC_PRODUCTOR, LPF_HBC_ESPECIE, LPF_HBC_COSECHA, LPF_CNV_TIPO_CONFIRMACION, LPF_CONFIRMACION, LPF_PARCIAL, LPF_OBSERVACIONES ) )
	 OR
	 AGGR( LPF_OBSERVACIONES, LPF_HBC_FECHA, RESP_COMERCIAL, LPF_HBC_PRODUCTOR, LPF_HBC_ESPECIE, LPF_HBC_COSECHA, LPF_CNV_TIPO_CONFIRMACION, LPF_CONFIRMACION, LPF_PARCIAL, LPF_OBSERVACIONES ) = '',
	 'Sin Observacion',
	 'Con Observacion'
)
```

**Expresiones / medidas**

**E1 · Kilos Pend Liq Final** — número `#.##0`; total = suma de filas

```qlik
=SUM(
	{<LPF_HBC_PESO_NETO = {'>=0'}>}
	AGGR(
		LPF_HBC_PESO_NETO,
		LPF_HBC_FECHA, RESP_COMERCIAL, LPF_HBC_PRODUCTOR, LPF_HBC_ESPECIE, LPF_HBC_COSECHA, LPF_CNV_TIPO_CONFIRMACION, LPF_CONFIRMACION,LPF_PARCIAL, LPF_OBSERVACIONES )
)
```


**E2 · Demora Prom.** — número `#.##0`

```qlik
AVG( AGGR( IF( NOt ISNULL( LPF_CNV_TIPO_CONFIRMACION ) AND NOT ISNULL( LPF_CONFIRMACION ), TODAY() - LPF_HBC_FECHA - 30 ), LPF_HBC_FECHA, RESP_COMERCIAL, LPF_HBC_PRODUCTOR, LPF_HBC_ESPECIE, LPF_HBC_COSECHA, LPF_CNV_TIPO_CONFIRMACION, LPF_CONFIRMACION, LPF_PARCIAL, LPF_OBSERVACIONES ) )
```


**E3 · Antigüedad Prom.** — número `#.##0`

```qlik
AVG(
	AGGR(
		IF( NOT ISNULL( LPF_CNV_TIPO_CONFIRMACION ) AND NOT ISNULL( LPF_CONFIRMACION ),
			TODAY() - LPF_HBC_FECHA
		),
		LPF_HBC_FECHA, RESP_COMERCIAL, LPF_HBC_PRODUCTOR, LPF_HBC_ESPECIE, LPF_HBC_COSECHA, LPF_CNV_TIPO_CONFIRMACION, LPF_CONFIRMACION, LPF_PARCIAL, LPF_OBSERVACIONES
	)
)
```


#### CH94 — Tabla simple: “Detalle Liquidaciones Parciales y Finales”

- Suprime valores cero
- Totales en última fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Especie | `LPF_HBC_ESPECIE` | orden: texto asc |

**Expresiones / medidas**

**E1 · Kilos Pend Liq Final** — número `#.##0`; total = suma de filas

```qlik
SUM(
	AGGR(
		IF( (  ( TODAY() - LPF_HBC_FECHA ) - 30 ) > 0,
			LPF_HBC_PESO_NETO
		)
		,LPF_HBC_FECHA,RESP_COMERCIAL,LPF_HBC_PRODUCTOR,LPF_HBC_ESPECIE,LPF_HBC_COSECHA,LPF_CNV_TIPO_CONFIRMACION,LPF_CONFIRMACION,LPF_PARCIAL,LPF_OBSERVACIONES
	)
)
```


#### CH95 — Tabla pivote: “Kilos Pendientes Liquidar Final”

- Suprime valores cero
- Totales pivote: abajo

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Antigüedad | `=if(today()-LPF_HBC_FECHA>30,today()-LPF_HBC_FECHA)` | orden: texto asc |
| D2 | Especie | `LPF_HBC_ESPECIE` | orden: texto asc |

**Expresiones / medidas**

**E1 · Kilos Pend Liq Final** — número `#.##0`; total = suma de filas

```qlik
sum(
	aggr(
		if(((today()-LPF_HBC_FECHA)-30)>0,
		LPF_HBC_PESO_NETO)
		,LPF_HBC_FECHA,RESP_COMERCIAL,LPF_HBC_PRODUCTOR,LPF_HBC_ESPECIE,LPF_HBC_COSECHA,LPF_CNV_TIPO_CONFIRMACION,LPF_CONFIRMACION,LPF_PARCIAL,LPF_OBSERVACIONES
	)
)
```


#### CH93 — Tabla simple: “Detalle Liquidaciones Parciales y Finales”

- Suprime valores cero
- Totales en última fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Especie | `LPF_HBC_ESPECIE` | orden: texto asc |
| D2 | CONF NULL | `=if(not isnull(LPF_CNV_TIPO_CONFIRMACION),'SI')` |  |

**Expresiones / medidas**

**E1 · Kilos Pend Liq Final** — número `#.##0`; total = suma de filas

Fórmula idéntica a CH95·E1.


**E2 · Antigüedad** — número `#.##0`

```qlik
avg(
		aggr(
			if((today()-LPF_HBC_FECHA-30)>0
				,today()-LPF_HBC_FECHA
			)
			,LPF_HBC_FECHA,RESP_COMERCIAL,LPF_HBC_PRODUCTOR,LPF_HBC_ESPECIE,LPF_HBC_COSECHA,LPF_CNV_TIPO_CONFIRMACION,LPF_CONFIRMACION,LPF_PARCIAL,LPF_OBSERVACIONES
		)

)
//=if(((today()-LPF_HBC_FECHA)-30)>0, 'Vencido', 'A Vencer')
```


**E3 · Demora** — número `#.##0`

```qlik
avg(
	aggr(
		if((today()-LPF_HBC_FECHA-30)>0
			,today()-LPF_HBC_FECHA-30
		)
		,LPF_HBC_FECHA,RESP_COMERCIAL,LPF_HBC_PRODUCTOR,LPF_HBC_ESPECIE,LPF_HBC_COSECHA,LPF_CNV_TIPO_CONFIRMACION,LPF_CONFIRMACION,LPF_PARCIAL,LPF_OBSERVACIONES
	)
)



//=if(((today()-LPF_HBC_FECHA)-30)>0, 'Vencido', 'A Vencer')
```


#### CH90 — Tabla simple: “Detalle Liquidaciones Parciales y Finales”

- **Visible si:** `vMostrarDetalleLiqPyF=1`
- Suprime valores cero
- Totales en primera fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Fecha | `=DATE( LPF_HBC_FECHA, 'DD/MM/YYYY' )` |  |
| D2 | Resp. Comercial | `NOMB_RESP_COMERCIAL` |  |
| D3 | Cod. | `LPF_HBC_PRODUCTOR` |  |
| D4 | Productor | `NOMBRE_PRODUCTOR` |  |
| D5 | Especie | `LPF_HBC_ESPECIE` |  |
| D6 | Cosecha | `LPF_HBC_COSECHA` |  |
| D7 | TC | `LPF_CNV_TIPO_CONFIRMACION` |  |
| D8 | Confirmacion | (ver D8) | orden: numérico asc |
| D9 | Parcial | `LPF_PARCIAL` |  |
| D10 | Observaciones | `LPF_OBSERVACIONES` |  |

*D8* (CH90):
```qlik
=IF(
	SUBSTRINGCOUNT( LPF_PENDIENTE_CERTIFICAR, vParaCertificar) > 0 OR vParaCertificar = 'Todos',
	LPF_CONFIRMACION,
	NULL()
)
```

**Expresiones / medidas**

**E1 · Antigüedad** — entero `#.##0`

```qlik
=SUM(
	DISTINCT TODAY() - FLOOR( DATE( LPF_HBC_FECHA ) )
)
```


**E2 · Demora** — entero `#.##0`

`[Antigüedad] - 30`


**E3 · Estado**

```qlik
=IF(
	[Demora] > 0,
	'Vencido',
	'A Vencer'
)
```


**E4 · Kilos Pend Liq Final** — número `#.##0`; total = suma de filas

`LPF_HBC_PESO_NETO`


**E5 · Kilos Pendientes** — número `#.##0`

`LPF_KILOS_PENDIENTES`


**E6 · Importe Bruto** — número `#.##0`; total = suma de filas

`LPF_HBC_IMPORTE_BRUTO`


**E7 · %** — número `#.##0,00` (2 dec)

`LPF_PORCENTAJE`


**E8 · Importe** — número `#.##0`; total = suma de filas

`( [Importe Bruto] / ( [%] / 100 ) ) - [Importe Bruto]`


---

## 20. Plazo para liquidar

- **ID:** SH21  
- **Visibilidad de la hoja:** condicional `1=0` → **nunca visible** para el usuario
- **Clasificación:** Oculta (análisis técnico)
- **Triggers de hoja:** ninguno

**Propósito.** Hoja **oculta** (`1=0`) usada para analizar/validar el cálculo del *Plazo para liquidar* según la condición de compra: CH100 replica el análisis de gestión agregando condición de compra, plazo original, máxima fecha, etc.; CH102 calcula días de plazo por descripción de condición; listboxes para tipo de confirmación y condición de compra.

**Filtros disponibles**

- **LB03** (listbox “CNV_TIPO_CONFIRMACION”): `CNV_TIPO_CONFIRMACION`
- **LB04** (listbox “CNV_CONDICION_COMPRA”): `CNV_CONDICION_COMPRA`
- **LB05** (listbox “CNV_COND_COMPRA_DESC”): `CNV_COND_COMPRA_DESC`
- **CS15**: cuadro de *Selecciones actuales* (muestra los filtros aplicados).

**Botones y acciones**

- Ninguno.

<details><summary>Disposición en pantalla (orden de lectura; x,y = px desde arriba-izquierda; w×h)</summary>

CH100 (88,156 4766×2484), LB03 (4866,166 450×900), LB04 (4878,656 756×900), CH102 (5344,1591 1400×1028), LB05 (4944,1650 450×900), CS15 (234,1684 1050×450)

</details>

**Notas de migración.** No se ve en producción; útil como referencia de la regla de plazos (`CNV_COND_COMPRA_DESC`, `CNV_CONDICION_COMPRA`).

### Objetos de datos

#### CH100 — Tabla simple: “Análisis de Gestión”

- Totales en primera fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | *(CNV_CONDICION_COMPRA)* | `CNV_CONDICION_COMPRA` | orden: numérico asc |
| D2 | *(CNV_COND_COMPRA_DESC)* | `CNV_COND_COMPRA_DESC` | orden: texto asc |
| D3 | Fecha Pago | `=DATE(FECHA_PAGO,'DD/MM/YYYY')` | orden: numérico desc |
| D4 | Confirmacion | idéntica a CH98·D2 | orden: numérico asc |
| D5 | Cod | `LINK_PRODUCTOR` |  |
| D6 | Productor | `NOMBRE_PRODUCTOR` |  |
| D7 | RC | `RESP_COMERCIAL` |  |
| D8 | Resp. Comercial | `NOMB_RESP_COMERCIAL` |  |
| D9 | Especie | `CNV_ESPECIE` |  |
| D10 | Cosecha | `CNV_COSECHA` |  |
| D11 | Tipo | `CNV_TIPO_CONFIRMACION` |  |
| D12 | Moneda | `CNV_MONEDA` |  |
| D13 | Orden | `ORDEN` | orden: numérico asc |
| D14 | Observaciones | `=if(isnull(Observaciones),'',Observaciones)` |  |

**Expresiones / medidas**

**E1 · Plazo para Liquidar** — fecha `DD/MM/YYYY`

```qlik
IF([LIQUIDAR] = 'NO'
	,null()
	,IF(match(CNV_TIPO_CONFIRMACION, 'VM', 'VF', 'VX')
		,if(wildmatch(CNV_COND_COMPRA_DESC,'*Cierta*')
			,DATE(FECHA_PAGO,'DD/MM/YYYY')
			,if(match(CNV_CONDICION_COMPRA,'1','2','4','7','8','9','10','13','19','20','21','22','25','26','27')
				,lastworkdate(date(RangeMax(aggr(max(APE_FECHA),CNV_CONFIRMACION),alt(FECHA_FIJACION,''),FECHA_VTA_FIJACION),'DD/MM/YYYY'),8)-1
				,if(left(CNV_COND_COMPRA_DESC,1)='5'
					,lastworkdate(date(RangeMax(aggr(max(APE_FECHA),CNV_CONFIRMACION),alt(FECHA_FIJACION,''),FECHA_VTA_FIJACION),'DD/MM/YYYY'),5)-1
					,date(RangeMax(aggr(max(APE_FECHA),CNV_CONFIRMACION),alt(FECHA_FIJACION,''),FECHA_VTA_FIJACION),'DD/MM/YYYY')+
						if(wildmatch(CNV_COND_COMPRA_DESC,'*corrido')
							,num(left(CNV_COND_COMPRA_DESC,2))-2
							,if(CNV_CONDICION_COMPRA=5
								,28
								,if(CNV_CONDICION_COMPRA=6
									,58
								)
							)
						)
					)
			)
		)
		,IF(match(CNV_TIPO_CONFIRMACION, 'AF','AI','FF','AB','VD')
			,if(wildmatch(CNV_COND_COMPRA_DESC,'*Cierta*')
				,DATE(FECHA_PAGO,'DD/MM/YYYY')
				,if(match(CNV_CONDICION_COMPRA,'1','2','4','7','8','9','10','13','19','20','21','22','25','26','27')
					,lastworkdate(date(RangeMax(aggr(max(APE_FECHA),CNV_CONFIRMACION),alt(FECHA_FIJACION,''),FECHA_VTA_FIJACION),'DD/MM/YYYY'),8)-1
					,if(left(CNV_COND_COMPRA_DESC,1)='5'
						,lastworkdate(date(RangeMax(aggr(max(APE_FECHA),CNV_CONFIRMACION),alt(FECHA_FIJACION,''),FECHA_VTA_FIJACION),'DD/MM/YYYY'),5)-1
						,date(RangeMax(aggr(max(APE_FECHA),CNV_CONFIRMACION),alt(FECHA_FIJACION,''),FECHA_VTA_FIJACION),'DD/MM/YYYY')+
							if(wildmatch(CNV_COND_COMPRA_DESC,'*corrido')
								,num(left(CNV_COND_COMPRA_DESC,2))-2
								,if(CNV_CONDICION_COMPRA=5
									,28
									,if(CNV_CONDICION_COMPRA=6
										,58
									)
								)
							)
						)
				)
			)
		)
	)
)
```


**E2 · Plazo para Liquidar Original** — fecha `DD/MM/YYYY`

```qlik
IF([LIQUIDAR] = 'NO',
	null(),
	IF(match(CNV_TIPO_CONFIRMACION,'AF','FF','AI','AB')
		,DATE(lastworkdate(IF(CNV_MONEDA = 'P', FECHA_VTA_FIJACION,FECHA_FIJACION),4),'DD/MM/YYYY')
		,DATE(lastworkdate(
			IF(CNV_MONEDA = 'P',
				IF(aggr(max(APE_FECHA),CNV_CONFIRMACION) > FECHA_VTA_FIJACION AND [Entregado] = 'SI' or isnull(FECHA_VTA_FIJACION),
					aggr(max(APE_FECHA),CNV_CONFIRMACION)
					,FECHA_VTA_FIJACION
				)
				,IF(aggr(max(APE_FECHA),CNV_CONFIRMACION) > FECHA_FIJACION AND [Entregado] = 'SI' or isnull(FECHA_FIJACION),
					aggr(max(APE_FECHA),CNV_CONFIRMACION)
					,FECHA_FIJACION
				)
			)
			,4)
		)
	)
)
```


**E3 · Ult Fecha Entrega**

`=DATE(aggr(max(APE_FECHA),CNV_CONFIRMACION),'DD/MM/YYYY')`


**E4 · Fecha Fijación**

`=date(FECHA_VTA_FIJACION,'DD/MM/YYYY')`


**E5 · Fecha Fijación TC**

`=IF(ISNULL(FECHA_FIJACION),'',date(FECHA_FIJACION,'DD/MM/YYYY'))`


**E6 · Max Fecha**

```qlik
=
date(
	RangeMax(
		aggr(max(APE_FECHA),CNV_CONFIRMACION),
		alt(FECHA_FIJACION,''),
		FECHA_VTA_FIJACION/*,
		FECHA_PAGO*/
	)
	,'DD/MM/YYYY'
)
```


**E7 · LIQUIDAR**

Fórmula idéntica a CH98·E4.

- Alertas visuales (visual cues): valor > 0: texto rgb(0,127,0) fondo rgb(203,230,183); normal: fondo rgb(203,230,183); texto: fondo rgb(203,230,183)

**E8 · Alerta Liq. prox. a Vencer**

Fórmula idéntica a CH92·E2.


**E9 · Excluye**

`if(sum(if(TIP_EXCLUYE_COBRO_GASTOS='Sí',0,1))> 0,'No','Sí')`


**E10 · Ajustar Kilos**

Fórmula idéntica a CH92·E6.


**E11 · Kilos Ctto.** — número `#.##0`

`CNV_KILOS`


**E12 · Kilos Disponibles para liquidar** — número `#.##0`

Fórmula idéntica a CH92·E8.


**E13 · Kilos Liquidados** — número `#.##0`

`sum(distinct alt(KILOS_LIQUIDADOS,0))`


**E14 · Kilos Pend. Liquidar** — número `#.##0`

`KILOS_PENDIENTES_LIQUIDAR`


**E15 · Kilos Entregados** — número `#.##0`

`SUM( alt(KILOS_NETOS,0))`


**E16 · Kilos Pend. Entrega** — número `#.##0`

`CNV_KILOS - SUM( alt(KILOS_NETOS,0))`


**E17 · Kilos Fijados** — número `#.##0`

`KILOS_FIJADOS`


**E18 · Kilos Pend. Fijar Precio** — número `#.##0`

`KILOS_PEND_FIJAR_PRECIO`


**E19 · Kilos Pesificados** — número `#.##0`

`KILOS_FIJADOS_PESOS`


**E20 · Kilos Pesificado Pend Liquidar** — número `#.##0`

```qlik
[Kilos Pesificados]-
if(isnull([Kilos Liquidados]),0,[Kilos Liquidados])
```


**E21 · Kilos Facturados** — número `#.##0`

`sum( if(ESTADO_FINAL = 'Facturado',KILOS_NETOS,0))`


**E22 · Kilos Pend. de Confirmación** — número `#.##0`

`sum(if(ESTADO_FINAL='Pendiente de Confirmar',SC_KILOS_NETOS,0))`


**E23 · Kilos Pend. de Condición** — número `#.##0`

`sum(if(ESTADO_FINAL='Pendiente de Condición',SC_KILOS_NETOS,0))`


**E24 · Kilos Confirmados** — número `#.##0`

`sum(if(ESTADO_FINAL='Confirmada',KILOS_NETOS,0))`


**E25 · Pesificado**

```qlik
=if(CNV_MONEDA = 1 ,
IF(ISNULL(FECHA_FIJACION),'NO','SI'),'SI')
```


**E26 · Entregado**

`= IF([Kilos Pend. Entrega]<=0,'SI','NO')`


**E27 · Facturado**

Fórmula idéntica a CH92·E23.


#### CH102 — Tabla simple: “if(wildmatch(CNV_COND_COMPRA_DESC,'*corrido*') ,num(left(CNV_COND_COMPRA_DESC,2)…”

- Caption calculado (ver abajo)
- Suprime valores cero
- Totales en primera fila

Caption (expresión):
```qlik
if(wildmatch(CNV_COND_COMPRA_DESC,'*corrido*')
	,num(left(CNV_COND_COMPRA_DESC,2))-2
	,if(match(CNV_CONDICION_COMPRA,'1','2','4','7','8','9','10','13','14','19','20','21','22','25','26','27')
		,6 //8dias habiles -2
		,if(left(CNV_COND_COMPRA_DESC,1)='5'
			,3 //5 dias habiles -2
			,CNV_COND_COMPRA_DESC
		)
	)
)
```
**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | *(CNV_COND_COMPRA_DESC)* | `CNV_COND_COMPRA_DESC` | orden: texto asc |

**Expresiones / medidas**

**E1 · (sin etiqueta)**

```qlik
if(wildmatch(CNV_COND_COMPRA_DESC,'*corrido*')
	,num(left(CNV_COND_COMPRA_DESC,2))-2
	,if(match(CNV_CONDICION_COMPRA,'1','2','4','7','8','9','10','13','14','19','20','21','22','25','26','27')
		,6 //8dias habiles -2
		,if(left(CNV_COND_COMPRA_DESC,1)='5'
			,3 //5 dias habiles -2
			,CNV_COND_COMPRA_DESC
		)
	)
)
```


---

## 21. Control Proceso de Descargas

- **ID:** SH22  
- **Visibilidad de la hoja:** siempre visible
- **Clasificación:** Control operativo
- **Triggers de hoja:** ninguno

**Propósito.** **Control del proceso de descargas de cartas de porte**: cantidad de cartas de porte y tiempo promedio de proceso por fecha de última descarga, por menú/proceso de descarga, por fecha y usuario, y por productor/especie/cosecha. Incluye una table box con el detalle de cartas de porte (TB11).

**Filtros disponibles**

- **CS16**: cuadro de *Selecciones actuales* (muestra los filtros aplicados).
- **MB15** (multibox): Especie → `=CP.CPE_ESPECIE`; Cosecha → `=CP.CPE_COSECHA`; Carta de Porte → `=CP.CPE_NUMERO_CARTA_PORTE`; Cod. Productor → `=CP.EPL_NOMBRE_PRODUCTOR`; Productor → `NOMBRE_PRODUCTOR`; Fec. Ult. Descarga → `CP.CPE_FECHA_ULTIMA_DESCARGA`; Menu Ult. Desc. → `CP.CPE_MENU_ULTIMA_DESCARGA`

**Botones y acciones**

- Ninguno.

**Textos**

- **TX2377**: “Control Proceso de Descargas”

<details><summary>Disposición en pantalla (orden de lectura; x,y = px desde arriba-izquierda; w×h)</summary>

TX2377 (491,59 1481×75), CS16 (34,209 819×325), CH104 (1072,219 2531×797), CH103 (2303,219 2531×797), CH112 (3944,219 2531×797), MB15 (47,578 800×481), CH105 (1072,1063 2453×900), TB11 (119,1991 5100×900)

</details>

**Notas de migración.** Muchos campos de TB11 ya no existen en el modelo (`CP.*` NOT_PRESENT).

### Objetos de datos

#### CH104 — Tabla simple: “Cantidad Cartas de Porte”

- Suprime valores cero
- Totales en primera fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Fecha Ultima Descarga | `=date(CP.CPE_FECHA_ULTIMA_DESCARGA,'DD/MM/YYYY')` | orden: numérico desc |

**Expresiones / medidas**

**E1 · Cantidad Cartas de Porte**

`count( CP.CPE_NUMERO_CARTA_PORTE)`


**E2 · Promedio Tiempo de Proceso** — número `#.##0,00` (2 dec)

`avg(CP.TIEMPO_DE_PROCESO)`


#### CH103 — Tabla simple: “Cantidad Cartas de Porte”

- Suprime valores cero
- Totales en primera fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Menu Ultima Descarga | `CP.CPE_MENU_ULTIMA_DESCARGA` | orden: numérico asc |

**Expresiones / medidas**

**E1 · Cantidad Cartas de Porte**

`count(CP.CPE_NUMERO_CARTA_PORTE)`


**E2 · Promedio Tiempo de Proceso** — número `#.##0,00` (2 dec)

`avg(CP.TIEMPO_DE_PROCESO)`


#### CH112 — Tabla pivote: “Cantidad Cartas de Porte”

- Suprime valores cero
- Totales pivote: abajo

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Fecha Ultima Descarga | `=date(CP.CPE_FECHA_ULTIMA_DESCARGA,'DD/MM/YYYY')` | orden: numérico desc |
| D2 | Usuario Ultima Descarga | `CP.CPE_USUARIO_ULTIMA_DESCARGA` | orden: estado asc, texto asc |

**Expresiones / medidas**

**E1 · Cantidad Cartas de Porte**

`count( CP.CPE_NUMERO_CARTA_PORTE)`


**E2 · Promedio Tiempo de Proceso** — número `#.##0,00` (2 dec)

`avg(CP.TIEMPO_DE_PROCESO)`


#### CH105 — Tabla simple: “Cantidad Cartas de Porte”

- Suprime valores cero
- Totales en primera fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Cod. Prod. | `CP.EPL_PRODUCTOR` | orden: numérico asc |
| D2 | Productor | `CP.EPL_NOMBRE_PRODUCTOR` | orden: texto asc |
| D3 | Especie | `CP.CPE_ESPECIE` | orden: texto asc |
| D4 | Cosecha | `CP.CPE_COSECHA` | orden: numérico asc |

**Expresiones / medidas**

**E1 · Cantidad Cartas de Porte**

`count(CP.CPE_NUMERO_CARTA_PORTE)`


**E2 · Promedio Tiempo de Proceso** — número `#.##0,00` (2 dec)

`avg(CP.TIEMPO_DE_PROCESO)`


#### TB11 — Table box (79 columnas)

Columnas: `CP.EPL_PRODUCTOR`, `CP.CPE_NUMERO_CARTA_PORTE`, `CP.CPE_CODIGO_TARIFA_FLETE` ⚠ inexistente, `CP.CPE_COMPRADOR` ⚠ inexistente, `CP.CPE_CONTRATO_COMPRA` ⚠ inexistente, `CP.CPE_CONTRATO_VENTA` ⚠ inexistente, `CP.CPE_CORREDOR` ⚠ inexistente, `CP.CPE_COSECHA`, `CP.CPE_COTIZ_DOLAR_FECHA_CC` ⚠ inexistente, `CP.CPE_DESCARGA_NO_APLICABLE` ⚠ inexistente, `CP.CPE_DESTINO` ⚠ inexistente, `CP.CPE_EMPRESA_TRANSPORTE` ⚠ inexistente, `CP.CPE_ESPECIE`, `CP.CPE_EXPORTADA` ⚠ inexistente, `CP.CPE_FECHA_DESCARGA`, `CP.CPE_FECHA_ENVIO` ⚠ inexistente, `CP.CPE_FECHA_HORA_LLEGADA_PUERTO` ⚠ inexistente, `CP.CPE_FECHA_HORA_SALIDA_PUERTO` ⚠ inexistente, `CP.CPE_FECHA_ULTIMA_DESCARGA`, `CP.CPE_FLETE_FIJO` ⚠ inexistente, `CP.CPE_KILOMETROS` ⚠ inexistente, `CP.CPE_KILOS_AFORO` ⚠ inexistente, `CP.CPE_KILOS_BRUTOS` ⚠ inexistente, `CP.CPE_KILOS_DESCARGADOS` ⚠ inexistente, `CP.CPE_KILOS_ENVIADOS` ⚠ inexistente, `CP.CPE_KILOS_HUMEDAD_SALIDA` ⚠ inexistente, `CP.CPE_KILOS_MERMA_HUMEDAD` ⚠ inexistente, `CP.CPE_KILOS_MERMA_VOLATIL` ⚠ inexistente, `CP.CPE_KILOS_MERMA_ZARANDEO` ⚠ inexistente, `CP.CPE_KILOS_NETOS` ⚠ inexistente, `CP.CPE_KILOS_NETOS_SALIDA` ⚠ inexistente, `CP.CPE_KILOS_SERVICIOS` ⚠ inexistente, `CP.CPE_KILOS_VOLATIL_SALIDA` ⚠ inexistente, `CP.CPE_KILOS_ZARANDEO_SALIDA` ⚠ inexistente, `CP.CPE_LIQUIDA_VIAJE` ⚠ inexistente, `CP.CPE_MENU_ULTIMA_DESCARGA`, `CP.CPE_MERMA_HUMEDAD` ⚠ inexistente, `CP.CPE_MERMA_HUMEDAD_SALIDA` ⚠ inexistente, `CP.CPE_MERMA_VOLATIL` ⚠ inexistente, `CP.CPE_MERMA_VOLATIL_SALIDA` ⚠ inexistente, `CP.CPE_MERMA_ZARANDEO` ⚠ inexistente, `CP.CPE_MERMA_ZARANDEO_SALIDA` ⚠ inexistente, `CP.CPE_NUMERO_INGRESO` ⚠ inexistente, `CP.CPE_NUMERO_PL_COSECHA` ⚠ inexistente, `CP.CPE_NUMERO_TICKET` ⚠ inexistente, `CP.CPE_OBSERVACIONES` ⚠ inexistente, `CP.CPE_PATENTE_ACOPLADO` ⚠ inexistente, `CP.CPE_PATENTE_CAMION` ⚠ inexistente, `CP.CPE_PLANTA` ⚠ inexistente, `CP.CPE_PORCENTAJE_HUMEDAD` ⚠ inexistente, `CP.CPE_PORCENTAJE_HUMEDAD_SALIDA` ⚠ inexistente, `CP.CPE_PROCEDENCIA` ⚠ inexistente, `CP.CPE_PUNTO_INGRESO` ⚠ inexistente, `CP.CPE_RECHAZADA` ⚠ inexistente, `CP.CPE_RENGLON`, `CP.CPE_RENGLON_MOV_PL_COSECHA` ⚠ inexistente, `CP.CPE_SUCURSAL_CARTA_PORTE` ⚠ inexistente, `CP.CPE_SUCURSAL_PL_COSECHA` ⚠ inexistente, `CP.CPE_SUCURSAL_TICKET` ⚠ inexistente, `CP.CPE_TARA` ⚠ inexistente, `CP.CPE_TARIFA_FLETE` ⚠ inexistente, `CP.CPE_TIPO_CONTRATO_COMPRA` ⚠ inexistente, `CP.CPE_TIPO_CONTRATO_VENTA` ⚠ inexistente, `CP.CPE_TIPO_CP` ⚠ inexistente, `CP.CPE_TIPO_MOVIMIENTO` ⚠ inexistente, `CP.CPE_TRANSPORTISTA` ⚠ inexistente, `CP.CPE_VENDEDOR` ⚠ inexistente, `CP.CPE_VERIFICADO` ⚠ inexistente, `CP.CPE_VIAJE_ENGANCHADO` ⚠ inexistente, `CP.EPL_CAMPO` ⚠ inexistente, `CP.EPL_CORREDOR` ⚠ inexistente, `CP.EPL_COSECHA` ⚠ inexistente, `CP.EPL_COSECHA_VIGENTE` ⚠ inexistente, `CP.EPL_DESTINATARIO` ⚠ inexistente, `CP.EPL_DESTINO` ⚠ inexistente, `CP.EPL_ESPECIE`, `CP.EPL_NOMBRE_PRODUCTOR`, `CP.EPL_PLANTA`, `CP.TIEMPO_DE_PROCESO`

---

## 22. Resúmen Pendiente de Fijar TC

- **ID:** SH25  
- **Visibilidad de la hoja:** siempre visible
- **Clasificación:** Resumen gerencial
- **Triggers de hoja:** ninguno

**Propósito.** **Resumen de pendientes de fijar tipo de cambio (pesificar)** en dólares. Tres vistas alternativas seleccionadas con tres textos-botón que asignan `vPendFijacionView`: 1 = *Consolidado x Fecha de Entrega* (CH106: año/semestre/comercial/productor), 2 = *CV en U$ x Productor y Plazo* (CH107: comercial, productor, especie, comprobante, plazo de pesificación, año, semestre), 3 = *Resumen x Prod. y Especie* (CH108, con filtros extra de cosecha, entregado y `PFTC_FILTRO`). Incluye buscador de confirmación de venta.

**Filtros disponibles**

- **SO03** (objeto de búsqueda “Buscar CV”): busca en `KEY_CNV_AUX_2`, `RESUMEN_PFTC.NOMBRE_PRODUCTOR`
- **MB22** (multibox) — visible si `vPendFijacionView = 3`: (sin etiqueta) → `PFTC_FILTRO`
- **MB21** (multibox) — visible si `vPendFijacionView = 3`: Cosecha → `PFTC_CNV_COSECHA`
- **MB20** (multibox) — visible si `vPendFijacionView = 3`: Entregado → `PFTC_ENTREGADO`

**Botones y acciones**

- **TX2390** texto-botón “Consolidado x Fecha de Entrega”: al hacer clic asigna variable `vPendFijacionView` = `1`
- **TX2392** texto-botón “CV en U$ x Productor y Plazo”: al hacer clic asigna variable `vPendFijacionView` = `2`
- **TX2391** texto-botón “Resumen x Prod. y Especie”: al hacer clic asigna variable `vPendFijacionView` = `3`

**Textos**

- **TX2385**: `=' Ultima Recarga: ' & DATE( ReloadTime( ), 'DD/MM/YYYY HH:mm:ss' )`
- **TX04**: “(sin texto: imagen embebida de fondo — logo)”

<details><summary>Disposición en pantalla (orden de lectura; x,y = px desde arriba-izquierda; w×h)</summary>

TX2385 (3128,-22 1069×91), TX04 (0,0 1350×181), TX2390 (1372,63 781×75), TX2392 (2156,63 781×75), TX2391 (2941,63 781×75), SO03 (1372,147 650×78), MB22 (2128,153 647×63), MB21 (2813,153 647×63), MB20 (3500,153 647×63), CH108 (41,256 4141×1594, minimizado), CH107 (41,256 4141×1594, minimizado), CH106 (41,369 4141×1481)

2 objetos línea/flecha (LA) decorativos usados como marcos de sección.

</details>

**Notas de migración.** Los textos-botón cambian de color según la vista activa (`=IF( vPendFijacionView = n, RGB( 1, 203, 148 ), RGB( 1, 143, 105 ) )`): en la web, un *segmented control* / pestañas internas. `vPendFijacionView` se inicializa en 1 en el script.

### Objetos de datos

#### CH108 — Tabla pivote: “Confirmaciones de ventas pendientes de pesificar expresadas en dolares”

- **Visible si:** `vPendFijacionView = 3`
- Suprime valores cero
- Totales pivote: abajo

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Productor | `PFTC_NOMBRE_PRODUCTOR` | orden: estado asc, texto asc |
| D2 | Especie | `PFTC_CNV_ESPECIE` | orden: estado asc, texto asc |

**Expresiones / medidas**

**E1 · Kg. Pendientes Fijar TC Entregados** — número `#.##0`

```qlik
SUM(if(PFTC_KILOS_PENDIENTES_FIJAR_TC < PFTC_KG_PENDIENTES_FIJAR_TC_ENTREGADO, PFTC_KILOS_PENDIENTES_FIJAR_TC,PFTC_KG_PENDIENTES_FIJAR_TC_ENTREGADO)) /
	if(PFTC_KILOS_PENDIENTES_FIJAR_TC < PFTC_KG_PENDIENTES_FIJAR_TC_ENTREGADO,count(PFTC_KG_PENDIENTES_FIJAR_TC_ENTREGADO),1)
```


**E2 · Importe** — número `#.##0`

```qlik
/*SUM( AGGR( RESUMEN_PFTC.IMPORTE, RESUMEN_PFTC.AÑO, RESUMEN_PFTC.SEMESTRE, RESUMEN_PFTC.NOMBRE_COMERCIAL, RESUMEN_PFTC.NOMBRE_PRODUCTOR ) )*/
/*SUM( AGGR( RESUMEN_PFTC.IMPORTE, RESUMEN_PFTC.AÑO, RESUMEN_PFTC.NOMBRE_COMERCIAL, RESUMEN_PFTC.NOMBRE_PRODUCTOR,  RESUMEN_PFTC.SEMESTRE ) )*/
=sum(aggr(SUM(
	if(PFTC_KILOS_PENDIENTES_FIJAR_TC < PFTC_KG_PENDIENTES_FIJAR_TC_ENTREGADO,
		 PFTC_KILOS_PENDIENTES_FIJAR_TC,
		 	PFTC_KG_PENDIENTES_FIJAR_TC_ENTREGADO
	   ) * PFTC_PRECIO) / 100 / if(PFTC_KILOS_PENDIENTES_FIJAR_TC < PFTC_KG_PENDIENTES_FIJAR_TC_ENTREGADO, count(PFTC_KG_PENDIENTES_FIJAR_TC_ENTREGADO),1), PFTC_AÑO, PFTC_COMERCIAL_NOMBRE, PFTC_NOMBRE_PRODUCTOR, PFTC_SEMESTRE))
```


#### CH107 — Tabla pivote: “Confirmaciones de Venta expresadas en U$D * Pendientes de Pesificar por Productor y Plazo de Entrega *”

- **Visible si:** `vPendFijacionView = 2`
- Suprime valores cero
- Totales pivote: abajo

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Comercial | `PFTC_COMERCIAL_NOMBRE` | orden: estado asc, texto asc |
| D2 | Productor | `PFTC_NOMBRE_PRODUCTOR` | orden: estado asc, texto asc |
| D3 | Especie | `PFTC_CNV_ESPECIE` | orden: estado asc, texto asc |
| D4 | Comprobante | `PFTC_COMPROBANTE` | orden: estado asc, texto asc |
| D5 | PLAZO PESIFICACION | `=DATE( PFTC_FECHA_HASTA_TC, 'DD/MM/YYYY' )` | orden: estado asc, numérico asc |
| D6 | Año | `PFTC_AÑO` | orden: estado asc, numérico asc |
| D7 | Semestre | `PFTC_SEMESTRE` | orden: estado asc, numérico asc |

**Expresiones / medidas**

**E1 · Kg. Pendientes Fijar TC Entregados** — número `#.##0`

Fórmula idéntica a CH108·E1.


**E2 · U$D Pendientes** — número `#.##0`

```qlik
/*SUM( AGGR( RESUMEN_PFTC.IMPORTE, RESUMEN_PFTC.AÑO, RESUMEN_PFTC.SEMESTRE, RESUMEN_PFTC.NOMBRE_COMERCIAL, RESUMEN_PFTC.NOMBRE_PRODUCTOR ) )*/
/*SUM( AGGR( RESUMEN_PFTC.IMPORTE, RESUMEN_PFTC.AÑO, RESUMEN_PFTC.NOMBRE_COMERCIAL, RESUMEN_PFTC.NOMBRE_PRODUCTOR,  RESUMEN_PFTC.SEMESTRE ) )*/
=sum(aggr(SUM(
	if(PFTC_KILOS_PENDIENTES_FIJAR_TC < PFTC_KG_PENDIENTES_FIJAR_TC_ENTREGADO,
		 PFTC_KILOS_PENDIENTES_FIJAR_TC,
		 	PFTC_KG_PENDIENTES_FIJAR_TC_ENTREGADO
	   ) * PFTC_PRECIO) / 100 / if(PFTC_KILOS_PENDIENTES_FIJAR_TC < PFTC_KG_PENDIENTES_FIJAR_TC_ENTREGADO, count(PFTC_KG_PENDIENTES_FIJAR_TC_ENTREGADO),1), PFTC_AÑO, PFTC_COMERCIAL_NOMBRE, PFTC_NOMBRE_PRODUCTOR, PFTC_SEMESTRE,PFTC_CNV_NUMERO))
```


#### CH106 — Tabla pivote: “Consolidado Pendiente de Pesificar x Fecha de Entrega”

- **Visible si:** `vPendFijacionView = 1`
- Suprime valores cero
- Totales pivote: abajo

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Año | `PFTC_AÑO` | orden: estado asc, numérico asc |
| D2 | Comercial | `PFTC_COMERCIAL_NOMBRE` | orden: estado asc, texto asc |
| D3 | Productor | `PFTC_NOMBRE_PRODUCTOR` | orden: estado asc, texto asc |
| D4 | Semestre | `PFTC_SEMESTRE` | orden: estado asc, numérico asc |

**Expresiones / medidas**

**E1 · Kg. Pendientes Fijar TC Entregados** — número `#.##0`

Fórmula idéntica a CH108·E1.


**E2 · Importe** — número `#.##0`; total = suma de filas; acumulada

Fórmula idéntica a CH108·E2.


---

## 23. Testing

- **ID:** SH26  
- **Visibilidad de la hoja:** siempre visible
- **Clasificación:** Prueba (ignorar) — salvo CH111
- **Triggers de hoja:** ninguno

**Propósito.** Hoja de pruebas con table boxes de las tablas intermedias (PENDIENTES DE APLICAR, CONFIRMACIONES VENTAS, ESTADOS, MAESTRO DE CONFIRMACIONES, PENDIENTES DE CERTIFICAR / FACTURAR, SIN CONDICION) y versiones viejas de los pivotes de SH25.

**Filtros disponibles**

- **MB17** (multibox) — visible si `vPendFijacionView = 3`: Cosecha → `RESUMEN_PFTC.COSECHA`
- **MB18** (multibox): (sin etiqueta) → `KEY_TICKET`; (sin etiqueta) → `PAP_COMPROBANTE_A_APLICAR`; (sin etiqueta) → `SC_TICKET`; (sin etiqueta) → `TICKET`; (sin etiqueta) → `CNV_NUMERO`
- **MB19** (multibox): (sin etiqueta) → `ESTADO_1`; (sin etiqueta) → `ESTADO_CONDICION`; (sin etiqueta) → `ESTADO_CONF_COND`; (sin etiqueta) → `ESTADO_FINAL`; (sin etiqueta) → `ESTADO_LINK_TICKET`; (sin etiqueta) → `ESTADO_LIQUIDACION`; (sin etiqueta) → `ESTADO_PFAC_PAB_ESTADO`; (sin etiqueta) → `ESTADO_SIN_APLICAR`

**Botones y acciones**

- Ninguno.

**Textos**

- **TX2393**: `=' Ultima Recarga: ' & DATE( ReloadTime( ), 'DD/MM/YYYY HH:mm:ss' )`
- **TX2394**: “(sin texto: imagen embebida de fondo — logo)”

<details><summary>Disposición en pantalla (orden de lectura; x,y = px desde arriba-izquierda; w×h)</summary>

TX2393 (3128,-22 1069×91), TX2394 (0,0 1350×181), MB17 (3053,153 928×119), TB15 (22,203 4169×1622), TB21 (22,203 4169×1628, minimizado), TB22 (22,203 4169×1628, minimizado), CH109 (31,234 4141×1594), CH110 (31,234 4141×1594), MB18 (4234,216 1013×900), TB14 (22,253 4169×1578, minimizado), TB17 (22,266 4169×1569, minimizado), TB19 (22,266 4169×1566, minimizado), TB20 (22,266 4169×1628, minimizado), TB23 (22,288 4169×1544, minimizado), TB18 (4241,516 1500×900), MB19 (4241,1441 1325×900), CH111 (150,2000 5534×456)

2 objetos línea/flecha (LA) decorativos usados como marcos de sección.

</details>

**Notas de migración.** **Excepción importante:** CH111 “Análisis de Gestión con TC” está oculto (`vPendFijacionView = 11123123`, nunca se cumple) pero **se exporta a Excel automáticamente después de cada recarga** mediante la macro `ExportToExcel` a `\\SRV-QV\D-QV\QLIKVIEW\APPS\Interfaces\Control de Pesificaciones\PENDIENTE DE LIQUIDAR.xls`. Es una interfaz de salida que la nueva aplicación debe reemplazar (endpoint/descarga programada). Es casi idéntico a CH92 + columna `TIPO_CAMBIO`.

### Objetos de datos

#### TB15 — Table box: “PENDIENTES DE APLICAR” (5 columnas)

Volcado de depuración (no migrar); columnas omitidas.

#### TB21 — Table box: “CONFIRMACIONES VENTAS” (77 columnas)

Volcado de depuración (no migrar); columnas omitidas.

#### TB22 — Table box: “ESTADOS” (8 columnas)

Volcado de depuración (no migrar); columnas omitidas.

#### CH109 — Tabla pivote: “Confirmaciones de ventas pendientes de pesificar expresadas en dolares”

- **Visible si:** `vPendFijacionView = 3`
- Suprime valores cero
- Totales pivote: abajo

#### CH110 — Tabla pivote: “Confirmaciones de Venta expresadas en U$D * Pendientes de Pesificar por Productor y Plazo de Entrega *”

- **Visible si:** `vPendFijacionView = 2`
- Suprime valores cero
- Totales pivote: abajo

#### TB14 — Table box: “ESTADOS AUX 2” (8 columnas)

Volcado de depuración (no migrar); columnas omitidas.

#### TB17 — Table box: “MAESTRO DE CONFIRMACIONES” (12 columnas)

Volcado de depuración (no migrar); columnas omitidas.

#### TB19 — Table box: “PENDIENTES DE CERTIFICAR” (52 columnas)

Volcado de depuración (no migrar); columnas omitidas.

#### TB20 — Table box: “PENDIENTES DE FACTURAR” (74 columnas)

Volcado de depuración (no migrar); columnas omitidas.

#### TB23 — Table box: “SIN CONDICION” (66 columnas)

Volcado de depuración (no migrar); columnas omitidas.

#### TB18 — Table box (1 columnas)

Volcado de depuración (no migrar); columnas omitidas.

#### CH111 — Tabla simple: “Análisis de Gestión con TC”

- **Visible si:** `vPendFijacionView = 11123123`
- Totales en primera fila

**Dimensiones**

| # | Título | Definición | Orden / notas |
|---|---|---|---|
| D1 | Fecha Pago | `=DATE(FECHA_PAGO,'DD/MM/YYYY')` | orden: numérico desc |
| D2 | Confirmacion | idéntica a CH92·D2 | orden: numérico asc |
| D3 | Cod | `LINK_PRODUCTOR` |  |
| D4 | Productor | `NOMBRE_PRODUCTOR` |  |
| D5 | RC | `RESP_COMERCIAL` |  |
| D6 | Resp. Comercial | `NOMB_RESP_COMERCIAL` |  |
| D7 | Especie | `CNV_ESPECIE` |  |
| D8 | Cosecha | `CNV_COSECHA` |  |
| D9 | Tipo | `CNV_TIPO_CONFIRMACION` |  |
| D10 | Orden | (ver D10) | orden: numérico asc |
| D11 | Moneda | `CNV_MONEDA` |  |
| D12 | Observaciones | `=if(isnull(Observaciones),'',Observaciones)` |  |
| D13 | TIPO CAMBIO | `TIPO_CAMBIO` | orden: estado asc, numérico asc |
| D14 | Condición de Pago | idéntica a CH92·D15 |  |
| D15 | Condición de Compra | idéntica a CH92·D16 |  |
| D16 | A Fijar | `COT_A_FIJAR` | orden: texto asc |

*D10* (CH111):
```qlik
=IF( CNV_TIPO_CONFIRMACION <> 'VM',
	ORDEN,
	IF( ORDEN <> CNV_MAX_ORDEN,
		NULL(),
		ORDEN
	)
)
```

**Expresiones / medidas**

**E1 · Plazo para Liquidar** — fecha `DD/MM/YYYY`

Fórmula idéntica a CH92·E1.


**E2 · Alerta Liq. prox. a Vencer**

Fórmula idéntica a CH92·E2.


**E3 · TC para Canjes**

`=if(CNV_MONEDA<>'P', COTIZACION_DIA_SIGUIENTE, 0)`


**E4 · Excluye**

`if(sum(if(TIP_EXCLUYE_COBRO_GASTOS='Sí',0,1))> 0,'No','Sí')`


**E5 · LIQUIDAR**

Fórmula idéntica a CH92·E5.

- Alertas visuales (visual cues): valor > 0: texto rgb(0,127,0) fondo rgb(203,230,183); normal: fondo rgb(203,230,183); texto: fondo rgb(203,230,183)

**E6 · Ajustar Kilos**

Fórmula idéntica a CH92·E6.


**E7 · Kilos Ctto.** — número `#.##0`

`CNV_KILOS`


**E8 · Kilos Disponibles para liquidar** — número `#.##0`

Fórmula idéntica a CH92·E8.


**E9 · Kilos Liquidados** — número `#.##0`

`sum(distinct alt(KILOS_LIQUIDADOS,0))`


**E10 · Kilos Pend. Liquidar** — número `#.##0`

`KILOS_PENDIENTES_LIQUIDAR`


**E11 · Kilos Entregados** — número `#.##0`

`SUM( alt(KILOS_NETOS,0))`


**E12 · Kilos Pend. Entrega** — número `#.##0`

`CNV_KILOS - SUM( alt(KILOS_NETOS,0))`


**E13 · Kilos Fijados** — número `#.##0`

`KILOS_FIJADOS`


**E14 · Kilos Pend. Fijar Precio** — número `#.##0`

`KILOS_PEND_FIJAR_PRECIO`


**E15 · Kilos Pesificados** — número `#.##0`

`KILOS_FIJADOS_PESOS`


**E16 · Kilos Pesificado Pend Liquidar** — número `#.##0`

```qlik
[Kilos Pesificados]-
if(isnull([Kilos Liquidados]),0,[Kilos Liquidados])
```


**E17 · Kilos Facturados** — número `#.##0`

`sum( if(ESTADO_FINAL = 'Facturado',KILOS_NETOS,0))`


**E18 · Kilos Pend. de Confirmación** — número `#.##0`

`sum(if(ESTADO_FINAL='Pendiente de Confirmar',SC_KILOS_NETOS,0))`


**E19 · Kilos Pend. de Condición** — número `#.##0`

`sum(if(ESTADO_FINAL='Pendiente de Condición',SC_KILOS_NETOS,0))`


**E20 · Kilos Confirmados** — número `#.##0`

`sum(if(ESTADO_FINAL='Confirmada',KILOS_NETOS,0))`


**E21 · Pesificado**

```qlik
=if(CNV_MONEDA = 1 ,
IF(ISNULL(FECHA_FIJACION),'NO','SI'),'SI')
```


**E22 · Entregado**

`= IF([Kilos Pend. Entrega]<=0,'SI','NO')`


**E23 · Facturado**

Fórmula idéntica a CH92·E23.


**E24 · Fecha Fijación TC**

Fórmula idéntica a CH92·E24.


**E25 · Fecha Fijación**

`=date(FECHA_VTA_FIJACION,'DD/MM/YYYY')`


**E26 · Fecha Fijación Día Siguiente** — **DESHABILITADA**

`=IF(ISNULL(FECHA_CAMBIO_DIA_SIGUIENTE),'',date(FECHA_CAMBIO_DIA_SIGUIENTE,'DD/MM/YYYY'))`


**E27 · Ult Fecha Entrega**

`=DATE(aggr(max(APE_FECHA),CNV_CONFIRMACION),'DD/MM/YYYY')`


**E28 · Doc. Vencida**

```qlik
IF( ISNULL( END_NUMERO ),
	'No',
	'Si'
)
```

- Color de fondo:
```qlik
IF( ISNULL( END_NUMERO ),
	NULL(),
	RED()
)
```
- Color de texto:
```qlik
IF( ISNULL( END_NUMERO ),
	NULL(),
	WHITE()
)
```

**E29 · CM05 Venc.**

```qlik
IF( NOT ISNULL( END_VENCIMIENTO ),
	DATE( END_VENCIMIENTO, 'DD-MM-YYYY' ),
	''
)
```


**E30 · SISA** — entero `#.##0`

```qlik
=IF( ISNULL( SISA ),
	'N/D',
	SISA
)
```


**E31 · Fecha SISA** — fecha `DD/MM/YYYY`

```qlik
IF( ISNULL( SISA_FECHA ),
	'N/D',
	SISA_FECHA
)
```


---

## Variables del documento y triggers

Las variables de usuario de QlikView guardan su **valor** dentro del `.qvw`; el PRJ sólo trae nombres y
propiedades. Las definiciones de abajo provienen del script de carga (`SET`/`LET`) cuando existen; en el
resto se indica la definición inferida o que debe obtenerse del `.qvw` (*Configuración → Panel de variables*).

| Variable | Definición conocida | Dónde se usa (objeto → hoja) | Notas |
|---|---|---|---|
| `vMostrarOrden` | — (no está en el PRJ: valor guardado sólo en el .qvw) | no usada en objetos | Sin uso en objetos actuales. |
| `vMuestra_Tn_Cant` | — no está en el PRJ. Valores esperados `'T'` (toneladas) o `'C'` (cantidad). | CH115_121960192→SH12, CH115_191803391→SH12, CH115_333889817→SH12, CH115_827446941→SH12, CH36→sin hoja, CH37→sin hoja, CH43→sin hoja, CH51→sin hoja, TX2366→sin hoja, TX2396_827112752→SH12 | Condiciona la visibilidad de los gráficos de Liquidar en SH12 (y títulos “Tn/Cant”). |
| `vParaCertificar` | — valor por input box IB01. | CH52→SH08, CH55→SH08, CH90→SH20, IB01→SH08 | valores predefinidos: Todos, SI, NO, Certificado; Filtro de CH52/CH55 (SH08). |
| `vLiquidar` | — no está en el PRJ. **Inferida:** la misma regla que la columna `LIQUIDAR` de CH92 (E5) / orden de CH92·D1; devuelve `'SI'`/`'NO'`. **Obtener del .qvw (crítica).** | CH101→SH01, CH87→SH17, CH91→SH17 | Dimensión de CH101, CH87, CH91 y parte de CH91 D2/E3. |
| `vKgDispLiquidar` | — no está en el PRJ. **Inferida:** la regla de “Kilos Disponibles para liquidar” (CH92·E8). **Obtener del .qvw (crítica).** | CH91→SH17 | Usada en CH91 E2. |
| `vMostrarDetalleLiqPyF` | — no está en el PRJ; 0/1 alternado por BU01/BU02. | BU01→SH20, BU02→SH17, CH90→SH20, CH98→SH17 | Muestra/oculta CH98 (SH17) y CH90 (SH20). |
| `vPendFijacionView` | `1` | CH106→SH25, CH107→SH25, CH108→SH25, CH109→SH26, CH110→SH26, CH111→SH26, MB16→sin hoja, MB17→SH26, MB20→SH25, MB21→SH25, MB22→SH25, TX2390→SH25, TX2391→SH25, TX2392→SH25 | Selector de vista de SH25 (1, 2, 3). |
| `vExt` | `[\\SRV-QV\D-QV\QLIKVIEW\APPS\QVD\EXT\]` | no usada en objetos | Ruta de QVDs (script). |
| `vTrf` | `[\\SRV-QV\D-QV\QLIKVIEW\APPS\COMMON\DATA\_COMMON\]`; `[\\SRV-QV\D-QV\QLIKVIEW\APPS\QVD\TRF\]` | no usada en objetos | Ruta de QVDs (script). |
| `vInt` | `[\\SRV-QV\D-QV\QLIKVIEW\APPS\INTERFACES\GESTION DE COMPRA DE GRANOS\]` | no usada en objetos | Ruta de interfaces (script). |
| `vData` | `[\\SRV-QV\D-QV\QLIKVIEW\APPS\COMMON\DATA\_BASE\]` | no usada en objetos | Ruta (script). |
| `vStartTime` | `Now()`; `Now()` | no usada en objetos | Medición de duración de recarga (script). |
| `vDocument` | — (no está en el PRJ: valor guardado sólo en el .qvw) | no usada en objetos |  |
| `vFileNamePrefix` | — (no está en el PRJ: valor guardado sólo en el .qvw) | no usada en objetos |  |
| `vQVDName` | — (no está en el PRJ: valor guardado sólo en el .qvw) | no usada en objetos |  |
| `vMySQL` | `[\\SRV-QV\D-QV\QLIKVIEW\APPS\COMMON\DATA\_BASE\MySQL\logistica\]` | no usada en objetos | Ruta (script). |
| `vTransform` | `[\\SRV-QV\D-QV\QLIKVIEW\APPS\COMMON\DATA\ACOPIO\GESTION DE COMPRA DE GRANOS\]` | no usada en objetos | Ruta (script). |
| `vCommonInt` | `[\\SRV-QV\D-QV\QLIKVIEW\APPS\INTERFACES\]` | no usada en objetos | Ruta (script). |
| `vFechaActual` | — (no está en el PRJ: valor guardado sólo en el .qvw) | no usada en objetos | Sin uso en objetos actuales. |
| `vFechaFinEjercicio` | — (no está en el PRJ: valor guardado sólo en el .qvw) | no usada en objetos | Sin uso en objetos actuales. |
| `vToday` | `date(Today())` | no usada en objetos | Script. |
| `vEnd` | `date(MonthEnd(Today()))` | no usada en objetos | Script. |
| `vBase` | `[\\SRV-QV\D-QV\QLIKVIEW\APPS\COMMON\DATA\_BASE\]` | no usada en objetos | Ruta (script). |
| `vStore` | `[\\SRV-QV\D-QV\QLIKVIEW\APPS\COMMON\DATA\Acopio\Gestion de Compra de Granos\]` | no usada en objetos | Ruta (script). |

Variables de sistema/formato presentes (no requieren migración funcional): `ErrorMode`, `StripComments`, `OpenUrlTimeout`, `ScriptErrorCount`, `ScriptErrorList`, `ScriptError`, `ThousandSep`, `DecimalSep`, `MoneyThousandSep`, `MoneyDecimalSep`, `MoneyFormat`, `TimeFormat`, `DateFormat`, `TimestampFormat`, `MonthNames`, `DayNames`, `ScriptErrorDetails`, `FirstWeekDay`, `BrokenWeeks`, `ReferenceDay`, `FirstMonthOfYear`, `CollationLocale`, `LongMonthNames`, `LongDayNames`.

### Triggers y acciones

| Ámbito | Evento | Acción |
|---|---|---|
| Documento | **OnPostReload** | Macro `ExportToExcel` (Module.txt): `ActiveDocument.GetSheetObject("CH111").ExportBiff "\\SRV-QV\D-QV\QLIKVIEW\APPS\Interfaces\Control de Pesificaciones\PENDIENTE DE LIQUIDAR.xls"` → exporta la tabla oculta CH111 a Excel en cada recarga. |
| Documento | OnOpen / OnSelection / OnPostReduceData | — (vacíos) |
| Hoja SH10 *Gestión de Nivel de Servicio* | **OnActivate** | `TYPE_FIELD_TOGGLESELECT` sobre `ESTADO_PENDIENTE_LIQUIDACION` = `Pend.De Liquidar` → al entrar a la hoja se filtra automáticamente a los contratos pendientes de liquidar (toggle: si ya estaba seleccionado, lo quita). |
| Hoja SH10 | **OnDeactivate** | `TYPE_BACK` → al salir se deshace la última selección (vuelve al filtro previo). |
| Resto de las hojas | OnActivate / OnDeactivate | — (ninguna) |
| Variables | OnChange / OnInput | — (ninguna) |
| BU02 (SH17), BU01 (SH20) | Clic | `vMostrarDetalleLiqPyF = if(vMostrarDetalleLiqPyF=0,1,0)`; el texto del botón es `=if(vMostrarDetalleLiqPyF=0, 'Mostrar Detalle', 'Ocultar Detalle')` |
| TX2390 / TX2392 / TX2391 (SH25) | Clic | `vPendFijacionView` = 1 / 2 / 3 |
| IB01 (SH08) | Edición | asigna `vParaCertificar` (Todos, SI, NO, Certificado) |

No hay acciones de selección automática, bookmarks ni macros adicionales (Module.txt sólo contiene `ExportToExcel`).

## Campos del modelo que usa la UI

Campos del modelo de datos (lista de `AllProperties.xml`) referenciados en dimensiones, expresiones, colores,
filtros, table boxes y textos de cada hoja. Agrupados por prefijo (que en este modelo identifica la tabla de
origen). Entre paréntesis, las hojas donde aparecen. Los campos sólo usados en hojas de prueba (SH14, SH15,
SH16, SH26) o de control (SH09) pueden omitirse en la migración, salvo los de CH111 (exportación).

| Prefijo / tabla probable | Campos usados por la UI (hojas) |
|---|---|
| **PFTC** — PEND_FIJAR_TC / RESUMEN_PFTC (pendiente de fijar tipo de cambio) | `PFTC_AÑO` (SH25), `PFTC_CNV_COSECHA` (SH07,SH25), `PFTC_CNV_DESTINO` (SH07), `PFTC_CNV_ESPECIE` (SH07,SH25), `PFTC_CNV_FECHA_EMISION` (SH07), `PFTC_CNV_KILOS` (SH07), `PFTC_CNV_NUMERO` (SH25), `PFTC_CNV_TIPO_CONFIRMACION` (SH07), `PFTC_COMERCIAL_NOMBRE` (SH25), `PFTC_COMPROBANTE` (SH25), `PFTC_CONFIRMACION` (SH07,SH09), `PFTC_ENTREGADO` (SH07,SH25), `PFTC_FECHA_HASTA_TC` (SH25), `PFTC_FILTRO` (SH25), `PFTC_KG_PENDIENTES_FIJAR_TC_ENTREGADO` (SH07,SH25), `PFTC_KILOS` (SH12), `PFTC_KILOS_ENTREGADOS` (SH07), `PFTC_KILOS_ENTREGADOS_REAL1` (SH07), `PFTC_KILOS_ENTREGADOS_REAL2` (SH07), `PFTC_KILOS_FIJADOS` (SH07), `PFTC_KILOS_PENDIENTES_FIJAR_TC` (SH07,SH25), `PFTC_NOMBRE_PRODUCTOR` (SH25), `PFTC_ORDEN` (SH07), `PFTC_PDE_DESCRIPCION` (SH07), `PFTC_PRECIO` (SH07,SH25), `PFTC_SEMESTRE` (SH25) |
| **PCERT** — PEND_CERT (tickets pendientes de certificar) | `PCERT_APE_KILOS_NETOS` (SH12,SH06,SH19), `PCERT_CALIDAD` (SH12,SH06,SH19), `PCERT_CAM_DESCRIPCION` (SH06), `PCERT_ESTADO_TICKET` (SH06), `PCERT_EXCLUYE_COBRO_GASTOS` (SH06), `PCERT_IPL_FACTOR` (SH12,SH06,SH19), `PCERT_IPL_GRADO` (SH06), `PCERT_KILOS_PENDIENTES` (SH06), `PCERT_KILOS_TICKET` (SH19), `PCERT_OBSERVACIONES` (SH06), `PCERT_OBSERVACIONES_ACONDICIONADORA` (SH06), `PCERT_PLA_DESCRIPCION` (SH06,SH19), `PCERT_PRODUCTOR` (SH06,SH19), `PCERT_TICKET` (SH06), `PCERT_TIPO_CONFIRMACION` (SH06), `PCERT_TIP_CAMPO` (SH06), `PCERT_TIP_CODIGO_COMP_EXTERNO` (SH06), `PCERT_TIP_COSECHA` (SH06), `PCERT_TIP_ESPECIE` (SH06), `PCERT_TIP_FECHA` (SH12,SH06,SH19), `PCERT_TIP_KILOS_NETOS` (SH12), `PCERT_TIP_NUMERO_COMP_EXTERNO` (SH06), `PCERT_TIP_PLANTA` (SH06), `PCERT_TIP_SUCURSAL` (SH06), `PCERT_TIP_SUCURSAL_COMP_EXTERNO` (SH06) |
| **SC** — SIN_CONDICION (tickets sin confirmar/sin condición) | `SC_CAM_DESCRIPCION` (SH05), `SC_CNV_DESTINO` (SH05), `SC_CNV_NUMERO` (SH05), `SC_CNV_PRODUCTOR` (SH05), `SC_CNV_SUCURSAL` (SH05), `SC_CNV_TIPO_CONFIRMACION` (SH05), `SC_ENT_CODIGO_VENDEDOR` (SH05), `SC_ENT_NOMBRE` (SH05), `SC_EXCLUYE_COBRO_GASTOS` (SH05), `SC_KILOS_NETOS` (SH01,SH05,SH17,SH21,SH26), `SC_NOMBRE_VENDEDOR` (SH05), `SC_PDE_DESCRIPCION` (SH05), `SC_PLA_DESCRIPCION` (SH05), `SC_TICKET` (SH26), `SC_TIP_CAMPO` (SH05), `SC_TIP_COSECHA` (SH05), `SC_TIP_ESPECIE` (SH05), `SC_TIP_FECHA` (SH05), `SC_TIP_NUMERO` (SH05), `SC_TIP_PLANTA` (SH05), `SC_TIP_SUCURSAL` (SH05) |
| **CNV** — CONFIRMACIONES_VENTAS (contratos/confirmaciones de venta del productor) | `CNV_CONDICION_COMPRA` (SH01,SH21,SH26), `CNV_COND_COMPRA_DESC` (SH01,SH21,SH26), `CNV_CONFIRMACION` (SH01,SH10,SH02,SH06,SH07,SH09,SH19,SH17,SH21,SH26), `CNV_COSECHA` (SH01,SH10,SH03,SH04,SH05,SH02,SH06,SH07,SH08,SH18,SH19,SH17,SH20,SH21,SH26), `CNV_DESTINO` (SH02), `CNV_ESPECIE` (SH01,SH10,SH03,SH04,SH05,SH02,SH06,SH07,SH08,SH18,SH19,SH17,SH20,SH21,SH26), `CNV_FIRMADA` (SH01), `CNV_KILOS` (SH01,SH10,SH17,SH21,SH26), `CNV_MAX_ORDEN` (SH01,SH26), `CNV_MONEDA` (SH01,SH10,SH02,SH07,SH17,SH21,SH26), `CNV_NOMBRE_PRODUCTOR` (SH02), `CNV_NO_LIQUIDAR` (SH01), `CNV_NUMERO` (SH03,SH04,SH02,SH18,SH20,SH26), `CNV_PRECIO_QQ_PL` (SH01), `CNV_PRODUCTOR` (SH01,SH10,SH03,SH04,SH05,SH02,SH06,SH07,SH08,SH18,SH19,SH17,SH20), `CNV_SUCURSAL` (SH03,SH04,SH05,SH02,SH18,SH20), `CNV_TIPO_CONFIRMACION` (SH01,SH10,SH02,SH06,SH07,SH08,SH19,SH17,SH21,SH26), `CNV_TKS_CONFIRMACION` (SH06) |
| **LPF** — LIQ_PARCIALES_FINALES | `LPF_CERTIFICADO` (SH08), `LPF_CNV_KILOS` (SH08), `LPF_CNV_TIPO_CONFIRMACION` (SH08,SH20), `LPF_CONFIRMACION` (SH08,SH09,SH20), `LPF_HBC_COSECHA` (SH08,SH20), `LPF_HBC_ESPECIE` (SH08,SH20), `LPF_HBC_FECHA` (SH08,SH20), `LPF_HBC_IMPORTE_BRUTO` (SH08,SH20), `LPF_HBC_PESO_NETO` (SH08,SH20), `LPF_HBC_PRODUCTOR` (SH08,SH20), `LPF_KILOS_PENDIENTES` (SH08,SH20), `LPF_OBSERVACIONES` (SH08,SH20), `LPF_PARA_CERT_NO` (SH08), `LPF_PARA_CERT_SI` (SH08), `LPF_PARCIAL` (SH08,SH20), `LPF_PENDIENTE_CERTIFICAR` (SH08,SH20), `LPF_PORCENTAJE` (SH08,SH20) |
| **PAP** — PENDIENTES_APLICAR | `PAP_CAMPO` (SH04), `PAP_CAMPO_DESCRIPCION` (SH04), `PAP_CODIGO_DESTINO_TK` (SH04), `PAP_COMPROBANTE_A_APLICAR` (SH04,SH26), `PAP_COMPROBANTE_CP` (SH04), `PAP_COSECHA` (SH04), `PAP_DESCRIPCION_DESTINO_TK` (SH04), `PAP_DEST_PRV_NOMBRE` (SH04), `PAP_ESPECIE` (SH04), `PAP_FECHA` (SH03,SH04,SH18), `PAP_KILOS_PENDIENTES` (SH04,SH06,SH18), `PAP_PLANTA` (SH04), `PAP_PLANTA_DESCRIPCION` (SH04), `PAP_PRODUCTOR` (SH04), `PAP_PRODUCTOR_NOMBRE` (SH04), `PAP_PRV_NOMBRE` (SH04) |
| **CP.** — CP (cartas de porte, proceso de descarga) | `CP.CPE_COSECHA` (SH22), `CP.CPE_ESPECIE` (SH22), `CP.CPE_FECHA_DESCARGA` (SH22), `CP.CPE_FECHA_ULTIMA_DESCARGA` (SH22), `CP.CPE_MENU_ULTIMA_DESCARGA` (SH22), `CP.CPE_NUMERO_CARTA_PORTE` (SH22), `CP.CPE_RENGLON` (SH22), `CP.CPE_USUARIO_ULTIMA_DESCARGA` (SH22), `CP.EPL_ESPECIE` (SH22), `CP.EPL_NOMBRE_PRODUCTOR` (SH22), `CP.EPL_PLANTA` (SH22), `CP.EPL_PRODUCTOR` (SH22), `CP.TIEMPO_DE_PROCESO` (SH22) |
| **PFP** — PEND_FIJAR_PRECIO | `PFP_CNV_COSECHA` (SH07), `PFP_CNV_DESTINO` (SH07), `PFP_CNV_ESPECIE` (SH07), `PFP_CNV_FECHA_EMISION` (SH07), `PFP_CNV_TIPO_CONFIRMACION` (SH07), `PFP_CONFIRMACION` (SH07,SH09), `PFP_ESTADO_LIQUIDACION` (SH12), `PFP_KILOS_ENTREGADOS` (SH07), `PFP_KILOS_FIJADOS` (SH07), `PFP_KILOS_PEND_FIJAR_PRECIO` (SH12,SH07), `PFP_PDE_DESCRIPCION` (SH07) |
| **TIP** — tickets de planta (PENDIENTES_FACTURAR / TICKETS) | `TIP_CAMPO` (SH03), `TIP_COBRA_ACARREO` (SH03), `TIP_CODIGO_COMP_EXTERNO` (SH03), `TIP_COSECHA` (SH03), `TIP_ESPECIE` (SH03), `TIP_EXCLUYE_COBRO_GASTOS` (SH12,SH01,SH10,SH03,SH02,SH18,SH17,SH21,SH26), `TIP_FECHA` (SH03,SH18), `TIP_KILOS_NETOS` (SH12,SH03,SH06,SH18,SH19), `TIP_NUMERO_COMP_EXTERNO` (SH12,SH03), `TIP_PLANTA` (SH03), `TIP_SUCURSAL_COMP_EXTERNO` (SH03) |
| **ESTADO** — estados calculados (Estado_Final) | `ESTADO_1` (SH26), `ESTADO_CONDICION` (SH26), `ESTADO_CONF_COND` (SH26), `ESTADO_FINAL` (SH12,SH01,SH10,SH03,SH04,SH05,SH02,SH06,SH07,SH08,SH18,SH19,SH17,SH20,SH21,SH26), `ESTADO_FINAL_TICKET` (SH06,SH09), `ESTADO_LINK_TICKET` (SH26), `ESTADO_LIQUIDACION` (SH26), `ESTADO_PENDIENTE_LIQUIDACION` (SH01,SH10,SH17,SH21,SH26), `ESTADO_PFAC_PAB_ESTADO` (SH26), `ESTADO_SIN_APLICAR` (SH26) |
| **NVL** — NIVEL_SERVICIO (parametría) | `NVL_CIRCUITO` (SH10,SH11), `NVL_CONDICION` (SH10,SH11), `NVL_CONFIRMAR` (SH10,SH11), `NVL_ENTREGADO` (SH11), `NVL_FACTURAR` (SH10,SH11), `NVL_FIJACION` (SH11), `NVL_LIQUIDAR` (SH10,SH11), `NVL_MONEDA` (SH10,SH11), `NVL_PESIFICADO` (SH11), `NVL_TIPO_CONTRATO` (SH01,SH11,SH17,SH21,SH26) |
| **RES** — RES_CONFIRMACIONES_VENTAS (resumen para tablero) | `RES_ESTADO_FINAL_TICKET_2` (SH12), `RES_KILOS_DISPONIBLES_LIQUIDAR_EN_FECHA` (SH12), `RES_KILOS_DISPONIBLES_LIQUIDAR_VENCIDO` (SH12), `RES_KILOS_PENDIENTES_LIQUIDAR` (SH12), `RES_KILOS_PENDIENTE_ENTREGA_EN_FECHA` (SH12), `RES_LIQUIDAR` (SH12), `RES_OBSERVACIONES` (SH12), `RES_ORDEN_ESTADO` (SH12) |
| **KILOS** — kilos calculados en CONFIRMACIONES_VENTAS | `KILOS` (SH02), `KILOS_FIJADOS` (SH01,SH17,SH21,SH26), `KILOS_FIJADOS_PESOS` (SH01,SH10,SH17,SH21,SH26), `KILOS_LIQUIDADOS` (SH01,SH10,SH17,SH21,SH26), `KILOS_NETOS` (SH01,SH10,SH02,SH17,SH21,SH26), `KILOS_PENDIENTES_LIQUIDAR` (SH01,SH02,SH17,SH21,SH26), `KILOS_PEND_FIJAR_PRECIO` (SH01,SH17,SH21,SH26) |
| **CP** — CP_AFIP (carta de porte electrónica: estado, cosecha, especie) | `CP_CODE` (SH06), `CP_CTG` (SH06), `CP_EXCHANGER` (SH06), `CP_SEASON` (SH06), `CP_SPECIES_ALG` (SH06), `CP_STATUS` (SH06) |
| **CTG** — CTG (códigos de trazabilidad) | `CTG_CODE` (SH06), `CTG_CP` (SH06), `CTG_EXCHANGER` (SH06), `CTG_SEASON` (SH06), `CTG_SPECIES_ALG` (SH06), `CTG_STATUS` (SH06) |
| **CON** — condiciones (SIN_CONDICION) | `CON_ESTADO_CONDICION` (SH05), `CON_FECHA_CONDICION` (SH03,SH05,SH18), `CON_PAB_ESTADO` (SH05), `CON_PAB_FECHA_VIGENCIA` (SH05), `CON_PAB_FECHA_VIGENCIA_HASTA` (SH05) |
| **FECHA** — fechas de pago / fijación (CONFIRMACIONES_VENTAS) | `FECHA_CAMBIO_DIA_SIGUIENTE` (SH01,SH26), `FECHA_FIJACION` (SH01,SH10,SH17,SH21,SH26), `FECHA_MINIMA` (SH03,SH18), `FECHA_PAGO` (SH01,SH10,SH02,SH17,SH21,SH26), `FECHA_VTA_FIJACION` (SH01,SH10,SH17,SH21,SH26) |
| **PFAC** — PENDIENTES_FACTURAR | `PFAC_CNV_NUMERO` (SH03), `PFAC_FECHA_HORA_CONFIRMACION` (SH03,SH18), `PFAC_FECHA_MODIFICACION` (SH03,SH18), `PFAC_NUMERO_CONDICION` (SH03), `PFAC_OBSERVACIONES` (SH03) |
| **APE** — aplicaciones de entregas (tickets aplicados a confirmaciones) | `APE_FECHA` (SH01,SH10,SH02,SH17,SH21,SH26), `APE_FECHA_FACTURADO` (SH10), `APE_KILOS_NETOS_CONFIRMACION` (SH12,SH03), `APE_TICKET` (SH01) |
| **PC** — PEND_CERT (flags calculados de certificación) | `PC_CTG` (SH06), `PC_FACTURADO` (SH12,SH06,SH19), `PC_MOTIVO` (SH12,SH06,SH19), `PC_PEND_CERTIFICAR` (SH12,SH06,SH09,SH19) |
| **LINK** — claves de asociación entre tablas (LINK) | `LINK_CONFIRMACION` (SH10,SH08), `LINK_PRODUCTOR` (SH01,SH07,SH17,SH21,SH26), `LINK_TICKET` (SH01,SH10,SH03,SH04,SH05,SH02,SH06,SH07,SH08,SH18,SH19,SH17,SH20) |
| **PAB** — condición/boleto (estado y fechas) | `PAB_ESTADO` (SH10), `PAB_FECHA_HORA_ALTA` (SH10), `PAB_FECHA_HORA_CONFIRMACION` (SH10) |
| **COMPRA** — condiciones de compra | `COMPRA_DESCRIPCION` (SH01,SH26), `COMPRA_FIJACION_DESCRIPCION` (SH01,SH26) |
| **CVF**  | `CVF_FECHA_DESDE` (SH07), `CVF_FECHA_HASTA` (SH07) |
| **END** — DOCUMENTACION (vencimientos de documentación del productor) | `END_NUMERO` (SH01,SH03,SH26), `END_VENCIMIENTO` (SH01,SH03,SH26) |
| **KEY**  | `KEY_CNV_AUX_2` (SH25), `KEY_TICKET` (SH26) |
| **NOMBRE** — maestro de productores (ENT) | `NOMBRE_PRODUCTOR` (SH01,SH10,SH06,SH07,SH08,SH19,SH17,SH20,SH21,SH22,SH26), `NOMBRE_PRODUCTOR_BALANZA` (SH03) |
| **PAGO** — condiciones de pago | `PAGO_DESCRIPCION` (SH01,SH26), `PAGO_FIJACION_DESCRIPCION` (SH01,SH26) |
| **SISA** — SISA del productor | `SISA` (SH01,SH26), `SISA_FECHA` (SH01,SH26) |
| **TICKET**  | `TICKET` (SH03,SH18,SH26), `TICKET_COMPROBANTE` (SH01) |
| **CAM**  | `CAM_DESCRIPCION` (SH03) |
| **CFT**  | `CFT_PRECIO_QQ_PL` (SH01) |
| **CFV** — CFV (fijaciones de venta) | `CFV_NUMERO_CONDICION` (SH10) |
| **COD**  | `COD_DESTINO` (SH03) |
| **COT** — tipo de confirmación / a fijar | `COT_A_FIJAR` (SH01,SH26) |
| **COTIZACION**  | `COTIZACION_DIA_SIGUIENTE` (SH01,SH26) |
| **Confirmacion**  | `Confirmacion` (SH01,SH17) |
| **DSC**  | `DSC_DESTINO` (SH03) |
| **EPL**  | `EPL_CTG` (SH06) |
| **IPL**  | `IPL_CTG` (SH06) |
| **LIQ**  | `LIQ_PESO_NETO` (SH08) |
| **NOMB** — maestro de responsables comerciales | `NOMB_RESP_COMERCIAL` (SH01,SH10,SH03,SH04,SH06,SH07,SH08,SH18,SH19,SH17,SH20,SH21,SH26) |
| **ORDEN** — orden/fijación del contrato | `ORDEN` (SH01,SH10,SH02,SH17,SH21,SH26) |
| **Observaciones** — OBSERVACIONES (observaciones por contrato) | `Observaciones` (SH01,SH10,SH17,SH21,SH26) |
| **PRODUCTOR**  | `PRODUCTOR_BALANZA` (SH03) |
| **PTFC**  | `PTFC_KILOS_PESIFICADOS` (SH07) |
| **RESP** — maestro de responsables comerciales | `RESP_COMERCIAL` (SH01,SH10,SH03,SH04,SH06,SH07,SH08,SH18,SH19,SH17,SH20,SH21,SH26) |
| **TIPO**  | `TIPO_CAMBIO` (SH26) |
| **TOT**  | `TOT_KILOS` (SH02) |
| **TPL**  | `TPL_TICKET` (SH02) |

**Total:** 270 campos del modelo referenciados por la UI (de 573 campos del modelo). De ellos, 205 se usan en hojas clasificadas como núcleo (SH12, SH01, SH10, SH03, SH06, SH07, SH08, SH11, SH18, SH19, SH17, SH20, SH25).

**Campos referenciados por objetos pero inexistentes en el modelo actual (NOT_PRESENT)** — sólo objetos ubicados en hojas:

- CH109 (SH26): 2 campos — `RESUMEN_PFTC.ESPECIE`, `RESUMEN_PFTC.NOMBRE_PRODUCTOR`
- CH110 (SH26): 6 campos — `RESUMEN_PFTC.AÑO`, `RESUMEN_PFTC.COMPROBANTE`, `RESUMEN_PFTC.ESPECIE`, `RESUMEN_PFTC.NOMBRE_COMERCIAL`, `RESUMEN_PFTC.NOMBRE_PRODUCTOR`, `RESUMEN_PFTC.SEMESTRE`
- MB17 (SH26): 1 campos — `RESUMEN_PFTC.COSECHA`
- SO03 (SH25): 1 campos — `RESUMEN_PFTC.NOMBRE_PRODUCTOR`
- TB04 (SH09): 8 campos — `RES_CONFIRMACIONES_VENTAS.RES_CNV_CLAVE`, `RES_CONFIRMACIONES_VENTAS.RES_ESTADO_FINAL_TICKET`, `RES_CONFIRMACIONES_VENTAS.RES_FECHA_FACTURADO`, `RES_CONFIRMACIONES_VENTAS.RES_KILOS_PENDIENTES_CONDICION`, `RES_CONFIRMACIONES_VENTAS.RES_KILOS_PENDIENTES_CONFIRMACION`, `RES_CONFIRMACIONES_VENTAS.RES_KILOS_PENDIENTES_FACTURAR`, `RES_CONFIRMACIONES_VENTAS.RES_KILOS_PENDIENTES_LIQUIDAR`, `RES_CONFIRMACIONES_VENTAS.RES_KILOS_PEND_FIJAR_PRECIO`
- TB11 (SH22): 67 campos — `CP.CPE_CODIGO_TARIFA_FLETE`, `CP.CPE_COMPRADOR`, `CP.CPE_CONTRATO_COMPRA`, `CP.CPE_CONTRATO_VENTA`, `CP.CPE_CORREDOR`, `CP.CPE_COTIZ_DOLAR_FECHA_CC`, `CP.CPE_DESCARGA_NO_APLICABLE`, `CP.CPE_DESTINO`, `CP.CPE_EMPRESA_TRANSPORTE`, `CP.CPE_EXPORTADA` … y 57 más
- TB13 (SH01): 2 campos — `COT_DESCRIPCION`, `COT_TIPO_CONFIRMACION`

**Objetos huérfanos** (existen en el PRJ pero no están en ninguna hoja; no migrar): CH116_325895075, CH26, CH27, CH28, CH29, CH30, CH36, CH37, CH43, CH45, CH46, CH47, CH48, CH51, CT01_549687905, LB06_972117471, MB16, TB24_250581877, TB24_509018842, TB24_543306412, TX2344, TX2345, TX2365, TX2366, TX2367, TX2369, TX2370, TX2395_039131049.

## Observaciones para la migración

1. **La lógica de negocio vive en la UI.** Las tablas CH92 / CH98 / CH100 / CH111 (pendientes de liquidar) y CH20 / CH21
   (nivel de servicio) contienen reglas complejas (plazo para liquidar por condición de compra, LIQUIDAR SI/NO,
   estado del circuito, fechas tope). Conviene implementarlas **una sola vez en el backend** (vista/servicio
   “análisis de gestión por confirmación-orden”) y que la web sólo presente columnas. Las cuatro tablas
   comparten la mayoría de las fórmulas (ver referencias “idéntica a…”).
2. **Dependencias entre columnas** (`[Etiqueta]`): calcular en este orden en CH92: kilos base → `Kilos Pesificado Pend Liquidar` →
   `Entregado`/`Facturado`/`Pesificado`/`Ajustar Kilos` → `LIQUIDAR` → `Kilos Disponibles para liquidar` → `Plazo para Liquidar` → `Alerta`.
3. **Variables sin definición en el PRJ:** `vLiquidar` y `vKgDispLiquidar` son imprescindibles (CH87, CH91, CH101). Hay que
   extraer su texto desde el `.qvw` antes de migrar esas tablas.
4. **Constantes fijas en fórmulas:** productor propio = `100000`; umbrales de kilos 6.000 / 10.000 / 60.000; 30 días
   para vencimiento de liquidación final; listas de códigos de condición de compra
   (`'1','2','4','7','8','9','10','13','19','20','21','22','25','26','27'` → `lastworkdate(...,8)-1`; condición 5 → +28 días; 6 → +58;
   descripciones “*corrido” → días según los dos primeros caracteres − 2; “*Cierta*” → fecha de pago); CUIT de remitente comercial válido `'30537721274'` en la validación “Val. Rte.” de CH07; tipos de confirmación agrupados (`'VM','VF','VX','VQ'` vs `'AF','AI','FF','AB','VD','AQ'`). Conviene parametrizarlas.
5. **Expresiones deshabilitadas** (marcadas **DESHABILITADA**) no se muestran en QlikView: no migrar.
6. **Interfaz de salida:** la exportación post-recarga de CH111 a `PENDIENTE DE LIQUIDAR.xls` debe reemplazarse
   (export programado o endpoint) — la consume “Control de Pesificaciones”.
7. **Imágenes y semáforos:** CH20 usa imágenes `ok.jpg`/`admira.jpg`; CH20/CH21 semáforos 0/1/2; CH07 fondo rojo/verde;
   CH92 fondo celeste `rgb(135,206,235)` en precios y alerta visual en LIQUIDAR.
8. **Hojas a descartar:** Hoja13 (×2), Hoja14, Testing (salvo CH111), Control (técnica) y Plazo para liquidar (oculta) no
   necesitan UI de usuario final; las table boxes de volcado (TB24_*, TB25_*, TB26_*) tampoco.

## Prioridad sugerida

Orden propuesto según importancia de negocio aparente (volumen de lógica/expresiones, rol de resumen o de
nivel de servicio, y dependencia de otras hojas). Conteos = gráficos/tablas, dimensiones y expresiones activas.

| Prioridad | Hoja | Objetos (CH) · Dim · Expr | Motivo |
|---|---|---|---|
| 1 | **Pendientes de Liquidar** (SH01) | 2 · 20 · 31 | Núcleo operativo: decide qué contratos liquidar y cuándo; concentra la lógica más compleja; base de CH98/CH100/CH111 y de la exportación post-recarga. |
| 2 | **Resumen Nivel de Gestión** (SH12) | 13 · 13 · 16 | Hoja de inicio/tablero gerencial: KPIs en Tn de todo el circuito (liquidar, certificar, facturar, fijar precio/TC). Depende de RES_CONFIRMACIONES_VENTAS y PEND_CERT. |
| 3 | **Gestión de Nivel de Servicio** (SH10) + **Tabla de Nivel de Servicio** (SH11) | 2 · 10 · 43 | Mayor cantidad de expresiones; controla cumplimiento de plazos por hito con semáforos; SH11 es su parametría. |
| 4 | **Calidad de Servicio – Pendiente de Liquidar** (SH17) | 3 · 16 · 29 | KPI de liquidación vencida/a vencer; reutiliza la lógica de SH01 (requiere `vLiquidar`). |
| 5 | **Pendiente de Certificar** (SH06) | 7 · 35 · 16 | Control de certificación de tickets con validaciones CP/CTG y resúmenes por antigüedad. |
| 6 | **Pendiente de Fijar Precio y TC** (SH07) | 2 · 28 · 16 | Exposición de precio y tipo de cambio pendientes (riesgo comercial/financiero). |
| 7 | **Resúmen Pendiente de Fijar TC** (SH25) | 3 · 13 · 6 | Vista gerencial en USD de lo pendiente de pesificar (3 vistas). |
| 8 | **Liquidaciones Parciales y Finales** (SH08) | 2 · 16 · 12 | Seguimiento de liquidaciones finales pendientes y certificación. |
| 9 | **Calidad de Servicio – Pendiente de Final** (SH20) | 5 · 17 · 16 | KPI de demora en liquidación final. |
| 10 | **Calidad de Servicio – Pendiente Certificar** (SH19) | 10 · 14 · 17 | KPI de certificación por antigüedad, planta y motivo. |
| 11 | **Pendientes de Facturar** (SH03) | 2 · 21 · 7 | Detalle operativo de tickets sin facturar. |
| 12 | **Calidad de Servicio – Pendiente Facturar** (SH18) | 5 · 17 · 14 | KPI de antigüedad por estado y responsable comercial. |
| 13 | **Pendientes de Confirmar y de Condición** (SH05) | 2 · 24 · 3 | Detalle operativo. |
| 14 | **Pendientes de Aplicar** (SH04) | 1 · 18 · 2 | Detalle operativo simple. |
| 15 | **Detalle de Confirmaciones de Ventas** (SH02) | 1 · 13 · 5 | Consulta de detalle ticket-confirmación. |
| 16 | **Control Proceso de Descargas** (SH22) | 4 · 8 · 8 | Control operativo de cartas de porte (otra área). |
| 17 | Control (SH09), Plazo para liquidar (SH21, oculta) | — | Técnicas / validación; sólo como referencia. |
| — | Hoja13 (SH14, SH15), Hoja14 (SH16), Testing (SH26) | — | Pruebas: no migrar, **excepto** reemplazar la exportación de CH111. |
