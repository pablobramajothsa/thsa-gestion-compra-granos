# Gestión de Compras de Granos: especificación funcional del script de carga (parte 2)

**Alcance:** `Gestion de Compras de Granos nueva-PRJ\LoadScript.txt`, líneas 1687 a 3370. Son las pestañas que van de "Pendiente de Fijar Precio" a "CleanUp".
**Objetivo:** describir la lógica con el detalle suficiente para reimplementarla en Node/TypeScript leyendo los mismos QVD.
**Versión anterior comparada:** `Gestion de Compras de Granos-PRJ\LoadScript.txt`, líneas 1668 a 3193 (ver la sección 14).

> Convenciones
> - Las fórmulas se copian literalmente del script, en bloques de código.
> - "LEFT JOIN" en Qlik es un *natural join*: une por **todos** los campos con el mismo nombre. Para cada join se indica la clave real que resulta.
> - En Qlik, las fechas son seriales numéricos (días desde 30/12/1899). Por eso `fecha + horas/24` suma fracciones de día. En TS conviene trabajar en milisegundos o en días decimales.
> - `ISNULL(x)` vale verdadero para NULL. En Qlik, una comparación con NULL da falso (por ejemplo, `NULL < 5` es falso). Esta semántica hay que replicarla con cuidado.
> - Un JOIN contra una tabla que tiene varias filas por clave **multiplica filas**. Cuando eso es un riesgo, se marca con ⚠.

---

## 0. Variables de ruta (pestaña "Main", líneas 476 a 490)

La pestaña "Main 23" (líneas 1 a 475) define `vBase`, `vTrf` y `vStore`. Después la pestaña "Main" **redefine `vTrf`**. En el rango analizado, las variables valen lo siguiente:

| Variable | Valor resuelto | Uso en este rango |
|---|---|---|
| `vExt` | `\\SRV-QV\D-QV\QLIKVIEW\APPS\QVD\EXT\` | QVD "DATA_*" extraídos del ERP |
| `vData` | `\\SRV-QV\D-QV\QLIKVIEW\APPS\COMMON\DATA\_BASE\` (igual a `vBase`) | Maestros: Entidades, CONFIRMACIONES_VENTAS, etc. |
| `vTrf` | `\\SRV-QV\D-QV\QLIKVIEW\APPS\QVD\TRF\` (**no** `...\DATA\_COMMON\`, porque se sobrescribe en la línea 485) | Cartas de Porte |
| `vInt` | `\\SRV-QV\D-QV\QLIKVIEW\APPS\INTERFACES\GESTION DE COMPRA DE GRANOS\` | Excel "Circuito SLA.xlsx" |
| `vCommonInt` | `\\SRV-QV\D-QV\QLIKVIEW\APPS\INTERFACES\` | Excel de observaciones y exclusiones |
| `vTransform` | `\\SRV-QV\D-QV\QLIKVIEW\APPS\COMMON\DATA\ACOPIO\GESTION DE COMPRA DE GRANOS\` (igual a `vStore`) | CTG.QVD |
| `vMySQL` | `\\SRV-QV\D-QV\QLIKVIEW\APPS\COMMON\DATA\_BASE\MySQL\logistica\` | species.QVD |
| `vPendFijacionView` | `1` | Solo la usa la UI (botones y colores de vista de fijación). El script no la usa. |

### Tablas de la parte 1 que este rango consume

Las arma el otro agente. Este es un resumen de los campos que se usan acá:

- **CONFIRMACIONES_VENTAS** (líneas 833 a 933). Tiene una fila por contrato/orden × ticket aplicado. Campos usados: `NUMERO_ORDEN = NUM(CNV_NUMERO)&'-'&NUM(ORDEN)`, `NVL_SERVICIO = UPPER(TRIM(CNV_TIPO_CONFIRMACION))&'-'&IF(UPPER(TRIM(CNV_MONEDA))<>'P','D','P')`, `CNV_NUMERO`, `CNV_SUCURSAL`, `CNV_VENTA_CANJE`, `ORDEN`, `CNV_PRODUCTOR`, `CNV_CONFIRMACION`, `CNV_ESPECIE`, `CNV_COSECHA`, `CNV_TIPO_CONFIRMACION`, `CNV_MONEDA`, `CNV_KILOS`, `KILOS_NETOS` (del ticket aplicado), `KILOS_FIJADOS`, `KILOS_LIQUIDADOS`, `KILOS_FIJADOS_PESOS`, `KILOS_PENDIENTES_LIQUIDAR`, `KILOS_PEND_FIJAR_PRECIO`, `FECHA_VTA_FIJACION`, `FECHA_FIJACION`, `FECHA_PAGO`, `APE_FECHA`, `TPL_TICKET` (`'ssss nnnnnnnn'`), `TICKET_SUCURSAL`, `TICKET_NUMERO`, `TIP_EXCLUYE_COBRO_GASTOS` ('Sí'/'No'), `ESTADO_PENDIENTE_LIQUIDACION` ('Liquidado'/'Pend.De Liquidar'), `KEY_CNV_ID`.
- **Estado_Final** (líneas 1678 a 1686). Tiene una fila por ticket (y por estado de liquidación del contrato). Campos: `ESTADO_LINK_TICKET` (`'ssss nnnnnnnn'`), `ESTADO_LIQUIDACION` (`ESTADO_PENDIENTE_LIQUIDACION`), `ESTADO_1` y `ESTADO_FINAL = IF(ISNULL(ESTADO_1),'Facturado',ESTADO_1)`. Valores posibles de `ESTADO_FINAL`: 'Pendiente de Aplicar', 'Pendiente de Confirmar', 'Pendiente de Condición', 'Confirmado', 'Facturado'.
- **PENDIENTES_FACTURAR**: `TICKET`, `PRODUCTOR_BALANZA`, `TIP_KILOS_NETOS`, etc.
- **PENDIENTES_APLICAR**: `PAP_PRODUCTOR`, `PAP_TICKET = MID(COMPROBANTE_A_APLICAR,4)`.
- **SIN_CONDICION**: `SC_TICKET`, `SC_CNV_PRODUCTOR`, `SC_KILOS_NETOS`, `CON_ESTADO_CONDICION` ('Pendiente de Confirmar' / 'Pendiente de Condición').
- **TICKETS_FACTURADOS**: `TKF_TICKET` y `APE_FECHA_FACTURADO` (`HTV_FECHA`).
- **CFV**: `CFV_ID`, `CNV_NUMERO`, `CNV_SUCURSAL`, `CNV_VENTA_CANJE`, `CNV_NO_LIQUIDAR`, `CFV_PREFIJO_CONDICION`, `CFV_NUMERO_CONDICION`.
- **PARAMETROS_GASTOS**: `PAB_*`, con `CFV_PREFIJO_CONDICION`/`CFV_NUMERO_CONDICION` como clave.

---

## 1. Pestaña "Pendiente de Fijar Precio" (líneas 1687 a 1808)

**Objetivo de negocio.** Listar los contratos de compra (confirmaciones de venta del productor) que tienen kilos con **precio pendiente de fijar** ("a fijar"). Para cada uno se muestran el estado de entrega, los tickets aplicados con su estado de liquidación y el plazo de fijación pactado.

### Fuentes

| Archivo | Ruta resuelta | Campos |
|---|---|---|
| DATA_PENDIENTES_FIJAR_PRECIO.QVD | `\\SRV-QV\D-QV\QLIKVIEW\APPS\QVD\EXT\DATA_PENDIENTES_FIJAR_PRECIO.QVD` | 56 campos `PFP_*`, listados abajo |
| DATA_PENDIENTE_ENTREGA.QVD | `...\QVD\EXT\DATA_PENDIENTE_ENTREGA.QVD` | `CNV_SUCURSAL`, `CNV_NUMERO`, `CNV_VENTA_CANJE`, `KG_PENDIENTE_ENTREGAR`, `KG_ASIGNADOS`, `KILOS_ENTREGADOS`, `KG_APLICADOS` |
| DATA_CONFIRMACIONES_VENTAS.QVD | `...\QVD\EXT\DATA_CONFIRMACIONES_VENTAS.QVD` | `CNV_ID`, `CNV_NUMERO` |
| DATA_CONFIRMACIONES_VENTAS_PLAZOS_F.QVD | `...\QVD\EXT\DATA_CONFIRMACIONES_VENTAS_PLAZOS_F.QVD` | `CVF_ID`, `CVF_FECHA_DESDE`, `CVF_FECHA_HASTA` |
| (residente) CONFIRMACIONES_VENTAS, Estado_Final | parte 1 | ver la sección 0 |

Campos que se toman de DATA_PENDIENTES_FIJAR_PRECIO (sin transformar):
`PFP_CNV_SUCURSAL, PFP_CNV_NUMERO, PFP_CNV_VENTA_CANJE, PFP_CONFIRMACION, PFP_CNV_FECHA_EMISION, PFP_CNV_PRODUCTOR, PFP_ENT_NOMBRE, PFP_CNV_ESPECIE, PFP_CNV_COSECHA, PFP_ECO_DESCRIPCION, PFP_CNV_DESTINO, PFP_PDE_DESCRIPCION, PFP_CNV_FECHA_ENTREGA_DESDE, PFP_CNV_OBSERVACIONES, PFP_CNV_MONEDA, PFP_CNV_PRECIO_QQ, PFP_CNV_KILOS, PFP_KILOS_FIJADOS, PFP_KILOS_LIQUIDADOS, PFP_KILOS_FIJADOS_PESOS, PFP_ORDEN, PFP_FECHA_VTA_FIJACION, PFP_KILOS, PFP_PRECIO, PFP_PRECIO_PUERTO, PFP_FECHA_FIJACION, PFP_TIPO_CAMBIO, PFP_PRECIO_PESOS, PFP_FECHA_PAGO, PFP_COMPROBANTE, PFP_CAN_IMPORTE_A_CANCELAR, PFP_ENT_CUIT, PFP_DESTINO_FIJACION, PFP_MONEDA_FIJACION, PFP_KILOS_PEND_FIJAR_PRECIO, PFP_CNV_TIPO_CONFIRMACION, PFP_KILOS_PENDIENTES_LIQUIDAR, PFP_CNV_FIRMADA, PFP_CAMPO_SUBCTTO, PFP_DSC_CAMPO_SUBCTTO, PFP_KILOS_SUBCTTO, PFP_CNV_USA_SUBCONTRATOS, PFP_ENTREGAS_DESDE, PFP_ENTREGAS_HASTA, PFP_PIZARRA_CIEGA, PFP_ZONA_PRODUCTOR, PFP_REGION_CUENTA, PFP_PLA_DESCRIPCION, PFP_CNV_PRECIO_FINANCIACION, PFP_CNV_PRECIO_DISCRIMINA_FINANC, PFP_CNV_TIPO_OPERACION, PFP_TOC_DESCRIPCION, PFP_CNV_EMITIDA, PFP_PLA_PLANTA, PFP_CNV_CONDICION_COMPRA, PFP_COC_DESCRIPCION`.

La carga no tiene filtro: el QVD ya viene filtrado desde el extractor.

### Lógica paso a paso

1. **PEND_FIJAR_PRECIO** = `NOCONCATENATE LOAD <56 campos> FROM DATA_PENDIENTES_FIJAR_PRECIO.QVD`.
2. **LEFT JOIN DATA_PENDIENTE_ENTREGA** por `PFP_CONFIRMACION`:
   ```
   NUM( CNV_SUCURSAL, '0000' ) & '-' & NUM( CNV_NUMERO, '00000000' ) & ' ' & TRIM( CNV_VENTA_CANJE ) AS PFP_CONFIRMACION,
   KG_PENDIENTE_ENTREGAR AS PFP_KG_PENDIENTE_ENTREGAR,
   KG_ASIGNADOS          AS PFP_KG_ASIGNADOS,
   KILOS_ENTREGADOS      AS PFP_KILOS_ENTREGADOS,
   KG_APLICADOS          AS PFP_KG_APLICADOS
   ```
   La clave tiene el formato `'0001-00012345 V'`. El campo `PFP_CONFIRMACION` del QVD debe venir con ese mismo formato.
3. **LEFT JOIN CONFIRMACIONES_VENTAS** (residente, DISTINCT) por (`PFP_CNV_NUMERO`, `PFP_ORDEN`):
   ```
   CNV_NUMERO AS PFP_CNV_NUMERO,
   ORDEN      AS PFP_ORDEN,
   NUM( TICKET_SUCURSAL, '0000' ) & ' ' & NUM( TICKET_NUMERO, '00000000' ) AS PFP_ESTADO_LINK_TICKET
   ```
   ⚠ Agrega **una fila por ticket aplicado** al contrato/orden: es una expansión intencional para mostrar tickets. ⚠ La clave **no incluye sucursal ni venta/canje**, así que dos contratos con el mismo número en distinta sucursal se cruzan.
4. **LEFT JOIN Estado_Final** por `PFP_ESTADO_LINK_TICKET`:
   ```
   ESTADO_LINK_TICKET AS PFP_ESTADO_LINK_TICKET,
   ESTADO_LIQUIDACION AS PFP_ESTADO_LIQUIDACION
   ```
   El resultado es 'Liquidado' o 'Pend.De Liquidar' para cada ticket.
5. **Plazos de fijación** (comentario "MAG 20180209: Cargo las fechas para despues concatenarlas"):
   - `CFV_AUX` = `LOAD DISTINCT CNV_ID, CNV_NUMERO FROM DATA_CONFIRMACIONES_VENTAS.QVD`.
   - `LEFT JOIN` por `CNV_ID` desde DATA_CONFIRMACIONES_VENTAS_PLAZOS_F:
     ```
     CVF_ID as CNV_ID,
     DATE( CVF_FECHA_DESDE, 'DD/MM/YYYY' ) AS CVF_FECHA_DESDE,
     DATE( CVF_FECHA_HASTA, 'DD/MM/YYYY' ) AS CVF_FECHA_HASTA
     ```
   - `LEFT JOIN( PEND_FIJAR_PRECIO )` por `PFP_CNV_NUMERO`:
     ```
     LOAD DISTINCT CNV_NUMERO AS PFP_CNV_NUMERO, CNV_ID, CVF_FECHA_DESDE, CVF_FECHA_HASTA
     RESIDENT CFV_AUX
     WHERE NOT ISNULL( CVF_FECHA_DESDE ) OR NOT ISNULL( CVF_FECHA_HASTA );
     ```
   - `DROP TABLE CFV_AUX`.
   - ⚠ La clave vuelve a ser **solo `CNV_NUMERO`**. Un número compartido por varios `CNV_ID` (otra sucursal, otro tipo de comprobante o un ajuste) multiplica filas y trae plazos ajenos. Si un contrato tiene varios plazos, también se generan varias filas: la intención era "concatenarlas" en la UI, con `Concat()`.

### Tabla resultante: `PEND_FIJAR_PRECIO`

Granularidad: fila del QVD × ticket aplicado × plazo de fijación.

| Campo | Significado |
|---|---|
| 56 campos `PFP_*` del QVD | Datos del contrato y de la fijación: kilos pactados, fijados, liquidados y pendientes de fijar precio; precios; fechas; planta; condición de compra; subcontratos, etc. |
| `PFP_KG_PENDIENTE_ENTREGAR`, `PFP_KG_ASIGNADOS`, `PFP_KILOS_ENTREGADOS`, `PFP_KG_APLICADOS` | Estado de entrega del contrato |
| `PFP_ESTADO_LINK_TICKET` | Ticket aplicado (`'ssss nnnnnnnn'`) |
| `PFP_ESTADO_LIQUIDACION` | Estado de liquidación del contrato/orden visto desde el ticket |
| `CNV_ID`, `CVF_FECHA_DESDE`, `CVF_FECHA_HASTA` | Plazo pactado para fijar precio |

Se asocia con `LINK` por `PFP_CNV_PRODUCTOR` y `PFP_CONFIRMACION`. RESUMEN la usa (sección 8.4).

---

## 2. Pestaña "Pendiente de Fijar Tipo de Cambio" (líneas 1809 a 2068)

**Objetivo de negocio.** Contratos en moneda extranjera (dólar) cuyo precio ya está fijado en USD pero con **tipo de cambio pendiente** ("pesificación" pendiente). La pestaña calcula cuántos kilos ya entregados quedan sin pesificar, los plazos de fijación, la fecha límite para fijar el tipo de cambio y el comercial responsable.

La pestaña empieza con el comentario `//reveer`, que indica que el autor la consideraba pendiente de revisión.

### Fuentes

| Archivo | Ruta resuelta | Campos |
|---|---|---|
| DATA_PEND_FIJAR_TC_CORREGIDO.QVD | `\\SRV-QV\D-QV\QLIKVIEW\APPS\QVD\EXT\DATA_PEND_FIJAR_TC_CORREGIDO.QVD` | `LOAD *`. El esquema no figura en el script. Campos que se usan: `PFTC_CNV_VENTA_CANJE, PFTC_CNV_SUCURSAL, PFTC_CNV_NUMERO, PFTC_ORDEN, PFTC_KILOS, PFTC_CNV_KILOS, PFTC_CNV_TIPO_CONFIRMACION, PFTC_ENTREGAS_HASTA, PFTC_CNV_PRODUCTOR, PFTC_CONFIRMACION` (los dos últimos en LINK). Es probable que el resto coincida con los 56 campos `PFTC_*` de la versión anterior. |
| Entidades.QVD | `\\SRV-QV\D-QV\QLIKVIEW\APPS\COMMON\DATA\_BASE\Entidades.QVD` | `ENT_CODIGO, ENT_NOMBRE, ENT_CODIGO_VENDEDOR, ENT_ULTIMO_SCORING, ENT_ULTIMO_SCORING_FECHA, ENT_TIPO_ENTIDAD, ENT_PROVEEDOR_CTA_Y_ORDEN` |
| PADRON_SISA.QVD | `...\DATA\_BASE\PADRON_SISA.QVD` | `ESTADO_CUIT, TIPO_ENTIDAD, CODIGO_ENTIDAD, FECHA_CAMBIO` |
| DATA_APLICACIONES_ENTREGAS.QVD | `...\QVD\EXT\DATA_APLICACIONES_ENTREGAS.QVD` | `APE_CNV_NUMERO, APE_CNV_SUCURSAL, APE_COMPROBANTE, APE_KILOS_NETOS, APE_NUMERO` |
| CONFIRMACIONES_VENTAS_FTC.QVD | `...\DATA\_BASE\CONFIRMACIONES_VENTAS_FTC.QVD` | `CFT_ID, CFT_FECHA_HASTA_TC` |
| CONFIRMACIONES_VENTAS.QVD | `...\DATA\_BASE\CONFIRMACIONES_VENTAS.QVD` | `CNV_ID, CNV_NUMERO, CNV_SUCURSAL, CNV_CODIGO_COMPROBANTE, CNV_FECHA_HASTA_TC` |
| DATA_PLAZOS_FIJACION_CNV.QVD | `\\SRV-QV\D-QV\QLIKVIEW\APPS\QVD\EXT\Gestion de Compras de Granos\DATA_PLAZOS_FIJACION_CNV.QVD` | `CNV_NUMERO, CNV_SUCURSAL, MIN_FIJACION_DESDE, MAX_FIJACION_HASTA` |
| DATA_RT_APLICADOS_CNV.QVD | `...\QVD\EXT\Gestion de Compras de Granos\DATA_RT_APLICADOS_CNV.QVD` | `CNV_NUM, CNV_SUC, KILOS_NETOS` (kilos de transferencia, según un comentario de la versión anterior) |
| DATA_FIJACIONES_PESIFICACIONES.qvd | `...\QVD\EXT\Gestion de Compras de Granos\DATA_FIJACIONES_PESIFICACIONES.qvd` | `CNV_SUCURSAL, CNV_NUMERO, KILOS_FIJADOS, KILOS_PESIFICADOS, KILOS_PENDIENTES_PESIFICAR, PRECIO_PROMEDIO, IMPORTE_PENDIENTE` |

### Lógica paso a paso

**2.1 `PEND_FIJAR_TC_AUX`**
```
LOAD *, PFTC_CNV_NUMERO &'-'& PFTC_CNV_SUCURSAL AS KEY_CNV_AUX_2
FROM DATA_PEND_FIJAR_TC_CORREGIDO.QVD
//WHERE ISNULL( PFTC_TIPO_CAMBIO )  AND PFTC_CNV_NUMERO=147778   <- comentado
```
No hay filtro. `KEY_CNV_AUX_2` tiene la forma `numero-sucursal`, sin ceros a la izquierda y **sin venta/canje** ⚠.

**2.2 `KILOS_PENDIENTES_FIJAR_TC`**: agrega por (`PFTC_CNV_VENTA_CANJE, PFTC_CNV_SUCURSAL, PFTC_CNV_NUMERO, PFTC_ORDEN`):
```
SUM( PFTC_KILOS ) AS PFTC_KILOS_PENDIENTES_FIJAR_TC
//SUM(PFTC_CNV_KILOS-PFTC_KILOS_FIJADOS_PESOS)  <- alternativa comentada
```

**2.3 `Entidades`** (temporal; bloque "AGREGADO 1711"):
```
TRIM( ENT_CODIGO )        AS LINK_PRODUCTOR,
ENT_NOMBRE                AS NOMBRE_PRODUCTOR,
ENT_CODIGO_VENDEDOR       AS RESP_COMERCIAL,
ENT_ULTIMO_SCORING        AS SISA,
ENT_ULTIMO_SCORING_FECHA  AS SISA_FECHA
FROM Entidades.QVD WHERE ENT_TIPO_ENTIDAD = 3;          -- 3 = productor
LEFT JOIN (RESP_COMERCIAL):
  ENT_CODIGO AS RESP_COMERCIAL, ENT_NOMBRE AS NOMB_RESP_COMERCIAL
  FROM Entidades.QVD WHERE ENT_PROVEEDOR_CTA_Y_ORDEN = 'Ve';   -- vendedores/comerciales
LEFT JOIN (LINK_PRODUCTOR):
  LOAD DISTINCT ESTADO_CUIT, TIPO_ENTIDAD, CODIGO_ENTIDAD, trim(CODIGO_ENTIDAD) as LINK_PRODUCTOR, FECHA_CAMBIO
  FROM PADRON_SISA.QVD;
```
⚠ Si PADRON_SISA guarda historia (varias `FECHA_CAMBIO` por entidad), `Entidades` queda con varias filas por productor. Ver el paso 2.7.

**2.4 `PEND_FTC_ENTREGAS_AUX`**: una fila por aplicación de entrega.
```
APE_CNV_NUMERO & '-' & APE_CNV_SUCURSAL                         AS KEY_CNV_AUX_2,
if(APE_COMPROBANTE = 'AN', APE_KILOS_NETOS * -1 ,APE_KILOS_NETOS) AS PFTC_APE_KILOS_NETOS_2,   -- anulaciones restan
if(APE_COMPROBANTE = 'AN', APE_KILOS_NETOS * 1 ,APE_KILOS_NETOS)  AS PFTC_APE_KILOS_NETOS_3,   -- anulaciones suman (bruto)
if(APE_COMPROBANTE = 'AN', APE_KILOS_NETOS * 0 ,APE_KILOS_NETOS)  AS PFTC_APE_KILOS_NETOS_4,   -- anulaciones se ignoran
APE_NUMERO                                                       AS PFTC_APE_NUMERO_2
```
El script pone `noconcatenate` **antes** de la etiqueta. Es sintaxis atípica, pero no tiene efecto práctico porque ninguna tabla previa tiene el mismo set de campos.

**2.5 `FECHA_HASTA_TC`**: fecha límite para fijar el tipo de cambio, por contrato.
- `FECHA_HASTA_TC_A_FIJAR` = `MAX(CFT_FECHA_HASTA_TC) AS FECHA_HASTA_TC` agrupado por `CFT_ID` (CONFIRMACIONES_VENTAS_FTC), con
  `INNER JOIN` por `CFT_ID = CNV_ID` desde CONFIRMACIONES_VENTAS.QVD (vData) `WHERE MATCH( CNV_CODIGO_COMPROBANTE, 'AF', 'FF', 'AI', 'AQ' )`. Agrega `KEY_CNV_AUX_2 = CNV_NUMERO & '-' & CNV_SUCURSAL`.
- `FECHA_HASTA_TC` = `KEY_CNV_AUX_2, FECHA_HASTA_TC` de la tabla anterior,
  **CONCATENATE** `CNV_NUMERO & '-' & CNV_SUCURSAL AS KEY_CNV_AUX_2, CNV_FECHA_HASTA_TC AS FECHA_HASTA_TC` desde CONFIRMACIONES_VENTAS.QVD `WHERE MATCH( CNV_CODIGO_COMPROBANTE, 'VD', 'VF', 'VM', 'VX', 'VQ' )`.
- Interpretación: en los contratos "a fijar" (AF, FF, AI, AQ) la fecha sale de las fijaciones (máximo); en los contratos de venta directos (VD, VF, VM, VX, VQ), de la cabecera.

**2.6 `PEND_FIJAR_TC_AUX2`** = `LOAD * RESIDENT PEND_FIJAR_TC_AUX`, más un
`INNER JOIN` con `KILOS_PENDIENTES_FIJAR_TC WHERE PFTC_KILOS_PENDIENTES_FIJAR_TC <> 0` por (`PFTC_CNV_VENTA_CANJE, PFTC_CNV_SUCURSAL, PFTC_CNV_NUMERO, PFTC_ORDEN`).
**Efecto: se descartan los grupos contrato+orden cuya suma de `PFTC_KILOS` es 0.**

El bloque que traía `PFTC_CNV_ID`, `PFTC_ESTADO_LINK_TICKET` y `PFTC_ESTADO_LIQUIDACION` desde CONFIRMACIONES_VENTAS y Estado_Final está **comentado** (`/* ... */`).

**2.7 Joins sucesivos sobre `PEND_FIJAR_TC_AUX2`** (todos LEFT):

| # | Clave | Campos agregados | Fórmula |
|---|---|---|---|
| a | `KEY_CNV_AUX_2` | `PFTC_KILOS_ENTREGADOS`, `PFTC_KILOS_ENTREGADOS_REAL1`, `PFTC_KILOS_ENTREGADOS_REAL2` | `SUM( PFTC_APE_KILOS_NETOS_2 / _3 / _4 )` de `PEND_FTC_ENTREGAS_AUX`, `GROUP BY KEY_CNV_AUX_2` |
| b | `KEY_CNV_AUX_2` (`CNV_NUMERO & '-' & CNV_SUCURSAL`) | `PFTC_MIN_FIJACION_DESDE`, `PFTC_MAX_FIJACION_HASTA` | `MIN_FIJACION_DESDE`, `MAX_FIJACION_HASTA` de DATA_PLAZOS_FIJACION_CNV |
| c | `KEY_CNV_AUX_2` (`NUM( CNV_NUM ) & '-' & NUM( CNV_SUC )`) | `PFTC_KILOS_RT` | `KILOS_NETOS` de DATA_RT_APLICADOS_CNV ⚠ sin agregar: si hay varias filas por contrato, multiplica |
| d | `PFTC_CNV_PRODUCTOR` (`= LINK_PRODUCTOR = TRIM(ENT_CODIGO)`) | `PFTC_NOMBRE_PRODUCTOR`, `PFTC_COMERCIAL_ID`, `PFTC_COMERCIAL_NOMBRE` | desde `Entidades` ⚠ hay duplicados por PADRON_SISA (paso 2.3); además, un número contra un texto recortado (`TRIM`) puede no asociar |
| e | `KEY_CNV_AUX_2` | `PFTC_FECHA_HASTA_TC` | `IF( FECHA_HASTA_TC = 0, NULL(), FECHA_HASTA_TC )` |

Después: `DROP TABLE PEND_FIJAR_TC_AUX, PEND_FTC_ENTREGAS_AUX, Entidades, FECHA_HASTA_TC;`

**2.8 `PEND_FIJAR_TC_AUX3`** = `LOAD *` más estos campos:
```
IF(IF(ISNULL(PFTC_KILOS_ENTREGADOS),0,PFTC_KILOS_ENTREGADOS)<PFTC_KILOS_PENDIENTES_FIJAR_TC,
   IF(ISNULL(PFTC_KILOS_ENTREGADOS),0,PFTC_KILOS_ENTREGADOS),
   PFTC_KILOS_PENDIENTES_FIJAR_TC)                                   AS PFTC_KG_PENDIENTES_FIJAR_TC_ENTREGADO_OLD,
   -- = MIN(entregados (null->0), pendientes de fijar TC)
IF( PFTC_CNV_KILOS - PFTC_KILOS_ENTREGADOS <= 10000,
    IF( PFTC_KILOS_ENTREGADOS = 0, 'No', 'Si' ),
    'No' )                                                           AS PFTC_ENTREGADO,
   -- "entregado" = faltan 10.000 kg o menos y hubo alguna entrega. Si no hay entregas (NULL) -> 'No'
CEIL( MONTH( PFTC_ENTREGAS_HASTA ) / 6 )                             AS PFTC_SEMESTRE,  -- 1 = ene-jun, 2 = jul-dic
NUM( MONTH( PFTC_ENTREGAS_HASTA ) )                                  AS PFTC_MES,
YEAR( PFTC_ENTREGAS_HASTA )                                          AS PFTC_AÑO,
PFTC_CNV_TIPO_CONFIRMACION & ' ' & NUM( PFTC_CNV_SUCURSAL, '0000' ) & '-' & NUM( PFTC_CNV_NUMERO, '00000000' ) AS PFTC_COMPROBANTE,  -- ej. 'VD 0001-00012345'
NUM(PFTC_CNV_SUCURSAL) & '%%' & NUM(PFTC_CNV_NUMERO)                 AS KEY_PFTC
```
El comentario `//PFTC_CNV_KILOS ES LO PACTADO` indica que `PFTC_CNV_KILOS` son los kilos pactados.

A continuación, `LEFT JOIN` por `KEY_PFTC` desde DATA_FIJACIONES_PESIFICACIONES (`NUM( CNV_SUCURSAL ) & '%%' & NUM( CNV_NUMERO )`):
```
KILOS_FIJADOS                       AS PFTC_KILOS_FIJADOS2,
KILOS_PESIFICADOS                   AS PTFC_KILOS_PESIFICADOS,      -- ojo: prefijo "PTFC" (typo)
KILOS_PENDIENTES_PESIFICAR          AS PFTC_KILOS_PENDIENTES_PESIFICAR,
NUM( PRECIO_PROMEDIO, '#.##0,00' )  AS PFTC_PRECIO2,
IMPORTE_PENDIENTE                   AS PFTC_IMPORTE
```
Luego: `DROP TABLE PEND_FIJAR_TC_AUX2; DROP TABLE KILOS_PENDIENTES_FIJAR_TC;`

**2.9 `PEND_FIJAR_TC`** (final) = `LOAD *` más:
```
if(PFTC_CNV_TIPO_CONFIRMACION = 'VM' and if(isnull(PFTC_KILOS_ENTREGADOS),0,PFTC_KILOS_ENTREGADOS) < if(isnull(PFTC_CNV_KILOS),0,PFTC_CNV_KILOS),
   'NO ENTREGADO', 'ENTREGADO')                                       AS PFTC_FILTRO,
   -- solo los VM (venta mercado?) con entrega incompleta quedan como 'NO ENTREGADO'
if( nz(PTFC_KILOS_PESIFICADOS) > nz(PFTC_KILOS_ENTREGADOS), 0,
    nz(PFTC_KILOS_ENTREGADOS) - nz(PTFC_KILOS_PESIFICADOS) )          AS PFTC_KG_PENDIENTES_FIJAR_TC_ENTREGADO
   -- = MAX(0, entregados - pesificados)   (nz = null->0)
```
`DROP TABLE PEND_FIJAR_TC_AUX3`.

### Tabla resultante: `PEND_FIJAR_TC`

Granularidad: la del QVD CORREGIDO, sin los contrato+orden con suma 0.

| Campo | Significado |
|---|---|
| `PFTC_*` (del QVD) | Datos del contrato y de la fijación en USD |
| `KEY_CNV_AUX_2`, `KEY_PFTC` | Claves técnicas del contrato (`num-suc` y `suc%%num`) |
| `PFTC_KILOS_PENDIENTES_FIJAR_TC` | Σ `PFTC_KILOS` por contrato/orden |
| `PFTC_KILOS_ENTREGADOS` (neto de anulaciones), `_REAL1` (bruto), `_REAL2` (sin anulaciones) | Kilos entregados al contrato. ⚠ Se repiten en cada fila del contrato: no se pueden sumar entre filas |
| `PFTC_MIN_FIJACION_DESDE`, `PFTC_MAX_FIJACION_HASTA` | Ventana de fijación |
| `PFTC_KILOS_RT` | Kilos de transferencias aplicados |
| `PFTC_NOMBRE_PRODUCTOR`, `PFTC_COMERCIAL_ID`, `PFTC_COMERCIAL_NOMBRE` | Productor y comercial |
| `PFTC_FECHA_HASTA_TC` | Fecha límite para fijar el tipo de cambio |
| `PFTC_KG_PENDIENTES_FIJAR_TC_ENTREGADO_OLD` | MIN(entregado, pendiente de fijar TC). Fórmula anterior |
| `PFTC_ENTREGADO` | 'Si'/'No' (tolerancia de 10.000 kg) |
| `PFTC_SEMESTRE`, `PFTC_MES`, `PFTC_AÑO` | Período de `PFTC_ENTREGAS_HASTA` |
| `PFTC_COMPROBANTE` | 'TT ssss-nnnnnnnn' ⚠ si el QVD ya trae `PFTC_COMPROBANTE`, `LOAD *, … AS PFTC_COMPROBANTE` falla por campo duplicado. Como el script corre, el QVD CORREGIDO no debería traerlo (la versión anterior sí lo leía del QVD) |
| `PFTC_KILOS_FIJADOS2`, `PTFC_KILOS_PESIFICADOS`, `PFTC_KILOS_PENDIENTES_PESIFICAR`, `PFTC_PRECIO2`, `PFTC_IMPORTE` | Fijaciones y pesificaciones del contrato |
| `PFTC_FILTRO` | 'NO ENTREGADO' / 'ENTREGADO' |
| `PFTC_KG_PENDIENTES_FIJAR_TC_ENTREGADO` | **Indicador principal**: kilos entregados todavía sin pesificar, igual a MAX(0, entregado − pesificado) |

Se asocia con `LINK` por `PFTC_CNV_PRODUCTOR` y `PFTC_CONFIRMACION`. RESUMEN la usa (sección 8.4).

---

## 3. Pestaña "Pendiente de Fijar TC Aux: Tabla 2" (líneas 2069 a 2121)

**Todo el código está comentado** en la versión nueva y no genera nada. En la versión anterior armaba `APP_AUX` y una segunda `PEND_FIJAR_TC_AUX` con `KEY_APLICACIONES`, `PFTC_APE_*_2` (máxima fecha y suma de kilos por aplicación), que después consumía "Detalle de Contratos PFTC". Esa lógica quedó reemplazada por los pasos 2.4 y 2.7a.

---

## 4. Pestaña "Pendientes de Certificar" (líneas 2122 a 2363)

**Objetivo de negocio.** Listar los tickets de balanza (ingresos y egresos de planta) **pendientes de certificar**: tickets cuyos gastos ya se facturaron (o que no cobran gastos) y que tienen análisis de calidad (factor ≠ 0). Para cada uno se muestran el motivo, el CTG o carta de porte electrónica (AFIP) y las observaciones manuales.

### Fuentes

| Archivo | Ruta resuelta | Campos |
|---|---|---|
| DATA_TICKETS.QVD | `...\QVD\EXT\DATA_TICKETS.QVD` | `TIP_SUCURSAL, TIP_NUMERO, TIP_KILOS_NETOS, TIP_EXCLUYE_COBRO_GASTOS` |
| DATA_TICKETS_HISTORICOS.QVD | `...\QVD\EXT\DATA_TICKETS_HISTORICOS.QVD` | `THI_SUCURSAL, THI_NUMERO, THI_KILOS_NETOS, THI_EXCLUYE_COBRO_GASTOS` |
| DATA_APLICACIONES_ENTREGAS.QVD | `...\QVD\EXT\` | `APE_CNV_SUCURSAL, APE_CNV_NUMERO, APE_CNV_VENTA_CANJE, APE_SUCURSAL, APE_NUMERO, APE_KILOS_BRUTOS, APE_KILOS_CALIDAD, APE_KILOS_HUMEDAD, APE_KILOS_NETOS, APE_KILOS_TARA, APE_KILOS_TOTAL` |
| DATA_CONFIRMACIONES_VENTAS.QVD | `...\QVD\EXT\` | `CNV_SUCURSAL, CNV_NUMERO, CNV_VENTA_CANJE, CNV_TIPO_CONFIRMACION` |
| DATA_TKS_PENDIENTES_CERTIFICAR.QVD | `...\QVD\EXT\` | `TIP_*`, `CAM_DESCRIPCION, ECO_DESCRIPCION, PLA_DESCRIPCION, TICKET, COD_DESTINO, DSC_DESTINO, DESCRIPCIÓN_LOTE, INDICADOR, IPL_GRADO, IPL_FACTOR, PRODUCTOR_BALANZA, NOMBRE_PRODUCTOR_BALANZA, ESTADO_TICKET` |
| Ingresos_plantas.QVD | `...\QVD\EXT\Ingresos_plantas.QVD` | `IPL_CTG, IPL_NUMERO_COMP_EXTERNO, IPL_PLANTA, IPL_OBSERVACIONES_CARGA` |
| Egresos_plantas.QVD | `...\QVD\EXT\Egresos_plantas.QVD` | `EPL_CTG, EPL_NUMERO_COMP_EXTERNO` |
| DATA_PENDIENTE_ENTREGA.QVD | `...\QVD\EXT\` | `CNV_SUCURSAL, CNV_NUMERO, CNV_VENTA_CANJE, KG_PENDIENTE_ENTREGAR` |
| Excel de observaciones de certificaciones | `\\SRV-QV\D-QV\QLIKVIEW\APPS\INTERFACES\Gestion Compra de Granos - Observaciones - Certificaciones.xlsx`, Sheet1 | `Ticket, Observaciones` |
| CTG.QVD | `\\SRV-QV\D-QV\QLIKVIEW\APPS\COMMON\DATA\ACOPIO\GESTION DE COMPRA DE GRANOS\CTG.QVD` | `ctg, status, requester, cp, species, exchangerCuit, season, code` |
| species.QVD | `\\SRV-QV\D-QV\QLIKVIEW\APPS\COMMON\DATA\_BASE\MySQL\logistica\species.QVD` | `name, short` |
| (residente) Estado_Final | parte 1 | `ESTADO_FINAL, ESTADO_LINK_TICKET` |

### Lógica paso a paso

**4.1 `TICKETS_AUX0`**: unión de los tickets actuales e históricos (OUTER JOIN por `TPL_TICKET`).
```
NUM( TIP_SUCURSAL, '0000' ) & ' ' & NUM( TIP_NUMERO, '00000000' ) AS TPL_TICKET, TIP_KILOS_NETOS, TIP_EXCLUYE_COBRO_GASTOS
OUTER JOIN
NUM( THI_SUCURSAL, '0000') & ' ' & NUM( THI_NUMERO, '00000000' ) AS TPL_TICKET, THI_KILOS_NETOS, THI_EXCLUYE_COBRO_GASTOS
```

**4.2 `TICKETS_AUX`** = `TICKETS_AUX0`, más:
- `LEFT JOIN` (DISTINCT) DATA_APLICACIONES_ENTREGAS por `TPL_TICKET` (`NUM(APE_SUCURSAL,'0000')&' '&NUM(APE_NUMERO,'00000000')`). Agrega `CNV_TKS_CONFIRMACION = NUM(APE_CNV_SUCURSAL,'0000')&'-'&NUM(APE_CNV_NUMERO,'00000000')&' '&TRIM(APE_CNV_VENTA_CANJE)`, los `PCERT_APE_KILOS_*` (BRUTOS, CALIDAD, HUMEDAD, NETOS, TARA, TOTAL) y `'A' AS PCERT_TKT_APLICADO`. ⚠ Genera una fila por ticket × contrato aplicado.
- `LEFT JOIN` (DISTINCT) DATA_CONFIRMACIONES_VENTAS por `CNV_TKS_CONFIRMACION`. Agrega `CNV_TIPO_CONFIRMACION AS PCERT_TIPO_CONFIRMACION`.
- `DROP TABLE TICKETS_AUX0`. **`TICKETS_AUX` sigue viva y la usa la pestaña de Liquidaciones**.

**4.3 `PEND_CERT_AUX`** (DISTINCT) desde DATA_TKS_PENDIENTES_CERTIFICAR `WHERE TIP_COSECHA > 1213` (campañas posteriores a 2012/13):
```
NUM( TIP_SUCURSAL, '0000' ) & ' ' & NUM( TIP_NUMERO,' 00000000' ) AS PCERT_TICKET,   -- ⚠ ver bug B1
TIP_SUCURSAL AS PCERT_TIP_SUCURSAL, TIP_NUMERO AS PCERT_TIP_NUMERO, TIP_CAMPO AS PCERT_TIP_CAMPO, TIP_LOTE AS PCERT_TIP_LOTE,
CAM_DESCRIPCION AS PCERT_CAM_DESCRIPCION, TIP_ESPECIE AS PCERT_TIP_ESPECIE, TIP_COSECHA AS PCERT_TIP_COSECHA,
ECO_DESCRIPCION AS PCERT_ECO_DESCRIPCION, TIP_FECHA AS PCERT_TIP_FECHA, TIP_PLANTA AS PCERT_TIP_PLANTA,
PLA_DESCRIPCION AS PCERT_PLA_DESCRIPCION, TIP_KILOS_NETOS AS PCERT_TIP_KILOS_NETOS,
TIP_CODIGO_COMP_EXTERNO AS PCERT_TIP_CODIGO_COMP_EXTERNO, TIP_SUCURSAL_COMP_EXTERNO AS PCERT_TIP_SUCURSAL_COMP_EXTERNO,
TIP_NUMERO_COMP_EXTERNO AS PCERT_TIP_NUMERO_COMP_EXTERNO,       -- nº carta de porte
TIP_NUMERO_COMP_EXTERNO AS PCERT_TIP_NUMERO_COMP_EXTERNO_ING,   -- copia para el join con ingresos
TIP_NUMERO_COMP_EXTERNO AS PCERT_TIP_NUMERO_COMP_EXTERNO_EG,    -- copia para el join con egresos
TICKET AS PCERT_TICKET2, COD_DESTINO AS PCERT_COD_DESTINO, DSC_DESTINO AS PCERT_DSC_DESTINO,
DESCRIPCIÓN_LOTE AS PCERT_DESCRIPCIÓN_LOTE, INDICADOR AS PCERT_INDICADOR, IPL_GRADO AS PCERT_IPL_GRADO,
IPL_FACTOR AS PCERT_IPL_FACTOR,
IF( IPL_FACTOR = 0, 'NO', 'SI' ) AS PCERT_CALIDAD,               -- NULL -> 'SI' (comparación con NULL = falso)
PRODUCTOR_BALANZA AS PCERT_PRODUCTOR, NOMBRE_PRODUCTOR_BALANZA AS PCERT_NOMBRE_PRODUCTOR_BALANZA,
ESTADO_TICKET AS PCERT_ESTADO_TICKET,
'PC' AS PCERT_PENDIENTE_CERTIFICAR
```

**4.4 Joins sobre `PEND_CERT_AUX`** (LEFT):
- Ingresos_plantas, por `PCERT_TIP_NUMERO_COMP_EXTERNO_ING = IPL_NUMERO_COMP_EXTERNO`. Agrega `IPL_CTG` y
  `IF( ( IPL_PLANTA > 1000 ) AND ( IPL_PLANTA < 2000 ), IPL_OBSERVACIONES_CARGA, NULL() ) AS PCERT_OBSERVACIONES_ACONDICIONADORA` (las plantas 1001 a 1999 serían acondicionadoras). ⚠ La clave es solo el número de carta de porte, sin prefijo ni año.
- Egresos_plantas, por `PCERT_TIP_NUMERO_COMP_EXTERNO_EG = EPL_NUMERO_COMP_EXTERNO`. Agrega `EPL_CTG`.
- Estado_Final, por `PCERT_TICKET = ESTADO_LINK_TICKET`. Agrega `ESTADO_FINAL AS ESTADO_FINAL_TICKET_PRE`.
- TICKETS_AUX, por `PCERT_TICKET = TPL_TICKET`. Agrega:
  ```
  IF( TIP_EXCLUYE_COBRO_GASTOS = 'Sí' OR THI_EXCLUYE_COBRO_GASTOS = 'Sí', 'Sí', 'No') AS PCERT_EXCLUYE_COBRO_GASTOS,
  CNV_TKS_CONFIRMACION, PCERT_TIPO_CONFIRMACION, PCERT_APE_KILOS_BRUTOS, ..._CALIDAD, ..._HUMEDAD, ..._NETOS, ..._TARA, ..._TOTAL, PCERT_TKT_APLICADO
  ```

**4.5 `PEND_CERT_AUX2`** (DISTINCT) = `*` más:
```
IF( PCERT_ESTADO_TICKET = 'Facturado' OR ESTADO_FINAL_TICKET_PRE = 'Facturado'
    OR ISNULL( ESTADO_FINAL_TICKET_PRE ) OR TRIM( ESTADO_FINAL_TICKET_PRE ) = '',
      IF( PCERT_EXCLUYE_COBRO_GASTOS = 'Sí', 'No Cobra Gastos', '-' ),
      IF( PCERT_PRODUCTOR = 100000, 'Prod. Propia', ESTADO_FINAL_TICKET_PRE )
)                                                                         AS PC_MOTIVO,
IF( PCERT_ESTADO_TICKET = 'Facturado' or ESTADO_FINAL_TICKET_PRE = 'Facturado'
    OR ISNULL( ESTADO_FINAL_TICKET_PRE ) OR TRIM( ESTADO_FINAL_TICKET_PRE ) = '' OR PCERT_EXCLUYE_COBRO_GASTOS = 'Sí', 'SI', 'NO') AS PC_FACTURADO,
IF( PCERT_TIP_PLANTA > 9900, EPL_CTG, IPL_CTG )                           AS PC_CTG,          -- plantas > 9900 = egresos
IF( ISNULL( ESTADO_FINAL_TICKET_PRE ), 'Facturado', ESTADO_FINAL_TICKET_PRE ) AS ESTADO_FINAL_TICKET
```
- `PC_MOTIVO` explica por qué el ticket no se puede certificar. El productor 100000 es Tomás Hnos (producción propia). Si el ticket no tiene estado en Estado_Final, se lo considera facturado.
- `DROP FIELD ESTADO_FINAL_TICKET_PRE`.
- `LEFT JOIN` (DISTINCT) DATA_PENDIENTE_ENTREGA por `CNV_TKS_CONFIRMACION`. Agrega `KG_PENDIENTE_ENTREGAR AS PCERT_KILOS_PENDIENTES`.
- `DROP TABLE PEND_CERT_AUX`.

**4.6 `PEND_CERT_AUX3`** (DISTINCT `*`), más `LEFT JOIN` con el Excel de observaciones de certificaciones: `Ticket AS PCERT_TICKET, Observaciones AS PCERT_OBSERVACIONES`. Después `DROP PEND_CERT_AUX2`.

**4.7 `PEND_CERT`** (final, DISTINCT) = `*` más:
```
IF( PC_FACTURADO = 'NO', 'NO',
    IF( ISNULL( PCERT_IPL_FACTOR ) OR PCERT_IPL_FACTOR = 0 OR PCERT_CALIDAD = 'NO', 'NO', 'SI' ) ) AS PC_PEND_CERTIFICAR
```
Luego `LEFT JOIN` (DISTINCT) TICKETS_AUX por `PCERT_TICKET`:
`IF( ISNULL( TIP_KILOS_NETOS ), THI_KILOS_NETOS, TIP_KILOS_NETOS ) AS PCERT_KILOS_TICKET`. Después `DROP PEND_CERT_AUX3`.

**4.8 `CTG`**: CTG de AFIP cargados por logística. El comentario del script dice: "Se espera status = 2 (confirmacion definitiva) y code = A (productor)".
```
ctg AS PC_CTG, status AS CTG_STATUS, LEFT( requester, 11 ) AS CTG_REQUESTER, cp AS CTG_CP,
species AS CTG_SPECIES, LEFT( exchangerCuit, 11 ) AS CTG_EXCHANGER, REPLACE( season, '-', '' ) AS CTG_SEASON, code AS CTG_CODE
FROM CTG.QVD WHERE EXISTS( 'PC_CTG', ctg );        -- solo CTG presentes en PEND_CERT
INNER JOIN  name AS CTG_SPECIES, short AS CTG_SPECIES_ALG  FROM species.QVD;   -- ⚠ descarta los CTG cuya especie no está en species
```
El filtro por status y code no se aplica en el script. Quedará en la UI.

**4.9 `CP_AFIP`**: el mismo CTG.QVD, pero asociado por número de carta de porte.
```
ctg AS CP_CTG, status AS CP_STATUS, LEFT( requester, 11 ) AS CP_REQUESTER,
NUM( RIGHT( cp, 8 ) ) AS PCERT_TIP_NUMERO_COMP_EXTERNO,     -- últimos 8 dígitos de la CP = clave de asociación con PEND_CERT
species AS CP_SPECIES, LEFT( exchangerCuit, 11 ) AS CP_EXCHANGER, REPLACE( season, '-', '' ) AS CP_SEASON, code AS CP_CODE
FROM CTG.QVD WHERE EXISTS( 'PCERT_TIP_NUMERO_COMP_EXTERNO', NUM( RIGHT( cp, 8 ) ) );
INNER JOIN name AS CP_SPECIES, short AS CP_SPECIES_ALG FROM species.QVD;
```

### Tablas resultantes
- **`PEND_CERT`**: una fila por ticket pendiente × contrato aplicado. Campos `PCERT_*`, `PC_MOTIVO`, `PC_FACTURADO`, `PC_CTG`, `ESTADO_FINAL_TICKET`, `PC_PEND_CERTIFICAR` (**indicador: 'SI' = certificable**), `PCERT_KILOS_PENDIENTES`, `PCERT_OBSERVACIONES`, `PCERT_KILOS_TICKET`, `CNV_TKS_CONFIRMACION`, `IPL_CTG`, `EPL_CTG`, `PCERT_TIP_NUMERO_COMP_EXTERNO(_ING/_EG)`.
- **`CTG`**: se asocia con PEND_CERT por `PC_CTG`.
- **`CP_AFIP`**: se asocia con PEND_CERT por `PCERT_TIP_NUMERO_COMP_EXTERNO`.

---

## 5. Pestaña "Liquidaciones Parciales y Finales" (líneas 2364 a 2545)

**Objetivo de negocio.** Controlar los contratos con **liquidaciones parciales** que todavía no tienen la liquidación final. La pestaña muestra kilos y montos liquidados, kilos pendientes de entrega, kilos pactados, observaciones y cuántos kilos de los tickets están certificados o pendientes de certificar. El último día de cada mes guarda una foto para control de costos.

### Fuentes

| Archivo | Ruta resuelta | Campos |
|---|---|---|
| Excel de exclusiones | `\\SRV-QV\D-QV\QLIKVIEW\APPS\INTERFACES\LiquidacionesDeParcialesyFinales-Excluidas.xls`, Sheet1$ | `Parcial` |
| DATA_LIQUIDACIONES.QVD | `...\QVD\EXT\` | `LIQ_CNV_SUCURSAL, LIQ_CNV_NUMERO, LIQ_CNV_VENTA_CANJE, LIQ_PREFIJO, LIQ_NUMERO_LIQUIDACION, LIQ_FECHA, LIQ_PESO_NETO, LIQ_IMPORTE_BRUTO, LIQ_NUMERO_LIQUIDACION_1, LIQ_NUMERO_INTERNO, LIQ_NUMERO_CERTIFICADO, LIQ_TIPO_LIQUIDACION_PF` |
| DATA_LIQUIDACIONES_PARC_FINALES.QVD | `...\QVD\EXT\` | `HBC_FECHA, HBC_ESPECIE, HBC_COSECHA, HBC_PRODUCTOR, HBC_PESO_NETO, HBC_IMPORTE_BRUTO, HBC_PREFIJO, HBC_NUMERO_LIQUIDACION, PARCIAL, PORCENTAJE, CONFIRMACION, CNV_TIPO_CONFIRMACION` |
| DATA_PENDIENTE_ENTREGA.QVD | `...\QVD\EXT\` | `CNV_SUCURSAL, CNV_NUMERO, CNV_VENTA_CANJE, KG_PENDIENTE_ENTREGAR` |
| Excel de observaciones de pendientes finales | `\\SRV-QV\D-QV\QLIKVIEW\APPS\INTERFACES\Gestion Compra de Granos - Obs Pend Final.xlsx`, Sheet1 | `TC, Confirmacion, Parcial, Observaciones` |
| DATA_APLICACIONES_ENTREGAS.QVD | `...\QVD\EXT\` | `APE_CNV_*`, `APE_SUCURSAL, APE_NUMERO, APE_KILOS_NETOS` |
| DATA_CONFIRMACIONES_VENTAS.QVD | `...\QVD\EXT\` | `CNV_SUCURSAL, CNV_NUMERO, CNV_VENTA_CANJE, CNV_KILOS, CNV_CODIGO_COMPROBANTE` |
| (residente) TICKETS_AUX, PEND_CERT | sección 4 | |

### Lógica paso a paso

1. **`Exceptions`**: `Parcial AS Comp_Excluir`. Son los números de liquidación que hay que excluir.
2. **`LIQUIDACIONES_FINALES`** (⚠ **no se elimina nunca: queda en el modelo**):
   ```
   NUM( LIQ_CNV_SUCURSAL, '0000' ) & '-' & NUM( LIQ_CNV_NUMERO, '00000000' ) & ' ' & TRIM( LIQ_CNV_VENTA_CANJE ) AS LPF_CONFIRMACION,
   LIQ_PREFIJO, LIQ_NUMERO_LIQUIDACION, LIQ_FECHA, LIQ_PESO_NETO, LIQ_IMPORTE_BRUTO, LIQ_NUMERO_LIQUIDACION_1,
   LIQ_NUMERO_INTERNO, LIQ_NUMERO_CERTIFICADO, LIQ_TIPO_LIQUIDACION_PF
   WHERE LIQ_TIPO_LIQUIDACION_PF = 'F'
     AND NOT EXISTS( Comp_Excluir, NUM( LIQ_PREFIJO, '0000' ) & LIQ_NUMERO_LIQUIDACION);
   ```
   Contiene solo las liquidaciones **finales**. Se asocia con LIQ_PARCIALES_FINALES y LINK por `LPF_CONFIRMACION`.
3. **`LIQ_PARCIALES_FINALES_AUX1`** (DISTINCT):
   ```
   DATE( HBC_FECHA ) AS LPF_HBC_FECHA, HBC_ESPECIE AS LPF_HBC_ESPECIE, HBC_COSECHA AS LPF_HBC_COSECHA,
   HBC_PRODUCTOR AS LPF_HBC_PRODUCTOR, HBC_PESO_NETO AS LPF_HBC_PESO_NETO, HBC_IMPORTE_BRUTO AS LPF_HBC_IMPORTE_BRUTO,
   PARCIAL AS LPF_PARCIAL, PORCENTAJE AS LPF_PORCENTAJE, CONFIRMACION AS LPF_CONFIRMACION, CNV_TIPO_CONFIRMACION AS LPF_CNV_TIPO_CONFIRMACION
   WHERE NOT EXISTS( Comp_Excluir, HBC_PREFIJO&HBC_NUMERO_LIQUIDACION);
   ```
   ⚠ La clave de exclusión se arma distinto que en el paso 2: acá no se rellena el prefijo con `'0000'`.
   - `LEFT JOIN` (DISTINCT) DATA_PENDIENTE_ENTREGA por `LPF_CONFIRMACION` (formato `'ssss-nnnnnnnn V'`). Agrega `KG_PENDIENTE_ENTREGAR AS LPF_KILOS_PENDIENTES`. El filtro por exclusiones está comentado.
   - `LEFT JOIN` (DISTINCT) con el Excel de observaciones de pendientes finales, por **(`LPF_CNV_TIPO_CONFIRMACION`, `LPF_CONFIRMACION`, `LPF_PARCIAL`)**, con `TC AS LPF_CNV_TIPO_CONFIRMACION, Confirmacion AS LPF_CONFIRMACION, Parcial AS LPF_PARCIAL` (cambio de MAG del 16/06/2017). Agrega `Observaciones AS LPF_OBSERVACIONES`, con `WHERE NOT EXISTS( Comp_Excluir, Confirmacion )` ⚠ (ver bug B6).
4. **Kilos para certificar por contrato**:
   - `LPF_PARA_CERTIFICAR_AUX` (DISTINCT) desde TICKETS_AUX: `TPL_TICKET AS LPF_TICKET, IF( ISNULL( TIP_KILOS_NETOS ), THI_KILOS_NETOS, TIP_KILOS_NETOS ) AS LPF_KILOS_TICKET`.
   - `LEFT JOIN` (DISTINCT) DATA_APLICACIONES_ENTREGAS por `LPF_TICKET`. Agrega `LPF_CONFIRMACION` (contrato) y `APE_KILOS_NETOS AS LPF_KILOS_NETOS_TICKETS`. El filtro por exclusiones está comentado.
   - `LEFT JOIN` PEND_CERT por (`LPF_TICKET = PCERT_TICKET`, `LPF_CONFIRMACION = CNV_TKS_CONFIRMACION`). Agrega `PC_PEND_CERTIFICAR AS LPF_PEND_CERT_AUX`.
   - `DROP TABLE TICKETS_AUX`.
   - `LPF_PARA_CERTIFICAR_AUX2` (DISTINCT):
     ```
     LPF_TICKET, LPF_CONFIRMACION,
     ( IF( LPF_PEND_CERT_AUX = 'SI', LPF_KILOS_NETOS_TICKETS, 0 ) )                              AS LPF_PARA_CERT_SI,
     ( IF( LPF_PEND_CERT_AUX = 'NO', LPF_KILOS_NETOS_TICKETS, 0 ) )                              AS LPF_PARA_CERT_NO,
     ( IF( LPF_PEND_CERT_AUX <> 'SI' AND LPF_PEND_CERT_AUX <> 'NO', LPF_KILOS_NETOS_TICKETS, 0 ) ) AS LPF_CERTIFICADO
     ```
     ⚠ Si `LPF_PEND_CERT_AUX` es NULL (el ticket no figura en PEND_CERT, o sea que ya está certificado), las comparaciones `<>` con NULL dan **falso** en Qlik. Entonces `LPF_CERTIFICADO = 0` y el ticket **no suma en ninguna columna**. Es probable que la intención fuera contar los NULL como "Certificado". Hay que verificarlo con datos.
   - `LPF_PARA_CERTIFICAR` = `SUM` de las tres columnas `GROUP BY LPF_CONFIRMACION`.
5. **`LIQ_PARCIALES_FINALES_AUX3`** (DISTINCT) desde AUX1 `WHERE NOT MATCH( LPF_CONFIRMACION, '0001-00087414 V', '0001-00077441 V' )`. Son dos contratos excluidos a mano en el código.
   - `LEFT JOIN` LPF_PARA_CERTIFICAR por `LPF_CONFIRMACION`, más:
     `IF( LPF_PARA_CERT_SI > 0, 'SI-', '' ) & IF( LPF_PARA_CERT_NO > 0, 'NO-', '' ) & IF( LPF_CERTIFICADO > 0, 'Certificado', '' ) AS LPF_PENDIENTE_CERTIFICAR`. Ejemplos de valores: 'SI-', 'SI-NO-', 'NO-Certificado', ''.
   - `LEFT JOIN` (DISTINCT) DATA_CONFIRMACIONES_VENTAS por `LPF_CONFIRMACION`. Agrega `CNV_KILOS AS LPF_CNV_KILOS`, con `WHERE CNV_CODIGO_COMPROBANTE <> 'LC' AND NOT EXISTS( Comp_Excluir, <confirmación formateada> )`.
6. **`LIQ_PARCIALES_FINALES`** (final) = `* RESIDENT AUX3 WHERE LPF_HBC_PESO_NETO > 0`. El comentario de 2020-10-23 (Rodrigo Mangas) explica que se excluyen las liquidaciones con kilos negativos porque rompen los totales.
7. Se eliminan AUX3, LPF_PARA_CERTIFICAR, AUX1 y Exceptions.
8. **STORE mensual**:
   ```
   LET vToday = date(Today());  LET vEnd = date(MonthEnd(Today()));
   if '$(vToday)'='$(vEnd)' then
     STORE LIQ_PARCIALES_FINALES INTO [\\SRV-QV\D-QV\QlikView\Apps\QVD\EXT\DATA_CONTROL_COSTOS_FINALES_COMPRA_PENDIENTES.qvd] (QVD);
   ENDIF
   ```
   El último día del mes se sobrescribe el QVD de control de costos. Es un efecto lateral que la app nueva tiene que replicar como job mensual.

### Tabla resultante: `LIQ_PARCIALES_FINALES`
Campos: `LPF_HBC_FECHA, LPF_HBC_ESPECIE, LPF_HBC_COSECHA, LPF_HBC_PRODUCTOR, LPF_HBC_PESO_NETO, LPF_HBC_IMPORTE_BRUTO, LPF_PARCIAL, LPF_PORCENTAJE, LPF_CONFIRMACION, LPF_CNV_TIPO_CONFIRMACION, LPF_KILOS_PENDIENTES, LPF_OBSERVACIONES, LPF_PARA_CERT_SI, LPF_PARA_CERT_NO, LPF_CERTIFICADO, LPF_PENDIENTE_CERTIFICAR, LPF_CNV_KILOS`. Además queda la tabla **`LIQUIDACIONES_FINALES`** (campos `LIQ_*` y `LPF_CONFIRMACION`).

---

## 6. Pestaña "Nivel de Servicio" (líneas 2546 a 2562)

**Objetivo de negocio.** Cargar la matriz de **SLA del circuito de liquidación de contratos**. Por tipo de contrato y moneda define qué circuito aplica (1 o 2) y cuántas **horas** tiene cada etapa: condición, confirmación, facturación, liquidación, etc.

**Fuente:** `\\SRV-QV\D-QV\QLIKVIEW\APPS\INTERFACES\GESTION DE COMPRA DE GRANOS\Circuito SLA.xlsx`, hoja `Liquidacion Contratos`. No hay copia en el proyecto, así que **hace falta pedir el Excel**.

```
NIVEL_SERVICIO:
[Tipo Contrato] AS NVL_TIPO_CONTRATO, Moneda AS NVL_MONEDA, Circuito AS NVL_CIRCUITO, Entregado AS NVL_ENTREGADO,
Condicion AS NVL_CONDICION, Confirmar AS NVL_CONFIRMAR, Facturar AS NVL_FACTURAR, Pesificado AS NVL_PESIFICADO,
Fijacion AS NVL_FIJACION, Liquidar AS NVL_LIQUIDAR,
UPPER( TRIM( [Tipo Contrato] ) ) & '-' & IF( UPPER( TRIM( Moneda ) ) <> 'P', 'D', 'P') AS NVL_SERVICIO
```
- **Clave `NVL_SERVICIO`**: por ejemplo `'VA-P'` o `'VD-D'`. Cualquier moneda distinta de 'P' (pesos) se normaliza a 'D'. Es el **mismo** campo `NVL_SERVICIO` que se calcula en CONFIRMACIONES_VENTAS (`UPPER(TRIM(CNV_TIPO_CONFIRMACION))&'-'&IF(UPPER(TRIM(CNV_MONEDA))<>'P','D','P')`), así que en el modelo las dos tablas **quedan asociadas**.
- `NVL_CONDICION`, `NVL_CONFIRMAR`, `NVL_FACTURAR` y `NVL_LIQUIDAR` se usan como **horas**: RESUMEN las divide por 24. `NVL_ENTREGADO`, `NVL_PESIFICADO` y `NVL_FIJACION` se cargan pero **el script no los usa**.
- `NVL_CIRCUITO` vale 1 o 2:
  - **Circuito 1**: el contrato pasa directo de facturado a fijación y liquidación, sin etapas de condición ni confirmación.
  - **Circuito 2**: incluye las etapas de condición de gastos (PAB), confirmación y facturación antes de liquidar.
- Cómo se calculan los plazos y semáforos: ver RESUMEN (secciones 8.3 y 8.4).

---

## 7. Pestaña "LINK" (líneas 2563 a 2718): modelo asociativo

**Objetivo.** Construir una **tabla puente** (link table) que relacione productor, contrato (confirmación) y ticket entre todas las tablas de hechos. Cada tabla de hechos usa nombres de campo propios (`SC_TICKET`, `PCERT_TICKET`, `PAP_TICKET`, etc.); LINK tiene los nombres nativos de cada fuente más tres claves canónicas: **`LINK_PRODUCTOR`, `LINK_CONFIRMACION` y `LINK_TICKET`**.

### 7.1 Construcción de `LINK_AUX` (OUTER JOIN sucesivos, todos `LOAD DISTINCT`)

| Orden | Origen | Campos nativos (asocian con la tabla de hechos) | Claves canónicas |
|---|---|---|---|
| 1 | CONFIRMACIONES_VENTAS | `CNV_PRODUCTOR, CNV_CONFIRMACION, TPL_TICKET, CNV_ESPECIE, CNV_COSECHA` | `TRIM(CNV_PRODUCTOR)` → `LINK_PRODUCTOR`, `CNV_CONFIRMACION` → `LINK_CONFIRMACION`, `TPL_TICKET` → `LINK_TICKET` |
| 2 | SIN_CONDICION | `SC_CNV_PRODUCTOR, SC_TICKET` | `TRIM(SC_CNV_PRODUCTOR)`, `SC_TICKET` → `LINK_TICKET` |
| 3 | PEND_CERT | `PCERT_PRODUCTOR, CNV_TKS_CONFIRMACION, PCERT_TICKET` | `TRIM(PCERT_PRODUCTOR)`, `CNV_TKS_CONFIRMACION` → `LINK_CONFIRMACION`, `PCERT_TICKET` → `LINK_TICKET` |
| 4 | PENDIENTES_FACTURAR | `PRODUCTOR_BALANZA, TICKET` | `TRIM(PRODUCTOR_BALANZA)`, `TICKET` → `LINK_TICKET` |
| 5 | LIQ_PARCIALES_FINALES | `LPF_HBC_PRODUCTOR, LPF_CONFIRMACION` | `TRIM(LPF_HBC_PRODUCTOR)`, `TRIM(LPF_CONFIRMACION)` → `LINK_CONFIRMACION` |
| 6 | PEND_FIJAR_TC | `PFTC_CNV_PRODUCTOR, PFTC_CONFIRMACION` | `TRIM(PFTC_CNV_PRODUCTOR)`, `PFTC_CONFIRMACION` → `LINK_CONFIRMACION` |
| 7 | PEND_FIJAR_PRECIO | `PFP_CNV_PRODUCTOR, PFP_CONFIRMACION` | `TRIM(PFP_CNV_PRODUCTOR)`, `PFP_CONFIRMACION` → `LINK_CONFIRMACION` |
| 8 | PENDIENTES_APLICAR | `PAP_PRODUCTOR, PAP_TICKET` | `TRIM(PAP_PRODUCTOR)`, `PAP_TICKET` → `LINK_TICKET` |
| 9 | TICKETS_FACTURADOS | `TKF_TICKET` | `TKF_TICKET` → `LINK_TICKET` |
| 10 | Estado_Final | `ESTADO_LINK_TICKET` | `ESTADO_LINK_TICKET` → `LINK_TICKET` |

**Semántica del OUTER JOIN en cascada.** Cada paso une por los campos que tiene en común con lo acumulado. En la práctica, son las claves canónicas que trae ese paso:
- El paso 2 une por (`LINK_PRODUCTOR`, `LINK_TICKET`). Si un ticket sin condición coincide en productor y ticket con una fila de CONFIRMACIONES_VENTAS, se **fusiona** en la misma fila. Si no coincide, entra como fila nueva sin campos `CNV_*`.
- El paso 3 une por (`LINK_PRODUCTOR`, `LINK_CONFIRMACION`, `LINK_TICKET`).
- Los pasos 4 y 8 unen por (`LINK_PRODUCTOR`, `LINK_TICKET`). Los pasos 5, 6 y 7, por (`LINK_PRODUCTOR`, `LINK_CONFIRMACION`).
- Los pasos 9 y 10 unen **solo por `LINK_TICKET`**: el ticket facturado o con estado se agrega a **todas** las filas que ya tienen ese ticket.
- Las filas con un NULL en alguna clave de join no coinciden con nada (en Qlik, NULL nunca hace match) y se agregan como filas nuevas.

**Reimplementación sugerida en TS.** El resultado es equivalente a un "full outer merge" incremental. Una alternativa más limpia con la misma semántica de navegación: una tabla puente con una fila por combinación distinta de (`productor`, `confirmación`, `ticket`) y columnas con la clave nativa de cada fuente. Hay que respetar que los pasos 9 y 10 se propagan a todas las filas del ticket.

### 7.2 `Entidades` (temporal)
```
TRIM( ENT_CODIGO ) AS LINK_PRODUCTOR, ENT_NOMBRE AS NOMBRE_PRODUCTOR, ENT_CODIGO_VENDEDOR AS RESP_COMERCIAL,
ENT_ULTIMO_SCORING AS SISA, ENT_ULTIMO_SCORING_FECHA AS SISA_FECHA
FROM Entidades.QVD (vData) WHERE ENT_TIPO_ENTIDAD = 3;
LEFT JOIN  ENT_CODIGO AS RESP_COMERCIAL, ENT_NOMBRE AS NOMB_RESP_COMERCIAL  FROM Entidades.QVD WHERE ENT_PROVEEDOR_CTA_Y_ORDEN = 'Ve';
LEFT JOIN  LOAD distinct ESTADO_CUIT AS PS_ESTADO_CUIT, TIPO_ENTIDAD AS PS_TIPO_ENTIDAD, CODIGO_ENTIDAD AS PS_CODIGO_ENTIDAD,
           trim(CODIGO_ENTIDAD) as LINK_PRODUCTOR, FECHA_CAMBIO AS PS_FECHA_CAMBIO  FROM PADRON_SISA.QVD;
```
Fuentes: `\\SRV-QV\D-QV\QLIKVIEW\APPS\COMMON\DATA\_BASE\Entidades.QVD` y `...\_BASE\PADRON_SISA.QVD`. SISA es el Sistema de Información Simplificado Agrícola de AFIP, es decir, el estado fiscal del productor.

### 7.3 `LINK` (final)
`LOAD DISTINCT * RESIDENT LINK_AUX`, más `LEFT JOIN LOAD * RESIDENT Entidades` por `LINK_PRODUCTOR`. Después `DROP TABLE LINK_AUX`.
Campos de LINK: los 25 nativos y canónicos de la tabla 7.1, más `NOMBRE_PRODUCTOR, RESP_COMERCIAL, SISA, SISA_FECHA, NOMB_RESP_COMERCIAL, PS_ESTADO_CUIT, PS_TIPO_ENTIDAD, PS_CODIGO_ENTIDAD, PS_FECHA_CAMBIO`.
⚠ Si PADRON_SISA tiene varias filas por entidad (historial con `FECHA_CAMBIO`), cada fila de LINK se multiplica por la cantidad de registros SISA del productor.

### 7.4 `ENT` (temporal, sin uso)
```
QUALIFY *;
ENT: LOAD LINK_PRODUCTOR, NOMBRE_PRODUCTOR, RESP_COMERCIAL, NOMB_RESP_COMERCIAL RESIDENT Entidades;   -- campos ENT.LINK_PRODUCTOR, etc.
UNQUALIFY *;
DROP TABLE Entidades;
```
`ENT` la usaba RESUMEN_PFTC en la versión anterior. Ese bloque está comentado, y CleanUp hace `DROP TABLE ENT`, así que **en la versión nueva es código muerto**.

### 7.5 Mapa del modelo asociativo final (campos compartidos)

```
                         NIVEL_SERVICIO --(NVL_SERVICIO)--+
                                                          |
CFV --(CNV_NUMERO,CNV_SUCURSAL,CNV_VENTA_CANJE)-- CONFIRMACIONES_VENTAS
 |  \--(CFV_ID)-- CONDICIONES_SECUNDARIAS                  |
 +--(CFV_PREFIJO_CONDICION,CFV_NUMERO_CONDICION)-- PARAMETROS_GASTOS
                                                          |
                          (CNV_PRODUCTOR,CNV_CONFIRMACION,TPL_TICKET,CNV_ESPECIE,CNV_COSECHA)  [clave sintética]
                                                          |
DOCUMENTACION --(LINK_PRODUCTOR)--------------------- LINK ----(SC_CNV_PRODUCTOR,SC_TICKET)-------- SIN_CONDICION
  \--(END_CODIGO_DOCUMENTO)-- TIPO_DOCUMENTACION        |  ----(PRODUCTOR_BALANZA,TICKET)--------- PENDIENTES_FACTURAR
                                                        |  ----(PAP_PRODUCTOR,PAP_TICKET)--------- PENDIENTES_APLICAR
                                                        |  ----(TKF_TICKET)----------------------- TICKETS_FACTURADOS
                                                        |  ----(ESTADO_LINK_TICKET)--------------- Estado_Final
                                                        |  ----(PFP_CNV_PRODUCTOR,PFP_CONFIRMACION)- PEND_FIJAR_PRECIO
                                                        |  ----(PFTC_CNV_PRODUCTOR,PFTC_CONFIRMACION)- PEND_FIJAR_TC
                                                        |  ----(LPF_HBC_PRODUCTOR,LPF_CONFIRMACION)- LIQ_PARCIALES_FINALES
                                                        |                         \--(LPF_CONFIRMACION)-- LIQUIDACIONES_FINALES (también con LINK)
                                                        |  ----(PCERT_PRODUCTOR,CNV_TKS_CONFIRMACION,PCERT_TICKET)- PEND_CERT
                                                                                    PEND_CERT --(PC_CTG)-- CTG
                                                                                    PEND_CERT --(PCERT_TIP_NUMERO_COMP_EXTERNO)-- CP_AFIP
Islas (no comparten campos): RES_CONFIRMACIONES_VENTAS (todos sus campos son RES_*), CP (todos sus campos están calificados como CP.*)
```
Notas:
- Cuando una tabla comparte dos o más campos con LINK, Qlik crea **claves sintéticas** ($Syn). El modelo funciona, pero no es "limpio". En una base relacional equivalen a FKs compuestas.
- Los campos compartidos de la parte 1 entre CFV, CONFIRMACIONES_VENTAS y PARAMETROS_GASTOS se dedujeron de los nombres. El otro agente debería confirmarlos.
- ⚠ Tipos de las claves de productor: `LINK_PRODUCTOR` es texto (`TRIM`), mientras que `DOCUMENTACION.LINK_PRODUCTOR = END_ENTIDAD` llega sin `TRIM` (probablemente como número). En Qlik, un texto '123' y un número 123 pueden ser valores distintos. **En TS, normalizar todas las claves a string recortado.**

---

## 8. Pestaña "RESUMEN": tablero de indicadores por contrato (líneas 2719 a 3071)

**Objetivo de negocio.** Para cada **contrato/orden no liquidado** (`NUMERO_ORDEN = nºcontrato-orden`), determinar:
1. en qué **etapa** del circuito está ("Falta Entregar", "Falta Condición", "Falta Confirmación", "Falta Facturar", "Falta Fijar Precio", "Falta Fijar Tipo de Cambio", "Liquidar");
2. la **fecha tope** de esa etapa según el SLA (NIVEL_SERVICIO);
3. si está **en fecha** o **vencido** (semáforo);
4. cuántos **kilos** hay pendientes en cada etapa, separados en en fecha y vencidos.

Fuentes adicionales: `\\SRV-QV\D-QV\QLIKVIEW\APPS\INTERFACES\Gestion Compra de Granos - Observaciones.xlsx` (Sheet1: `Confirmacion, Observaciones`). Todo lo demás es residente: CONFIRMACIONES_VENTAS, PENDIENTES_FACTURAR, Estado_Final, TICKETS_FACTURADOS, SIN_CONDICION, NIVEL_SERVICIO, CFV, PARAMETROS_GASTOS, PEND_FIJAR_PRECIO y PEND_FIJAR_TC.

### 8.1 `RES_CONFIRMACIONES_VENTAS_AUX0`: nivel contrato/orden × ticket
`LOAD * RESIDENT CONFIRMACIONES_VENTAS`, más estos LEFT JOIN por `TPL_TICKET` (formato `'ssss nnnnnnnn'`):

| Origen | Campos |
|---|---|
| PENDIENTES_FACTURAR (DISTINCT) | `TIP_KILOS_NETOS AS RES_TIP_KILOS_NETOS`, `TICKET AS TPL_TICKET` |
| Estado_Final (DISTINCT) | `ESTADO_FINAL AS RES_ESTADO_FINAL_TICKET`, `ESTADO_LINK_TICKET AS TPL_TICKET` |
| TICKETS_FACTURADOS (DISTINCT) | `APE_FECHA_FACTURADO AS RES_FECHA_FACTURADO`, `TKF_TICKET AS TPL_TICKET` |
| SIN_CONDICION (DISTINCT) | `SC_TICKET AS TPL_TICKET`, `IF( CON_ESTADO_CONDICION = 'Pendiente de Confirmar', SC_KILOS_NETOS, 0 ) AS RES_KILOS_PENDIENTES_CONFIRMACION`, `IF( CON_ESTADO_CONDICION = 'Pendiente de Condición', SC_KILOS_NETOS, 0 ) AS RES_KILOS_PENDIENTES_CONDICION` |

⚠ Si un ticket tiene varias filas en Estado_Final o en TICKETS_FACTURADOS (por ejemplo, varias facturas), las filas se multiplican. Eso infla los `SUM` del paso 8.2.

### 8.2 `RES_CONFIRMACIONES_VENTAS_AUX`: nivel `RES_CNV_CLAVE`
Base (DISTINCT, `WHERE ESTADO_PENDIENTE_LIQUIDACION <> 'Liquidado'`):
```
NUMERO_ORDEN AS RES_CNV_CLAVE, RES_ESTADO_FINAL_TICKET, CNV_KILOS AS RES_CNV_KILOS, DATE( FECHA_PAGO ) AS RES_FECHA_PAGO,
KILOS_PENDIENTES_LIQUIDAR AS RES_KILOS_PENDIENTES_LIQUIDAR, KILOS_FIJADOS AS RES_KILOS_FIJADOS,
KILOS_PEND_FIJAR_PRECIO AS RES_KILOS_PEND_FIJAR_PRECIO, KILOS_FIJADOS_PESOS AS RES_KILOS_FIJADOS_PESOS,
FECHA_VTA_FIJACION AS RES_FECHA_VTA_FIJACION, FECHA_FIJACION AS RES_FECHA_FIJACION
```
LEFT JOIN por `RES_CNV_CLAVE`:

**(a) Agregados de AUX0** (`WHERE ESTADO_PENDIENTE_LIQUIDACION <> 'Liquidado' GROUP BY NUMERO_ORDEN`):
```
MAX( CNV_KILOS ) - SUM( IF( ISNULL( KILOS_NETOS ), 0, KILOS_NETOS ) )                               AS RES_KILOS_PENDIENTE_ENTREGA,
MAX( KILOS_FIJADOS_PESOS )- SUM( DISTINCT IF( ISNULL( KILOS_LIQUIDADOS ), 0, KILOS_LIQUIDADOS ) )   AS RES_KILOS_PESIFICADOS_PEND_LIQ,
IF( <pend_entrega> = 0, '', IF( <pend_entrega> < 6000, 'SI', '' ) )                                 AS RES_AJUSTAR_KILOS,   -- también 'SI' si sobreentregó (valor negativo)
MAX( APE_FECHA )                                                                                    AS RES_ULT_FECHA_ENTREGA,
MAX( RES_FECHA_FACTURADO )                                                                          AS RES_FECHA_FACTURADO,
SUM( nz(RES_TIP_KILOS_NETOS) )                                                                      AS RES_KILOS_PENDIENTES_FACTURAR,
SUM( nz(RES_KILOS_PENDIENTES_CONDICION) )                                                           AS RES_KILOS_PENDIENTES_CONDICION,
SUM( nz(RES_KILOS_PENDIENTES_CONFIRMACION) )                                                        AS RES_KILOS_PENDIENTES_CONFIRMACION
```
La **tolerancia de 6.000 kg** se usa en todo RESUMEN: si falta entregar 6.000 kg o más, el contrato está en "Falta Entregar".
⚠ `SUM(DISTINCT KILOS_LIQUIDADOS)` suma valores distintos: dos liquidaciones con los mismos kilos cuentan una sola vez.

**(b) Datos del contrato** (DISTINCT, desde CONFIRMACIONES_VENTAS **sin filtro**):
```
CNV_MONEDA AS RES_CNV_MONEDA, CNV_TIPO_CONFIRMACION AS RES_CNV_TIPO_CONFIRMACION, CNV_CONFIRMACION AS RES_CNV_CONFIRMACION,
TRIM( CNV_VENTA_CANJE ) & ' ' & TRIM( CNV_SUCURSAL ) & ' ' & TRIM( CNV_NUMERO ) AS RES_CFV_CLAVE
```
⚠ `RES_CNV_CLAVE` (número-orden) no incluye sucursal ni venta/canje. Si dos contratos comparten número, se mezclan.

**(c) Agregados desde CONFIRMACIONES_VENTAS** (`WHERE ESTADO_PENDIENTE_LIQUIDACION <> 'Liquidado' GROUP BY NUMERO_ORDEN`):
```
IF( SUM( IF( TIP_EXCLUYE_COBRO_GASTOS = 'Sí', 0, 1 ) ) > 0, 'No', 'Sí' ) AS RES_EXCLUYE_COBRO_GASTOS,  -- 'Sí' solo si TODOS los tickets excluyen gastos
SUM( DISTINCT nz(KILOS_LIQUIDADOS) )                                    AS RES_KILOS_LIQUIDADOS,
SUM( nz(KILOS_NETOS) )                                                  AS RES_KILOS_ENTREGADOS
```

**(d) Servicio**: `NVL_SERVICIO AS RES_NVL_SERVICIO` desde CONFIRMACIONES_VENTAS. No usa DISTINCT, así que genera duplicados que después elimina el DISTINCT de AUX3_1.

**(e) SLA** (por `RES_NVL_SERVICIO`): `RES_NVL_CIRCUITO, RES_NVL_CONDICION, RES_NVL_CONFIRMAR, RES_NVL_FACTURAR, RES_NVL_TIPO_CONTRATO, RES_NVL_MONEDA, RES_NVL_ENTREGADO, RES_NVL_PESIFICADO, RES_NVL_FIJACION, RES_NVL_LIQUIDAR`, todos tomados de NIVEL_SERVICIO.

**(f) Condición de gastos del contrato** (por `RES_CFV_CLAVE`, desde CFV): `CFV_ID AS RES_CFV_ID, CFV_PREFIJO_CONDICION AS RES_CFV_PREFIJO_CONDICION, CFV_NUMERO_CONDICION AS RES_CFV_NUMERO_CONDICION`.

**(g) Parámetros de gastos** (por `RES_CFV_PREFIJO_CONDICION` y `RES_CFV_NUMERO_CONDICION`, desde PARAMETROS_GASTOS):
```
PAB_ESTADO AS RES_PAB_ESTADO, PAB_FECHA_HORA_ALTA AS RES_PAB_FECHA_HORA_ALTA,
IF( ISNULL( PAB_FECHA_HORA_CONFIRMACION ) AND PAB_ESTADO = 'C', PAB_FECHA_HORA_ALTA, PAB_FECHA_HORA_CONFIRMACION) AS RES_PAB_FECHA_HORA_CONFIRMACION
```
('C' = condición confirmada). ⚠ Hay varias condiciones y vigencias por contrato, lo que genera varias filas por `RES_CNV_CLAVE`.

`DROP TABLE RES_CONFIRMACIONES_VENTAS_AUX0`.

### 8.3 Cálculo de fechas, plazos (SLA) y estado

**`RES_CONFIRMACIONES_VENTAS_AUX2_1`** = `*` más:
```
IF( ISNULL( RES_FECHA_FACTURADO ), 0, RES_KILOS_ENTREGADOS )                                    AS RES_KILOS_FACTURADOS,
   -- todo o nada: si hay al menos una fecha de facturación, se consideran facturados todos los kilos entregados

IF( RES_NVL_CIRCUITO = 2,
    IF( ISNULL( RES_PAB_FECHA_HORA_ALTA ) AND ISNULL( RES_CFV_NUMERO_CONDICION ) AND
        RES_ESTADO_FINAL_TICKET = 'Pendiente Condición', 'Falta Condición',                  -- ⚠ bug B2: el literal real es 'Pendiente de Condición'
        IF( ISNULL( RES_PAB_FECHA_HORA_ALTA ), RES_FECHA_FACTURADO + ( RES_NVL_CONDICION / 24 ), RES_PAB_FECHA_HORA_ALTA ) ),
    NULL() )                                                                                   AS RES_FECHA_CONDICION,
   -- fecha (real o estimada) de alta de la condición de gastos. Puede devolver texto

IF( RES_KILOS_PENDIENTES_LIQUIDAR = RES_KILOS_PESIFICADOS_PEND_LIQ, RES_KILOS_PENDIENTES_LIQUIDAR,
    IF( RES_KILOS_PENDIENTES_LIQUIDAR > RES_KILOS_PESIFICADOS_PEND_LIQ, RES_KILOS_PESIFICADOS_PEND_LIQ, 0 ) ) AS RES_KILOS_DISPONIBLES_LIQUIDAR
   -- = MIN(pend_liq, pesif_pend_liq), pero devuelve 0 cuando pend_liq < pesif (⚠ ver ambigüedad A5)
```

**`RES_CONFIRMACIONES_VENTAS_AUX2`** = `*` más:
```
IF( RES_NVL_CIRCUITO = 2,
    IF( RES_FECHA_CONDICION > 0,
        IF( (RES_PAB_ESTADO = 'C' OR RES_PAB_FECHA_HORA_CONFIRMACION > 0 ) AND RES_ESTADO_FINAL_TICKET <> 'Pendiente de Confirmar',
            IF( ISNULL( RES_PAB_FECHA_HORA_CONFIRMACION ), RES_FECHA_CONDICION + ( RES_NVL_CONDICION / 24 ),   -- ⚠ usa CONDICION, no CONFIRMAR (A6)
                RES_PAB_FECHA_HORA_CONFIRMACION ),
            'Falta Confirmación' ),
        NULL() ),
    NULL() )                                                                    AS RES_FECHA_CONFIRMACION
```

**`RES_CONFIRMACIONES_VENTAS_AUX3_1`** (DISTINCT) = `*` más los topes del SLA:

| Campo | Fórmula (literal) | Significado |
|---|---|---|
| `RES_TOPE_FECHA_CONDICION` | `if(RES_NVL_CIRCUITO = 1,null(), (floor(RES_ULT_FECHA_ENTREGA)+(RES_NVL_CONDICION/24)))` | Día de la última entrega + horas de SLA para cargar la condición |
| `RES_TOPE_FECHA_CONFIRMACION` | `if(RES_NVL_CIRCUITO = 1,null(), if(ISNULL(RES_FECHA_CONDICION) ,null(), (floor(RES_FECHA_CONDICION)+(RES_NVL_CONFIRMAR/24))))` | Día de la condición + horas de SLA para confirmar |
| `RES_TOPE_FECHA_FACTURACION` | `if(RES_NVL_CIRCUITO = 1,NULL(), if(isnull(RES_FECHA_CONFIRMACION) or RES_EXCLUYE_COBRO_GASTOS = 'Sí',null(), (if(TOPE_CONF > RES_FECHA_CONFIRMACION, floor(TOPE_CONF), floor(RES_FECHA_CONFIRMACION)) + (RES_NVL_FACTURAR/24))))`, donde `TOPE_CONF` es la expresión de la fila anterior repetida inline | `floor(MAX(tope de confirmación, fecha de confirmación)) + horas de SLA para facturar` |
| `RES_ESTADO_FINAL_TICKET_2A` | ver el pseudocódigo de abajo | Etapa actual del contrato |
| `RES_FECHA_TOPE_LIQUIDACION` | ver el pseudocódigo de abajo | Fecha límite para liquidar |
| `RES_LIQUIDAR` | ver el pseudocódigo de abajo | 1 = el contrato está en condiciones de liquidarse |

Pseudocódigo exacto de **`RES_ESTADO_FINAL_TICKET_2A`**:
```
si RES_KILOS_PENDIENTE_ENTREGA >= 6000                         -> 'Falta Entregar'
sino si RES_NVL_CIRCUITO = 1:
   si RES_FECHA_FACTURADO > 0 o RES_EXCLUYE_COBRO_GASTOS='Sí':
      si floor(RES_FECHA_VTA_FIJACION) > 0:
         si RES_NVL_MONEDA='P'                                 -> 'Liquidar'
         sino si RES_FECHA_FIJACION > 0                        -> 'Liquidar'
         sino                                                  -> 'Falta Fijar Tipo de Cambio'
      sino                                                     -> 'Falta Fijar Precio'
   sino: si RES_EXCLUYE_COBRO_GASTOS='Sí' -> 'No cobra gastos' (inalcanzable)  sino -> 'Falta Facturar'
sino (circuito 2, u otro valor o NULL):
   si RES_FECHA_FACTURADO > 0 o RES_EXCLUYE_COBRO_GASTOS='Sí':
      si RES_NVL_MONEDA = 'P':  floor(VTA_FIJ)>0 -> 'Liquidar'  sino -> 'Falta Fijar Precio'
      sino: si floor(VTA_FIJ)>0 y floor(FIJ)>0                 -> 'Liquidar'
            sino si floor(VTA_FIJ)>0                           -> 'Falta Fijar Precio'          (⚠ B3: invertido respecto del circuito 1)
            sino                                               -> 'Falta Fijar Tipo de Cambio'
   sino si floor(RES_FECHA_CONDICION) > 0:
      si floor(RES_FECHA_CONFIRMACION) > 0:
         si floor(RES_FECHA_FACTURADO) > 0 -> 'Facturado' (inalcanzable)  sino -> 'Falta Facturar'
      sino                                                     -> 'Falta Confirmación'
   sino                                                        -> 'Falta Condición'
```
(Donde `VTA_FIJ = RES_FECHA_VTA_FIJACION` y `FIJ = RES_FECHA_FIJACION`. `floor()` de un texto como 'Falta Condición' o 'Falta Confirmación' devuelve NULL, y `NULL > 0` es falso.)

Pseudocódigo exacto de **`RES_FECHA_TOPE_LIQUIDACION`**:
```
si RES_NVL_CIRCUITO = 1:
   si RES_CNV_MONEDA = 'P' y floor(VTA_FIJ) > 0      -> floor(VTA_FIJ) + LIQ/24
   sino                                              -> (si floor(VTA_FIJ)>0 y floor(FIJ)>0: max(floor(VTA_FIJ), floor(FIJ)); sino NULL) + LIQ/24   -> NULL si falta alguna
sino si RES_NVL_CIRCUITO = 2 y RES_KILOS_PENDIENTE_ENTREGA < 6000 y RES_PAB_ESTADO = 'C'
        y (RES_FECHA_FACTURADO > 0 o RES_EXCLUYE_COBRO_GASTOS = 'Sí'):
   ( si RES_CNV_MONEDA <> 'P' y floor(FIJ) > 0 -> floor(FIJ)
     sino si RES_EXCLUYE_COBRO_GASTOS = 'Sí'   -> RES_FECHA_CONFIRMACION
     sino                                      -> RES_FECHA_FACTURADO ) + LIQ/24
sino                                           -> 'ERROR DE CIRCUITO '   (texto, con espacio final)
```
(`LIQ = RES_NVL_LIQUIDAR`, en horas.)

Pseudocódigo exacto de **`RES_LIQUIDAR`** (0/1):
```
si PESIF_PEND <> 0 y PESIF_PEND <= ENTREGADOS y PESIF_PEND <= FACTURADOS y RES_CNV_MONEDA = 1 y no isnull(RES_FECHA_PAGO)  -> 1   (⚠ B4: MONEDA = 1)
sino si RES_NVL_TIPO_CONTRATO = 0                                                                                       -> 0
sino si (si RES_CNV_MONEDA = 1: (PESIF_PEND <= 0 -> 0; PESIF_PEND > 0 -> 1; sino 0)  sino 1) = 0                         -> 0
sino si ( si EXCLUYE='Sí' -> 1
          sino si FACTURADOS - LIQUIDADOS >= PEND_LIQ -> 1
          sino si (PEND_ENT <> 0 y PEND_ENT < 6000) y FACTURADOS = ENTREGADOS -> 1
          sino 0 ) = 0                                                                                                  -> 0
sino si FIJADOS = 0               -> 0
sino si FIJADOS < ENTREGADOS      -> 1
sino si FIJADOS = ENTREGADOS      -> 1
sino si PEND_ENT = 0              -> 0
sino si PEND_ENT < 6000           -> 1
sino                              -> 0
```
Con `PESIF_PEND = RES_KILOS_PESIFICADOS_PEND_LIQ`, `ENTREGADOS = RES_KILOS_ENTREGADOS`, `FACTURADOS = RES_KILOS_FACTURADOS`, `LIQUIDADOS = RES_KILOS_LIQUIDADOS`, `PEND_LIQ = RES_KILOS_PENDIENTES_LIQUIDAR`, `PEND_ENT = RES_KILOS_PENDIENTE_ENTREGA` y `FIJADOS = RES_KILOS_FIJADOS`.

**`RES_CONFIRMACIONES_VENTAS_AUX3`** (DISTINCT) = `*` más
`if(RES_LIQUIDAR = 1,'Liquidar',RES_ESTADO_FINAL_TICKET_2A) AS RES_ESTADO_FINAL_TICKET_2`. **Si `RES_LIQUIDAR` vale 1, el estado final es 'Liquidar' sin importar la etapa calculada.**

### 8.4 Semáforo (`RES_CONFIRMACIONES_VENTAS_AUX4`, DISTINCT)

`TODAY()` es la fecha de la recarga.

| `RES_ESTADO_FINAL_TICKET_2` | `RES_ALERTA_ESTADO_EN_FECHA` = 1 si… | `RES_ALERTA_ESTADO_VENCIDO` = 1 si… |
|---|---|---|
| 'Liquidar' | `TODAY() <= RES_FECHA_TOPE_LIQUIDACION` | `TODAY() > RES_FECHA_TOPE_LIQUIDACION` |
| 'Falta Facturar' | `TODAY() <= RES_TOPE_FECHA_FACTURACION` | `TODAY() > RES_TOPE_FECHA_FACTURACION` |
| 'Falta Confirmación' | `TODAY() <= RES_TOPE_FECHA_CONFIRMACION` | `TODAY() > RES_TOPE_FECHA_CONFIRMACION` |
| 'Falta Condición' | `TODAY() <= RES_TOPE_FECHA_CONDICION` | `TODAY() > RES_TOPE_FECHA_CONDICION` |
| 'Falta Entregar' | `RES_KILOS_PENDIENTE_ENTREGA >= 6000` (siempre se cumple en este estado) | 0 (nunca vence) |
| 'Falta Fijar Precio' | siempre 1 | 0 |
| 'Falta Fijar Tipo de Cambio' | siempre 1 | 0 |
| otros ('Facturado', 'No cobra gastos') | 0 | 0 |

Con tope NULL, las dos alertas dan 0, porque la comparación con NULL es falsa. ⚠ Con tope 'ERROR DE CIRCUITO ' (texto), Qlik compara como texto y el resultado es impredecible (ver A7).

Después del cálculo, LEFT JOIN por `RES_CNV_CLAVE`:
- desde PEND_FIJAR_PRECIO: `PFP_CNV_NUMERO & '-' & PFP_ORDEN AS RES_CNV_CLAVE, PFP_KILOS_PEND_FIJAR_PRECIO AS RES_KILOS_PEND_FIJAR_PRECIO`. ⚠ B5: `RES_KILOS_PEND_FIJAR_PRECIO` **ya existe** en la tabla, así que el join se hace por (`RES_CNV_CLAVE`, `RES_KILOS_PEND_FIJAR_PRECIO`), no aporta datos y solo puede duplicar filas.
- desde PEND_FIJAR_TC: `PFTC_CNV_NUMERO & '-' & PFTC_ORDEN AS RES_CNV_CLAVE, PFTC_KILOS AS RES_KILOS_PEND_FIJAR_TC`. Son los kilos fila a fila, sin sumar, así que genera varias filas que después se resuelven con MAX.
- desde el Excel de observaciones (DISTINCT): `Confirmacion as RES_CNV_CONFIRMACION, Observaciones AS RES_OBSERVACIONES`.

### 8.5 Tabla final `RES_CONFIRMACIONES_VENTAS`
`LOAD DISTINCT … GROUP BY RES_CNV_CLAVE, RES_OBSERVACIONES, RES_ESTADO_FINAL_TICKET_2`:

| Campo | Fórmula |
|---|---|
| `RES_CNV_CLAVE`, `RES_ESTADO_FINAL_TICKET_2`, `RES_OBSERVACIONES` | claves de agrupación |
| `RES_LIQUIDAR`, `RES_KILOS_PENDIENTES_LIQUIDAR`, `RES_ULT_FECHA_ENTREGA`, `RES_FECHA_FACTURADO`, `RES_FECHA_CONDICION`, `RES_FECHA_CONFIRMACION`, `RES_FECHA_VTA_FIJACION`, `RES_FECHA_FIJACION`, `RES_TOPE_FECHA_FACTURACION`, `RES_TOPE_FECHA_CONFIRMACION`, `RES_TOPE_FECHA_CONDICION`, `RES_FECHA_TOPE_LIQUIDACION` | `MAX(...)` del campo homónimo. MAX ignora los textos ('Falta …', 'ERROR …') |
| `RES_KILOS_DISPONIBLES_LIQUIDAR_EN_FECHA` | `MAX(if(RES_ALERTA_ESTADO_EN_FECHA>0 AND RES_LIQUIDAR = 1,RES_KILOS_DISPONIBLES_LIQUIDAR,0))` |
| `RES_KILOS_DISPONIBLES_LIQUIDAR_VENCIDO` | `MAX(if(RES_ALERTA_ESTADO_VENCIDO >0 AND RES_LIQUIDAR = 1,RES_KILOS_DISPONIBLES_LIQUIDAR,0))` |
| `RES_KILOS_PENDIENTE_ENTREGA_EN_FECHA` | `MAX(if(RES_ALERTA_ESTADO_EN_FECHA>0 AND RES_ESTADO_FINAL_TICKET_2 = 'Falta Entregar',RES_KILOS_PENDIENTE_ENTREGA,0))` |
| `RES_KILOS_PENDIENTES_FACTURAR_EN_FECHA` / `_VENCIDO` | `max(if(ALERTA_x >0 AND RES_ESTADO_FINAL_TICKET_2 = 'Falta Facturar',RES_KILOS_PENDIENTES_FACTURAR,0))` |
| `RES_KILOS_PENDIENTES_CONDICION_EN_FECHA` / `_VENCIDO` | igual, con 'Falta Condición' y `RES_KILOS_PENDIENTES_CONDICION` |
| `RES_KILOS_PENDIENTES_CONFIRMACION_EN_FECHA` / `_VENCIDO` | igual, con 'Falta Confirmación' y `RES_KILOS_PENDIENTES_CONFIRMACION` |
| `RES_KILOS_PENDIENTES_FACTURAR_TOTAL_EN_FECHA` / `_VENCIDO` | `max(if(ALERTA_x >0, RES_KILOS_PENDIENTES_FACTURAR + RES_KILOS_PENDIENTES_CONDICION + RES_KILOS_PENDIENTES_CONFIRMACION, 0))`. Sin filtrar por estado |
| `RES_KILOS_PEND_FIJAR_TC_EN_FECHA` | `MAX(if(RES_ALERTA_ESTADO_EN_FECHA>0 AND RES_ESTADO_FINAL_TICKET_2 = 'Falta Fijar Tipo de Cambio',RES_KILOS_PEND_FIJAR_TC,0))` |
| `RES_KILOS_PEND_FIJAR_PRECIO_EN_FECHA` | `MAX(if(RES_ALERTA_ESTADO_EN_FECHA>0 AND RES_ESTADO_FINAL_TICKET_2 = 'Falta Fijar Precio',RES_KILOS_PEND_FIJAR_PRECIO,0))` |
| `RES_ALERTA_ESTADO_EN_FECHA`, `RES_ALERTA_ESTADO_VENCIDO` | `MAX(...)` |

Luego un **OUTER JOIN** con una tabla INLINE (`RES_ESTADO_FINAL_TICKET_2, RES_VALOR_BASE, RES_ORDEN_ESTADO`):
```
'Liquidar',0,1 | 'Falta Facturar',0,2 | 'Falta Confirmación',0,3 | 'Falta Condición',0,4 |
'Falta Entregar',0,5 | 'Falta Fijar Precio',0,6 | 'Falta Fijar Tipo de Cambio',0,7
```
Con esto cada fila recibe su orden de estado, y los estados sin contratos igual aparecen (con `RES_VALOR_BASE = 0`), así que las 7 barras se ven siempre en los gráficos. Los estados 'Facturado' y 'No cobra gastos' quedan con orden NULL.
`DROP TABLE RES_CONFIRMACIONES_VENTAS_AUX4`.

**Granularidad final:** una fila por contrato/orden × estado × observación. Si un contrato tiene filas con estados distintos (por ejemplo, por varias condiciones PAB), aparece más de una vez.
**Asociación:** **ninguna**. Todos los campos tienen prefijo `RES_`, así que la tabla es una **isla** del modelo y los filtros por productor o contrato no la afectan (ver A8).

---

## 9. Pestaña "Cartas de Porte" (líneas 3072 a 3116)

**Objetivo de negocio.** Consultar el histórico de cartas de porte (CPE) y los tiempos de proceso de descarga (fecha, usuario y tiempo de la última descarga), con datos del egreso de planta y del productor.

| Archivo | Ruta resuelta | Campos |
|---|---|---|
| TRF_Historico_CartasDe_Porte.qvd | `\\SRV-QV\D-QV\QLIKVIEW\APPS\QVD\TRF\TRF_Historico_CartasDe_Porte.qvd` | `CPE_NUMERO_CARTA_PORTE, CPE_RENGLON, CPE_ESPECIE, CPE_COSECHA, CPE_FECHA_DESCARGA, TICKET, CPE_FECHA_ULTIMA_DESCARGA, CPE_MENU_ULTIMA_DESCARGA, TIEMPO_DE_PROCESO` |
| DATA_EGRESO_PLANTAS.QVD | `\\SRV-QV\D-QV\QLIKVIEW\APPS\QVD\EXT\DATA_EGRESO_PLANTAS.QVD` | `EPL_ESPECIE, EPL_NOMBRE_PRODUCTOR, EPL_NUMERO_COMP_SALIDA, EPL_PLANTA, EPL_PRODUCTOR` |
| CARTAS_DE_PORTE.QVD | `\\SRV-QV\D-QV\QLIKVIEW\APPS\COMMON\DATA\_BASE\CARTAS_DE_PORTE.QVD` | `CPE_NUMERO_CARTA_PORTE, CPE_USUARIO_ULTIMA_DESCARGA` |

Lógica:
1. `CP_AUX` = `LOAD DISTINCT` del histórico.
2. `LEFT JOIN` (DISTINCT) DATA_EGRESO_PLANTAS por `CPE_NUMERO_CARTA_PORTE = EPL_NUMERO_COMP_SALIDA`. Agrega `EPL_ESPECIE, EPL_NOMBRE_PRODUCTOR, EPL_PLANTA, EPL_PRODUCTOR`. ⚠ Si una CP tiene varios egresos, multiplica filas.
3. `LEFT JOIN` (DISTINCT) CARTAS_DE_PORTE por `CPE_NUMERO_CARTA_PORTE`. Agrega `CPE_USUARIO_ULTIMA_DESCARGA`.
4. `QUALIFY *; CP: LOAD * RESIDENT CP_AUX; UNQUALIFY *; DROP TABLE CP_AUX;`

**Resultado:** la tabla `CP`, con todos los campos calificados (`CP.CPE_NUMERO_CARTA_PORTE`, `CP.TICKET`, `CP.EPL_PRODUCTOR`, …). Es una **isla**: no se asocia con el resto del modelo. En CleanUp, la línea `//DROP TABLE CP` está comentada, así que la tabla queda.

---

## 10. Pestaña "Detalle de Contratos PFTC" (líneas 3117 a 3341)

**Todo el código está comentado en la versión nueva.** En la versión anterior estaba activo (caso #45188, pedido por Marcela Arce, 2020-10-27) y generaba la tabla calificada **`RESUMEN_PFTC`** (sus campos son `RESUMEN_PFTC.*`, salvo `KEY_CNV_AUX_2`):
- `RESUMEN_PFTC_AUX`: una fila por contrato. Se tomaba la primera fila de PEND_FIJAR_TC con `WHERE PEEK( KEY_CNV_AUX_2 ) <> KEY_CNV_AUX_2 AND PFTC_CNV_MONEDA <> 'P' ORDER BY KEY_CNV_AUX_2`, renombrando a CNV_ID, CONFIRMACION, SUCURSAL, NUMERO, TIPO, CODIGO_PRODUCTOR, NOMBRE_PRODUCTOR, FECHA_EMISION, ESPECIE, COSECHA, DESTINO, DESCRIPCION, ENTREGA_DESDE, ENTREGA_HASTA, MONEDA y KILOS_VENDIDOS.
- A esa tabla se le agregaban: `KILOS_ENTREGADOS` (Σ `APE_KILOS_NETOS` sin signo de anulación, deduplicado por (clave, kilos, nº de aplicación)), `ORDEN` (`MAX(PFTC_ORDEN)`), plazos de fijación, `KILOS_RT`, fijaciones y pesificaciones (`KILOS_FIJADOS, KILOS_PESIFICADOS, KILOS_PENDIENTES_PESIFICAR, PRECIO, IMPORTE`), `KILOS_FIJADOS_MENOS_ENTREGADOS`, `ENTREGADO` (tolerancia de 10.000 kg), `SEMESTRE`, `MES`, `AÑO` y `COMPROBANTE`.
- Filtro final: `ENTREGADO = 'Si' AND TIPO <> 'VM' AND CODIGO_PRODUCTOR <> 100000`.
- `ALERTA_FIJACION = IF( KILOS_VENDIDOS < KILOS_FIJADOS AND MAX_FIJACION_HASTA < TODAY(), 'VENCIDO', 'OK' )`.
- `COMERCIAL` y `NOMBRE_COMERCIAL` salían de ENT. `FECHA_HASTA_TC` (agregado el 2021-04-08) usaba la misma lógica que el paso 2.5.

Un comentario dice "SE REPLICÓ HASTA ESTA PARTE 1711": la parte de cálculo se trasladó a PEND_FIJAR_TC (pasos 2.4 a 2.9). **No se trasladaron** el filtro final (Entregado='Si', ≠VM, ≠100000, moneda ≠ 'P'), la deduplicación por contrato (PEEK) ni `ALERTA_FIJACION`.
⚠ Varios objetos de la UI (CH106, CH107, CH108, CH109, CH110, MB16, MB17 y SO03) **todavía referencian campos `RESUMEN_PFTC.*`** (AÑO, SEMESTRE, IMPORTE, NOMBRE_PRODUCTOR, NOMBRE_COMERCIAL, ESPECIE, COSECHA, COMPROBANTE, FECHA_HASTA_TC). En la versión nueva esos campos no existen, así que esos objetos quedan vacíos o rotos, salvo que estén ocultos.

---

## 11. Pestaña "Documentacion Vencida" (líneas 3342 a 3364)

**Objetivo de negocio.** Marcar los productores que tienen **documentación vencida** de tipo 10. El tipo concreto se lee en TIPO_DOCUMENTACION; podría ser, por ejemplo, el certificado RENSPA/ONCCA o una declaración jurada.

| Archivo | Ruta | Campos |
|---|---|---|
| ENTIDADES_DOCUMENTOS.QVD | `\\SRV-QV\D-QV\QLIKVIEW\APPS\COMMON\DATA\_BASE\ENTIDADES_DOCUMENTOS.QVD` | `END_TIPO_ENTIDAD, END_ENTIDAD, END_CODIGO_DOCUMENTO, END_VENCIMIENTO, END_NUMERO` |
| TIPO_DOCUMENTACION.QVD | `...\_BASE\TIPO_DOCUMENTACION.QVD` | `TDC_CODIGO, TDC_DESCRIPCION` |

```
DOCUMENTACION:
LOAD END_TIPO_ENTIDAD, END_ENTIDAD AS LINK_PRODUCTOR, END_CODIGO_DOCUMENTO, END_VENCIMIENTO, END_NUMERO
FROM ENTIDADES_DOCUMENTOS.QVD
WHERE END_TIPO_ENTIDAD = 3 AND END_VENCIMIENTO < TODAY(1) AND END_CODIGO_DOCUMENTO = 10;

TIPO_DOCUMENTACION:
LOAD TDC_CODIGO AS END_CODIGO_DOCUMENTO, TDC_DESCRIPCION FROM TIPO_DOCUMENTACION.QVD;
```
- `TODAY(1)` es la fecha del momento de ejecución, o sea, de la recarga. La condición deja los documentos con vencimiento **anterior a hoy**.
- `DOCUMENTACION` se asocia con LINK por `LINK_PRODUCTOR` (⚠ sin `TRIM`; ver la nota de tipos en 7.5). `TIPO_DOCUMENTACION` se asocia por `END_CODIGO_DOCUMENTO` y se cargan **todos** los tipos, aunque solo se usa el 10.

---

## 12. Pestaña "CleanUp" (líneas 3365 a 3370)
```
//DROP TABLE CP;                       -- comentado: CP queda
DROP TABLE ENT;
//DROP TABLE RES_CONFIRMACIONES_VENTAS; -- comentado: queda
$(Include=\\SRV-QV\D-QV\QLIKVIEW\APPS\COMMON\SCRIPTS\Finalize.txt);
```
El Include de Finalize no se abrió, por las instrucciones de seguridad. Probablemente registra el log o el tiempo de recarga.

---

## 13. Tablas finales del modelo (rango analizado) y tablas temporales

**Finales generadas en este rango:** `PEND_FIJAR_PRECIO`, `PEND_FIJAR_TC`, `PEND_CERT`, `CTG`, `CP_AFIP`, `LIQUIDACIONES_FINALES`, `LIQ_PARCIALES_FINALES`, `NIVEL_SERVICIO`, `LINK`, `RES_CONFIRMACIONES_VENTAS`, `CP`, `DOCUMENTACION` y `TIPO_DOCUMENTACION`.
**Finales que vienen de la parte 1 y siguen vivas:** `CFV`, `PARAMETROS_GASTOS`, `CONDICIONES_SECUNDARIAS`, `TICKETS_FACTURADOS`, `CONFIRMACIONES_VENTAS`, `PENDIENTES_FACTURAR`, `PENDIENTES_APLICAR`, `SIN_CONDICION` y `Estado_Final`.
**Temporales que se eliminan:** CFV_AUX, PEND_FIJAR_TC_AUX/AUX2/AUX3, KILOS_PENDIENTES_FIJAR_TC, Entidades (dos veces), PEND_FTC_ENTREGAS_AUX, FECHA_HASTA_TC(_A_FIJAR), TICKETS_AUX0/TICKETS_AUX, PEND_CERT_AUX/2/3, Exceptions, LIQ_PARCIALES_FINALES_AUX1/AUX3, LPF_PARA_CERTIFICAR(_AUX/_AUX2), LINK_AUX, ENT, RES_*_AUX*, CP_AUX.
**Efectos laterales (escrituras):** `STORE LIQ_PARCIALES_FINALES` → `\\SRV-QV\D-QV\QlikView\Apps\QVD\EXT\DATA_CONTROL_COSTOS_FINALES_COMPRA_PENDIENTES.qvd`, solo el último día del mes. En la parte 1 también hay dos STORE: TICKETS_CONDICIONES_NEW y DATA_PENDIENTE_FACTURAR_CONCILIA_INFO.

---

## 14. Diferencias con la versión anterior (`Gestion de Compras de Granos-PRJ`)

Se comparó el rango 1668 a 3193 de la versión anterior con el rango 1687 a 3370 de la nueva (`diff`). Las pestañas Pendiente de Fijar Precio, Pendientes de Certificar, Nivel de Servicio, RESUMEN, Cartas de Porte, Documentación Vencida y CleanUp son **idénticas**, salvo lo que se lista abajo.

| # | Pestaña | Versión anterior | Versión nueva | Impacto |
|---|---|---|---|---|
| D1 | Pend. Fijar TC | Fuente `DATA_PENDIENTES_FIJAR_TCAMBIO.QVD`, con 56 campos explícitos y `WHERE ISNULL( PFTC_TIPO_CAMBIO )` | Fuente `DATA_PEND_FIJAR_TC_CORREGIDO.QVD`, con `LOAD *` y **sin filtro** (el WHERE está comentado, junto con una prueba `PFTC_CNV_NUMERO=147778`) | Cambia el universo. Ahora depende de que el QVD "corregido" ya venga filtrado. También afecta `RES_KILOS_PEND_FIJAR_TC` en RESUMEN |
| D2 | Pend. Fijar TC | PEND_FIJAR_TC agregaba `PFTC_CNV_ID`, `PFTC_ESTADO_LINK_TICKET` (desde CONFIRMACIONES_VENTAS, con el formato erróneo `' 0000'`) y `PFTC_ESTADO_LIQUIDACION` (desde Estado_Final) | Esos joins están **comentados** | Desaparecen esos tres campos; la tabla ya no se expande por ticket |
| D3 | Pend. Fijar TC | No existía | Agrega: Entidades + PADRON_SISA; entregas con anulaciones 'AN' restando (`PFTC_KILOS_ENTREGADOS`, `_REAL1`, `_REAL2`); plazos de fijación; kilos RT; productor y comercial; `PFTC_FECHA_HASTA_TC`; `PFTC_ENTREGADO`, `PFTC_SEMESTRE/MES/AÑO`, `PFTC_COMPROBANTE`, `KEY_PFTC`; fijaciones y pesificaciones; `PFTC_FILTRO`; `PFTC_KG_PENDIENTES_FIJAR_TC_ENTREGADO` (y `_OLD`) | Es la lógica de "Detalle de Contratos PFTC" llevada dentro de PEND_FIJAR_TC |
| D4 | Pend. Fijar TC Aux: Tabla 2 | Activa: APP_AUX y una segunda PEND_FIJAR_TC_AUX con `KEY_APLICACIONES`, `PFTC_APE_*_2` y `PFTC_*_2` | Todo comentado | La tabla PEND_FIJAR_TC_AUX ya no queda en el modelo |
| D5 | Detalle de Contratos PFTC | Activa: tabla calificada `RESUMEN_PFTC`, con una fila por contrato y los filtros Entregado='Si', TIPO≠'VM', productor≠100000 y moneda≠'P', más `ALERTA_FIJACION` | Todo comentado | Ya no existen los campos `RESUMEN_PFTC.*`, aunque objetos de la UI todavía los usan. No se trasladaron los filtros ni la alerta |
| D6 | Liquidaciones | `Exceptions`: `Confirmacion AS Comp_Excluir` (se excluían **contratos**) | `Parcial AS Comp_Excluir` (se excluyen **liquidaciones**) | Cambia el criterio de exclusión |
| D7 | Liquidaciones | LIQUIDACIONES_FINALES: `NOT EXISTS(Comp_Excluir, <confirmación formateada>)` | `NOT EXISTS( Comp_Excluir, NUM( LIQ_PREFIJO, '0000' ) & LIQ_NUMERO_LIQUIDACION)` | |
| D8 | Liquidaciones | AUX1: `NOT EXISTS( Comp_Excluir, CONFIRMACION )` | `NOT EXISTS( Comp_Excluir, HBC_PREFIJO&HBC_NUMERO_LIQUIDACION)` | El formato del prefijo difiere del de D7 |
| D9 | Liquidaciones | Los joins con DATA_PENDIENTE_ENTREGA y DATA_APLICACIONES_ENTREGAS excluían contratos (`WHERE NOT EXISTS…`) | Esos WHERE están comentados | |
| D10 | Liquidaciones | El Excel Obs Pend Final y DATA_CONFIRMACIONES_VENTAS filtraban por confirmación en `Comp_Excluir` | **Sin cambios en el código**, pero ahora `Comp_Excluir` contiene números de liquidación | Esos filtros quedaron **inefectivos** (ver B6) |
| D11 | LINK | Entidades sin datos SISA | Agrega un LEFT JOIN con PADRON_SISA: `PS_ESTADO_CUIT, PS_TIPO_ENTIDAD, PS_CODIGO_ENTIDAD, PS_FECHA_CAMBIO` en LINK | Hay riesgo de multiplicar filas de LINK |
| D12 | CleanUp | Sin Include de Finalize | `$(Include=...\Finalize.txt)` al final | Proceso de cierre estándar |

---

## 15. Bugs aparentes, ambigüedades y código comentado relevante

### Bugs aparentes (hay que verificarlos con datos antes de decidir si se replican)
- **B1. Formato de ticket con espacio.** En `PEND_CERT_AUX`: `NUM( TIP_NUMERO,' 00000000' )`. El formato tiene un **espacio inicial**, así que `PCERT_TICKET` quedaría como `'0001  00012345'` (doble espacio) y no como `'0001 00012345'`. Si es así, fallan los joins por `PCERT_TICKET` con Estado_Final, TICKETS_AUX (exclusión de gastos, confirmación, kilos) y el Excel de observaciones, y también la clave `LPF_TICKET` en Liquidaciones y `LINK_TICKET` en LINK. Las consecuencias serían: `ESTADO_FINAL_TICKET` siempre 'Facturado', `PC_FACTURADO` siempre 'SI', `CNV_TKS_CONFIRMACION` NULL y `LPF_PEND_CERT_AUX` NULL. **Verificación:** mirar en la QVW valores de `PCERT_TICKET` y comprobar si tienen 13 o 14 caracteres. La versión anterior tenía el mismo error en `PFTC_ESTADO_LINK_TICKET` (`' 0000'`).
- **B2.** En `RES_FECHA_CONDICION` se compara `RES_ESTADO_FINAL_TICKET = 'Pendiente Condición'`, pero el valor real en Estado_Final es `'Pendiente de Condición'`. Por eso la rama 'Falta Condición' **nunca** se ejecuta.
- **B3.** En `RES_ESTADO_FINAL_TICKET_2A`, para el circuito 2 en moneda extranjera: si hay fecha de venta/fijación pero no fecha de fijación (TC), devuelve 'Falta Fijar Precio'; si no hay ninguna de las dos, devuelve 'Falta Fijar Tipo de Cambio'. Es el **orden inverso** al del circuito 1.
- **B4.** `RES_LIQUIDAR` compara `RES_CNV_MONEDA = 1`, pero `CNV_MONEDA` toma valores 'P' o 'D' (moneda). La primera regla, la que fuerza Liquidar=1 por pesificación, nunca se cumple; y en la tercera regla, la rama `MONEDA = 1` tampoco se evalúa nunca. Habría que confirmar si existe una moneda con código 1.
- **B5.** El join de `PFP_KILOS_PEND_FIJAR_PRECIO AS RES_KILOS_PEND_FIJAR_PRECIO` sobre una tabla que ya tiene `RES_KILOS_PEND_FIJAR_PRECIO` queda como join por dos campos y no aporta nada.
- **B6.** En Liquidaciones, `Comp_Excluir` ahora contiene números de liquidación (Parcial), pero los filtros del Excel Obs Pend Final (`Confirmacion`) y de DATA_CONFIRMACIONES_VENTAS (confirmación formateada) siguen comparando contra confirmaciones. Esos filtros ya no excluyen nada. Además, el formato de la clave difiere: `NUM(LIQ_PREFIJO,'0000')&LIQ_NUMERO_LIQUIDACION` en un caso y `HBC_PREFIJO&HBC_NUMERO_LIQUIDACION` en el otro.
- **B7.** `LPF_CERTIFICADO` no cuenta los tickets con `LPF_PEND_CERT_AUX` NULL, porque `NULL <> 'SI'` es falso en Qlik. Los tickets ya certificados (que no están en PEND_CERT) no suman en ninguna columna.
- **B8.** En RESUMEN, `RES_FECHA_CONDICION` y `RES_FECHA_CONFIRMACION` mezclan **fechas y textos** ('Falta Condición', 'Falta Confirmación') en el mismo campo, y `RES_FECHA_TOPE_LIQUIDACION` puede valer 'ERROR DE CIRCUITO '. En TS conviene separar la fecha y el estado.
- **B9.** El typo `PTFC_KILOS_PESIFICADOS` (en lugar de PFTC_) es inofensivo, pero hay que respetarlo si la UI usa ese nombre.

### Ambigüedades y riesgos de cardinalidad
- **A1.** Esquema de `DATA_PEND_FIJAR_TC_CORREGIDO.QVD`: se carga con `LOAD *` y no se conocen sus campos. Hay que leer el header del QVD. Quedan dos preguntas: si ya trae `PFTC_COMPROBANTE` (en ese caso el LOAD fallaría) y si viene filtrado por TC NULL.
- **A2.** Claves de contrato sin sucursal o sin venta/canje: `KEY_CNV_AUX_2` (num-suc, sin V/C), `NUMERO_ORDEN`/`RES_CNV_CLAVE` (num-orden), PFP×CONFIRMACIONES_VENTAS (num+orden) y PFP×plazos (solo num). Si hay números repetidos entre sucursales o entre canje y venta, se mezclan datos.
- **A3.** Joins que multiplican filas: PADRON_SISA (Entidades → PFTC y LINK), DATA_RT_APLICADOS_CNV, plazos CVF, CFV y PARAMETROS_GASTOS en RESUMEN, Ingresos y Egresos por número de CP, DATA_EGRESO_PLANTAS en CP. En TS hay que decidir de forma explícita: agregar (MAX o SUM) o elegir el registro vigente.
- **A4.** Valores agregados por contrato que se repiten en filas de detalle (`PFTC_KILOS_ENTREGADOS`, `PFTC_KILOS_FIJADOS2`, etc.). En la UI se deben agregar con `Only`/`Max` por contrato, no con `Sum`.
- **A5.** `RES_KILOS_DISPONIBLES_LIQUIDAR` devuelve 0 cuando los pendientes de liquidar son menos que los pesificados pendientes. ¿Es intencional o tendría que ser `MIN()`?
- **A6.** `RES_FECHA_CONFIRMACION` estimada usa `RES_NVL_CONDICION/24` en vez de `RES_NVL_CONFIRMAR/24`.
- **A7.** Comparaciones de `TODAY()` contra el texto 'ERROR DE CIRCUITO ': Qlik hace una comparación de strings y el resultado no es confiable. En TS, tratarlo como "sin tope" (ambas alertas en 0) o como un estado de error explícito.
- **A8.** `RES_CONFIRMACIONES_VENTAS` es una isla. Habría que confirmar con el usuario si el tablero RESUMEN debe responder a los filtros de productor y comercial (en la app nueva conviene unirlo por `RES_CNV_CLAVE` con contrato/productor).
- **A9.** Tipos de clave: `TRIM()` devuelve texto, mientras que las claves de otras tablas pueden ser numéricas (por ejemplo `DOCUMENTACION.LINK_PRODUCTOR`). Hay que verificar en la QVW si la asociación productor ↔ documentación funciona.
- **A10.** El Excel "Circuito SLA.xlsx" no está en el proyecto. Hace falta el contenido (tipos de contrato, circuitos y horas) para reproducir RESUMEN. También hay que confirmar si `NVL_TIPO_CONTRATO = 0` corresponde a alguna fila.
- **A11.** `RES_KILOS_FACTURADOS` es todo o nada: si hay al menos un ticket facturado, se consideran facturados todos los entregados.
- **A12.** Exclusiones fijas en el código: `'0001-00087414 V'` y `'0001-00077441 V'` en LIQ_PARCIALES_FINALES. Conviene moverlas a configuración.
- **A13.** El tipo de documento 10 de "Documentación vencida" no está identificado; se lee en TIPO_DOCUMENTACION.QVD.

### Código comentado relevante
- Filtro `ISNULL(PFTC_TIPO_CAMBIO)` (y la prueba `PFTC_CNV_NUMERO=147778`) en PEND_FIJAR_TC_AUX.
- Alternativa `SUM(PFTC_CNV_KILOS-PFTC_KILOS_FIJADOS_PESOS)` para los kilos pendientes de fijar TC.
- Bloque `/* … */` de PFTC_CNV_ID, PFTC_ESTADO_LINK_TICKET y PFTC_ESTADO_LIQUIDACION.
- Fórmula anterior de `PFTC_KG_PENDIENTES_FIJAR_TC_ENTREGADO` (`MIN(entregados, pendientes)`) dentro de `/* */`. Se conserva activa como `_OLD`.
- Pestañas "Pendiente de Fijar TC Aux: Tabla 2" y "Detalle de Contratos PFTC", completas (ver las secciones 3 y 10).
- Filtros de exclusión por confirmación en Liquidaciones (ver D9).
- En CleanUp: `//DROP TABLE CP` y `//DROP TABLE RES_CONFIRMACIONES_VENTAS`.
