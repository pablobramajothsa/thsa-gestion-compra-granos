<#
.SYNOPSIS
  Instala o actualiza "Gestión de Compras de Granos" en un servidor Windows, descargando el
  código desde git.

.DESCRIPTION
  Pasos:
    1. Verifica permisos de administrador, git, Node.js (>= 20) y el cliente Oracle
       (la base ALG es 11.2 y necesita el cliente instalado).
    2. Clona el repositorio (o lo actualiza si ya existe) en la carpeta de destino.
    3. Instala las dependencias de producción (npm ci).
    4. Crea server\.env a partir de .env.example (solo la primera vez) y pide usuario y
       contraseña de Oracle, que quedan cifrados con DPAPI ámbito Maquina.
    5. Prueba la conexión a Oracle.
    6. Registra una tarea programada que arranca la app al iniciar Windows y la reinicia si
       se cae; opcionalmente abre el puerto en el firewall.
    7. Arranca la app y espera a que responda.

  Volver a correrlo actualiza el código, las dependencias y reinicia la app; no toca el .env
  ni las credenciales (usar -RecargarCredenciales para cambiarlas).

.PARAMETER RepoUrl
  URL del repositorio git (https o ssh).

.PARAMETER Cuenta
  Cuenta de Windows con la que corre la app (ej. DOMINIO\svc_compras). Debe poder leer
  \\SRV-QV\D-QV\QLIKVIEW\APPS\INTERFACES (planillas Excel). Si se omite, corre como SYSTEM,
  que accede a la red con la cuenta del equipo.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File instalar-servidor.ps1 -RepoUrl https://gitlab.tomashnos.com.ar/sistemas/gestion-compras-granos.git -Cuenta TOMASHNOS\svc_compras -AbrirFirewall

.EXAMPLE
  # Actualizar una instalación existente
  powershell -ExecutionPolicy Bypass -File C:\Apps\gestion-compras-granos\instalar-servidor.ps1 -RepoUrl <url>
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)][string]$RepoUrl,
  [string]$Rama = 'main',
  [string]$Destino = 'C:\Apps\gestion-compras-granos',
  [int]$Puerto = 3010,
  [string]$Escucha = '0.0.0.0',
  [string]$Cuenta,
  [string]$NombreTarea = 'Gestion Compras de Granos',
  [string]$OracleConnect = '192.168.16.4:1521/BASE',
  [string]$OracleClientDir,
  [int]$MemoriaMB = 8192,
  [switch]$AbrirFirewall,
  [switch]$RecargarCredenciales,
  [switch]$InstalarPrerequisitos
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
# git, npm y node escriben en UTF-8; sin esto PowerShell 5.1 los lee con la página OEM (acentos rotos)
[Console]::OutputEncoding = [Text.Encoding]::UTF8

function Write-Paso([string]$t) { Write-Host ''; Write-Host "==> $t" -ForegroundColor Green }
function Write-Aviso([string]$t) { Write-Host "    ATENCION: $t" -ForegroundColor Yellow }
function Stop-Instalacion([string]$t) { Write-Host "ERROR: $t" -ForegroundColor Red; exit 1 }

function Update-RutaSistema {
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
}

function Test-Dll64([string]$ruta) {
  # Lee el encabezado PE: máquina 0x8664 = x64
  try {
    $fs = [IO.File]::OpenRead($ruta)
    try {
      $br = New-Object IO.BinaryReader($fs)
      $fs.Position = 0x3C
      $fs.Position = $br.ReadInt32() + 4
      return $br.ReadUInt16() -eq 0x8664
    } finally { $fs.Dispose() }
  } catch { return $false }
}

function Invoke-Externo([string]$exe, [string[]]$argumentos, [string]$enCarpeta) {
  if ($enCarpeta) { Push-Location $enCarpeta }
  try {
    & $exe @argumentos
    if ($LASTEXITCODE -ne 0) { Stop-Instalacion "Falló: $exe $($argumentos -join ' ')" }
  } finally {
    if ($enCarpeta) { Pop-Location }
  }
}

# ---------------------------------------------------------------------------
Write-Paso 'Verificando requisitos'
# ---------------------------------------------------------------------------
$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $admin) { Stop-Instalacion 'Corré PowerShell como administrador.' }

if ($InstalarPrerequisitos) {
  if (-not (Get-Command winget -ErrorAction SilentlyContinue)) { Stop-Instalacion 'No está winget; instalá Git y Node.js LTS a mano.' }
  if (-not (Get-Command git -ErrorAction SilentlyContinue)) { winget install --id Git.Git -e --silent --accept-package-agreements --accept-source-agreements }
  if (-not (Get-Command node -ErrorAction SilentlyContinue)) { winget install --id OpenJS.NodeJS.LTS -e --silent --accept-package-agreements --accept-source-agreements }
  Update-RutaSistema
}

$git = Get-Command git -ErrorAction SilentlyContinue
if (-not $git) { Stop-Instalacion 'Falta git (https://git-scm.com). O corré con -InstalarPrerequisitos.' }
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) { Stop-Instalacion 'Falta Node.js 20 o superior (https://nodejs.org). O corré con -InstalarPrerequisitos.' }
$versionNode = (& node -p 'process.versions.node')
if ([int]($versionNode.Split('.')[0]) -lt 20) { Stop-Instalacion "Node.js $versionNode es viejo: se necesita 20 o superior." }
Write-Host "    git $((& git --version) -replace 'git version ','') · Node.js $versionNode"

# Cliente Oracle: oci.dll en la carpeta indicada, en el PATH o en las rutas habituales.
if (-not $OracleClientDir) {
  $candidatos = @()
  # Solo carpetas locales del PATH (las de red pueden demorar minutos)
  $candidatos += ($env:Path -split ';' | Where-Object { $_ -and $_ -notlike '\\*' -and (Test-Path -LiteralPath (Join-Path $_ 'oci.dll')) })
  $patrones = 'C:\Oracle\product\*\*\oci.dll', 'C:\Oracle\product\*\*\bin\oci.dll', 'C:\app\*\product\*\*\bin\oci.dll', 'C:\Oracle\instantclient*\oci.dll', 'C:\instantclient*\oci.dll'
  $candidatos += Get-Item -Path $patrones -ErrorAction SilentlyContinue | ForEach-Object { $_.DirectoryName }
  # Node es de 64 bits: el oci.dll también tiene que serlo
  $OracleClientDir = $candidatos | Select-Object -Unique | Where-Object { Test-Dll64 (Join-Path $_ 'oci.dll') } | Select-Object -First 1
}
if (-not $OracleClientDir -or -not (Test-Path (Join-Path $OracleClientDir 'oci.dll'))) {
  Stop-Instalacion 'No se encontró el cliente Oracle (oci.dll). Instalá Oracle Instant Client 64 bits (11.2 o superior) e indicá la carpeta con -OracleClientDir.'
}
Write-Host "    Cliente Oracle: $OracleClientDir"

# ---------------------------------------------------------------------------
Write-Paso "Descargando el código ($Rama) en $Destino"
# ---------------------------------------------------------------------------
if (Test-Path (Join-Path $Destino '.git')) {
  $cambios = (& git -C $Destino status --porcelain --untracked-files=no)
  if ($cambios) { Stop-Instalacion "Hay cambios locales en $Destino. Revisalos (git status) antes de actualizar." }
  Invoke-Externo git @('-C', $Destino, 'fetch', '--prune', 'origin')
  Invoke-Externo git @('-C', $Destino, 'checkout', $Rama)
  Invoke-Externo git @('-C', $Destino, 'pull', '--ff-only', 'origin', $Rama)
} else {
  if ((Test-Path $Destino) -and (Get-ChildItem $Destino -Force | Select-Object -First 1)) {
    Stop-Instalacion "$Destino existe, no está vacía y no es un repositorio git."
  }
  New-Item -ItemType Directory -Force -Path (Split-Path $Destino) | Out-Null
  Invoke-Externo git @('clone', '--branch', $Rama, $RepoUrl, $Destino)
}
$commit = (& git -C $Destino log -1 --format='%h %s')
Write-Host "    Versión: $commit"

$server = Join-Path $Destino 'server'
$logs = Join-Path $Destino 'logs'
New-Item -ItemType Directory -Force -Path $logs | Out-Null

# ---------------------------------------------------------------------------
Write-Paso 'Instalando dependencias (npm ci)'
# ---------------------------------------------------------------------------
Invoke-Externo npm.cmd @('ci', '--omit=dev', '--no-audit', '--no-fund') $server

# ---------------------------------------------------------------------------
Write-Paso 'Configuración (server\.env)'
# ---------------------------------------------------------------------------
$envFile = Join-Path $server '.env'
$nuevo = -not (Test-Path $envFile)
if ($nuevo) {
  Copy-Item (Join-Path $server '.env.example') $envFile
  Write-Host '    Creado a partir de .env.example'
}

function Set-ValorEnv([string]$clave, [string]$valor) {
  $lineas = [Collections.Generic.List[string]](Get-Content -LiteralPath $envFile -Encoding UTF8)
  $hecho = $false
  for ($i = 0; $i -lt $lineas.Count; $i++) {
    if ($lineas[$i] -match "^\s*#?\s*$clave\s*=") { $lineas[$i] = "$clave=$valor"; $hecho = $true; break }
  }
  if (-not $hecho) { $lineas.Add("$clave=$valor") }
  [IO.File]::WriteAllLines($envFile, $lineas, (New-Object Text.UTF8Encoding($false)))
}

Set-ValorEnv 'HOST' $Escucha
Set-ValorEnv 'PORT' $Puerto
Set-ValorEnv 'ORACLE_CONNECT' $OracleConnect
Set-ValorEnv 'ORACLE_CLIENT_DIR' $OracleClientDir

# Restringir el .env: solo administradores, SYSTEM y la cuenta del servicio.
& icacls $envFile /inheritance:r /grant:r '*S-1-5-32-544:F' '*S-1-5-18:F' | Out-Null
if ($Cuenta) { & icacls $envFile /grant:r "${Cuenta}:R" | Out-Null }

$tieneCifradas = Select-String -LiteralPath $envFile -Pattern '^ORACLE_PASSWORD_CIFRADO=.+' -Quiet
if (-not $tieneCifradas -or $RecargarCredenciales) {
  Write-Host '    Ingresá el usuario y la contraseña de Oracle (se guardan cifrados, ámbito Maquina):'
  & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $server 'scripts\proteger-credenciales.ps1') -Env $envFile -Ambito Maquina -Pedir
  if ($LASTEXITCODE -ne 0) { Stop-Instalacion 'No se pudieron guardar las credenciales.' }
} else {
  Write-Host '    Credenciales cifradas ya cargadas (usar -RecargarCredenciales para cambiarlas).'
}

# ---------------------------------------------------------------------------
Write-Paso 'Probando la conexión a Oracle'
# ---------------------------------------------------------------------------
Push-Location $server
try {
  & node scripts/probar-oracle.js
  if ($LASTEXITCODE -ne 0) { Stop-Instalacion 'No se pudo conectar a Oracle. Revisá credenciales (-RecargarCredenciales), red y cliente Oracle.' }
} finally { Pop-Location }

# ---------------------------------------------------------------------------
Write-Paso "Registrando la tarea programada '$NombreTarea'"
# ---------------------------------------------------------------------------
$nodeExe = $node.Source
$arranque = Join-Path $Destino 'iniciar.cmd'
@"
@echo off
rem Generado por instalar-servidor.ps1: arranca la app y agrega la salida al log del día.
cd /d "$server"
for /f %%i in ('powershell -NoProfile -Command "Get-Date -Format yyyy-MM-dd"') do set FECHA=%%i
"$nodeExe" --max-old-space-size=$MemoriaMB server.js --app=gestion-compras-granos >> "$logs\app-%FECHA%.log" 2>&1
"@ | Set-Content -LiteralPath $arranque -Encoding ASCII

$existente = Get-ScheduledTask -TaskName $NombreTarea -ErrorAction SilentlyContinue
if ($existente) {
  Stop-ScheduledTask -TaskName $NombreTarea -ErrorAction SilentlyContinue
  Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" | Where-Object { $_.CommandLine -like '*--app=gestion-compras-granos*' } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Unregister-ScheduledTask -TaskName $NombreTarea -Confirm:$false
}

$accion = New-ScheduledTaskAction -Execute 'cmd.exe' -Argument "/c `"$arranque`"" -WorkingDirectory $server
$disparador = New-ScheduledTaskTrigger -AtStartup
$ajustes = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable `
  -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -MultipleInstances IgnoreNew

if ($Cuenta) {
  $cred = Get-Credential -UserName $Cuenta -Message "Contraseña de $Cuenta (cuenta con la que corre la app)"
  Register-ScheduledTask -TaskName $NombreTarea -Action $accion -Trigger $disparador -Settings $ajustes `
    -User $cred.UserName -Password $cred.GetNetworkCredential().Password -RunLevel Limited `
    -Description 'Gestión de Compras de Granos (Node.js). Instalada con instalar-servidor.ps1' | Out-Null
  $cred = $null
} else {
  Write-Aviso 'Sin -Cuenta: la app corre como SYSTEM y accede a \\SRV-QV con la cuenta del equipo. Verificá que pueda leer INTERFACES.'
  $principal = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Limited
  Register-ScheduledTask -TaskName $NombreTarea -Action $accion -Trigger $disparador -Settings $ajustes -Principal $principal `
    -Description 'Gestión de Compras de Granos (Node.js). Instalada con instalar-servidor.ps1' | Out-Null
}

if ($AbrirFirewall) {
  $regla = "Gestion Compras de Granos ($Puerto)"
  if (-not (Get-NetFirewallRule -DisplayName $regla -ErrorAction SilentlyContinue)) {
    New-NetFirewallRule -DisplayName $regla -Direction Inbound -Protocol TCP -LocalPort $Puerto -Action Allow -Profile Domain | Out-Null
    Write-Host "    Firewall: puerto $Puerto abierto (perfil Dominio)."
  }
}

# ---------------------------------------------------------------------------
Write-Paso 'Arrancando la app'
# ---------------------------------------------------------------------------
Start-ScheduledTask -TaskName $NombreTarea
$url = "http://127.0.0.1:$Puerto/api/estado"
$listo = $false
for ($i = 0; $i -lt 30; $i++) {
  Start-Sleep -Seconds 2
  try { Invoke-RestMethod -Uri $url -TimeoutSec 5 | Out-Null; $listo = $true; break } catch { }
}
if (-not $listo) { Stop-Instalacion "La app no respondió en $url. Revisá $logs." }

Write-Host ''
Write-Host "Instalación completa ($commit)." -ForegroundColor Green
Write-Host "  App:    http://$($env:COMPUTERNAME):$Puerto"
Write-Host "  Logs:   $logs"
Write-Host "  Tarea:  '$NombreTarea' (arranca con Windows; se reinicia si se cae)"
Write-Host '  El primer cálculo de datos tarda 1 a 2 minutos.'
if ($Escucha -ne '127.0.0.1') {
  Write-Aviso 'La app todavía no pide usuario: cualquiera en la red que llegue al puerto puede ver los reportes.'
}
