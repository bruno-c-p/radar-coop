# Junta o resultado do sync-feed.ps1 ao games.json em -Site.
# Sem -Apply: só mostra "NEW: ..." e "UPDATED: ...".
# Com -Apply: adiciona os novos (com mídia de -MediaDir, se houver), marca os atualizados e grava games.json.
param([Parameter(Mandatory)][string]$SyncDir, [Parameter(Mandatory)][string]$Site, [string]$MediaDir, [switch]$Apply)
$ErrorActionPreference = 'Stop'
$utf8 = New-Object Text.UTF8Encoding $false
$inv = [Globalization.CultureInfo]::InvariantCulture
$jsonPath = Join-Path $Site 'games.json'
$games = [Collections.ArrayList]@()
if (Test-Path $jsonPath) { $arr = Get-Content $jsonPath -Raw -Encoding UTF8 | ConvertFrom-Json; foreach ($g in $arr) { [void]$games.Add($g) } }
$byId = @{}; foreach ($g in $games) { $byId[[string]$g.id] = $g }

$new = @(); $upd = @()
foreach ($f in Get-ChildItem (Join-Path $SyncDir '*.json')) {
  $id = $f.BaseName; $s = Get-Content $f.FullName -Raw -Encoding UTF8 | ConvertFrom-Json
  if (-not $byId.ContainsKey($id)) { $new += $id }
  elseif ([DateTimeOffset]::Parse($s.d, $inv) -gt [DateTimeOffset]::Parse($byId[$id].d, $inv)) { $upd += $id }
}
"NEW: $($new -join ',')"
"UPDATED: $($upd -join ',')"
if (-not $Apply) { exit 0 }

$mediaOut = Join-Path $Site 'media'; New-Item -ItemType Directory -Force $mediaOut | Out-Null

foreach ($id in $new) {
  $s = Get-Content (Join-Path $SyncDir "$id.json") -Raw -Encoding UTF8 | ConvertFrom-Json
  $s | Add-Member -NotePropertyName id -NotePropertyValue $id -Force
  $mj = if ($MediaDir) { Join-Path $MediaDir "$id.media.json" }
  if ($mj -and (Test-Path $mj)) {
    $m = Get-Content $mj -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($m.found) {
      $map = @{ cap = @($m.capsule, "$id-capsule.jpg"); clip = @($m.clip, "$id-clip.mp4") }
      foreach ($k in $map.Keys) {
        $from = $map[$k][0]; $to = $map[$k][1]
        if ($from -and (Test-Path (Join-Path $MediaDir $from))) { Copy-Item (Join-Path $MediaDir $from) (Join-Path $mediaOut $to) -Force; $s | Add-Member -NotePropertyName $k -NotePropertyValue "media/$to" -Force }
      }
      if ($m.desc) { $s | Add-Member -NotePropertyName desc -NotePropertyValue $m.desc -Force }
    }
  }
  [void]$games.Add($s)
}
foreach ($id in $upd) {
  $s = Get-Content (Join-Path $SyncDir "$id.json") -Raw -Encoding UTF8 | ConvertFrom-Json
  $g = $byId[$id]
  $g.d = $s.d
  $g | Add-Member -NotePropertyName upd -NotePropertyValue $true -Force
}
$sorted = @($games | Sort-Object { [DateTimeOffset]::Parse($_.d, $inv) } -Descending)
[IO.File]::WriteAllText($jsonPath, (ConvertTo-Json $sorted -Depth 4), $utf8)
"WROTE: $($sorted.Count) jogos"
