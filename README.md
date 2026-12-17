# Gestión de Compras de Granos

Reemplazo web del tablero QlikView **"Gestión de Compras de Granos"**. Lee los datos directamente
de la base **Oracle de ALG** (las mismas vistas `QLIKVIEW.VW_*` y tablas `SYSADMIN` que consultan
los extractores de QlikView), rehace el cálculo del LoadScript en Node.js y muestra los pendientes
con la estructura estándar de las apps de Tomás Hnos. (menú lateral, paleta TH, formatos es-AR).
Ya no depende de que corran las recargas de QlikView: cada cálculo trae los datos del momento.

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

**Paridad con QlikView** (leyendo de Oracle y comparando contra los QVD que QlikView escribe en
cada recarga; las diferencias son movimientos posteriores a la recarga de QlikView):

| Tabla | Esta app | QlikView | Diferencia |
|---|---|---|---|
| `TICKETS_CONDICIONES` | 505.908 | 505.892 | coinciden las 505.892; +16 tickets nuevos |
| `MAESTRO_CONFIRMACIONES` | 537.054 | 537.039 | coinciden 537.023; el resto, tickets que recibieron confirmación o condición después |
| `PENDIENTES_FACTURAR_AUX` | 192 | 203 | coinciden 176; el resto, tickets que cambiaron de estado después |

Para repetir la validación: `npm run validar` (dentro de `server/`).

## Cómo correrla

Requisitos: Node 20 o superior, Windows, cliente Oracle instalado (la base ALG es 11.2 y necesita
el cliente; ya está en `C:\Oracle\product\12.1.0\client_1`), un usuario Oracle de solo lectura y
acceso a `\\SRV-QV\D-QV\QLIKVIEW\APPS\INTERFACES` para las planillas Excel manuales.

```powershell
cd server
npm install
copy .env.example .env
powershell -ExecutionPolicy Bypass -File scripts\proteger-credenciales.ps1 -Pedir
npm start
```

### Credenciales de Oracle

Usuario y contraseña **nunca quedan en texto plano**. `scripts\proteger-credenciales.ps1` los pide
por teclado (o toma los que haya en el `.env`) y los guarda cifrados con DPAPI de Windows como
`ORACLE_USER_CIFRADO` / `ORACLE_PASSWORD_CIFRADO`; la app los descifra en memoria al conectarse.

- Ámbito `Usuario` (por defecto): solo la misma cuenta de Windows en la misma PC puede descifrarlos.
- Ámbito `Maquina` (`-Ambito Maquina`): cualquier cuenta de esa PC. Usarlo en el servidor si la app
  corre como servicio con otra cuenta.
- Copiado a otra PC el `.env` no sirve: hay que volver a correr el script allí.

`node scripts\probar-oracle.js` verifica la conexión y el acceso a cada vista sin mostrar
credenciales. Con `ORIGEN_DATOS=qvd` la app vuelve a leer los QVD de QlikView (útil para comparar).

La primera vez, crear un administrador con contraseña: `node scripts\crear-usuario.js
<correo> "<Nombre>"` (o configurar Microsoft y usar `SUPER_ADMIN_INICIAL`, ver «Acceso»).

Abrir <http://127.0.0.1:3010>. Al arrancar calcula todo (alrededor de 1 minuto: las consultas a Oracle corren de a 4 en paralelo) y después recalcula
cada `REFRESCO_MINUTOS` (60 por defecto) o con el botón **Recalcular ahora** de la barra superior.
Usa hasta ~4 GB de memoria durante el cálculo; el `start` ya reserva 8 GB de heap.

Variables de `.env`: `ORACLE_CONNECT` y las credenciales cifradas; opcionales `ORACLE_CLIENT_DIR`,
`ORACLE_CONSULTAS_PARALELAS` (4), `ORIGEN_DATOS`, `HOST`, `PORT`, `REFRESCO_MINUTOS`, `INTERFACES`, `INTERFACES_GCG` y las rutas de
QVD (`QVD_*`, solo para comparar o con `ORIGEN_DATOS=qvd`).

## Instalación en el servidor

`instalar-servidor.ps1` (en la raíz del repo) descarga el código desde git y deja la app
corriendo como tarea programada que arranca con Windows y se reinicia si se cae. Se corre en el
servidor, en PowerShell **como administrador**:

```powershell
powershell -ExecutionPolicy Bypass -File instalar-servidor.ps1 -RepoUrl <url del repo> -Cuenta DOMINIO\cuenta_servicio -AbrirFirewall
```

Qué hace: verifica git, Node.js 20+ y el cliente Oracle 64 bits; clona (o actualiza) en
`C:\Apps\gestion-compras-granos`; corre `npm ci`; crea `server\.env` con permisos restringidos;
pide usuario y contraseña de Oracle y los cifra con DPAPI ámbito Maquina; prueba la conexión;
registra la tarea "Gestion Compras de Granos"; la arranca y espera a que responda.

- **Actualizar:** volver a correr el mismo comando (con los mismos parámetros). Trae lo último de
  la rama, reinstala dependencias y reinicia; no toca el `.env` ni las credenciales.
- **Cambiar credenciales de Oracle:** agregar `-RecargarCredenciales`.
- **Cuenta del servicio (`-Cuenta`):** debe poder leer `\\SRV-QV\D-QV\QLIKVIEW\APPS\INTERFACES`
  (planillas Excel) y tener el derecho "Iniciar sesión como proceso por lotes". Sin `-Cuenta`
  corre como SYSTEM.
- **Otros parámetros:** `-Rama`, `-Destino`, `-Puerto` (3010), `-Escucha` (0.0.0.0),
  `-OracleConnect`, `-OracleClientDir`, `-MemoriaMB` (8192), `-InstalarPrerequisitos` (instala
  Git y Node.js LTS con winget si faltan).
- Logs en `C:\Apps\gestion-compras-granos\logs`, un archivo por arranque.
- El servidor necesita ~4 GB de memoria libre durante cada cálculo.
- **Entrar primero con usuario y contraseña:** agregar `-AdminInicial <correo>` (pide la
  contraseña por teclado y crea ese administrador). Después se activa Microsoft desde
  **Administrar → Microsoft (SSO)**, sin reinstalar.
- **Ingreso con Microsoft desde la instalación:** agregar `-UrlPublica https://testappgcg.tomashnos.com.ar
  -EntraTenantId <guid> -EntraClientId <guid> -CargarSecretoEntra -SuperAdmin <correo>` (ver
  [docs/acceso-microsoft.md](docs/acceso-microsoft.md)). Requiere Node.js 22.13 o superior.

## Acceso

Ingreso con la cuenta de Microsoft 365 de la empresa, según el *Estándar SSO Microsoft THSA*
(rutas `/api/auth/entra/*`, alta desde el directorio, configuración en **Administrar → Microsoft
(SSO)**). Microsoft dice quién es la persona; la app decide si entra: solo quien un administrador
dio de alta, con su rol (**Administrador**: además de los reportes, Usuarios y Microsoft (SSO);
**Consulta**: los reportes). El usuario y contraseña propio sigue disponible (para quien no tiene
cuenta de la empresa o mientras no esté configurado Microsoft).

Registro en Entra, primer administrador, altas, bajas y errores:
[docs/acceso-microsoft.md](docs/acceso-microsoft.md). Pruebas: `npm test` (contra un Microsoft falso).

## Arquitectura

```
server/
  server.js            Pone a escuchar la app y programa los recálculos
  app.js               Express: ingreso, administración, /api/estado, /api/refrescar, /api/reportes y la app estática
  rutas/auth.js        /api/auth/entra/{estado,inicio,callback,cliente}, /api/auth/login, /api/me
  rutas/admin.js       /api/usuarios, /api/admin/entra-config, /api/admin/entra/directorio
  lib/entraId.js       Servicio Entra: config, URL de Microsoft, canje con PKCE, validación del id_token, Graph
  lib/sesion.js        JWT propio (24 h), contraseñas (scrypt), requiereUsuario / requiereRol
  lib/db.js            SQLite (server/data/gcg.db): usuarios y config
  lib/qvd.js           Lector de QVD (encabezado XML, tablas de símbolos, índice por bits)
  lib/qlik.js          Semántica de Qlik: joins por campos comunes, NULL, &, Num(), fechas seriales…
  lib/fuentes.js       Lectura de cada fuente: Oracle si tiene equivalente, si no QVD; Excel manuales
  lib/origenes.js      Equivalencia QVD → vista/tabla/consulta Oracle (de los extractores EXT_*.qvw)
  lib/oracle.js        Pool Oracle; fechas a serial Qlik y textos recortados como QlikView
  lib/secretos.js      Descifrado DPAPI de las credenciales
  lib/motor.js         Corre el modelo, guarda en memoria solo las tablas que usan las pantallas
  modelo/*.js          Traducción del LoadScript, una función por pestaña
  reportes/index.js    Definición de cada pantalla (columnas, filtros, KPIs, resumen) a partir de los gráficos de QlikView
  scripts/validar.js   Compara el resultado con los QVD que genera QlikView
  scripts/inspeccionar.js  Muestra encabezado y primeras filas de un QVD
  scripts/proteger-credenciales.ps1  Cifra usuario y contraseña de Oracle en el .env
  scripts/probar-oracle.js       Prueba conexión y acceso a las vistas
  scripts/crear-usuario.js       Alta de un usuario por consola (primer administrador sin Microsoft)
  test/sso.test.js               Pruebas del ingreso y la gestión con un Microsoft falso
  scripts/comparar-origenes.js   Compara columnas y filas de cada QVD con su origen Oracle
  scripts/sql-extractores.js, mapa-oracle.js  Extraen el SQL de los extractores QlikView
app/
  index.html, js/app.js, css/app.css   Front-end sin dependencias (shell TH)
  login.html, js/login.js, js/sesion.js, js/admin.js   Ingreso, sesión y pantallas de Administrar
  th/                  th-app.css, th-app.js, logos y fuente Catamaran
docs/
  analisis-script-parte1.md   LoadScript líneas 1-1686 (lo implementado)
  analisis-script-parte2.md   LoadScript líneas 1687-3370 (etapa 2)
  analisis-ui.md              Las 23 hojas del QlikView: dimensiones, expresiones, filtros
  oracle/mapa-fuentes.md      De qué vista/tabla Oracle sale cada fuente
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
4. ~~Acceso con usuario (SSO) y despliegue en servidor~~: hecho (ver «Acceso»).
5. Reemplazo de las salidas que hoy consumen otros procesos (QVD `*_NEW`,
   `DATA_PENDIENTE_FACTURAR_CONCILIA_INFO`, el Excel "PENDIENTE DE LIQUIDAR.xls").

## Dudas abiertas

Detalle en `docs/analisis-script-parte1.md` §12. Las principales:

- ¿Se corrigen los errores del script original o se mantienen?
- Significado de los códigos de tipo de confirmación, `PAB_ESTADO` y el prefijo `AN`.
- ¿Una condición con vigencia hasta vacía debe considerarse vigente?
- ¿Qué cotización usar si no hay la del día de fijación?
- ¿Quién consume hoy los QVD y el Excel que genera el tablero?
