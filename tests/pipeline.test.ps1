# Roda sync-feed -> merge-games com um RSS de exemplo (windows-1251) e mídia falsa, sem rede.
# Uso: pwsh -NoProfile -File tests/pipeline.test.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot; $fx = Join-Path $PSScriptRoot 'fixtures'
$tmp = Join-Path ([IO.Path]::GetTempPath()) ("radar-test-" + [guid]::NewGuid()); $site = Join-Path $tmp 'site'; $sync = Join-Path $tmp 'sync'
New-Item -ItemType Directory -Force $site | Out-Null
Copy-Item (Join-Path $root 'games.json') $site
function Check($ok, $msg) { if (-not $ok) { throw "FALHOU: $msg" } }

$out = & (Join-Path $root 'scripts/sync-feed.ps1') -OutDir $sync -Feed ([uri]::new((Join-Path $fx 'rss.xml'), [UriKind]::Absolute).AbsoluteUri)
Check ($out -eq 'IDS: 18316,19000,19001') "sync-feed: $out"
$cp = Get-Content (Join-Path $sync '18316.json') -Raw | ConvertFrom-Json
Check ($cp.t -eq 'Cyberpunk 2077' -and $cp.coop -and -not $cp.mp -and $cp.cat -eq 'Servidores oficiais' -and $cp.d -eq '2026-12-05T12:00:00Z') 'campos do item russo'
$nv = Get-Content (Join-Path $sync '19000.json') -Raw | ConvertFrom-Json
Check ($nv.t -eq 'Novo Jogo' -and $nv.coop -and $nv.mp -and $nv.d -eq '2026-12-04T07:00:00Z') 'campos do item em inglês'

$dry = & (Join-Path $root 'scripts/merge-games.ps1') -SyncDir $sync -Site $site
Check (($dry -join '|') -eq 'NEW: 19000,19001|UPDATED: 18316') "dry-run: $dry"
$before = (Get-FileHash (Join-Path $site 'games.json')).Hash
Check ($before -eq (Get-FileHash (Join-Path $root 'games.json')).Hash) 'dry-run alterou games.json'

& (Join-Path $root 'scripts/merge-games.ps1') -SyncDir $sync -Site $site -MediaDir (Join-Path $fx 'media') -Apply | Out-Null
$g = Get-Content (Join-Path $site 'games.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$orig = Get-Content (Join-Path $root 'games.json') -Raw -Encoding UTF8 | ConvertFrom-Json
Check ($g.Count -eq $orig.Count + 2) 'contagem'
Check (($g | Select-Object -First 3 | ForEach-Object id) -join ',' -eq '18316,19001,19000') 'ordem por data'
Check ($g[0].upd -eq $true -and $g[0].d -eq '2026-12-05T12:00:00Z') 'jogo atualizado'
Check ($g[2].cap -eq 'media/19000-capsule.jpg' -and $g[2].clip -eq 'media/19000-clip.mp4' -and $g[2].desc -eq 'Descrição') 'mídia do jogo novo'
Check (-not $g[1].cap) 'jogo sem mídia'
Check ((Get-ChildItem (Join-Path $site 'media')).Name -join ',' -eq '19000-capsule.jpg,19000-clip.mp4') 'arquivos copiados'
Remove-Item -Recurse -Force $tmp
'pipeline: ok'
