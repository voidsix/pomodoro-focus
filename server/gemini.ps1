# Activa el asistente "Destrabar en 3 pasos" con Gemini, SIN gastar plata.
#
# 1. Abrí https://aistudio.google.com/apikey y tocá "Crear clave de API".
#    Elegí "Crear clave en un proyecto nuevo" (NO el proyecto foco-estudio-1b47c, que tiene facturación).
#    Un proyecto sin facturación solo usa el nivel gratuito: si se pasa del límite, Gemini responde
#    "sin cupo" y la app muestra los pasos fijos. Nunca te cobra.
# 2. Corré este script y pegá la clave cuando la pida (no se muestra ni queda en ningún archivo).
#
# Topes del servidor (por las dudas): 5 pedidos por día por persona y 200 por día en total.
$ErrorActionPreference = 'Continue'
$project = 'foco-estudio-1b47c'

$sec = Read-Host 'Pegá la clave de Gemini' -AsSecureString
$key = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
$key = ($key + '').Trim()
if ($key.Length -lt 30 -or $key -match '\s') {
  Write-Host ''
  Write-Host 'Eso no parece una clave de Gemini (es muy corta o tiene espacios). No guardé nada.' -ForegroundColor Yellow
  Write-Host 'Copiala de nuevo desde aistudio.google.com/apikey y volvé a correr el script.' -ForegroundColor Yellow
  return
}
Write-Host ('Clave recibida: ' + $key.Substring(0, 2) + '...' + $key.Substring($key.Length - 4) + ' (' + $key.Length + ' caracteres)') -ForegroundColor Green
$tmp = Join-Path $env:TEMP ('g' + [guid]::NewGuid().ToString('N') + '.txt')
[IO.File]::WriteAllText($tmp, $key)
try {
  if (gcloud secrets list --project $project --filter='name~gemini-api-key' --format='value(name)') {
    gcloud secrets versions add gemini-api-key --data-file="$tmp" --project $project
  } else {
    gcloud secrets create gemini-api-key --data-file="$tmp" --project $project
  }
} finally { Remove-Item $tmp -Force; $key = $null }

& "$PSScriptRoot\deploy.ps1"
'Listo: el asistente ya usa Gemini.'
