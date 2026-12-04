<#
.SYNOPSIS
  Cifra el usuario y la contraseña de Oracle del .env con DPAPI de Windows.

.DESCRIPTION
  Reemplaza ORACLE_USER / ORACLE_PASSWORD (texto plano) por ORACLE_USER_CIFRADO /
  ORACLE_PASSWORD_CIFRADO. Solo puede descifrarlos:
    - Usuario  (por defecto): la misma cuenta de Windows, en esta misma PC.
    - Maquina  (-Ambito Maquina): cualquier cuenta de esta PC. Usar en el servidor cuando la
      app corre como servicio con otra cuenta.
  Copiado a otra PC, el .env no sirve: hay que volver a cifrar allí.
  Nunca muestra los valores.

.EXAMPLE
  # Toma los valores en texto plano que ya están en el .env y los cifra
  powershell -ExecutionPolicy Bypass -File scripts\proteger-credenciales.ps1

.EXAMPLE
  # Pide usuario y contraseña por teclado (no quedan en el historial)
  powershell -ExecutionPolicy Bypass -File scripts\proteger-credenciales.ps1 -Pedir -Ambito Maquina
#>
param(
  [string]$Env = (Join-Path $PSScriptRoot '..\.env'),
  [ValidateSet('Usuario', 'Maquina')][string]$Ambito = 'Usuario',
  [switch]$Pedir
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security

# Entropía propia de la app: un blob cifrado por otra app con DPAPI no se puede reutilizar acá.
$entropia = [Text.Encoding]::UTF8.GetBytes('thsa-gestion-compras-granos')
$scope = if ($Ambito -eq 'Maquina') { [Security.Cryptography.DataProtectionScope]::LocalMachine } else { [Security.Cryptography.DataProtectionScope]::CurrentUser }

function Protect-Texto([string]$texto) {
  $bytes = [Text.Encoding]::UTF8.GetBytes($texto)
  $cif = [Security.Cryptography.ProtectedData]::Protect($bytes, $entropia, $scope)
  return [Convert]::ToBase64String($cif)
}

function Get-TextoPlano([Security.SecureString]$s) {
  $p = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)
  try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($p) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p) }
}

if (-not (Test-Path $Env)) { throw "No existe $Env. Copiá .env.example como .env primero." }
$lineas = [Collections.Generic.List[string]](Get-Content -LiteralPath $Env -Encoding UTF8)

function Get-Valor([string]$clave) {
  foreach ($l in $lineas) { if ($l -match "^\s*$clave\s*=(.*)$") { return $Matches[1].Trim() } }
  return $null
}

if ($Pedir) {
  $usuario = Get-TextoPlano (Read-Host 'Usuario de Oracle' -AsSecureString)
  $clave = Get-TextoPlano (Read-Host 'Contraseña de Oracle' -AsSecureString)
} else {
  $usuario = Get-Valor 'ORACLE_USER'
  $clave = Get-Valor 'ORACLE_PASSWORD'
  if (-not $usuario -or -not $clave) { throw 'No hay ORACLE_USER / ORACLE_PASSWORD en texto plano en el .env. Usá -Pedir para ingresarlos.' }
}

$nuevas = [Collections.Generic.List[string]]::new()
foreach ($l in $lineas) {
  if ($l -match '^\s*(ORACLE_USER|ORACLE_PASSWORD|ORACLE_USER_CIFRADO|ORACLE_PASSWORD_CIFRADO|ORACLE_CIFRADO_AMBITO)\s*=') { continue }
  $nuevas.Add($l)
}
$nuevas.Add("# Credenciales cifradas con DPAPI ($Ambito). Regenerar con scripts\proteger-credenciales.ps1")
$nuevas.Add("ORACLE_CIFRADO_AMBITO=$Ambito")
$nuevas.Add("ORACLE_USER_CIFRADO=$(Protect-Texto $usuario)")
$nuevas.Add("ORACLE_PASSWORD_CIFRADO=$(Protect-Texto $clave)")
$usuario = $null; $clave = $null

# UTF-8 sin BOM (dotenv lo lee bien)
[IO.File]::WriteAllLines((Resolve-Path $Env), $nuevas, (New-Object Text.UTF8Encoding($false)))
Write-Output "Listo: credenciales cifradas en $Env (ámbito $Ambito). El texto plano fue eliminado."
