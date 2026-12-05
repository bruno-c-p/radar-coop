# Testes dos scripts de atualização (sync-feed.ps1 e merge-games.ps1), sem rede e sem dependências.
# Uso: powershell -NoProfile -File tests/scripts.Tests.ps1   (sai com código 1 se algum teste falhar)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$sync = Join-Path $root 'scripts\sync-feed.ps1'
$merge = Join-Path $root 'scripts\merge-games.ps1'
$tmp = Join-Path ([IO.Path]::GetTempPath()) ("radar-test-" + [guid]::NewGuid())
$utf8 = New-Object Text.UTF8Encoding $false
$failed = 0
function Check($cond, $msg) { if (-not $cond) { throw "falhou: $msg" } }
function Test($name, [scriptblock]$body) {
  try { & $body; Write-Host "ok   $name" } catch { $script:failed++; Write-Host "FAIL $name`n     $_" }
}
# No PowerShell 5.1, ConvertFrom-Json devolve a lista inteira como um único objeto; isto a desenrola.
function Parse-List($text) { (ConvertFrom-Json $text) | ForEach-Object { $_ } }
function Iso($dt) { $dt.ToUniversalTime().ToString("yyyy-MM-dd'T'HH:mm:ss'Z'", [Globalization.CultureInfo]::InvariantCulture) }
function Str($v) { if ($v -is [datetime]) { Iso $v } else { [string]$v } }  # PS 7 transforma datas ISO em [datetime]

# ---------- sync-feed.ps1 ----------
function Item($slug, $id, $title, $pub, $desc) {
  "<item><title>$title</title><link>https://online-fix.me/games/$slug/$id-x-po-seti.html</link><pubDate>$pub</pubDate><description><![CDATA[$desc]]></description></item>"
}
function Run-Sync($items) {
  $dir = Join-Path $tmp ("feed" + [guid]::NewGuid()); New-Item -ItemType Directory $dir | Out-Null
  $xml = '<?xml version="1.0" encoding="windows-1251"?><rss version="2.0"><channel><title>t</title>' + ($items -join '') + '</channel></rss>'
  [IO.File]::WriteAllBytes((Join-Path $dir 'rss.xml'), [Text.Encoding]::GetEncoding(1251).GetBytes($xml))
  $out = Join-Path $dir 'out'
  $null = & $sync -OutDir $out -FeedFile (Join-Path $dir 'rss.xml')
  $res = @{}; foreach ($f in Get-ChildItem (Join-Path $out '*.json')) { $res[$f.BaseName] = Get-Content $f.FullName -Raw -Encoding UTF8 | ConvertFrom-Json }
  $res
}
$coopDesc = 'Релиз 05.11.2026 <a href="x">Steam</a> Кооператив <span class="fa fa-check"></span> Мультиплеер <span class="fa fa-times"></span>'

Test 'sync: campos básicos, tradução e data em UTC' {
  $r = Run-Sync @(Item 'puzzles' 101 'Jogo по сети' 'Thu, 03 Dec 2026 15:37:59 +0300' $coopDesc)
  $g = $r['101']
  Check ($g.t -eq 'Jogo') "título sem 'по сети': $($g.t)"
  Check ((Str $g.d) -eq '2026-12-03T12:37:59Z') "data UTC: $(Str $g.d)"
  Check ($g.rel -eq '05/11/2026') "rel: $($g.rel)"
  Check ($g.via -eq 'Steam') "via: $($g.via)"
  Check ($g.coop -eq $true -and $g.mp -eq $false) 'coop/mp'
  Check ($g.cat -eq 'Quebra-cabeça') "cat: $($g.cat)"
}
Test 'sync: a categoria "simulator" é traduzida (contraexemplo: 3 jogos ficaram em inglês)' {
  $r = Run-Sync @(Item 'simulator' 102 'Sim' 'Thu, 03 Dec 2026 10:00:00 +0000' $coopDesc)
  Check ($r['102'].cat -eq 'Simulador') "cat: $($r['102'].cat)"
}
Test 'sync: id repetido no feed fica com a entrada mais recente (a primeira)' {
  $r = Run-Sync @((Item 'arcade' 103 'Novo' 'Thu, 03 Dec 2026 10:00:00 +0000' $coopDesc), (Item 'arcade' 103 'Velho' 'Mon, 30 Nov 2026 10:00:00 +0000' $coopDesc))
  Check ((Str $r['103'].d) -eq '2026-12-03T10:00:00Z') "d: $(Str $r['103'].d)"
  Check ($r['103'].t -eq 'Novo') "t: $($r['103'].t)"
}
Test 'sync: links que não são de jogo são ignorados' {
  $r = Run-Sync @('<item><title>Notícia</title><link>https://online-fix.me/news/1-x.html</link><pubDate>Thu, 03 Dec 2026 10:00:00 +0000</pubDate><description>x</description></item>')
  Check ($r.Count -eq 0) "itens: $($r.Count)"
}
Test 'sync: a data não depende da cultura do Windows (contraexemplo: fi-FI gravava 12.37.59)' {
  foreach ($c in 'fi-FI', 'ar-SA', 'th-TH', 'pt-BR') {
    $old = [Threading.Thread]::CurrentThread.CurrentCulture
    try {
      [Threading.Thread]::CurrentThread.CurrentCulture = $c
      $r = Run-Sync @(Item 'arcade' 104 'X' 'Thu, 03 Dec 2026 15:37:59 +0300' $coopDesc)
    } finally { [Threading.Thread]::CurrentThread.CurrentCulture = $old }
    Check ((Str $r['104'].d) -eq '2026-12-03T12:37:59Z') "$c gravou $(Str $r['104'].d)"
  }
}

# ---------- merge-games.ps1 ----------
function New-Game($id, $d) { [ordered]@{ t = "Jogo $id"; u = "https://online-fix.me/games/arcade/$id-x.html"; d = $d; rel = ''; via = 'Steam'; coop = $true; mp = $false; cat = 'Arcade'; id = "$id" } }
function Run-Merge($existing, $syncGames) {
  $dir = Join-Path $tmp ("merge" + [guid]::NewGuid()); $site = Join-Path $dir 'site'; $sd = Join-Path $dir 'sync'
  New-Item -ItemType Directory $site, $sd | Out-Null
  if ($null -ne $existing) { [IO.File]::WriteAllText((Join-Path $site 'games.json'), (ConvertTo-Json @($existing) -Depth 4), $utf8) }
  foreach ($g in $syncGames) { $s = [ordered]@{}; foreach ($k in $g.Keys) { if ($k -ne 'id') { $s[$k] = $g[$k] } }; [IO.File]::WriteAllText((Join-Path $sd "$($g.id).json"), ($s | ConvertTo-Json -Compress), $utf8) }
  $log = & $merge -SyncDir $sd -Site $site -MediaDir (Join-Path $dir 'nomedia') -Apply
  $new = (($log | Where-Object { $_ -like 'NEW:*' }) -replace '^NEW:\s*', '').Split(',', [StringSplitOptions]::RemoveEmptyEntries)
  $upd = (($log | Where-Object { $_ -like 'UPDATED:*' }) -replace '^UPDATED:\s*', '').Split(',', [StringSplitOptions]::RemoveEmptyEntries)
  $text = Get-Content (Join-Path $site 'games.json') -Raw -Encoding UTF8
  @{ new = @($new); upd = @($upd); games = @(Parse-List $text); text = $text; site = $site; sync = $sd; dir = $dir }
}

Test 'merge: lista vazia, um jogo e sem games.json continuam gravando uma lista JSON' {
  $r = Run-Merge $null @(New-Game 1 '2026-12-01T00:00:00Z')
  Check ($r.text.TrimStart().StartsWith('[')) "um jogo virou objeto: $($r.text.Substring(0, 20))"
  $r2 = Run-Merge @(New-Game 1 '2026-12-01T00:00:00Z') @()
  Check ($r2.text.TrimStart().StartsWith('[')) 'um jogo já existente virou objeto'
}

Test 'merge: propriedades em 40 cenários aleatórios (novos, atualizados, ordem, first, idempotência)' {
  $rand = New-Object Random 7
  $base = [DateTimeOffset]::Parse('2026-11-01T00:00:00Z', [Globalization.CultureInfo]::InvariantCulture)
  for ($iter = 0; $iter -lt 40; $iter++) {
    $old = @{}; $existing = @()
    $nOld = $rand.Next(0, 6)
    for ($k = 0; $k -lt $nOld; $k++) {
      $id = 1000 + $k; $d = Iso ($base.AddMinutes($rand.Next(0, 20000)))
      $g = New-Game $id $d
      if ($rand.Next(0, 3) -eq 0) { $g.first = Iso ($base.AddMinutes(-$rand.Next(1, 5000))); $g.upd = $true }
      $old["$id"] = $g; $existing += $g
    }
    $existing = @($existing | Sort-Object { $_.d } -Descending)
    $syncGames = @()
    foreach ($id in @($old.Keys)) {
      if ($rand.Next(0, 2) -eq 0) { continue }
      $delta = @(-600, 0, 0, 1, 600)[$rand.Next(0, 5)]
      $syncGames += New-Game $id (Iso ([DateTimeOffset]::Parse($old[$id].d, [Globalization.CultureInfo]::InvariantCulture).AddMinutes($delta)))
    }
    for ($k = 0; $k -lt $rand.Next(0, 4); $k++) { $syncGames += New-Game (2000 + $k) (Iso ($base.AddMinutes($rand.Next(0, 20000)))) }
    $syncById = @{}; foreach ($g in $syncGames) { $syncById[$g.id] = $g }
    $ctx = "iter=$iter"

    $r = Run-Merge $existing $syncGames
    $expNew = @($syncGames | Where-Object { -not $old.ContainsKey($_.id) } | ForEach-Object { $_.id } | Sort-Object)
    $expUpd = @($syncGames | Where-Object { $old.ContainsKey($_.id) -and $_.d -gt $old[$_.id].d } | ForEach-Object { $_.id } | Sort-Object)
    Check ((@($r.new | Sort-Object) -join ',') -eq ($expNew -join ',')) "$ctx NEW=$($r.new -join ',') esperado $($expNew -join ',')"
    Check ((@($r.upd | Sort-Object) -join ',') -eq ($expUpd -join ',')) "$ctx UPDATED=$($r.upd -join ',') esperado $($expUpd -join ',')"
    Check ($r.games.Count -eq ($old.Count + $expNew.Count)) "$ctx nenhum jogo some nem duplica"
    $ds = @($r.games | ForEach-Object { Str $_.d })
    for ($k = 1; $k -lt $ds.Count; $k++) { Check ($ds[$k - 1] -ge $ds[$k]) "$ctx fora de ordem: $($ds -join ' ')" }
    foreach ($g in $r.games) {
      $id = [string]$g.id; $d = Str $g.d
      if ($old.ContainsKey($id)) {
        $o = $old[$id]
        $want = if ($syncById.ContainsKey($id) -and $syncById[$id].d -gt $o.d) { $syncById[$id].d } else { $o.d }
        Check ($d -eq $want) "$ctx d de $id nunca volta no tempo: $d, esperado $want"
        if ($o.Contains('first')) { Check ((Str $g.first) -eq $o.first) "$ctx first de $id é preservado" }
        elseif ($expUpd -contains $id) { Check ((Str $g.first) -eq $o.d -and $g.upd -eq $true) "$ctx first de $id = data original" }
        else { Check (-not $g.PSObject.Properties['first']) "$ctx $id não atualizado não ganha first" }
      }
      if ($g.PSObject.Properties['first']) { Check ((Str $g.first) -lt $d) "$ctx first < d em $id" }
    }
    # Idempotência: rodar de novo com o mesmo feed não muda nada.
    $log = & $merge -SyncDir $r.sync -Site $r.site -MediaDir (Join-Path $r.dir 'nomedia') -Apply
    Check (($log -contains 'NEW: ') -and ($log -contains 'UPDATED: ')) "$ctx segunda rodada: $($log -join ' | ')"
    $again = Get-Content (Join-Path $r.site 'games.json') -Raw -Encoding UTF8
    Check ($again -eq $r.text) "$ctx segunda rodada mudou games.json"
  }
}

Test 'merge: games.json do repositório passa pelo merge sem mudar' {
  $dir = Join-Path $tmp 'repo'; New-Item -ItemType Directory (Join-Path $dir 'sync') | Out-Null
  Copy-Item (Join-Path $root 'games.json') $dir
  $before = Get-Content (Join-Path $dir 'games.json') -Raw -Encoding UTF8 | ConvertFrom-Json | ConvertTo-Json -Depth 4
  $null = & $merge -SyncDir (Join-Path $dir 'sync') -Site $dir -MediaDir (Join-Path $dir 'x') -Apply
  $after = Get-Content (Join-Path $dir 'games.json') -Raw -Encoding UTF8 | ConvertFrom-Json | ConvertTo-Json -Depth 4
  Check ($before -eq $after) 'merge sem novidades alterou os dados'
}

Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
if ($failed) { Write-Host "$failed teste(s) falharam"; exit 1 }
Write-Host 'todos os testes passaram'
