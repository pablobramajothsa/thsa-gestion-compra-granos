# Acceso con Microsoft · Gestión de Compras de Granos

Implementa el *Estándar técnico — SSO con Microsoft y ABM de usuarios* de THSA (v1.0,
07/09/2026). **Microsoft dice quién sos; la app dice qué podés hacer.** Tener cuenta de la
empresa no alcanza para entrar: hay que tener alta en la app, con un rol.

| Entorno | URL | URI de retorno (registrar en Entra) |
|---|---|---|
| Test | https://testappgcg.tomashnos.com.ar → 192.168.16.39:3011 | `https://testappgcg.tomashnos.com.ar/api/auth/entra/callback` |
| Desarrollo | http://localhost:3010 | `http://localhost:3010/api/auth/entra/callback` |
| Producción | a definir | `https://<host>/api/auth/entra/callback` |

## Para quien administra la app

### Roles

| Rol | Qué ve y qué puede hacer |
|---|---|
| **Administrador** | Todos los reportes, *Recalcular ahora*, y el menú **Administrar**: *Usuarios* y *Microsoft (SSO)*. |
| **Consulta** | Todos los reportes y *Recalcular ahora*. |

Conviene que haya **siempre dos administradores**. La app no deja que el último administrador
activo se quite el rol ni se dé de baja, y nadie puede cambiarse el rol o darse de baja a sí mismo.

### Ingresar

Al abrir la app, si la persona ya tiene la sesión de Microsoft abierta en el navegador, entra
sola: la pantalla dice «Verificando tu sesión de Microsoft…» y pasa directo. Si no, aparece
**Entrar con Microsoft** (pide la cuenta y el segundo factor de la empresa) y, debajo, el ingreso
con correo y contraseña. La sesión dura **24 horas**; *Cerrar sesión* está en el pie del menú.

### Dar de alta (Administrar → Usuarios → Dar de alta)

- **Desde el directorio** (recomendado): escribir nombre, apellido o correo, elegir el rol y tocar
  **Dar de alta** al lado de la persona. El correo lo pone Microsoft y la cuenta queda vinculada
  desde el alta. Quien ya tiene usuario aparece como «Ya está en la app». No aparecen invitados
  externos.
- **A mano**: para quien no tiene cuenta de la empresa, o mientras Microsoft no está configurado.
  La contraseña (mínimo 10 caracteres) es obligatoria si Microsoft no está configurado; si lo
  está, es opcional y vacía significa «entra solo con Microsoft». Si después esa persona entra con
  Microsoft con el mismo correo, la cuenta se vincula sola en ese primer ingreso.

### Modificar, dar de baja, contraseñas (botón Editar)

- Nombre, correo y rol. El correo tiene que ser el de su cuenta de Microsoft.
- **Activo**: destildarlo es la baja (lógica): no entra ni con Microsoft ni con contraseña, y
  **corta en el próximo clic** aunque tenga la sesión abierta. Se puede reactivar.
- **Nueva contraseña** o **Quitar la contraseña** (queda solo con Microsoft).

### Cuando alguien deja la empresa

Al deshabilitar su cuenta en Microsoft 365 ya no puede volver a ingresar con Microsoft, pero una
sesión ya abierta en la app dura hasta 24 horas. Para cortarla en el momento, **darlo de baja en
Usuarios**. Si tenía contraseña propia de la app, la baja también la anula.

Si su correo se le asigna después a otra persona, esa persona **no** hereda el usuario: la app
la reconoce por el identificador de Microsoft (`oid`), no por el correo. Hay que darle el alta.

### Mensajes que puede ver un usuario

| Mensaje | Qué pasa / qué hacer |
|---|---|
| «Tu cuenta de Microsoft es válida pero no está habilitada…» | No tiene alta (o su correo era de otra persona). Darle el alta. Es el comportamiento esperado. |
| «Tu usuario está dado de baja…» | Está inactivo. Reactivarlo si corresponde. |
| «El ingreso tardó demasiado o se abrió en otra pestaña» | Pasaron más de 10 minutos o se reinició la app en el medio. Volver a tocar *Entrar con Microsoft*. |
| «El ingreso con Microsoft no está bien configurado. Avisá a Sistemas.» | Secreto vencido o datos de Entra mal cargados: ver *Probar configuración*. |

## Para Sistemas

### 1. Registro en Entra (una vez)

En https://entra.microsoft.com → **Aplicaciones → Registros de aplicaciones → Nuevo registro**:

1. **Nombre:** «Gestión de Compras de Granos». **Tipos de cuenta:** *Solo las cuentas de este
   directorio organizativo (inquilino único)*.
2. **Autenticación → Agregar plataforma → Web**, con las URI de retorno de la tabla de arriba,
   exactas. Sin tildar *Tokens de acceso* ni *Tokens de id* (concesión implícita).
3. **Certificados y secretos → Nuevo secreto de cliente**, uno por entorno (TEST, PRD,
   desarrollo). Copiar el **Valor** (no el Id.): se ve una sola vez. **Anotar el vencimiento.**
4. **Permisos de API → Microsoft Graph**:
   - Delegados: `openid`, `profile`, `email` (y `User.Read`, que ya viene).
   - De aplicación: `User.ReadBasic.All` (buscar personas al dar un alta).
   - **Conceder consentimiento de administrador** para la organización.
5. Recomendado: **Acceso condicional** que exija MFA para esta app (primero *Solo informe*,
   después *Activado*), y en *Aplicaciones empresariales* dos propietarios.

Los valores **no se mandan por chat, mail ni Teams**: se cargan directo en el servidor.

### 2. Cargar los datos en el servidor

**Camino recomendado: entrar primero con usuario y contraseña y activar Microsoft después.**

1. Actualizar el servidor creando un administrador con contraseña (la pide por teclado):

   ```powershell
   powershell -ExecutionPolicy Bypass -File C:\Apps\gestion-compras-granos\instalar-servidor.ps1 -RepoUrl https://github.com/pablobramajothsa/thsa-gestion-compra-granos.git -Puerto 3011 -Cuenta DOMINIO\cuenta_servicio -AbrirFirewall -AdminInicial <tu correo>
   ```

2. Entrar con ese correo y contraseña. La app funciona completa, solo que sin Microsoft.
3. Cuando Entra esté registrado: **Administrar → Microsoft (SSO)**, cargar inquilino, aplicación,
   secreto, `https://testappgcg.tomashnos.com.ar` y el vencimiento, **Guardar** y **Probar
   configuración**. Vale al instante, sin reiniciar.
4. Cerrar sesión: aparece **Entrar con Microsoft**. Si tu correo de la app es el de tu cuenta de
   Microsoft, al entrar así queda vinculada y podés seguir usando cualquiera de las dos formas
   (o quitarte la contraseña desde Usuarios).

Opción A, todo en la instalación o actualizar (el secreto se pide por teclado y queda cifrado con DPAPI):

```powershell
powershell -ExecutionPolicy Bypass -File C:\Apps\gestion-compras-granos\instalar-servidor.ps1 -RepoUrl https://github.com/pablobramajothsa/thsa-gestion-compra-granos.git -Puerto 3011 -Cuenta DOMINIO\cuenta_servicio -AbrirFirewall -UrlPublica https://testappgcg.tomashnos.com.ar -EntraTenantId <Id. de directorio> -EntraClientId <Id. de aplicación> -CargarSecretoEntra -SuperAdmin <correo del primer administrador>
```

Opción B, desde la app: **Administrar → Microsoft (SSO)** (requiere un administrador; el primero
se crea con `node scripts\crear-usuario.js <correo> "<Nombre>"` en `server\`). Lo cargado en la
pantalla tiene prioridad sobre el `.env`, vale sin reiniciar y el secreto se guarda cifrado.
**Probar configuración** pide un token a Microsoft con ese secreto y traduce el error.

### 3. Primer administrador

`SUPER_ADMIN_INICIAL` (parámetro `-SuperAdmin`): ese correo queda Administrador en su primer
ingreso con Microsoft, si todavía no existe. Después conviene vaciarlo en `server\.env`. Si se
pierde el único administrador: poner en `SUPER_ADMIN_INICIAL` el correo de alguien que **todavía
no tenga usuario** y que esa persona entre, o crear uno por consola con `crear-usuario.js`.

### 4. Publicación

`testappgcg.tomashnos.com.ar` tiene que servirse por **https** (Microsoft no acepta http salvo
localhost) y reenviar a `192.168.16.39:3011`. La app no depende del encabezado Host ni de
redirecciones a otros sitios: la URL de Microsoft viaja en el cuerpo de `/api/auth/entra/inicio`
y las vueltas son relativas, así que funciona detrás de IIS/ARR sin tocar
«Reverse rewrite host in response headers».

### 5. Vencimiento del secreto

Cargar la fecha en **Microsoft (SSO) → Vencimiento del secreto**: la pantalla muestra los días
que faltan (amarillo a 30 días, rojo vencido). Cuando vence, el ingreso con Microsoft deja de
andar (error AADSTS7000222) y las contraseñas siguen funcionando. Crear un secreto nuevo en Entra
y cargarlo (pantalla o `-CargarSecretoEntra`).

### Errores de Microsoft (en *Probar configuración* y en el log)

| Código | Causa |
|---|---|
| AADSTS7000215 | Se cargó el Id. del secreto en lugar del Valor. |
| AADSTS7000222 | El secreto venció. |
| AADSTS700016 | No existe esa aplicación (Id. de aplicación) en el inquilino. |
| AADSTS90002 | No existe ese inquilino. |
| AADSTS50011 | La URI de retorno no coincide con la registrada. |
| 403 al buscar en el directorio | Falta `User.ReadBasic.All` (aplicación) con consentimiento. |

### Seguridad (resumen)

Inquilino único y `tid` validado; código de autorización con cliente confidencial + PKCE S256;
`state` y `nonce` de un solo uso (10 min); `id_token` validado (firma RS256 contra las claves del
inquilino, `aud`, `iss`, `exp`, `nonce`) y descartado; JWT propio de 24 h que viaja en el
fragmento (`/login#token=…`); rol y estado leídos de la base en cada pedido; alta por `oid`
pedido a Graph; secretos cifrados con DPAPI; contraseñas con scrypt; 8 intentos fallidos de
contraseña bloquean 15 minutos. Base: `server\data\gcg.db` (SQLite), con permisos solo para
administradores, SYSTEM y la cuenta del servicio.
