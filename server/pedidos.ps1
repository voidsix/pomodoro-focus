# Materias que la gente pidió desde el catálogo ("¿No está tu materia? Pedila"), agrupadas y ordenadas.
#   .\pedidos.ps1            → ranking de materias pedidas
#   .\pedidos.ps1 -Todos     → además la lista completa con fecha
param([switch]$Todos)
$db = 'https://foco-estudio-1b47c-default-rtdb.firebaseio.com'
$h = @{ Authorization = 'Bearer ' + (gcloud auth print-access-token) }
$all = Invoke-RestMethod -Headers $h "$db/requests.json"
if (-not $all -or "$all" -eq 'null' -or -not $all.PSObject.Properties.Count) { 'Todavía no hay pedidos.'; return }
$rows = @($all.PSObject.Properties | ForEach-Object { [pscustomobject]@{ Materia = "$($_.Value.name)".Trim(); Universidad = "$($_.Value.uni)".Trim(); Fecha = [DateTimeOffset]::FromUnixTimeMilliseconds([int64]$_.Value.at).LocalDateTime } })
"Pedidos: $($rows.Count)"
''
$rows | Group-Object { ($_.Materia + ' · ' + $_.Universidad).ToLower() } | Sort-Object Count -Descending |
  Select-Object @{n='Veces';e={$_.Count}}, @{n='Materia · universidad';e={$_.Group[0].Materia + ' · ' + $_.Group[0].Universidad}} | Format-Table -AutoSize
if ($Todos) { $rows | Sort-Object Fecha -Descending | Format-Table -AutoSize }
