# Gestión de Compras de Granos: especificación funcional del script de carga (Parte 1)

**Alcance:** `Gestion de Compras de Granos nueva-PRJ\LoadScript.txt`, líneas 1 a 1686. Cubre las pestañas Main 23, Main, Adicionales, Pendientes de Liquidar, AUX: Confirmaciones Total, Pendientes de Facturar, Pendientes de Aplicar, Sin Condicion, Sin Condición: Aux, Sin Condición: Concatenación y Estados.
La Parte 2 (otro documento) arranca en la pestaña "Pendiente de Fijar Precio", línea 1687.

**Objetivo:** reimplementar la lógica en Node/TypeScript leyendo los mismos QVD. En este documento las fórmulas y condiciones se copian literalmente del script, con su número de línea (`Lnnn`).

---

## 0. Cómo funciona el script y qué se ejecuta realmente

### 0.1 Flujo de ejecución

- **No hay ningún `EXIT SCRIPT` activo en este rango.** La subrutina `DROPANDQUIT` (L20-23) sí contiene `EXIT SCRIPT`, pero sus dos llamadas están comentadas (`//CALL DROPANDQUIT;`, L142 y L181).
- Por lo tanto, **se ejecutan todas las pestañas en orden**:
  1. **Main 23** carga sus propias tablas, genera `TICKETS_CONDICIONES_NEW.QVD` y al final borra todas sus tablas (L472-475: `DROP TABLE FINAL; DROP TABLE TICKETS; CALL DROPBASE;`). No deja ninguna tabla en memoria: su único producto es el QVD.
  2. **Main** vuelve a ejecutar `LET vStartTime = Now()` y el include `Initialize.txt`, y redefine variables (ver 0.2). No carga datos.
  3. **Adicionales** lee el QVD que Main 23 acaba de escribir (`$(vTransform)TICKETS_CONDICIONES_NEW.QVD`).
  4. Siguen las demás pestañas.
- **Main 23 es una pestaña de pre-proceso.** Está dentro del mismo documento y se ejecuta en cada recarga, antes que el resto.
- **Includes:**
  - `\\SRV-QV\D-QV\QLIKVIEW\APPS\COMMON\SCRIPTS\Initialize.txt` se incluye dos veces (L3 y L478). No se abrió por instrucción.
  - Los includes `ConnectOracle.txt`, `ConnectMySQL.txt` y `ConnectLogistica.txt` están comentados. **El script no consulta bases de datos: todo sale de QVD y Excel.**
  - Al final del script (L3370, Parte 2) se incluye `Finalize.txt`.
- **Supuesto sobre Initialize.txt:** probablemente fija formatos (`SET DateFormat`, `DecimalSep`, etc.). Eso afecta el texto que produce `NUM()` sin formato y `DATE()`. Hay que confirmar su contenido con el dueño del servidor.

### 0.2 Variables de ruta (resueltas)

| Variable | Definida en | Valor |
|---|---|---|
| `vBase` | Main 23, L7 | `\\SRV-QV\D-QV\QLIKVIEW\APPS\COMMON\DATA\_BASE\` |
| `vTrf` (1ª definición) | Main 23, L8 | `\\SRV-QV\D-QV\QLIKVIEW\APPS\COMMON\DATA\_COMMON\` |
| `vStore` | Main 23, L9 | `\\SRV-QV\D-QV\QLIKVIEW\APPS\COMMON\DATA\Acopio\Gestion de Compra de Granos\` |
| `vExt` | Main, L484 | `\\SRV-QV\D-QV\QLIKVIEW\APPS\QVD\EXT\` |
| `vTrf` (**redefinida**) | Main, L485 | `\\SRV-QV\D-QV\QLIKVIEW\APPS\QVD\TRF\`. Se usa recién en la Parte 2, línea 3086. |
| `vInt` | Main, L486 | `\\SRV-QV\D-QV\QLIKVIEW\APPS\INTERFACES\GESTION DE COMPRA DE GRANOS\` |
| `vCommonInt` | Main, L487 | `\\SRV-QV\D-QV\QLIKVIEW\APPS\INTERFACES\` |
| `vData` | Main, L488 | `\\SRV-QV\D-QV\QLIKVIEW\APPS\COMMON\DATA\_BASE\` (**igual a `vBase`**) |
| `vTransform` | Main, L489 | `\\SRV-QV\D-QV\QLIKVIEW\APPS\COMMON\DATA\ACOPIO\GESTION DE COMPRA DE GRANOS\` (**igual a `vStore`**; Windows no distingue mayúsculas) |
| `vMySQL` | Main, L490 | `\\SRV-QV\D-QV\QLIKVIEW\APPS\COMMON\DATA\_BASE\MySQL\logistica\`. Solo se usa en la Parte 2. |
| `vPendFijacionView` | Main, L482 | `1`. No se usa en el script, pero sí en 15 objetos de la interfaz (flag de visualización). |
| `vStartTime` | L2 y L477 | `Now()`. Es para logging; no tiene efecto funcional. |

Hay **dos capas de origen distintas:**
- Main 23 lee `COMMON\DATA\_BASE` y `_COMMON`.
- El resto lee `QVD\EXT\DATA_*.QVD`.

Pueden refrescarse en momentos distintos. Por ejemplo, `APLICACIONES_ENTREGAS.QVD` (_BASE) y `DATA_APLICACIONES_ENTREGAS.QVD` (EXT) son extracciones distintas de la misma entidad.

### 0.3 Semántica de Qlik que hay que reproducir al pie de la letra

Estas reglas condicionan cada paso del documento:

1. **`LEFT/INNER/OUTER JOIN` sin nombre de tabla** se aplica a **la última tabla creada**. Un `JOIN (TABLA)` explícito no cambia cuál es "la última tabla".
2. **Los joins usan TODOS los campos con el mismo nombre** en ambas tablas como clave compuesta. Más abajo se indica la clave efectiva en cada caso, que a veces no es la que parece.
3. **Concatenar con `&` trata NULL como cadena vacía.**
   - Ejemplo: `NUM(NULL,'0000') & ' ' & NUM(NULL,'00000000')` = `' '` (un espacio), **no NULL**.
   - Ejemplo: `NUM(NULL) & '-' & NUM(NULL)` = `'-'`.
4. **Una comparación relacional con NULL nunca da verdadero** (en un `WHERE` o un `IF` cuenta como falso). Ejemplos:
   - `CNV_FIRMADA <> 'No'` con `CNV_FIRMADA` NULL resulta **falso**.
   - `X <> PREVIOUS(X)` en el primer registro (cuando `PREVIOUS` es NULL) resulta **falso**.
   - Conviene validarlo con datos reales; es el comportamiento estándar de Qlik.
5. **`NUM(x)` sobre un texto no numérico devuelve NULL.** En concatenaciones, por la regla 3, termina siendo `''`.
6. **`DATE(x)` solo cambia el formato.** No trunca la hora: el valor subyacente conserva la fracción horaria.
7. **`EXISTS(campo, expr)`** verifica si el valor ya fue cargado en *cualquier* tabla del modelo hasta ese momento, incluidos los registros que se están cargando en la sentencia actual.
8. **`LOAD DISTINCT`** marca la tabla como distinta. En Qlik, los joins y concatenaciones posteriores sobre esa tabla también se deduplican (comportamiento conocido, conviene validarlo). Para reimplementar: **deduplicar después de cada join** en las tablas creadas con `DISTINCT`: `CONFIRMACIONES_VENTAS_AUX`, `CONFIRMACIONES_VENTAS_AUX2`, `CONFIRMACIONES_VENTAS`, `PENDIENTES_FACTURAR`, etc.
9. **`PREVIOUS()`** devuelve el valor del registro de entrada anterior que **no** fue descartado por el `WHERE`.
10. **`SUM()` de puros NULL da 0.**
11. **`MAX()` sobre campos de agrupación del mismo `GROUP BY`** devuelve el mismo valor (es redundante).

---

## 1. Pestaña "Main 23": asignación ticket → condición comercial

### 1.1 Objetivo de negocio

Asigna a cada ticket de entrada de granos (descarga en planta) la **condición comercial** (registro de `PARAMETROS_GASTOS_ABC`: gastos, acarreo, flete, etc.) que le corresponde, a través de la confirmación (contrato) a la que se aplicó.

El emparejamiento es jerárquico: busca primero la coincidencia más específica (confirmación + especie + cosecha + productor + campo + planta) y, si no la hay, va relajando dimensiones.

El resultado se persiste en `TICKETS_CONDICIONES_NEW.QVD` y lo usa la pestaña "Adicionales" en adelante.

### 1.2 Fuentes

| Tabla temporal | Archivo | Campos |
|---|---|---|
| `APLICACIONES_ENTREGAS_LOAD` | `\\SRV-QV\D-QV\QLIKVIEW\APPS\COMMON\DATA\_BASE\APLICACIONES_ENTREGAS.QVD` | `*`. Se usan: `APE_CNV_VENTA_CANJE, APE_CNV_SUCURSAL, APE_CNV_NUMERO, APE_SUCURSAL, APE_NUMERO` |
| `TICKETS_LOAD` | `\\SRV-QV\D-QV\QLIKVIEW\APPS\COMMON\DATA\_COMMON\Tickets Union.qvd` | `*`. Se usan: `SUCURSAL, NUMERO, FECHA, ESPECIE, COSECHA, CAMPO, PLANTA` |
| `CONDICIONES_LOAD` | `\\...\_BASE\PARAMETROS_GASTOS_ABC.QVD` | `*`. Se usan: `PAB_PREFIJO_CONDICION, PAB_NUMERO_CONDICION, PAB_ESPECIE, PAB_COSECHA, PAB_PRODUCTOR, PAB_CAMPO, PAB_PLANTA` |
| `INGRESOS_PLANTAS_LOAD` | `\\...\_BASE\INGRESOS_PLANTAS.QVD` | `IPL_SUCURSAL_TICKET, IPL_NUMERO_TICKET, IPL_PRODUCTOR` |
| `CONFIRMACIONES_VENTAS_LOAD` | `\\...\_BASE\CONFIRMACIONES_VENTAS.QVD` | `CNV_ID, CNV_SUCURSAL, CNV_NUMERO, CNV_PREFIJO_CONDICION, CNV_NUMERO_CONDICION, CNV_INDICADOR` |
| `CONFIRMACIONES_VENTAS_CONDS_LOAD` | `\\...\_BASE\CONFIRMACIONES_VENTAS_CONDS.QVD` | `CNC_ID, CNC_PREFIJO_CONDICION, CNC_NUMERO_CONDICION` |

### 1.3 Lógica paso a paso

**Paso 1: TICKETS (L70-105).**

- Base: `TICKETS_LOAD`, con
  `%TICKET = NUM(SUCURSAL,'0000') & '-' & NUM(NUMERO,'00000000')` (ej. `0001-00012345`).
  Además: `SUCURSAL, NUMERO, FECHA, ESPECIE, COSECHA, CAMPO, PLANTA`.
- `INNER JOIN` con `APLICACIONES_ENTREGAS_LOAD`, con clave efectiva `%TICKET` (único campo común). Aporta:
  - `APE_CNV_VENTA_CANJE, APE_CNV_SUCURSAL, APE_CNV_NUMERO, APE_SUCURSAL, APE_NUMERO`.
  - `%TICKET = NUM(APE_SUCURSAL,'0000') & '-' & NUM(APE_NUMERO,'00000000')`.
  - `%CNV = NUM(APE_CNV_SUCURSAL,'0000') & '-' & NUM(APE_CNV_NUMERO,'00000000')`.
  - Efecto: quedan solo los tickets aplicados a alguna confirmación. **Hay una fila por cada par ticket × aplicación**: un ticket aplicado a dos confirmaciones genera dos filas.
- `LEFT JOIN` con `INGRESOS_PLANTAS_LOAD`, clave `%TICKET = NUM(IPL_SUCURSAL_TICKET,'0000') & '-' & NUM(IPL_NUMERO_TICKET,'00000000')`. Aporta `PRODUCTOR = IPL_PRODUCTOR`. Si hay varios ingresos por ticket, las filas se multiplican.

**Paso 2: CONFIRMACIONES_VENTAS_CONDS (L107-140).** Es el universo de condiciones por confirmación.

- Condiciones primarias, desde `CONFIRMACIONES_VENTAS_LOAD` con `WHERE NOT ISNULL( CNV_NUMERO_CONDICION ) AND CNV_INDICADOR = 1`:
  - `CNV_ID`
  - `%CND = NUM(CNV_ID) & '-' & NUM(CNV_PREFIJO_CONDICION,'0000') & '-' & NUM(CNV_NUMERO_CONDICION,'00000000')`
  - `%CONDICION = NUM(CNV_PREFIJO_CONDICION,'0000') & '-' & NUM(CNV_NUMERO_CONDICION,'00000000')`
  - `CNC_TIPO_CONDICION = 'Primaria'`
- Se concatenan las condiciones secundarias, desde `CONFIRMACIONES_VENTAS_CONDS_LOAD` con `WHERE EXISTS( CNV_ID, CNC_ID ) AND NOT ISNULL( CNC_PREFIJO_CONDICION ) AND NOT ISNULL( CNC_NUMERO_CONDICION )`:
  - `CNV_ID = CNC_ID`, y `%CND` y `%CONDICION` con la misma fórmula sobre `CNC_*`.
  - `CNC_TIPO_CONDICION = 'Secundaria'`.
- **Nota:** `EXISTS(CNV_ID, CNC_ID)` compara contra **todos** los `CNV_ID` de `CONFIRMACIONES_VENTAS_LOAD`, sin el filtro de indicador. En la práctica, las secundarias de confirmaciones con `CNV_INDICADOR <> 1` entran acá, pero se pierden en el paso 3 porque no encuentran `PAB_CNV`.
- `%CND` no se usa en ninguna parte (código muerto).

**Paso 3: CONDICIONES (L144-179).**

- Base: `CONDICIONES_LOAD` (todas las filas) con
  - `%CONDICION = NUM(PAB_PREFIJO_CONDICION,'0000') & '-' & NUM(PAB_NUMERO_CONDICION,'00000000')`
  - `PAB_PREFIJO_CONDICION, PAB_NUMERO_CONDICION, PAB_ESPECIE, PAB_COSECHA, PAB_PRODUCTOR, PAB_CAMPO, PAB_PLANTA`
- `LEFT JOIN` con `CONFIRMACIONES_VENTAS_CONDS`, clave `%CONDICION`. Aporta `CNV_ID` y `PAB_TIPO_CONDICION = CNC_TIPO_CONDICION`. Una condición usada por N confirmaciones genera N filas.
- `LEFT JOIN` con `CONFIRMACIONES_VENTAS_LOAD WHERE CNV_INDICADOR = 1`, clave `CNV_ID`. Aporta:
  - `PAB_CNV = NUM(CNV_SUCURSAL,'0000') & '-' & NUM(CNV_NUMERO,'00000000')`
  - `CNV_SUCURSAL, CNV_NUMERO`
- Se borra `CONFIRMACIONES_VENTAS_CONDS`.

**Paso 4: claves jerárquicas (L183-273).**

- `TICKETS_CONDICIONES`, desde `TICKETS WHERE NOT ISNULL( %CNV )`. El filtro es siempre verdadero: `%CNV` contiene al menos `'-'` y todas las filas vienen del INNER JOIN.
  - `%VIAJE_CONDICION = %TICKET`
  - Sea `f(x) = IF(ISNULL(x), '', NUM(x))`:
    - `%KEY_DV_CONDICION_LVL5 = %CNV-ESPECIE-COSECHA-f(PRODUCTOR)-f(CAMPO)-f(PLANTA)`
    - `%KEY_DV_CONDICION_LVL4 = %CNV-ESPECIE-COSECHA-f(PRODUCTOR)-f(CAMPO)`
    - `%KEY_DV_CONDICION_LVL3 = %CNV-ESPECIE-COSECHA-f(PRODUCTOR)`
    - `%KEY_DV_CONDICION_LVL2 = %CNV-ESPECIE-COSECHA`
    - `%KEY_DV_CONDICION_LVL1 = %CNV-ESPECIE` (**se calcula pero no se usa**)
  - El separador es `'-'`. `ESPECIE` y `COSECHA` van **sin NUM()**, es decir, con su texto tal cual.
- `CONDICIONES_VIAJES`, desde `CONDICIONES`, con las mismas cinco claves construidas así:
  - `%CONDICION_VIAJE = %CONDICION`
  - `%KEY_CND_CONDICION_LVLn` con `PAB_CNV, PAB_ESPECIE, PAB_COSECHA, f(PAB_PRODUCTOR), f(PAB_CAMPO), f(PAB_PLANTA)`
  - Las condiciones sin confirmación tienen `PAB_CNV` NULL, así que su clave empieza con `'-'` y no matchea nunca.

**Paso 5: matching por nivel (L275-332).** Para n = 5, 4, 3, 2 se arma `DVI_CNDn`:

- Copia de `TICKETS_CONDICIONES`.
- `INNER JOIN` con `CONDICIONES_VIAJES` por `%KEY_DV_CONDICION_LVLn = %KEY_CND_CONDICION_LVLn`, que aporta `CND_LVLn = %CONDICION_VIAJE`.
- **Semántica:** el nivel 4 ignora la planta *de los dos lados*. Una condición con planta 5 matchea en nivel 4 a un ticket de planta 7 si coinciden confirmación, especie, cosecha, productor y campo. No hay comodines: es un emparejamiento por prefijo de dimensiones.

**Paso 6: unificación (L334-384).**

- `TK_TO_CND_MIDDLE` = concatenación de `DVI_CND5..2`, cada uno filtrado con `NOT ISNULL(CND_LVLn)`.
- `TK_TO_CND` agrupa por `%VIAJE_CONDICION` (= ticket):
  - `%TICKET = %VIAJE_CONDICION`
  - `CND_LVLn = MAXSTRING(CND_LVLn)` para n = 2..5. Si hay varias condiciones en el mismo nivel, gana la mayor en orden lexicográfico de `'PPPP-NNNNNNNN'`, o sea mayor prefijo y después mayor número.

**Paso 7: volver a TICKETS (L386-419).**

- `LEFT JOIN (TICKETS)` por `%TICKET`. Aporta:
  - `CONDICION = IF(ISNULL(CND_LVL5), IF(ISNULL(CND_LVL4), IF(ISNULL(CND_LVL3), CND_LVL2, CND_LVL3), CND_LVL4), CND_LVL5)`, es decir, el nivel más específico disponible.
  - `TK_CND_SELECTOR_LVL5..2 = CND_LVL5..2`.
- `LEFT JOIN (TICKETS)` desde `CONDICIONES`, con campos `CONDICION = %CONDICION, PAB_PREFIJO_CONDICION, PAB_NUMERO_CONDICION, APE_CNV_SUCURSAL = CNV_SUCURSAL, APE_CNV_NUMERO = CNV_NUMERO, CNV_ID`.
  - **Clave efectiva: `CONDICION + APE_CNV_SUCURSAL + APE_CNV_NUMERO`**, porque los tres nombres ya existen en `TICKETS`. Garantiza que la fila de condición corresponda a la misma confirmación de la aplicación.
- Se borra `CONDICIONES`.

**Paso 8: FINAL y STORE (L454-475).**

```
FINAL = TICKETS WHERE NOT ISNULL(CONDICION) ORDER BY %TICKET
  SUCURSAL_TICKET = SUCURSAL, NUMERO_TICKET = NUMERO,
  PAB_PREFIJO_CONDICION, PAB_NUMERO_CONDICION, CNV_ID,
  CNV_SUCURSAL = APE_CNV_SUCURSAL, CNV_NUMERO = APE_CNV_NUMERO
STORE FINAL INTO \\...\DATA\Acopio\Gestion de Compra de Granos\TICKETS_CONDICIONES_NEW.QVD
```

Después se borran `FINAL`, `TICKETS` y las tablas `*_LOAD` (sub `DROPBASE`).

### 1.4 Resultado: QVD `TICKETS_CONDICIONES_NEW.QVD`

| Campo | Significado |
|---|---|
| `SUCURSAL_TICKET`, `NUMERO_TICKET` | Ticket de entrada |
| `PAB_PREFIJO_CONDICION`, `PAB_NUMERO_CONDICION` | Condición comercial asignada |
| `CNV_ID` | Id de la confirmación dueña de la condición |
| `CNV_SUCURSAL`, `CNV_NUMERO` | Confirmación a la que se aplicó el ticket |

**Granularidad:** una fila por ticket × aplicación a confirmación, siempre que exista condición.

### 1.5 Ambigüedades y bugs

- **[BUG probable] Se elige una única condición por ticket aunque el ticket esté aplicado a varias confirmaciones.** `TK_TO_CND` agrupa solo por `%TICKET`, no por ticket + confirmación.
  - Consecuencia: si un ticket se reparte entre las confirmaciones A y B, ambas filas reciben la misma `CONDICION`, la de mayor nivel y mayor string entre las dos.
  - En el paso 7, la fila de la otra confirmación no encuentra la condición en el join (clave incluye la confirmación) y queda con `PAB_*` y `CNV_ID` NULL.
  - Aun así pasa el filtro de FINAL porque `CONDICION` no es NULL, así que se guarda con `PAB_*` vacíos.
  - **Recomendación:** decidir si la reimplementación agrupa por (ticket, confirmación).
- **`ESPECIE` y `COSECHA` se comparan como texto, sin normalizar.** Hay que verificar que `Tickets Union.qvd` y `PARAMETROS_GASTOS_ABC.QVD` usen la misma representación (ej. cosecha `2324` frente a `23/24`).
- **Productor, campo y planta con `NUM()`:** si alguno es alfanumérico, `NUM()` da NULL y la clave lleva `''`. Así, dos códigos no numéricos distintos matchearían entre sí.
- **Confirmación sin venta/canje:** `%CNV` y `PAB_CNV` usan solo sucursal + número, no `CNV_VENTA_CANJE`. Si una misma sucursal-número existe como venta y como canje, se mezclan. `APE_CNV_VENTA_CANJE` se carga pero no se usa.
- **Fechas ignoradas:** no se controla la vigencia de la condición (`PAB_FECHA_VIGENCIA`) contra la fecha del ticket. `FECHA` se carga y no se usa.
- **`CNV_INDICADOR = 1`:** su significado no está documentado (probablemente "versión vigente" de la confirmación). Confirmarlo con el negocio o el ERP.
- **Duplicados en `PARAMETROS_GASTOS_ABC`:** si hay varias filas por prefijo + número (por ejemplo, versiones), todo se multiplica.
- **Código comentado:** el bloque `CONDICIONES_COMERCIALES_VIAJES` (L421-452) cargaba distancias y tarifas de acarreo y flete (`%DSTCC_DISTANCIA`, `PAB_USA_ACARREO`, `PAB_TARIFA_FLETE_C`, …) y referenciaba campos que `CONDICIONES` no tiene (`%CND`, `%DST*`). Está inactivo.

---

## 2. Pestaña "Main"

- Solo define variables (sección 0.2) y vuelve a incluir `Initialize.txt`. No carga tablas ni tiene `EXIT`.
- Includes comentados: `ConnectOracle.txt` y `ConnectLogistica.txt`.

---

## 3. Pestaña "Adicionales"

### 3.1 Objetivo

Carga tablas de soporte que quedan en el modelo final:
- confirmación → condición primaria (`CFV`);
- atributos de las condiciones (`PARAMETROS_GASTOS`);
- fechas de las condiciones secundarias (`CONDICIONES_SECUNDARIAS`);
- tickets ya facturados (`TICKETS_FACTURADOS`);
- la asignación ticket → condición de Main 23 (`TICKETS_CONDICIONES`, temporal).

### 3.2 Tablas

**CFV (L492-515).** Fuente: `\\SRV-QV\D-QV\QLIKVIEW\APPS\QVD\EXT\DATA_CONFIRMACIONES_VENTAS.QVD`.

```
LOAD DISTINCT
  CFV_ID = CNV_ID, CNV_NUMERO, CNV_SUCURSAL, CNV_VENTA_CANJE, CNV_NO_LIQUIDAR,
  CFV_PREFIJO_CONDICION = MAX(CNV_PREFIJO_CONDICION),
  CFV_NUMERO_CONDICION  = MAX(CNV_NUMERO_CONDICION)
WHERE MATCH( CNV_CODIGO_COMPROBANTE, 'VA','VF','VQ','VX','VB','VM','VD','AF','FF','AI','AQ','AB','AC','AE' )
  AND NOT ISNULL( CNV_NUMERO_CONDICION )
GROUP BY CNV_ID, CNV_NUMERO, CNV_SUCURSAL, CNV_VENTA_CANJE, CNV_NO_LIQUIDAR,
         CNV_PREFIJO_CONDICION, CNV_NUMERO_CONDICION
```

- Como el prefijo y el número están en el `GROUP BY`, los `MAX` son triviales: equivale a un `DISTINCT` de esos campos.
- `MATCH` distingue mayúsculas y minúsculas.
- **Uso posterior:** RESUMEN (L2839-2846) arma `RES_CFV_CLAVE = TRIM(CNV_VENTA_CANJE)&' '&TRIM(CNV_SUCURSAL)&' '&TRIM(CNV_NUMERO)` y lee el prefijo y número de condición.
- **Queda en el modelo** y comparte `CNV_NUMERO, CNV_SUCURSAL, CNV_VENTA_CANJE` con `CONFIRMACIONES_VENTAS`, lo que genera una clave sintética en QlikView.

**PARAMETROS_GASTOS (L517-536).** Fuente: `\\...\QVD\EXT\DATA_PARAMETROS_GASTOS_ABC.QVD`, todas las filas, sin filtro.

- Campos: `PAB_ESPECIE, PAB_COSECHA, PAB_PRODUCTOR, PAB_PLANTA, PAB_FECHA_VIGENCIA, PAB_FECHA_VIGENCIA_HASTA, PAB_ESTADO, CFV_PREFIJO_CONDICION = PAB_PREFIJO_CONDICION, CFV_NUMERO_CONDICION = PAB_NUMERO_CONDICION, PAB_DESCRIPCION_CONDICION, PAB_FECHA_HORA_ALTA, PAB_USUARIO_MODIFICACION, PAB_FECHA_HORA_MODIFICACION, PAB_USUARIO_CONFIRMACION, PAB_FECHA_HORA_CONFIRMACION`.
- Se vincula con `CFV` por (`CFV_PREFIJO_CONDICION`, `CFV_NUMERO_CONDICION`).
- **Uso posterior:** RESUMEN, L2848-2857: estado de la condición y fechas de alta y confirmación.
- `PAB_ESTADO = 'C'` significa condición confirmada; se deduce de su uso en Estados y RESUMEN.

**CONDICIONES_SECUNDARIAS (L538-569).**

- Base: `CONDICIONES_SECUNDARIAS_AUX`, desde `\\...\QVD\EXT\DATA_CONFIRMACIONES_VENTAS_CONDS.QVD`: `CFV_ID = CNC_ID, SECUN_NUMERO_CONDICION = CNC_NUMERO_CONDICION, SECUN_PREFIJO_CONDICION = CNC_PREFIJO_CONDICION`.
- `LEFT JOIN` con `DATA_PARAMETROS_GASTOS_ABC.QVD` (EXT), clave `SECUN_NUMERO_CONDICION + SECUN_PREFIJO_CONDICION`. Aporta `SECUN_FECHA_HORA_ALTA, SECUN_FECHA_HORA_CONFIRMACION, SECUN_FECHA_HORA_MODIFICACION` (de `PAB_FECHA_HORA_*`).
- Tabla final `CONDICIONES_SECUNDARIAS`: por `CFV_ID`, `MAX()` de cada una de las tres fechas. Los máximos son independientes entre sí y pueden venir de condiciones distintas.
- **No se usa en el script después.** Queda en el modelo, vinculada a `CFV` por `CFV_ID`, y la interfaz la usa (2 objetos referencian `SECUN_FECHA_HORA_*`).

**TICKETS_FACTURADOS (L571-577).** Fuente: `\\...\QVD\EXT\DATA_HISTORICO_COMP_CV_TICKETS.QVD`.

- `APE_FECHA_FACTURADO = HTV_FECHA`
- `TKF_TICKET = NUM(HTV_SUCURSAL_TICKET,'0000') & ' ' & NUM(HTV_NUMERO_TICKET,'00000000')` (formato `'SSSS NNNNNNNN'`, separado por espacio)
- Puede haber varias filas por ticket, una por comprobante.
- **Uso posterior:** LINK (L2643) y RESUMEN (L2741: `RES_FECHA_FACTURADO`).

**TICKETS_CONDICIONES (L579-589).** Fuente: `\\...\DATA\ACOPIO\GESTION DE COMPRA DE GRANOS\TICKETS_CONDICIONES_NEW.QVD` (el que genera Main 23).

- Campos: `SUCURSAL_TICKET, NUMERO_TICKET, PAB_PREFIJO_CONDICION, PAB_NUMERO_CONDICION, CNV_ID, CNV_SUCURSAL, CNV_NUMERO`.
- Es temporal: se usa en "AUX: Confirmaciones Total" y se borra en L1043.

---

## 4. Pestaña "Pendientes de Liquidar" → tabla `CONFIRMACIONES_VENTAS`

### 4.1 Objetivo de negocio

Arma el universo de **confirmaciones de compra** (en la terminología del ERP, "confirmaciones de venta" del productor) **por orden** (`ORDEN` = fijación/tramo de la confirmación) con kilos pendientes de liquidar, junto con los tickets aplicados a cada una.

Clasifica cada orden como `'Liquidado'` (suma de `KILOS` = 0) o `'Pend.De Liquidar'`, y la enriquece con:
- cotización del dólar a la fecha de fijación;
- condición de compra y descripciones;
- condición comercial (prefijo y número);
- precios por quintal;
- observaciones manuales.

Es la **tabla central** del modelo: de ella salen RESUMEN, LINK, Estados, Pendiente de Fijar Precio, etc.

### 4.2 Fuentes

| Tabla | Archivo | Campos usados |
|---|---|---|
| `MONEDA_AUX` | `\\...\QVD\EXT\monedas_cotizaciones.QVD` con `WHERE MCZ_MONEDA = 'D'` | `MCZ_MONEDA, MCZ_FECHA, MCZ_COTIZACION` |
| `TICKETS_AUX` | `\\...\QVD\EXT\DATA_TICKETS.QVD` + OUTER JOIN `DATA_TICKETS_HISTORICOS.QVD` | `TIP_SUCURSAL, TIP_NUMERO, TIP_EXCLUYE_COBRO_GASTOS` / `THI_SUCURSAL, THI_NUMERO, THI_EXCLUYE_COBRO_GASTOS` |
| `PENDIENTES_AUX0`, `CONFIRMACIONES_VENTAS_AUX` | `\\...\QVD\EXT\DATA_VENTAS_NO_LIQUIDADAS_V2.QVD` | ver abajo |
| (join) | `\\...\QVD\EXT\DATA_TKS_PENDIENTES_LIQUIDAR.QVD` | `APE_CNV_SUCURSAL, APE_CNV_NUMERO, APE_CNV_VENTA_CANJE, TICKET, TICKET_COMPROBANTE, TICKET_SUCURSAL, TICKET_NUMERO, APE_FECHA, APE_KILOS_BRUTOS, APE_KILOS_TARA, APE_KILOS_HUMEDAD, APE_KILOS_ZARANDEO, APE_KILOS_VOLATIL, APE_KILOS_AIREACION, APE_KILOS_CALIDAD, APE_KILOS_AFORO, KILOS_NETOS, COMP_INGRESO_EGRESO` |
| (join) | `\\SRV-QV\D-QV\QLIKVIEW\APPS\INTERFACES\Gestion Compra de Granos - Observaciones.xlsx`, hoja `Sheet1` | `Confirmacion, Observaciones` (**Excel de mantenimiento manual**) |
| (join, 3 veces) | `\\...\QVD\EXT\CONDICIONES_COMPRA.QVD` | `COC_CODIGO, COC_DESCRIPCION_REDUCIDA, COC_DESCRIPCION, COC_DESCRIPCION_IMPRESION` |
| (join) | `\\...\QVD\EXT\DATA_CONFIRMACIONES_VENTAS.QVD` | `CNV_CONDICION_COMPRA, CNV_VENTA_CANJE, CNV_SUCURSAL, CNV_NUMERO, CNV_PREFIJO_CONDICION, CNV_NUMERO_CONDICION, CNV_TIPO_CONFIRMACION, CNV_ORDEN, CNV_MONEDA` |
| (join) | `\\...\QVD\EXT\DATA_CONFIRMACIONES_VENTAS_TIPOS.QVD` | `COT_TIPO_CONFIRMACION, COT_A_FIJAR` |
| (join, 2 veces) | `\\...\QVD\EXT\DATA_CONFIRMACIONES_VENTAS_FTC.QVD` | `CFT_ORDEN, CFT_ID, CFT_CONDICION_COMPRA, CFT_OBSERVACIONES` |
| (join) | `\\SRV-QV\D-QV\QLIKVIEW\APPS\COMMON\DATA\_BASE\Confirmaciones_Ventas.QVD` con `where CNV_INDICADOR = 1` | `CNV_ID, CNV_SUCURSAL, CNV_NUMERO, CNV_PRECIO_QQ` |
| (join) | `\\...\QVD\EXT\Confirmaciones_ventas_ftc.QVD` (**archivo distinto** de `DATA_CONFIRMACIONES_VENTAS_FTC.QVD`) | `CFT_ID, CFT_ORDEN, CFT_PRECIO_QQ` |

### 4.3 Filtro de universo (se repite 3 veces)

En `PENDIENTES_AUX0` (L627-638) y `CONFIRMACIONES_VENTAS_AUX` (L714-725) sobre `ORDEN`, y en el join de L857-868 sobre `CNV_ORDEN`:

```
( ( NOT( ( CNV_TIPO_CONFIRMACION = 'VA' OR CNV_TIPO_CONFIRMACION = 'VF' OR
           CNV_TIPO_CONFIRMACION = 'VX' OR CNV_TIPO_CONFIRMACION = 'VQ' OR
           CNV_TIPO_CONFIRMACION = 'VB' OR CNV_TIPO_CONFIRMACION = 'VM' OR
           CNV_TIPO_CONFIRMACION = 'VD' ) AND
         ORDEN = 1 AND CNV_MONEDA <> 'P' )
    AND
    CNV_TIPO_CONFIRMACION <> 'LC' )
  OR
  ( CNV_TIPO_CONFIRMACION = 'VM' AND ORDEN = 1 ) )
```

En lógica:

```
incluir = ( !(tipo ∈ {VA,VF,VX,VQ,VB,VM,VD} && ORDEN == 1 && MONEDA != 'P') && tipo != 'LC' )
          || ( tipo == 'VM' && ORDEN == 1 )
```

- Excluye la **orden 1 de las confirmaciones en moneda no-peso** de esos tipos. Se presume que es la fila "madre" en dólares; las fijaciones vienen en órdenes ≥ 2.
- La excepción es `VM`: su orden 1 siempre entra.
- Siempre excluye `LC`.
- **NULLs:**
  - Con `CNV_MONEDA` NULL, `CNV_MONEDA <> 'P'` es falso, entonces `NOT(...)` es verdadero y la fila **entra**.
  - Con `CNV_TIPO_CONFIRMACION` NULL, `<> 'LC'` es falso y la fila **no entra** (salvo por la rama VM, que tampoco aplica).
  - Validar con datos.

### 4.4 Lógica paso a paso

1. **MONEDA_AUX** (L592-600): cotizaciones de `'D'` (dólar).

2. **TICKETS_AUX** (L603-616):
   - `TPL_TICKET = NUM(TIP_SUCURSAL,'0000') & ' ' & NUM(TIP_NUMERO,'00000000')` con `TIP_EXCLUYE_COBRO_GASTOS`.
   - `OUTER JOIN` por `TPL_TICKET` con históricos (`THI_*`, misma fórmula), que aporta `THI_EXCLUYE_COBRO_GASTOS`.

3. **PENDIENTES_AUX0 → PENDIENTES_AUX → PENDIENTES** (L619-665):
   - `NUMERO_ORDEN = NUM(CNV_NUMERO) & '-' & NUM(ORDEN)` (ej. `12345-2`). **No incluye sucursal ni venta/canje.**
   - `TOT_KILOS = SUM(KILOS)`, `GROUP BY NUMERO_ORDEN`, con el filtro de 4.3.
   - `ESTADO_PENDIENTE_LIQUIDACION = IF( TOT_KILOS = 0 , 'Liquidado', 'Pend.De Liquidar' )`.
   - Si todos los `KILOS` son NULL, la suma da 0 y el estado es `'Liquidado'`.
   - `PENDIENTES` es solo una reordenación por `NUMERO_ORDEN`.

4. **CONFIRMACIONES_VENTAS_AUX** (L667-725): `LOAD DISTINCT` desde `DATA_VENTAS_NO_LIQUIDADAS_V2` con el filtro de 4.3.
   - Campos directos: `CNV_SUCURSAL, CNV_NUMERO, CNV_VENTA_CANJE, CNV_TIPO_CONFIRMACION, CNV_CONFIRMACION, CNV_ID_VENTA, CNV_MONEDA, CNV_FIRMADA, ORDEN, CNV_FECHA_EMISION, CNV_PRODUCTOR, CNV_NOMBRE_PRODUCTOR, CNV_ESPECIE, CNV_COSECHA, ECO_DESCRIPCION, CNV_DESTINO, CNV_KILOS, KILOS_FIJADOS, KILOS_LIQUIDADOS, KILOS_FIJADOS_PESOS, KILOS_PENDIENTES_LIQUIDAR, KILOS_PEND_FIJAR_PRECIO, FECHA_VTA_FIJACION, FECHA_FIJACION, TIPO_CAMBIO, KILOS, PLA_PLANTA, CNV_CONDICION_COMPRA, CNV_CODIGO_COMPROBANTE, CNV_OBSERVACIONES`.
   - Calculados:
     - `NUMERO_ORDEN = NUM( CNV_NUMERO ) & '-' & NUM( ORDEN )`
     - `NVL_SERVICIO = UPPER( TRIM( CNV_TIPO_CONFIRMACION ) ) & '-' & IF( UPPER( TRIM( CNV_MONEDA ) ) <> 'P', 'D', 'P')`, la clave hacia la tabla de SLA (`Circuito SLA.xlsx`, en la Parte 2). Si la moneda es NULL, la comparación es falsa y el resultado es **`'P'`**.
     - `KEY_CNV_ID = CNV_ID`
     - `FECHA_PAGO = DATE( FECHA_PAGO )` (solo formato)
     - `FECHA_CAMBIO_TKS = IF( CNV_TIPO_CONFIRMACION = 'VA' , TODAY(), FECHA_FIJACION )`
     - `FECHA_CAMBIO_PRUEBA = IF( CNV_TIPO_CONFIRMACION = 'VA' , YEAR( TODAY() ) * 10000 + NUM( MONTH( TODAY() ) ) * 100 + DAY( TODAY() ), YEAR( FECHA_FIJACION ) * 10000 + NUM( MONTH( FECHA_FIJACION ) ) * 100 + DAY( FECHA_FIJACION ) )`. Es un entero `AAAAMMDD`: para `VA` es la fecha de la recarga y para el resto, la fecha de fijación. Se usa como clave de cotización.
   - `TODAY()` sin argumento, en el script, es la fecha de inicio de la recarga.
   - Comentados: `KEY_MONEDA`, `DATE(FECHA_FIJACION)` y `FECHA_CAMBIO`.

5. `LEFT JOIN (CONFIRMACIONES_VENTAS_AUX)`, `GROUP BY CNV_CONFIRMACION`: `MAX_FECHA_PAGO = MAX(FECHA_PAGO)` (L727-734).

6. `LEFT JOIN (CONFIRMACIONES_VENTAS_AUX)`, `GROUP BY CNV_CONFIRMACION`: `CNV_MAX_ORDEN = MAX(ORDEN)` (L736-743).

7. **Cotización** (L745-758). `LEFT JOIN` sin destino, que va a `CONFIRMACIONES_VENTAS_AUX`, desde `MONEDA_AUX`:
   - `KEY_MONEDA = MCZ_MONEDA` (siempre `'D'`)
   - `FECHA_CAMBIO_MONEDA = MCZ_FECHA`
   - `FECHA_CAMBIO_PRUEBA = YEAR(MCZ_FECHA)*10000 + NUM(MONTH(MCZ_FECHA))*100 + DAY(MCZ_FECHA)`
   - `FECHA_CAMBIO_DIA_SIGUIENTE = IF(ISNULL(MCZ_FECHA), 0, MCZ_FECHA)`
   - `COTIZACION_DIA_SIGUIENTE = IF(ISNULL(MCZ_COTIZACION), 'S/C', MCZ_COTIZACION)`
   - `MCZ_COTIZACION`
   - **Clave efectiva: solo `FECHA_CAMBIO_PRUEBA`.** `KEY_MONEDA` no existe en la tabla destino porque está comentado.
   - El `ORDER BY MCZ_FECHA DESC` no influye.
   - **Ojo:**
     - Los nombres "DIA_SIGUIENTE" son herencia: la versión comentada usaba `PREVIOUS()` sobre un orden descendente, lo que daba la cotización del día *siguiente*. Hoy es la del **mismo día**.
     - Las filas sin match quedan con NULL, no con `'S/C'` (el `IF` solo actúa dentro de la tabla de cotizaciones).
     - Si no hay cotización cargada para hoy (VA) o para un feriado o fin de semana, el resultado es NULL.
     - Si hay más de una cotización `'D'` por fecha, las filas se multiplican.

8. **Tickets aplicados** (L760-784). `LEFT JOIN` desde `DATA_TKS_PENDIENTES_LIQUIDAR` (`LOAD DISTINCT`):
   - `CNV_SUCURSAL = APE_CNV_SUCURSAL, CNV_NUMERO = APE_CNV_NUMERO, CNV_VENTA_CANJE = APE_CNV_VENTA_CANJE, APE_TICKET = TICKET, TICKET_COMPROBANTE, TICKET_SUCURSAL, TICKET_NUMERO, TPL_TICKET = NUM(TICKET_SUCURSAL,'0000') & ' ' & NUM(TICKET_NUMERO,'00000000'), APE_FECHA, APE_KILOS_* (8 campos), KILOS_NETOS, COMP_INGRESO_EGRESO`.
   - Filtro: `UPPER( LEFT( TICKET, 2 ) ) = 'TK' OR … = 'PA' OR … = 'PD' OR … = 'AN'`.
   - **Clave efectiva: `CNV_SUCURSAL + CNV_NUMERO + CNV_VENTA_CANJE`** (la confirmación, **no** la orden). Cada orden de la confirmación recibe **todos** los tickets de la confirmación: es un producto orden × ticket.

9. **Exclusión de cobro de gastos** (L786-791). `LEFT JOIN` por `TPL_TICKET` desde `TICKETS_AUX`:
   - `TIP_EXCLUYE_COBRO_GASTOS = IF( TIP_EXCLUYE_COBRO_GASTOS = 'Sí' OR THI_EXCLUYE_COBRO_GASTOS = 'Sí', 'Sí', 'No' )`.
   - Ojo: el literal lleva tilde (`'Sí'`). Las filas sin ticket quedan en NULL.
   - Se borran `TICKETS_AUX` y `MONEDA_AUX`.

10. **CONFIRMACIONES_VENTAS_AUX2** (L799-806): `LOAD DISTINCT *` con `WHERE NOT ISNULL( APE_TICKET ) or (CNV_TIPO_CONFIRMACION = 'VA' and CNV_FIRMADA <> 'No')`.
    - Quedan las órdenes con al menos un ticket aplicado, más las de tipo VA firmadas aunque no tengan entregas.
    - Con `CNV_FIRMADA` NULL, la comparación es falsa y esas VA **no entran**.

11. `LEFT JOIN` por `CNV_CONFIRMACION` con el Excel de Observaciones: `CNV_CONFIRMACION = Confirmacion`, más `Observaciones` (L808-813). El formato de `Confirmacion` en el Excel debe ser idéntico al de `CNV_CONFIRMACION`.

12. `INNER JOIN` con `PENDIENTES` por `NUMERO_ORDEN`. Aporta `TOT_KILOS` y `ESTADO_PENDIENTE_LIQUIDACION` (L815-821). Como `PENDIENTES` sale del mismo QVD con el mismo filtro, no elimina filas en la práctica: solo agrega los dos campos.

13. `LEFT JOIN` por `CNV_CONDICION_COMPRA` con `CONDICIONES_COMPRA.QVD`: `CNV_COND_COMPRA_DESC = COC_DESCRIPCION_REDUCIDA` (L823-828).

14. Se borran `PENDIENTES` y `CONFIRMACIONES_VENTAS_AUX`.

15. **CONFIRMACIONES_VENTAS** (L833-844): `LOAD DISTINCT *` de AUX2, más:
    - `Confirmacion = IF( ESTADO_PENDIENTE_LIQUIDACION = 'Liquidado' OR ISNULL( ESTADO_PENDIENTE_LIQUIDACION ), NULL(), CNV_CONFIRMACION )`. Es la confirmación solo si la orden está pendiente de liquidar.
    - `KEY_FIJACION_PAGO = ORDEN & '-' & KEY_CNV_ID`
    - `KEY_CNV_FIJACION_COMPRA = ORDEN & '-' & KEY_CNV_ID`
    - `KEY_CNV_2 = CNV_VENTA_CANJE & '-' & CNV_SUCURSAL & '-' & CNV_NUMERO`
    - `PAGO_DESCRIPCION = CNV_OBSERVACIONES`

16. `LEFT JOIN` desde `DATA_CONFIRMACIONES_VENTAS.QVD` (L846-872), con el filtro de 4.3 sobre `CNV_ORDEN` y `GROUP BY KEY_CNV_2, CNV_CONDICION_COMPRA`:
    - `KEY_CNV_COMPRA = CNV_CONDICION_COMPRA`
    - `KEY_CNV_2`
    - `CNV_PREFIJO_CONDICION = MAX(CNV_PREFIJO_CONDICION)`
    - `CNV_NUMERO_CONDICION = MAX(CNV_NUMERO_CONDICION)`
    - **Clave efectiva: `KEY_CNV_2`.** Si una confirmación tiene órdenes con distinta condición de compra, cada orden se multiplica por cada condición.
    - **[BUG potencial]** Los `MAX` de prefijo y número son independientes y pueden formar una condición inexistente.

17. `LEFT JOIN` por `CNV_TIPO_CONFIRMACION` con `DATA_CONFIRMACIONES_VENTAS_TIPOS`: aporta `COT_A_FIJAR`.

18. `LEFT JOIN` por `KEY_CNV_FIJACION_COMPRA = CFT_ORDEN & '-' & CFT_ID` con `DATA_CONFIRMACIONES_VENTAS_FTC`: `KEY_FIJACION_COMPRA = CFT_CONDICION_COMPRA`.

19. `LEFT JOIN` por `KEY_FIJACION_COMPRA = COC_CODIGO` con `CONDICIONES_COMPRA`: aporta `COMPRA_FIJACION_DESCRIPCION = COC_DESCRIPCION` y `COMPRA_FIJACION_DESCRIPCION_IMPRESION = COC_DESCRIPCION_IMPRESION`.

20. `LEFT JOIN` por `KEY_CNV_COMPRA = COC_CODIGO` con `CONDICIONES_COMPRA`: aporta `COMPRA_DESCRIPCION = COC_DESCRIPCION` y `COC_DESCRIPCION_IMPRESION`.

21. `LEFT JOIN` por `KEY_FIJACION_PAGO = CFT_ORDEN & '-' & CFT_ID` con `DATA_CONFIRMACIONES_VENTAS_FTC`: aporta `PAGO_FIJACION_DESCRIPCION = CFT_OBSERVACIONES`.

22. **[NUEVO] Precio por quintal de la confirmación** (L913-921). `LEFT JOIN` desde `_BASE\Confirmaciones_Ventas.QVD where CNV_INDICADOR = 1`:
    - `CNV_ID_PL = CNV_ID`, `CFT_ID_PP = CNV_ID`, `CNV_PRECIO_QQ_PL = CNV_PRECIO_QQ`.
    - **Clave efectiva: `CNV_SUCURSAL + CNV_NUMERO`** (sin venta/canje).

23. **[NUEVO] Precio por quintal de la fijación** (L922-928). `LEFT JOIN` desde `QVD\EXT\Confirmaciones_ventas_ftc.QVD`:
    - `CFT_ID_PP = CFT_ID`, `CFT_ORDEN_PL = CFT_ORDEN`, `ORDEN = CFT_ORDEN`, `CFT_PRECIO_QQ_PL = CFT_PRECIO_QQ`.
    - **Clave efectiva: `CFT_ID_PP + ORDEN`**, es decir, el precio de la fijación de esa orden.

24. Se borra `CONFIRMACIONES_VENTAS_AUX2`.

### 4.5 Tabla resultante: `CONFIRMACIONES_VENTAS` (queda en el modelo final)

**Granularidad:** confirmación × orden × ticket aplicado, más los multiplicadores de los joins 7, 16 y 22-23 si hubiera duplicados. Las VA firmadas sin ticket tienen una fila con los campos de ticket en NULL.

| Grupo | Campos |
|---|---|
| Claves | `NUMERO_ORDEN` (`numero-orden`), `KEY_CNV_ID` (= CNV_ID), `KEY_CNV_2`, `KEY_FIJACION_PAGO`, `KEY_CNV_FIJACION_COMPRA`, `KEY_CNV_COMPRA`, `KEY_FIJACION_COMPRA`, `KEY_MONEDA`, `NVL_SERVICIO`, `TPL_TICKET` |
| Confirmación | `CNV_SUCURSAL, CNV_NUMERO, CNV_VENTA_CANJE, CNV_TIPO_CONFIRMACION, CNV_CONFIRMACION, Confirmacion, CNV_ID_VENTA, CNV_MONEDA, CNV_FIRMADA, ORDEN, CNV_MAX_ORDEN, CNV_FECHA_EMISION, CNV_PRODUCTOR, CNV_NOMBRE_PRODUCTOR, CNV_ESPECIE, CNV_COSECHA, ECO_DESCRIPCION, CNV_DESTINO, PLA_PLANTA, CNV_CODIGO_COMPROBANTE, CNV_OBSERVACIONES, PAGO_DESCRIPCION, Observaciones` |
| Kilos de la orden | `CNV_KILOS, KILOS, TOT_KILOS, KILOS_FIJADOS, KILOS_LIQUIDADOS, KILOS_FIJADOS_PESOS, KILOS_PENDIENTES_LIQUIDAR, KILOS_PEND_FIJAR_PRECIO` |
| Estado | `ESTADO_PENDIENTE_LIQUIDACION` (`'Liquidado'` / `'Pend.De Liquidar'`) |
| Fijación, pago y cambio | `FECHA_VTA_FIJACION, FECHA_FIJACION, TIPO_CAMBIO, FECHA_PAGO, MAX_FECHA_PAGO, FECHA_CAMBIO_TKS, FECHA_CAMBIO_PRUEBA, FECHA_CAMBIO_MONEDA, FECHA_CAMBIO_DIA_SIGUIENTE, COTIZACION_DIA_SIGUIENTE, MCZ_COTIZACION` |
| Condición de compra | `CNV_CONDICION_COMPRA, CNV_COND_COMPRA_DESC, COMPRA_DESCRIPCION, COC_DESCRIPCION_IMPRESION, COMPRA_FIJACION_DESCRIPCION, COMPRA_FIJACION_DESCRIPCION_IMPRESION, PAGO_FIJACION_DESCRIPCION, COT_A_FIJAR` |
| Condición comercial | `CNV_PREFIJO_CONDICION, CNV_NUMERO_CONDICION` |
| Precios | `CNV_ID_PL, CFT_ID_PP, CNV_PRECIO_QQ_PL, CFT_ORDEN_PL, CFT_PRECIO_QQ_PL` |
| Ticket aplicado | `APE_TICKET` (texto con prefijo de comprobante, ej. `TK…`), `TICKET_COMPROBANTE, TICKET_SUCURSAL, TICKET_NUMERO, APE_FECHA, APE_KILOS_BRUTOS, APE_KILOS_TARA, APE_KILOS_HUMEDAD, APE_KILOS_ZARANDEO, APE_KILOS_VOLATIL, APE_KILOS_AIREACION, APE_KILOS_CALIDAD, APE_KILOS_AFORO, KILOS_NETOS, COMP_INGRESO_EGRESO, TIP_EXCLUYE_COBRO_GASTOS` |

**Usos posteriores** (Parte 2), con los campos que tienen que sobrevivir:
- Estados (`TICKET_SUCURSAL`, `TICKET_NUMERO`, `ESTADO_PENDIENTE_LIQUIDACION`).
- Pendiente de Fijar Precio (`CNV_NUMERO`, `ORDEN`, `TICKET_*`).
- LINK (`CNV_PRODUCTOR`, `CNV_CONFIRMACION`, `TPL_TICKET`, `CNV_ESPECIE`, `CNV_COSECHA`).
- RESUMEN: `NUMERO_ORDEN`, `CNV_KILOS`, `FECHA_PAGO`, `KILOS_*`, `FECHA_*`, `APE_FECHA`, `KILOS_NETOS`, `TIP_EXCLUYE_COBRO_GASTOS`, `CNV_MONEDA`, `CNV_TIPO_CONFIRMACION`, `NVL_SERVICIO`, `Confirmacion`, etc.

### 4.6 Ambigüedades y bugs

- **`NUMERO_ORDEN` = número + orden.** No incluye sucursal ni venta/canje; dos confirmaciones con el mismo número en distinta sucursal o V/C se mezclan en `PENDIENTES` (suma de kilos) y en RESUMEN.
- **Precios (joins 22-23):**
  - Se usa la clave sucursal + número sin `CNV_VENTA_CANJE`.
  - El `CNV_ID` sale de `_BASE` (no de EXT, como `KEY_CNV_ID`). Podría usarse `KEY_CNV_ID` directamente.
  - Se leen dos QVD FTC distintos: `DATA_CONFIRMACIONES_VENTAS_FTC.QVD` y `Confirmaciones_ventas_ftc.QVD`.
- **Cotización:** es la del mismo día de fijación (o de hoy para VA), sin buscar el último día hábil anterior. Los nombres `*_DIA_SIGUIENTE` engañan.
- **Prefijos de ticket:** `'AN'` es nuevo. Su significado no está documentado: posiblemente "anulación" o "ajuste negativo". Confirmarlo con negocio.
- **Productos cartesianos:** las órdenes se multiplican por los tickets de toda la confirmación. RESUMEN suma `KILOS_NETOS` por `NUMERO_ORDEN`, lo que sería correcto por orden; pero `SUM(DISTINCT KILOS_LIQUIDADOS)` se calcula sobre el producto.
- **Precisión de las fechas:** `FECHA_PAGO` es `DATE()` (con hora subyacente). `MAX_FECHA_PAGO` se calcula sobre ese valor.
- **Dependencias de Excel:** el Excel de Observaciones es una interfaz manual. La nueva app necesita un reemplazo, por ejemplo una pantalla de ABM de observaciones.

---

## 5. Pestaña "AUX: Confirmaciones Total" → `MAESTRO_CONFIRMACIONES` (temporal) y QVD

### 5.1 Objetivo

Arma un maestro **ticket aplicado → confirmación → condición comercial** (con campo, cosecha y planta de la condición) para enriquecer los pendientes de facturar. También lo persiste en un QVD.

### 5.2 Código muerto (L935-1011, L1045)

Las tablas `Confirmaciones_Secundarias`, `Confirmaciones_Ventas_total_aux_2` y `Confirmaciones_Ventas_total_aux` construyen un "universo de confirmaciones primarias y secundarias" que **nunca se usa**: se borra en L1045 sin que nada lo lea. **No hace falta reimplementarlo.** Para referencia:

- `Confirmaciones_Secundarias`: `CNV_ID, CNV_NUMERO` de `DATA_CONFIRMACIONES_VENTAS` con `CNV_INDICADOR = 1 AND NOT ISNULL(CNV_NUMERO_CONDICION)`. Se le hace `LEFT JOIN` por `CNV_ID` con `DATA_CONFIRMACIONES_VENTAS_CONDS` (`CNC_ID AS CNV_ID`, `CNC_NUMERO_CONDICION AS CNV_NUMERO_CONDICION`).
- `aux_2`:
  - primarias (`TIPO_COND = 'PRIMARIA'`) de `DATA_CONFIRMACIONES_VENTAS`, con `CNV_CODIGO_COMPROBANTE` en {VA, VF, VQ, VX, VB, VM, VD, AF, FF, AI, AQ, AB, AC, AE} y `NOT ISNULL(CNV_NUMERO_CONDICION)`;
  - más secundarias (`'SECUNDARIA'`).
- `aux`: agrega `KEY_CNV_NUMERO` y hace `LEFT JOIN` con `CNV_VENTA_CANJE, CNV_SUCURSAL` por número (con multiplicación de filas).

### 5.3 MAESTRO_CONFIRMACIONES (L1013-1047)

Fuente base: `\\...\QVD\EXT\DATA_APLICACIONES_ENTREGAS.QVD`, todas las filas.

- `PFAC_CONFIRMACION = NUM( APE_CNV_SUCURSAL, '0000' ) & '-' & NUM( APE_CNV_NUMERO, '00000000' ) & ' ' & TRIM( APE_CNV_VENTA_CANJE )` (ej. `0001-00012345 V`)
- `APE_TICKET = NUM( APE_SUCURSAL, '0000' ) & ' ' & NUM( APE_NUMERO, '00000000' )` (`'SSSS NNNNNNNN'`)
- `PFAC_CNV_NUMERO = APE_CNV_NUMERO`
- `APE_KILOS_NETOS_CONFIRMACION = APE_KILOS_NETOS`
- `APE_KILOS_BRUTOS_CONFIRMACION = APE_KILOS_BRUTOS`

Joins:

1. `LEFT JOIN` con `TICKETS_CONDICIONES` (de Main 23). Campos:
   - `APE_TICKET = NUM(SUCURSAL_TICKET,'0000') & ' ' & NUM(NUMERO_TICKET,'00000000')`
   - `PFAC_CNV_NUMERO = CNV_NUMERO`
   - `PFAC_NUMERO_CONDICION = PAB_NUMERO_CONDICION`
   - `KEY_CONDICION = PAB_NUMERO_CONDICION`
   - **Clave efectiva: `APE_TICKET + PFAC_CNV_NUMERO`** (ticket + número de confirmación, sin sucursal de confirmación).
2. `LEFT JOIN` con `DATA_PARAMETROS_GASTOS_ABC.QVD` (EXT). Campos: `KEY_CONDICION = PAB_NUMERO_CONDICION`, `PFAC_PREFIJO_CONDICION = PAB_PREFIJO_CONDICION`, `PAB_CAMPO_CONFIRMACION = NUM(PAB_CAMPO)`, `PAB_COSECHA_CONFIRMACION = NUM(PAB_COSECHA)`, `PAB_PLANTA_CONFIRMACION = NUM(PAB_PLANTA)`.
   - **Clave efectiva: solo `KEY_CONDICION`, que es el número de condición *sin prefijo*.**
   - **[BUG probable]** Si existen condiciones con el mismo número y distinto prefijo, las filas se multiplican y se mezcla el prefijo. `TICKETS_CONDICIONES` ya traía `PAB_PREFIJO_CONDICION` y no se usó.
3. Se borra `TICKETS_CONDICIONES`.
4. `store MAESTRO_CONFIRMACIONES into \\...\DATA\ACOPIO\GESTION DE COMPRA DE GRANOS\MAESTRO_CONFIRMACIONES_NEW.qvd`. Se guarda sin especificar formato (QVD por defecto). **Hay que averiguar si otro proceso lee este QVD.**

Campos finales: `PFAC_CONFIRMACION, APE_TICKET, PFAC_CNV_NUMERO, APE_KILOS_NETOS_CONFIRMACION, APE_KILOS_BRUTOS_CONFIRMACION, PFAC_NUMERO_CONDICION, KEY_CONDICION, PFAC_PREFIJO_CONDICION, PAB_CAMPO_CONFIRMACION, PAB_COSECHA_CONFIRMACION, PAB_PLANTA_CONFIRMACION`.

**Granularidad:** una fila por aplicación ticket → confirmación.

Se borra en "Pendientes de Facturar" (L1129) y no sobrevive en el modelo.

---

## 6. Pestaña "Pendientes de Facturar" → `PENDIENTES_FACTURAR`

### 6.1 Objetivo de negocio

Lista los **tickets de entrada pendientes de facturar**: entregas recibidas en planta sin comprobante de compra o facturación emitido. A cada uno le agrega la confirmación y la condición comercial a la que está aplicado, el estado de esa condición (confirmada o no), su vigencia y una observación manual.

Es la fuente del estado "Confirmado" / "Pendiente de Confirmar" / "Pendiente de Condición" en la pestaña Estados.

### 6.2 Fuentes

| Archivo | Campos |
|---|---|
| `\\...\QVD\EXT\DATA_TKS_PENDIENTES_FACTURAR.QVD` | ver lista en 6.3 |
| `MAESTRO_CONFIRMACIONES` (residente) | todos |
| `\\...\QVD\EXT\DATA_PARAMETROS_GASTOS_ABC.QVD` | `PAB_ESTADO, PAB_PREFIJO_CONDICION, PAB_NUMERO_CONDICION, PAB_FECHA_HORA_CONFIRMACION, PAB_FECHA_HORA_ALTA, PAB_FECHA_VIGENCIA, PAB_FECHA_VIGENCIA_HASTA, PAB_FECHA_HORA_MODIFICACION` |
| `\\SRV-QV\D-QV\QLIKVIEW\APPS\INTERFACES\Gestion Compra de Granos - Pend Facturar.xls` (biff, hoja `Sheet1$`) | `Ticket, Observaciones` (**Excel manual**) |

### 6.3 Lógica

1. **PENDIENTES_FACTURAR_AUX** (L1049-1114). Copia de `DATA_TKS_PENDIENTES_FACTURAR` con:
   - `DESC_ESPECIE = ECO_DESCRIPCION`
   - `KEY_TICKET = TICKET & '-' & NUM( TIP_CAMPO ) & '-' & NUM( TIP_COSECHA ) & '-' & NUM( TIP_PLANTA )`

   Campos: `TIP_SUCURSAL, TIP_NUMERO, TIP_CAMPO, TIP_LOTE, CAM_DESCRIPCION, TIP_ESPECIE, TIP_COSECHA, TIP_FECHA, TIP_PLANTA, PLA_DESCRIPCION, TIP_HUMEDAD, TIP_MERMA_HUMEDAD, TIP_MERMA_ZARANDEO, TIP_MERMA_VOLATIL, TIP_KILOS_TOTAL, TIP_KILOS_TARA, TIP_KILOS_BRUTOS, TIP_KILOS_HUMEDAD, TIP_KILOS_ZARANDEO, TIP_KILOS_VOLATIL, TIP_KILOS_NETOS, TIP_TRANSPORTISTA, TRANSPORTISTA, TIP_EMPRESA_TRANSPORTE, EMPRESA_TRANSPORTE, TIP_COBRA_ACARREO, TIP_LIQUIDA_VIAJE, TIP_KM_ACARREO, TIP_CODIGO_TARIFA_ACARREO, TIP_TARIFA_ACARREO, TIP_CODIGO_TARIFA_FUMIGADA, TIP_TARIFA_FUMIGADA, TIP_VERIFICADO, TIP_CODIGO_COMP_EXTERNO, TIP_SUCURSAL_COMP_EXTERNO, TIP_NUMERO_COMP_EXTERNO, TIP_COBRA_FUMIGADA, TICKET, EXTERNO, COD_DESTINO, DSC_DESTINO, KILOS_AFORO, TRANSFIERE_AFORO, NO_USA_FLETE_SEGUN_CALIDAD, IPL_APLICA_ZARANDEO, DESCRIPCIÓN_LOTE, TFL_DESCRIPCION, IPL_PATENTE_CAMION, IPL_PATENTE_ACOPLADO, SILOBOLSA, IPL_PUNTO_INGRESO, IPL_NUMERO_INGRESO, INDICADOR, IPL_GRADO, IPL_FACTOR, PRODUCTOR_BALANZA, NOMBRE_PRODUCTOR_BALANZA, SILO, SILO_DESCRIPCION`.
   - `DESCRIPCIÓN_LOTE` lleva tilde en el nombre del campo.

2. `LEFT JOIN` desde `MAESTRO_CONFIRMACIONES` (L1116-1124): `LOAD *, APE_TICKET AS TICKET, APE_TICKET AS APE_TICKET22 WHERE EXISTS( TICKET, APE_TICKET )`.
   - **Clave efectiva: `TICKET`**, que debe tener el formato `'SSSS NNNNNNNN'` en `DATA_TKS_PENDIENTES_FACTURAR`.
   - El `EXISTS` limita a tickets presentes en pendientes de facturar.
   - Un ticket aplicado a N confirmaciones genera N filas.
   - `APE_TICKET22` es un campo de depuración, nuevo en esta versión.

3. `store PENDIENTES_FACTURAR_AUX into \\...\DATA\ACOPIO\GESTION DE COMPRA DE GRANOS\PENDIENTES_FACTURAR_AUX_new.qvd` (**nuevo**, parece de depuración). Se borra `MAESTRO_CONFIRMACIONES`.

4. **PENDIENTES_FACTURAR** (L1131-1203), `LOAD DISTINCT`:
   - `KEY_CONDICION_VENTA = TRIM( TIP_ESPECIE ) & '-' & TRIM( TIP_COSECHA ) & '-' & TRIM( PRODUCTOR_BALANZA ) & '-' & TRIM( TIP_CAMPO ) & '-' & TRIM( TIP_PLANTA ) & '-' & TRIM( COD_DESTINO )`.
   - Todos los campos de AUX listados en el paso 1 (menos `ECO_DESCRIPCION`, que ya es `DESC_ESPECIE`), más `PFAC_NUMERO_CONDICION, PFAC_PREFIJO_CONDICION, PFAC_CNV_NUMERO, APE_KILOS_BRUTOS_CONFIRMACION, APE_KILOS_NETOS_CONFIRMACION, KEY_TICKET`.
   - Se descartan `PFAC_CONFIRMACION, APE_TICKET, APE_TICKET22, KEY_CONDICION, PAB_*_CONFIRMACION`.

5. `LEFT JOIN` desde `DATA_PARAMETROS_GASTOS_ABC` (L1205-1218). **Clave efectiva: `PFAC_PREFIJO_CONDICION + PFAC_NUMERO_CONDICION`.** Aporta:
   - `PFAC_PAB_ESTADO = PAB_ESTADO`
   - `PFAC_FECHA_HORA_CONFIRMACION`, `PFAC_FECHA_HORA_ALTA`
   - `PFAC_FECHA_VIGENCIA`, `PFAC_FECHA_VIGENCIA_HASTA`
   - `PFAC_FECHA_MODIFICACION = date(PAB_FECHA_HORA_MODIFICACION)`
   - El join por `KEY_CONDICION_VENTA` está comentado.

6. `LEFT JOIN` por `TICKET` con el Excel Pend Facturar (`Ticket AS TICKET`): aporta `PFAC_OBSERVACIONES`.

7. Se borra AUX. Luego `STORE PENDIENTES_FACTURAR INTO ..\QVD\EXT\DATA_PENDIENTE_FACTURAR_CONCILIA_INFO.QVD`.
   - La **ruta es relativa** a la carpeta del .qvw. Probablemente resuelve a `\\SRV-QV\D-QV\QLIKVIEW\APPS\QVD\EXT\`, pero es un supuesto.
   - **Es una salida consumida por otro proceso** (conciliación). La nueva app debe seguir generándola o confirmar quién la consume.

### 6.4 Resultado: `PENDIENTES_FACTURAR` (queda en el modelo)

**Granularidad:** ticket pendiente de facturar × confirmación aplicada (o una sola fila con `PFAC_*` NULL si no está aplicado).

Campos: los de los pasos 4 a 6. Los relevantes:
- `TICKET` (link)
- `PRODUCTOR_BALANZA`
- `TIP_KILOS_NETOS`
- `PFAC_PAB_ESTADO` (`'C'` = confirmada)
- `PFAC_NUMERO_CONDICION`, `PFAC_PREFIJO_CONDICION`
- fechas `PFAC_*`
- `PFAC_OBSERVACIONES`
- `KEY_CONDICION_VENTA`, `KEY_TICKET` (usados en la interfaz)

Uso posterior: Estados (L1606), LINK (`PRODUCTOR_BALANZA`, `TICKET`) y RESUMEN (`TIP_KILOS_NETOS` por `TICKET`).

### 6.5 Ambigüedades

- El formato de `TICKET` en el QVD y en el Excel debe ser `'SSSS NNNNNNNN'`; hay que verificarlo.
- `PFAC_PREFIJO_CONDICION` viene de un join solo por número (ver 5.3). Si está mal asignado, el join con PAB del paso 5 falla o trae otra condición.
- `KEY_TICKET` usa `NUM()` sin formato y `KEY_CONDICION_VENTA` usa `TRIM()` (texto). Son claves de interfaz.

---

## 7. Pestaña "Pendientes de Aplicar" → `PENDIENTES_APLICAR`

### 7.1 Objetivo de negocio

Lista los **tickets (entregas) que todavía no fueron aplicados a ninguna confirmación** (`KILOS_PENDIENTES` de aplicar), excepto los que el usuario excluyó a mano. Les agrega datos geográficos del campo de procedencia y del destino.

### 7.2 Fuentes

- `\\SRV-QV\D-QV\QLIKVIEW\APPS\INTERFACES\GESTION DE COMPRA DE GRANOS\PendientesAplicarExcluidas.xlsx`, hoja `Hoja1`, campo `Compr` → `Comp_Excluir` (**Excel manual**).
- `\\...\QVD\EXT\DATA_TKS_PENDIENTES_APLICAR.QVD`.
- `\\...\QVD\EXT\Campos_Provincia.QVD`.
- `\\...\QVD\EXT\Procedencias_Destinos_Provincia.QVD`.

### 7.3 Lógica

1. Se carga `Exceptions` con `Comp_Excluir = Compr`.

2. **PENDIENTES_APLICAR**, desde `DATA_TKS_PENDIENTES_APLICAR` con `WHERE NOT EXISTS( Comp_Excluir, COMPROBANTE_A_APLICAR )`.

   | Campo resultante | Origen |
   |---|---|
   | `PAP_PRODUCTOR` | `PRODUCTOR` |
   | `PAP_PRODUCTOR_NOMBRE` | `PRODUCTOR_NOMBRE` |
   | `PAP_ESPECIE` | `ESPECIE` |
   | `PAP_ECO_DESCRIPCION` | `ECO_DESCRIPCION` |
   | `PAP_COSECHA` | `COSECHA` |
   | `PAP_FECHA` | `FECHA` |
   | `PAP_COMPROBANTE_A_APLICAR` | `COMPROBANTE_A_APLICAR` |
   | **`PAP_TICKET`** | `MID( COMPROBANTE_A_APLICAR, 4 )`: texto desde el 4º carácter, o sea sin el prefijo de 3 caracteres (ej. `'TK '`). Se supone que deja `'SSSS NNNNNNNN'`. |
   | `PAP_COMPROBANTE_CP` | `COMPROBANTE_CP` |
   | `PAP_PLANTA` | `PLANTA` |
   | `PAP_PLANTA_DESCRIPCION` | `PLANTA_DESCRIPCION` |
   | `PAP_KILOS_TOTAL` | `KILOS_TOTAL` |
   | `PAP_KILOS_NETOS` | `KILOS_NETOS` |
   | `PAP_COMP_A_APLICAR` | `COMP_A_APLICAR` |
   | `PAP_SUCURSAL_A_APLICAR` | `SUCURSAL_A_APLICAR` |
   | `PAP_NUMERO_A_APLICAR` | `NUMERO_A_APLICAR` |
   | `PAP_FECHA_A_APLICAR` | `FECHA_A_APLICAR` |
   | `PAP_KILOS_PENDIENTES` | `KILOS_PENDIENTES` |
   | `PAP_COMP_INGRESO_EGRESO` | `COMP_INGRESO_EGRESO` |
   | `PAP_CODIGO_DESTINO_TK` | `CODIGO_DESTINO_TK` |
   | `PAP_DESCRIPCION_DESTINO_TK` | `DESCRIPCION_DESTINO_TK` |
   | `PAP_APE_KILOS_AJUSTE_REDONDEO` | `APE_KILOS_AJUSTE_REDONDEO` |
   | `PAP_ENT_CODIGO_VENDEDOR` | `ENT_CODIGO_VENDEDOR` |
   | `PAP_NOMBRE_VENDEDOR` | `NOMBRE_VENDEDOR` |
   | `PAP_CAMPO` | `CAMPO` |
   | `PAP_CAMPO_DESCRIPCION` | `CAMPO_DESCRIPCION` |

3. `LEFT JOIN` por `PAP_CAMPO = CAM_CAMPO` con `Campos_Provincia`. Aporta `PAP_CAM_DESC = CAM_DESCRIPCION, PAP_CAM_LOCALIDAD = CPO_LOCALIDAD, PAP_CAM_DPTO = CPO_DEPARTAMENTO, PAP_DPTO_NOMBRE = DEP_NOMBRE, PP_PRV = DEP_PROVINCIA, PAP_PRV_NOMBRE = PRV_NOMBRE`.
   - Ojo: el campo se llama `PP_PRV`, sin la A; parece un typo.

4. `LEFT JOIN` con `Procedencias_Destinos_Provincia`. Campos: `PAP_CODIGO_DESTINO_TK = PDE_CODIGO, PAP_DESCRIPCION_DESTINO_TK = PDE_DESCRIPCION, PAP_DEST_COD_POST = PDE_CODIGO_POSTAL, PAP_DEST_LOCALIDAD = CPO_LOCALIDAD, PAP_DEST_DPTO = DEP_DEPARTAMENTO, PAP_DES_DPTO_NOMBRE = DEP_NOMBRE, PAP_DEST_PRV = DEP_PROVINCIA, PAP_DEST_PRV_NOMBRE = PRV_NOMBRE`.
   - **Clave efectiva: `PAP_CODIGO_DESTINO_TK + PAP_DESCRIPCION_DESTINO_TK`** (código **y** descripción).
   - **[BUG potencial]** Si la descripción del ticket difiere en algo de la del maestro, el join falla.

5. Se borra `Exceptions`.

### 7.4 Resultado: `PENDIENTES_APLICAR` (queda en el modelo)

Contiene los campos `PAP_*` de arriba más `PP_PRV`.

**Granularidad:** una fila por comprobante pendiente de aplicar.

Uso posterior: Estados (`PAP_TICKET`) y LINK (`PAP_PRODUCTOR`, `PAP_TICKET`).

**Ambigüedad:** el formato de `COMPROBANTE_A_APLICAR` y la columna `Compr` del Excel deben ser idénticos. Además, `MID(...,4)` asume un prefijo de exactamente 3 caracteres.

---

## 8. Pestañas "Sin Condicion", "Sin Condición: Aux" y "Sin Condición: Concatenación" → `SIN_CONDICION`

### 8.1 Objetivo de negocio

Toma los **tickets que el ERP informa sin condición comercial asignada** (`DATA_TKS_SIN_CONDICION`) y los clasifica en dos grupos:

- **"Pendiente de Confirmar":** existe en `DATA_CONDICIONES_GENERALES` una condición aplicable y vigente a la fecha del ticket. Se presume que falta confirmarla, aunque **el script no mira `PAB_ESTADO`**.
- **"Pendiente de Condición":** no existe una condición aplicable y vigente; hay que crearla.

La aplicabilidad se busca en dos pasadas:
1. Coincidencia exacta de 6 dimensiones (especie, cosecha, productor, campo, planta, destino).
2. Coincidencia de especie, cosecha y productor contra condiciones "genéricas" (con campo, planta o destino vacío o 0).

### 8.2 Fuentes

- `\\...\QVD\EXT\DATA_TKS_SIN_CONDICION.QVD`
- `\\...\QVD\EXT\DATA_CONDICIONES_GENERALES.QVD` (2 veces)
- `\\...\QVD\EXT\DATA_TICKETS.QVD` y `DATA_TICKETS_HISTORICOS.QVD`
- `\\...\QVD\EXT\DATA_APLICACIONES_ENTREGAS.QVD`

### 8.3 Lógica: pasada 1 (pestaña "Sin Condicion")

1. **SIN_CONDICION_AUX** (L1298-1337), desde `DATA_TKS_SIN_CONDICION`:
   - `KEY_SIN_CONDICION = TRIM( TIP_ESPECIE ) & '-' & TRIM( TIP_COSECHA ) & '-' & TRIM( CNV_PRODUCTOR ) & '-' & TRIM( TIP_CAMPO ) & '-' & TRIM( TIP_PLANTA ) & '-' & TRIM( CNV_DESTINO )`
   - `SC_TICKET = NUM( TIP_SUCURSAL, '0000' ) & ' ' & NUM( TIP_NUMERO, '00000000' )`
   - Renombres con prefijo `SC_`: `SC_TIP_ESPECIE, SC_TIP_COSECHA, SC_CNV_PRODUCTOR, SC_TIP_CAMPO, SC_TIP_PLANTA, SC_CNV_DESTINO, SC_ECO_DESCRIPCION, SC_ENT_NOMBRE, SC_CAM_DESCRIPCION, SC_PLA_DESCRIPCION, SC_PDE_DESCRIPCION, SC_INDICADOR, SC_ENT_CODIGO_VENDEDOR, SC_NOMBRE_VENDEDOR, SC_TIP_FECHA, SC_TIP_SUCURSAL, SC_TIP_NUMERO, SC_CNV_TIPO_CONFIRMACION, SC_CNV_SUCURSAL, SC_CNV_NUMERO, SC_PREFIJO_CONDICION (PREFIJO_CONDICION), SC_NUMERO_CONDICION (NUMERO_CONDICION), SC_FACTURADA (FACTURADA), SC_PAB_CAMPO, SC_PAB_CAM_DESCRIPCION, SC_PAB_PLANTA, SC_PAB_PLA_DESCRIPCION, SC_PAB_DESTINO, SC_PAB_PDE_DESCRIPCION, SC_PAB_FECHA_VIGENCIA, SC_PAB_FECHA_VIGENCIA_HASTA, SC_KILOS_NETOS (TIP_KILOS_NETOS)`.

2. `LEFT JOIN` por `KEY_SIN_CONDICION` con `DATA_CONDICIONES_GENERALES` (L1339-1371):
   - Clave del lado de la condición: `TRIM( PAB_ESPECIE ) & '-' & TRIM( PAB_COSECHA ) & '-' & TRIM( PRODUCTOR ) & '-' & TRIM( CAMPO ) & '-' & TRIM( PLANTA ) & '-' & TRIM( DESTINO )`.
   - Aporta:
     - `CONTROL_CONDICION = 'Sí'`
     - `CON_PAB_ESPECIE, CON_PAB_COSECHA, CON_PRODUCTOR, CON_CAMPO, CON_PLANTA, CON_DESTINO`
     - `CON_PAB_FECHA_VIGENCIA, CON_PAB_PIZARRA, CON_PAB_FUERA_ESTANDAR, CON_PAB_INDICADOR_ACARREO, CON_PAB_INDICADOR_FLETE, CON_PAB_FECHA_VIGENCIA_HASTA, CON_PAB_OBSERVACIONES_FIJACIONES, CON_PAB_TARIFA_ALARGUE, CON_PAB_ESTADO, CON_PAB_ACO_USA_TABLA_SECADO, CON_PAB_COBRA_CP_PROPIA`
     - `CON_ENT_NOMBRE, CON_CAM_DESCRIPCION, CON_PDE_DESCRIPCION, CON_PLA_DESCRIPCION, CON_ESTADO (ESTADO), CON_NUMERO_CONDICION (NUMERO_CONDICION), CON_CONDICION_COMPRA_CNV (CONDICION_COMPRA_CNV), CON_ENT_ZONA (ENT_ZONA)`
     - `CON_FECHA_CONDICION = PAB_FECHA_HORA_ALTA`
   - Si hay varias condiciones con la misma clave, hay una fila por cada una.

3. **TICKETS_AUX** (L1373-1386): igual que en 4.4 paso 2, pero el campo se llama `SC_TICKET` (`TIP_*` OUTER JOIN `THI_*`).

4. **Aplicaciones** (L1388-1409), fecha de la primera entrega aplicada por número de confirmación:
   - `Aplicaciones_Aux`: `CONF_VENTA = APE_CNV_NUMERO`, `FECHA_MINIMA = APE_FECHA`, desde `DATA_APLICACIONES_ENTREGAS`.
   - `Aplicaciones`: `LOAD DISTINCT ... WHERE CONF_VENTA <> PREVIOUS( CONF_VENTA ) ORDER BY CONF_VENTA, FECHA_MINIMA ASC`. Toma el primer registro (la menor fecha) de cada `CONF_VENTA`.
   - **Intención:** `FECHA_MINIMA = MIN(APE_FECHA) GROUP BY APE_CNV_NUMERO`.
   - **[BUG menor probable]** En el primer registro de toda la tabla, `PREVIOUS` es NULL, la comparación es falsa y **la confirmación de número más bajo queda sin `FECHA_MINIMA`**.
   - Además, la clave es solo el número de confirmación, sin sucursal ni venta/canje.

5. **SIN_CONDICION_AUX_2** (L1411-1431): `*` de `SIN_CONDICION_AUX`, más
   - `CON_ESTADO_CONDICION = IF( CONTROL_CONDICION = 'Sí' AND SC_TIP_FECHA >= CON_PAB_FECHA_VIGENCIA AND SC_TIP_FECHA <= CON_PAB_FECHA_VIGENCIA_HASTA, 'Pendiente de Confirmar', 'Pendiente de Condición' )`.
   - Ojo: si `CON_PAB_FECHA_VIGENCIA_HASTA` es NULL (vigencia abierta), el resultado es `'Pendiente de Condición'`.
   - `LEFT JOIN` por `SC_TICKET` desde `TICKETS_AUX`: `SC_EXCLUYE_COBRO_GASTOS = IF( TIP_EXCLUYE_COBRO_GASTOS = 'Sí' OR THI_EXCLUYE_COBRO_GASTOS = 'Sí', 'Sí', 'No' )`.
   - `LEFT JOIN` por `SC_CNV_NUMERO = CONF_VENTA` desde `Aplicaciones`: `FECHA_MINIMA`.
   - Se borran `SIN_CONDICION_AUX` y `TICKETS_AUX`.

6. **Dedupe por ticket** (L1436-1474):
   - `PEND_CONFIRMAR_AUX` = filas de AUX_2 con `CON_ESTADO_CONDICION = 'Pendiente de Confirmar'`, más el campo `SC_TICKET_A_CONFIRMAR = SC_TICKET`.
   - `SIN_CONDICION_AUX` (nueva) = filas de AUX_2 `WHERE NOT( EXISTS( SC_TICKET_A_CONFIRMAR, SC_TICKET ) )`, es decir, tickets que **no** tienen ninguna fila "Pendiente de Confirmar".
   - Se borra el campo `SC_TICKET_A_CONFIRMAR` de `PEND_CONFIRMAR_AUX`.
   - Nuevo `SIN_CONDICION_AUX_2` = `PEND_CONFIRMAR_AUX` concatenado con `SIN_CONDICION_AUX`.
   - **Efecto:** si un ticket tiene alguna condición exacta vigente, se queda solo con esas filas ("Pendiente de Confirmar"). Si no, conserva todas sus filas "Pendiente de Condición" (una por condición exacta no vigente, o una sola sin datos `CON_*`).

### 8.4 Lógica: pasada 2 (pestaña "Sin Condición: Aux")

7. **PEND_CONDICION_2** (L1477-1520): filas de `SIN_CONDICION_AUX_2` con `CON_ESTADO_CONDICION = 'Pendiente de Condición'`.
   - Solo campos `SC_*`, `SC_EXCLUYE_COBRO_GASTOS` y `FECHA_MINIMA`. **No** se copian `KEY_SIN_CONDICION`, `CONTROL_CONDICION` ni los `CON_*`.
   - Se agregan `KEY_SIN_CONDICION_2 = TRIM( SC_TIP_ESPECIE ) & '-' & TRIM( SC_TIP_COSECHA ) & '-' & TRIM( SC_CNV_PRODUCTOR )` y `CON_ESTADO_CONDICION = 'Pendiente de Confirmar'` (literal: se asigna de antemano, porque solo sobreviven las que matchean).

8. `INNER JOIN` por `KEY_SIN_CONDICION_2 = TRIM( PAB_ESPECIE ) & '-' & TRIM( PAB_COSECHA ) & '-' & TRIM( PRODUCTOR )` con `DATA_CONDICIONES_GENERALES` (L1522-1570).
   - Aporta los mismos campos `CONTROL_CONDICION` y `CON_*` que la pasada 1.
   - Filtro de la condición genérica, literal:
     ```
     TRIM( CAMPO ) = 0 OR ISNULL( CAMPO ) OR CAMPO = ' '
     OR TRIM( PLANTA ) = 0 OR ISNULL( PLANTA ) Or PLANTA = ' '
     OR TRIM( DESTINO ) = 0 OR ISNULL( DESTINO ) OR DESTINO = ' '
     ```

9. **CON_CONDICION_FINAL** (L1572-1584): filas de `PEND_CONDICION_2` con `SC_TIP_FECHA >= CON_PAB_FECHA_VIGENCIA AND SC_TIP_FECHA <= CON_PAB_FECHA_VIGENCIA_HASTA`, más `SC_TICKET_A_CONFIRMAR_2 = SC_TICKET`. Se borra `PEND_CONDICION_2`.

### 8.5 Lógica: concatenación final (pestaña "Sin Condición: Concatenación")

10. `SIN_CONDICION` = filas de `SIN_CONDICION_AUX_2` con `NOT( EXISTS( SC_TICKET_A_CONFIRMAR_2, SC_TICKET ) )`, concatenadas con todas las filas de `CON_CONDICION_FINAL`.
    - Es decir: los tickets que matchearon una condición genérica vigente se reemplazan por sus filas genéricas ("Pendiente de Confirmar"); el resto queda como estaba.

11. `DROP FIELD SC_TICKET_A_CONFIRMAR_2 FROM CON_CONDICION_FINAL` se ejecuta **después** de la concatenación, así que **el campo `SC_TICKET_A_CONFIRMAR_2` sobrevive en `SIN_CONDICION`** (en las filas genéricas). Es inocuo. Se borran `CON_CONDICION_FINAL` y `SIN_CONDICION_AUX_2`.

### 8.6 Resultado: `SIN_CONDICION` (queda en el modelo)

| Campos | Notas |
|---|---|
| `KEY_SIN_CONDICION` | Solo en las filas de la pasada 1 |
| `KEY_SIN_CONDICION_2`, `SC_TICKET_A_CONFIRMAR_2` | Solo en las filas de la pasada 2 |
| `SC_*` (32 campos, incl. `SC_TICKET`, `SC_KILOS_NETOS`), `SC_EXCLUYE_COBRO_GASTOS`, `FECHA_MINIMA` | Del ticket |
| `CONTROL_CONDICION`, `CON_*` (25 campos) | De la condición encontrada; NULL si no hubo ninguna |
| `CON_ESTADO_CONDICION` | `'Pendiente de Confirmar'` / `'Pendiente de Condición'` |

**Granularidad:** ticket × condición candidata. Puede haber varias filas por ticket, pero todas tienen el mismo `CON_ESTADO_CONDICION`.

Uso posterior: Estados, LINK (`SC_CNV_PRODUCTOR`, `SC_TICKET`) y RESUMEN (L2748: kilos pendientes de confirmación o de condición por ticket, con `LOAD DISTINCT`).

### 8.7 Ambigüedades y bugs

- **[BUG lógico] Matching genérico incompleto.** La pasada 2 acepta una condición si *alguna* de las dimensiones campo, planta o destino es genérica, pero **no verifica que las dimensiones no genéricas coincidan** con el ticket. Por ejemplo, una condición con `CAMPO = 0` y `PLANTA = 5` se acepta para un ticket de la planta 7.
  - Lo esperable sería: para cada dimensión, `cond.X es genérico O cond.X = ticket.X`.
  - **Hay que decidir con negocio si se replica tal cual o se corrige.**
- **"Pendiente de Confirmar" no mira el estado.** Nunca se consulta `PAB_ESTADO`/`ESTADO` de la condición: solo se verifica que exista y esté vigente.
- **Vigencia abierta.** Una vigencia con `HASTA` NULL nunca cuenta como vigente.
- **Valores vacíos.** Una cadena vacía `''` (no NULL ni `' '`) no cuenta como genérica en la pasada 2. `TRIM(x) = 0` compara texto con número (Qlik interpreta el texto como número si puede).
- **`FECHA_MINIMA`:** ver el bug del primer registro (paso 4). Además, se toma por número de confirmación del ERP (`SC_CNV_NUMERO`) sin sucursal.
- **Claves con `TRIM()`.** Las claves son textuales: los códigos deben tener la misma representación en ambos QVD (por ejemplo, ceros a la izquierda).

---

## 9. Pestaña "Estados" → `Estado_Final`

### 9.1 Objetivo de negocio

Calcula **un estado por ticket** consolidando todas las fuentes de pendientes. La prioridad es:

**Pendiente de Aplicar** > estado de **Sin Condición** (Pendiente de Confirmar / Pendiente de Condición) > estado de la condición del **pendiente de facturar** (Confirmado / Pendiente de Confirmar / Pendiente de Condición) > **Facturado** (si el ticket solo aparece en confirmaciones).

Agrega además el estado de liquidación de la confirmación (orden).

### 9.2 Lógica

1. **Estados_Aux1**: `LOAD DISTINCT ESTADO_LINK_TICKET = TICKET, ESTADO_PFAC_PAB_ESTADO = PFAC_PAB_ESTADO` desde `PENDIENTES_FACTURAR`.
   - `OUTER JOIN` por `ESTADO_LINK_TICKET` con `LOAD DISTINCT ESTADO_LINK_TICKET = PAP_TICKET, ESTADO_SIN_APLICAR = 'Si'` desde `PENDIENTES_APLICAR`. El literal no lleva tilde, pero el paso 2 lo normaliza.

2. **Estados_Aux2**: `LOAD DISTINCT ESTADO_LINK_TICKET, ESTADO_PFAC_PAB_ESTADO, ESTADO_SIN_APLICAR = IF( ISNULL( ESTADO_SIN_APLICAR ), 'No', 'Sí')`.
   - `OUTER JOIN` por `ESTADO_LINK_TICKET` (**sin DISTINCT**) desde `SIN_CONDICION`:
     - `ESTADO_LINK_TICKET = NUM( SC_TIP_SUCURSAL, '0000' ) & ' ' & NUM( SC_TIP_NUMERO, '00000000' )`
     - `ESTADO_CONF_COND = CON_ESTADO_CONDICION`
     - `ESTADO_CONDICION = 'Sí'`
   - Los tickets que solo vienen de `SIN_CONDICION` quedan con `ESTADO_SIN_APLICAR` NULL, porque la normalización fue previa.

3. **Estados_Aux3**: `*`, más

   ```
   ESTADO_1 = IF( ESTADO_SIN_APLICAR = 'Sí', 'Pendiente de Aplicar',
                IF( ESTADO_CONDICION = 'Sí', ESTADO_CONF_COND,
                  IF( NOT ISNULL( ESTADO_PFAC_PAB_ESTADO ),
                      IF( ESTADO_PFAC_PAB_ESTADO = 'C', 'Confirmado', 'Pendiente de Confirmar' ),
                      'Pendiente de Condición' ) ) )
   ```

4. **Estados_Aux4**: `LOAD DISTINCT ESTADO_LINK_TICKET = NUM( TICKET_SUCURSAL, '0000' ) & ' ' & NUM( TICKET_NUMERO, '00000000'), ESTADO_LIQUIDACION = ESTADO_PENDIENTE_LIQUIDACION` desde `CONFIRMACIONES_VENTAS`.
   - `OUTER JOIN` (`LOAD DISTINCT *` desde Aux3) por `ESTADO_LINK_TICKET`.

5. **Estado_Final**: `LOAD DISTINCT *`, más `ESTADO_FINAL = IF( ISNULL( ESTADO_1 ), 'Facturado', ESTADO_1 )`.

### 9.3 Resultado: `Estado_Final` (queda en el modelo)

| Campo | Significado |
|---|---|
| `ESTADO_LINK_TICKET` | Ticket `'SSSS NNNNNNNN'` |
| `ESTADO_LIQUIDACION` | `'Liquidado'` / `'Pend.De Liquidar'` / NULL (si el ticket no está en `CONFIRMACIONES_VENTAS`) |
| `ESTADO_PFAC_PAB_ESTADO` | Estado de la condición en pendientes de facturar |
| `ESTADO_SIN_APLICAR` | `'Sí'` / `'No'` / NULL |
| `ESTADO_CONF_COND`, `ESTADO_CONDICION` | Estado y flag provenientes de `SIN_CONDICION` |
| `ESTADO_1` | Estado calculado |
| `ESTADO_FINAL` | `ESTADO_1`, o `'Facturado'` si es NULL |

**Granularidad:** ticket, pero puede haber **varias filas por ticket** si:
- tiene distintos `ESTADO_LIQUIDACION` (aplicado a varias órdenes o confirmaciones con estados distintos), o
- tiene distintos `PFAC_PAB_ESTADO`.

En ese caso, los joins posteriores por ticket se multiplican: Pendiente de Fijar Precio (L1768), Pendientes de Certificar (L2229), LINK y RESUMEN (L2734).

### 9.4 Ambigüedades y bugs

- **[BUG, efecto del cambio nuevo] Ticket fantasma `' '`.** Las órdenes VA firmadas sin ticket (nuevas en esta versión, ver 4.4 paso 10) tienen `TICKET_SUCURSAL` y `TICKET_NUMERO` NULL. Por la regla de concatenación, `ESTADO_LINK_TICKET = ' '` (un espacio), lo que genera un "ticket" `' '` con `ESTADO_FINAL = 'Facturado'`. Conviene filtrarlo en la reimplementación.
- **"Facturado" por descarte.** Un ticket que no está en ningún pendiente pero sí en `CONFIRMACIONES_VENTAS` se marca `'Facturado'` sin verificar `TICKETS_FACTURADOS`.
- **Literal inconsistente en RESUMEN.** RESUMEN (Parte 2, L2868) compara `RES_ESTADO_FINAL_TICKET = 'Pendiente Condición'` (sin "de"), un valor que esta pestaña nunca produce: aquí el literal es `'Pendiente de Condición'`. Corresponde a la Parte 2, pero afecta este contrato.
- **Prioridad dentro de PENDIENTES_FACTURAR.** Si un ticket tiene una fila con estado `'C'` y otra con otro estado, genera dos filas, una "Confirmado" y otra "Pendiente de Confirmar".

---

## 10. Inventario de salidas de la Parte 1

### 10.1 Tablas que quedan en el modelo final

`CFV`, `PARAMETROS_GASTOS`, `CONDICIONES_SECUNDARIAS`, `TICKETS_FACTURADOS`, `CONFIRMACIONES_VENTAS`, `PENDIENTES_FACTURAR`, `PENDIENTES_APLICAR`, `SIN_CONDICION`, `Estado_Final`.

Ninguna se borra en el resto del script; CleanUp solo borra `ENT`.

Asociaciones implícitas en el modelo QlikView:
- `CFV`↔`CONFIRMACIONES_VENTAS` por `CNV_NUMERO + CNV_SUCURSAL + CNV_VENTA_CANJE` (clave sintética).
- `CFV`↔`PARAMETROS_GASTOS` por prefijo + número `CFV_*`.
- `CFV`↔`CONDICIONES_SECUNDARIAS` por `CFV_ID`.
- `LINK` (Parte 2) conecta todo por `*_TICKET`, `*_PRODUCTOR` y `*_CONFIRMACION`.

### 10.2 QVD y archivos escritos

| Archivo | Contenido | Comentario |
|---|---|---|
| `\\...\DATA\Acopio\Gestion de Compra de Granos\TICKETS_CONDICIONES_NEW.QVD` | Asignación ticket → condición (Main 23) | Se relee en la misma recarga |
| `\\...\DATA\ACOPIO\GESTION DE COMPRA DE GRANOS\MAESTRO_CONFIRMACIONES_NEW.qvd` | Maestro ticket → confirmación → condición | ¿Tiene consumidores externos? |
| `\\...\DATA\ACOPIO\GESTION DE COMPRA DE GRANOS\PENDIENTES_FACTURAR_AUX_new.qvd` | Pendientes de facturar antes de la depuración | Parece de debug |
| `..\QVD\EXT\DATA_PENDIENTE_FACTURAR_CONCILIA_INFO.QVD` (ruta relativa) | `PENDIENTES_FACTURAR` final | Lo consume la conciliación (externa) |

### 10.3 Archivos Excel de mantenimiento manual (requieren reemplazo en la nueva app)

| Archivo | Hoja | Columnas | Uso |
|---|---|---|---|
| `\\SRV-QV\D-QV\QLIKVIEW\APPS\INTERFACES\Gestion Compra de Granos - Observaciones.xlsx` | Sheet1 | `Confirmacion, Observaciones` | Observación por confirmación |
| `\\SRV-QV\D-QV\QLIKVIEW\APPS\INTERFACES\Gestion Compra de Granos - Pend Facturar.xls` | Sheet1$ | `Ticket, Observaciones` | Observación por ticket pendiente de facturar |
| `\\SRV-QV\D-QV\QLIKVIEW\APPS\INTERFACES\GESTION DE COMPRA DE GRANOS\PendientesAplicarExcluidas.xlsx` | Hoja1 | `Compr` | Exclusión de comprobantes pendientes de aplicar |

### 10.4 QVD fuente (Parte 1)

- **`_BASE`** (`\\SRV-QV\D-QV\QLIKVIEW\APPS\COMMON\DATA\_BASE\`):
  - `APLICACIONES_ENTREGAS.QVD`
  - `PARAMETROS_GASTOS_ABC.QVD`
  - `INGRESOS_PLANTAS.QVD`
  - `CONFIRMACIONES_VENTAS.QVD` (también como `Confirmaciones_Ventas.QVD` vía `vData`)
  - `CONFIRMACIONES_VENTAS_CONDS.QVD`
- **`_COMMON`**: `Tickets Union.qvd`.
- **`QVD\EXT`** (`\\SRV-QV\D-QV\QLIKVIEW\APPS\QVD\EXT\`):
  - `DATA_CONFIRMACIONES_VENTAS.QVD`
  - `DATA_PARAMETROS_GASTOS_ABC.QVD`
  - `DATA_CONFIRMACIONES_VENTAS_CONDS.QVD`
  - `DATA_HISTORICO_COMP_CV_TICKETS.QVD`
  - `monedas_cotizaciones.QVD`
  - `DATA_TICKETS.QVD`
  - `DATA_TICKETS_HISTORICOS.QVD`
  - `DATA_VENTAS_NO_LIQUIDADAS_V2.QVD`
  - `DATA_TKS_PENDIENTES_LIQUIDAR.QVD`
  - `CONDICIONES_COMPRA.QVD`
  - `DATA_CONFIRMACIONES_VENTAS_TIPOS.QVD`
  - `DATA_CONFIRMACIONES_VENTAS_FTC.QVD`
  - `Confirmaciones_ventas_ftc.QVD`
  - `DATA_APLICACIONES_ENTREGAS.QVD`
  - `DATA_TKS_PENDIENTES_FACTURAR.QVD`
  - `DATA_TKS_PENDIENTES_APLICAR.QVD`
  - `Campos_Provincia.QVD`
  - `Procedencias_Destinos_Provincia.QVD`
  - `DATA_TKS_SIN_CONDICION.QVD`
  - `DATA_CONDICIONES_GENERALES.QVD`
- **Generado en la misma recarga**: `TICKETS_CONDICIONES_NEW.QVD`.

---

## 11. Diferencias con la versión anterior (`Gestion de Compras de Granos-PRJ\LoadScript.txt`, líneas 1-1667)

Diferencias de lógica (se omiten las de espacios en blanco):

| # | Pestaña | Versión anterior | Versión nueva | Impacto |
|---|---|---|---|---|
| 1 | Main 23, L470 | `STORE FINAL INTO [$(vStore)TICKETS_CONDICIONES.QVD]` | `…TICKETS_CONDICIONES_NEW.QVD` | Archivo nuevo. Así la versión vieja y la nueva conviven en producción sin pisarse. |
| 2 | Adicionales, L589 | Lee `TICKETS_CONDICIONES.QVD` | Lee `TICKETS_CONDICIONES_NEW.QVD` | Consistente con el punto 1 |
| 3 | Pend. Liquidar, L680 | — | Agrega `CNV_FIRMADA` a `CONFIRMACIONES_VENTAS_AUX` | Necesario para el punto 5 |
| 4 | Pend. Liquidar, L784 | Prefijos de ticket `'TK','PA','PD'` | Agrega `'AN'` | Entran más tickets aplicados (tipo AN) |
| 5 | Pend. Liquidar, L806 | `WHERE NOT ISNULL( APE_TICKET )` | `WHERE NOT ISNULL( APE_TICKET ) or (CNV_TIPO_CONFIRMACION = 'VA' and CNV_FIRMADA <> 'No')` | Las confirmaciones VA firmadas **sin entregas** pasan a figurar. Efecto colateral: el ticket fantasma `' '` en Estados (9.4). |
| 6 | Pend. Liquidar, L850 | — | Línea comentada `//CNV_NO_LIQUIDAR` | Sin efecto |
| 7 | Pend. Liquidar, L913-928 | — | Dos `LEFT JOIN` nuevos: `CNV_PRECIO_QQ_PL` (desde `_BASE\Confirmaciones_Ventas.QVD`, `CNV_INDICADOR = 1`, clave sucursal + número) y `CFT_PRECIO_QQ_PL`/`CFT_ORDEN_PL` (desde `EXT\Confirmaciones_ventas_ftc.QVD`, clave `CFT_ID_PP` + `ORDEN`) | Nuevos campos de precio por quintal de la confirmación y de la fijación |
| 8 | AUX Conf. Total | `store … MAESTRO_CONFIRMACIONES.qvd` antes del `DROP TABLE TICKETS_CONDICIONES` | `store … MAESTRO_CONFIRMACIONES_NEW.qvd` después de los drops | Solo cambia el nombre del archivo; el contenido es igual |
| 9 | Pend. Facturar, L1119-1127 | `APE_TICKET AS TICKET` | Agrega `APE_TICKET AS APE_TICKET22` y `store PENDIENTES_FACTURAR_AUX into …PENDIENTES_FACTURAR_AUX_new.qvd` | Depuración; no cambia `PENDIENTES_FACTURAR` |
| 10 | Pend. Facturar | Comentario `//PFAC_CNV_NUMERO as PFAC_NUMERO_CONF_VENTA` | Eliminado | Sin efecto |
| 11 | **Estados** | La granularidad incluía la confirmación: `NUMERO_CONF_VENTA` (de `PFAC_CNV_NUMERO` en Aux1 y de `CNV_NUMERO` en Aux4) y `ESTADO_CONF_VENTA` (de `SC_CNV_NUMERO`). El OUTER JOIN Aux4 ↔ Aux3 era por `ESTADO_LINK_TICKET + NUMERO_CONF_VENTA`. | Se eliminan `NUMERO_CONF_VENTA` y `ESTADO_CONF_VENTA`. Todo se une **solo por ticket**. | **Cambio de granularidad:** `Estado_Final` pasa de ticket × confirmación a ticket. Ya no se generan filas separadas por confirmación (antes, un ticket con `PFAC` de la confirmación A y liquidación de la B daba filas distintas). Ahora el estado de liquidación de cualquier confirmación del ticket se cruza con el estado de pendientes. |

Sin cambios en: Main, Pendientes de Aplicar, las tres pestañas Sin Condición, la lógica de Main 23 (salvo el nombre del QVD) y `CFV`/`PARAMETROS_GASTOS`/`CONDICIONES_SECUNDARIAS`/`TICKETS_FACTURADOS`.

---

## 12. Dudas abiertas para negocio o IT

1. **¿Se replican los bugs o se corrigen?** En particular:
   - (a) una única condición por ticket entre varias confirmaciones (Main 23);
   - (b) join de PAB solo por número sin prefijo (`MAESTRO_CONFIRMACIONES`);
   - (c) matching genérico incompleto en Sin Condición;
   - (d) ticket `' '` en Estados;
   - (e) primera confirmación sin `FECHA_MINIMA`;
   - (f) literal `'Pendiente Condición'` en RESUMEN.
2. **Significado de códigos:** `CNV_INDICADOR = 1`; los tipos de confirmación (VA, VF, VX, VQ, VB, VM, VD, LC, AF, FF, AI, AQ, AB, AC, AE); el prefijo de ticket `AN`; `PAB_ESTADO` (¿solo `'C'` = confirmada?).
3. **Formatos:** ¿qué formato exacto tienen `TICKET` (en `DATA_TKS_PENDIENTES_FACTURAR` y en `DATA_TKS_PENDIENTES_LIQUIDAR`), `COMPROBANTE_A_APLICAR` y `CNV_CONFIRMACION`? Las claves de texto dependen de eso.
4. **Contenido de `Initialize.txt` y `Finalize.txt`:** formatos numéricos y de fecha, y si escriben logs u otros QVD.
5. **Consumidores externos** de `DATA_PENDIENTE_FACTURAR_CONCILIA_INFO.QVD`, `MAESTRO_CONFIRMACIONES_NEW.qvd` y `TICKETS_CONDICIONES_NEW.QVD`. Además, ¿cuál es la ruta absoluta de `..\QVD\EXT\`?
6. **Cotización:** ¿debe usarse la del mismo día de fijación, la del día hábil anterior o la del siguiente? Hoy es la del mismo día, sin fallback.
7. **Vigencia abierta:** ¿una condición con `FECHA_VIGENCIA_HASTA` NULL debe considerarse vigente?
8. **Excel manuales:** ¿se migran a tablas de la nueva app (ABM)? ¿Quién los mantiene hoy?
