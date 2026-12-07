<#
기우제반 플러스 시험 자동 열기·닫기 (시트 스크립트 kind:"auto")

사용
  .\시험_열고닫기.ps1 상태
  .\시험_열고닫기.ps1 열기 -회차 9회차 -분 60
  .\시험_열고닫기.ps1 닫기
  .\시험_열고닫기.ps1 자동켜기 / 자동끄기   자동 시간표(평일 8~21시, 주말 10~21시 매시 정각)
  .\시험_열고닫기.ps1 기록켜기 / 기록끄기   기록용 CBT 전체(끄면 시험 닫힘·자동 시간표 멈춤·앱의 '시험(CBT)' 숨김·보충 막음)
  .\시험_열고닫기.ps1 신고              학생 신고 탭을 work\신고\신고_<날짜>.json 으로 받는다(이름 없음)
  .\시험_열고닫기.ps1 신고표시 -파일 <json>   [{row, text}]대로 신고 탭 처리 칸에 결과를 적는다
  .\시험_열고닫기.ps1 점수표          닫힌 회차 결과를 학생명단\CBT점수표_만들기.py 로 넣어 CBT_<회차>.html 을 만든다
                                     (바뀐 회차만, 작업 스케줄러가 10분마다 돌림. 기록은 학생명단\CBT_자동점수표.log)
  .\시험_열고닫기.ps1 공개점수표      학생명단\통합점수표_만들기.py 로 통합본을 다시 만들어 시트에 올린다(학생은 앱 '점수표'에서 반 코드로 봄)
                                     '점수표'를 돌릴 때도 통합본이 바뀌었으면 함께 올린다
  .\시험_열고닫기.ps1 반코드 -코드 4821   학생이 점수표를 볼 때 넣는 반 코드(숫자 4~8자리)를 정한다
  .\시험_열고닫기.ps1 키만들기        처음 한 번: 키를 만들고 붙여넣기 판(.gs)에 넣는다
  .\시험_열고닫기.ps1 키만들기 -새키  키를 바꿀 때

키는 이 PC의 이 Windows 계정에서만 풀리게 암호화해 %LOCALAPPDATA%\giwoojae_plus\auto_key.dat 에 둔다.
키 값은 화면에 찍지 않는다. 저장소에는 넣지 않는다.
#>
param(
  [Parameter(Position = 0)][ValidateSet('상태', '열기', '닫기', '자동켜기', '자동끄기', '기록켜기', '기록끄기', '신고', '신고표시', '점수표', '공개점수표', '반코드', '키만들기')][string]$명령 = '상태',
  [string]$코드 = '',
  [string]$파일 = '',
  [string]$회차 = '',
  [int]$분 = 0,
  [switch]$새키
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security

$URL = 'https://script.google.com/macros/s/AKfycbwb5ZbfyTaYW1Xr6ZEFJFIZ9ylF1bnw1sBhi9kkU8sfis_gY4E9EPstPi8-nJ5reiPY/exec'
$keyDir = Join-Path $env:LOCALAPPDATA 'giwoojae_plus'
$keyFile = Join-Path $keyDir 'auto_key.dat'
$root = Split-Path $PSScriptRoot -Parent
$utf8 = New-Object System.Text.UTF8Encoding($false)

function Save-Key([string]$k) {
  New-Item -ItemType Directory -Force $keyDir | Out-Null
  $enc = [Security.Cryptography.ProtectedData]::Protect($utf8.GetBytes($k), $null, 'CurrentUser')
  [IO.File]::WriteAllBytes($keyFile, $enc)
}
function Read-Key {
  if (-not (Test-Path $keyFile)) { throw "키가 없습니다. 먼저 '키만들기'를 실행합니다." }
  $b = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($keyFile), $null, 'CurrentUser')
  return $utf8.GetString($b)
}

if ($명령 -eq '키만들기') {
  if ($새키 -or -not (Test-Path $keyFile)) {
    $chars = 'abcdefghijkmnpqrstuvwxyz23456789'.ToCharArray()
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    $buf = New-Object byte[] 32; $rng.GetBytes($buf)
    Save-Key (-join ($buf | ForEach-Object { $chars[$_ % $chars.Length] }))
    Write-Output '새 키를 만들어 이 PC에 저장했습니다.'
  } else { Write-Output '이미 있는 키를 씁니다(바꾸려면 -새키).' }
  $key = Read-Key
  $src = Join-Path $root 'apps-script\기우제플러스.gs'
  $pasteDir = Join-Path $root 'work\시트_붙여넣기'
  $paste = Join-Path $pasteDir '기우제플러스_붙여넣기용.gs'
  if (-not (Test-Path $paste)) { throw "붙여넣기 판이 없습니다: $paste" }
  $old = [IO.File]::ReadAllText($paste, $utf8)
  $m = [regex]::Match($old, "(?m)^const TEACHER_PW_INIT = '.*';")
  if (-not $m.Success) { throw '이전 붙여넣기 판에서 교사 비밀번호 줄을 찾지 못했습니다.' }
  Copy-Item $paste (Join-Path $pasteDir '기우제플러스_붙여넣기용_이전판.gs') -Force
  $new = [IO.File]::ReadAllText($src, $utf8)
  $new = [regex]::Replace($new, "(?m)^const TEACHER_PW_INIT = '';", { param($x) $m.Value })
  $new = [regex]::Replace($new, "(?m)^const AUTO_KEY_INIT = '';", { param($x) "const AUTO_KEY_INIT = '$key';" })
  [IO.File]::WriteAllText($paste, $new, $utf8)
  Write-Output "붙여넣기 판을 새로 만들었습니다: $paste"
  Write-Output '다음: 이 파일 전체를 시트 스크립트에 붙여 넣고 저장 → 설정하기 실행 → 배포 관리 > 수정 > 새 버전.'
  exit 0
}

function Invoke-Auto($body) {
  $body.kind = 'auto'; $body.key = (Read-Key)
  $json = $body | ConvertTo-Json -Compress
  $res = Invoke-WebRequest -Uri $URL -Method Post -Body $utf8.GetBytes($json) -ContentType 'text/plain; charset=utf-8' -UseBasicParsing
  $ms = New-Object IO.MemoryStream; $res.RawContentStream.CopyTo($ms)
  $r = $utf8.GetString($ms.ToArray()) | ConvertFrom-Json
  if (-not $r.ok) {
    $why = @{ nokey = '시트에 키가 아직 없습니다(새 판 붙여 넣고 설정하기·새 버전 배포 필요)'; key = '키가 맞지 않습니다'; locked = '키를 여러 번 틀려 10분 동안 막혔습니다'; round = '회차가 비었습니다'; demo = "'연습'은 시험 회차로 열 수 없습니다"; busy = '시트가 바쁩니다. 잠시 뒤 다시 합니다'; action = '시트가 옛 판입니다(새 판 배포 필요)'; kind = '시트가 옛 판입니다(새 판 배포 필요)' }[[string]$r.error]
    if (-not $why) { $why = [string]$r.error }
    throw "실패: $why"
  }
  return $r
}

if ($명령 -eq '반코드') {
  if ($코드 -notmatch '^\d{4,8}$') { throw '반 코드는 숫자 4~8자리로 정합니다(예: -코드 4821).' }
  Invoke-Auto @{ action = 'board_code'; code = $코드 } | Out-Null
  Write-Output "반 코드를 정했습니다: $코드"
  exit 0
}

# 통합 점수표를 다시 만들고, 지난번 올린 것과 다르면(또는 -강제) 시트에 올린다. 이름이 든 HTML은 시트(비공개)에만 올린다.
function Publish-Board([string]$sdir, [string]$py, [switch]$강제) {
  $hashFile = Join-Path $sdir 'CBT_공개점수표_상태.txt'
  # 선생님용 통합본(모의고사+CBT)도 새로 만들고, 학생에게는 공개용(CBT만, 번호 없이 이름 가나다순)을 올린다
  $null = & $py -I (Join-Path $sdir '통합점수표_만들기.py') 2>&1
  $pub = Join-Path $sdir 'CBT_공개점수표.html'
  $out = & $py -I (Join-Path $sdir '통합점수표_만들기.py') --public $pub 2>&1 | Out-String
  if ($LASTEXITCODE -ne 0) { return "공개 점수표 만들기 실패: $($out.Trim())" }
  $html = [IO.File]::ReadAllText($pub, $utf8)
  $sha = [Security.Cryptography.SHA256]::Create()
  $h = -join ($sha.ComputeHash($utf8.GetBytes($html)) | ForEach-Object { $_.ToString('x2') })
  if (-not $강제 -and (Test-Path $hashFile) -and ((Get-Content $hashFile -Raw).Trim() -eq $h)) { return '' }
  $r = Invoke-Auto @{ action = 'board_put'; html = $html }
  [IO.File]::WriteAllText($hashFile, $h, $utf8)
  $warn = if (-not $r.code) { ' - 반 코드가 아직 없습니다(반코드 -코드 NNNN)' } else { '' }
  return ('공개 점수표 올림({0}KB)' -f [math]::Round($html.Length / 1024)) + $warn
}

if ($명령 -eq '공개점수표') {
  $sdir = Join-Path $env:USERPROFILE 'Desktop\학생명단'
  $py = Join-Path $env:LOCALAPPDATA 'Python\pythoncore-3.15-64\python.exe'
  Write-Output (Publish-Board $sdir $py -강제)
  exit 0
}

if ($명령 -eq '점수표') {
  # 학생 이름은 화면·기록에 내보내지 않는다(입력 JSON은 명단 옆 로컬 폴더에만)
  $sdir = Join-Path $env:USERPROFILE 'Desktop\학생명단'
  $py = Join-Path $env:LOCALAPPDATA 'Python\pythoncore-3.15-64\python.exe'
  $log = Join-Path $sdir 'CBT_자동점수표.log'
  $stateFile = Join-Path $sdir 'CBT_자동점수표_상태.json'
  $aliasFile = Join-Path $sdir 'CBT_이름별칭.json'
  function Write-Log($s) { $line = (Get-Date -Format 'yyyy-MM-dd HH:mm') + ' ' + $s; [IO.File]::AppendAllText($log, $line + "`r`n", $utf8); Write-Output $line }
  $state = @{}
  if (Test-Path $stateFile) { (Get-Content $stateFile -Raw -Encoding UTF8 | ConvertFrom-Json).PSObject.Properties | ForEach-Object { $state[$_.Name] = [string]$_.Value } }
  $alias = @{}
  if (Test-Path $aliasFile) { (Get-Content $aliasFile -Raw -Encoding UTF8 | ConvertFrom-Json).PSObject.Properties | ForEach-Object { $alias[($_.Name -replace '\s', '')] = [string]$_.Value } }
  # 처음 돌 때: 이미 손으로 넣은 회차(CBT_기록.csv 머리글)는 시트 결과로 덮어쓰지 않는다
  $hist = Join-Path $sdir 'CBT_기록.csv'
  # 손으로 넣은 회차 목록은 처음 한 번만 정해 파일에 남긴다(2026-12-02 고침: 전에는 매번 기록표 머리글로 정해,
  # 자동으로 한 번 기록한 회차도 다음부터 '손으로 넣은 회차'가 되어 늦게 들어온 일반 응시 점수가 빠졌다)
  $manFile = Join-Path $sdir 'CBT_손입력회차.json'
  $manual = @()
  if (Test-Path $manFile) { $manual = @(Get-Content $manFile -Raw -Encoding UTF8 | ConvertFrom-Json) }
  elseif (Test-Path $hist) {
    $h = (Get-Content $hist -TotalCount 1 -Encoding UTF8) -split ','; $manual = @($h | Where-Object { $_ -match '\|' } | ForEach-Object { ($_ -split '\|')[0] })
    [IO.File]::WriteAllText($manFile, (ConvertTo-Json @($manual) -Compress), $utf8)
  }
  $info = Invoke-Auto @{ action = 'rounds' }
  $done = 0
  foreach ($g in $info.rounds) {
    $name = ($g.round -replace '\s', '')
    if ($g.round -eq $info.open -or $g.count -lt 1) { continue }      # 열려 있는 회차는 닫힌 뒤에
    if ($state[$name] -eq $g.sig) { continue }                       # 바뀐 것 없음
    if (-not $state.ContainsKey($name) -and $manual -contains $name) { $state[$name] = $g.sig; Write-Log "$name 손으로 넣은 회차라 건너뜀"; continue }
    $rows = (Invoke-Auto @{ action = 'results'; round = $g.round }).rows
    $inp = [ordered]@{}
    # 세 번째 값 1 = 보충(밀린 회차 이어 보기로 나중에 본 점수), 네 번째 값 = 보충으로 본 날짜(시트가 주면 그 날, 아니면 오늘)
    $today = Get-Date -Format 'yyyyMMdd'
    foreach ($x in $rows) { $k = ($x.name -replace '\s', ''); if ($alias.ContainsKey($k)) { $k = $alias[$k] }; if (-not $inp.Contains($k)) { $inp[$k] = if ($x.late) { @([int]$x.score, [int]$x.leaves, 1, $(if ($x.date) { [string]$x.date } else { $today })) } else { @([int]$x.score, [int]$x.leaves, 0) } } }
    $jf = Join-Path $sdir "CBT입력_$name.json"
    [IO.File]::WriteAllText($jf, ($inp | ConvertTo-Json -Compress), $utf8)
    $date = if ($g.date) { $g.date } else { Get-Date -Format 'yyyyMMdd' }
    # 손으로 넣은 회차는 덮어쓰지 않고, 빈칸인 학생의 보충 점수만 채운다
    $extra = @('--skip-unknown'); if ($manual -contains $name) { $extra += '--fill-late' }
    $out = & $py -I (Join-Path $sdir 'CBT점수표_만들기.py') add $jf $name $date @extra 2>&1 | Out-String
    if ($LASTEXITCODE -ne 0) { Write-Log "$name 실패: $($out.Trim())"; continue }
    $state[$name] = $g.sig; $done++
    Write-Log ("$name($date) {0}명: " -f $rows.Count + (($out.Trim() -split "`r?`n") -join ' / '))
  }
  [IO.File]::WriteAllText($stateFile, ($state | ConvertTo-Json -Compress), $utf8)
  if (-not $done) { Write-Output '새로 만든 점수표 없음' }
  # 통합본(모의고사+CBT)도 바뀌었으면 시트에 올린다. 실패해도 회차 점수표 처리에는 영향 없음
  try { $b = Publish-Board $sdir $py; if ($b) { Write-Log $b } } catch { Write-Log "공개 점수표 올리기 실패: $($_.Exception.Message)" }
  exit 0
}

if ($명령 -eq '신고') {
  $r = Invoke-Auto @{ action = 'reports' }
  $dir = Join-Path $root 'work\신고'; New-Item -ItemType Directory -Force $dir | Out-Null
  $out = Join-Path $dir ('신고_' + (Get-Date -Format 'yyyyMMdd_HHmm') + '.json')
  [IO.File]::WriteAllText($out, (ConvertTo-Json @($r.rows) -Depth 4), $utf8)
  Write-Output ("신고 {0}건을 받았습니다: {1}" -f @($r.rows).Count, $out)
  return
}
if ($명령 -eq '신고표시') {
  # -파일: [{row, text}] json. 시트 신고 탭의 처리 칸(5열)에 text를 쓴다(한 번에 500줄까지)
  if (-not $파일 -or -not (Test-Path $파일)) { throw "신고표시에는 -파일(처리 표시 json)이 필요합니다." }
  $marks = @(([IO.File]::ReadAllText($파일, $utf8) | ConvertFrom-Json) | ForEach-Object { $_ })  # 5.1은 배열을 한 덩어리로 넘기므로 풀어 준다
  $n = 0
  for ($i = 0; $i -lt $marks.Count; $i += 500) {
    $part = @($marks[$i..([Math]::Min($i + 499, $marks.Count - 1))] | ForEach-Object { @{ row = $_.row; text = [string]$_.text } })
    $body = @{ action = 'report_mark'; marks = $part; kind = 'auto'; key = (Read-Key) }
    $json = $body | ConvertTo-Json -Compress -Depth 4
    $res = Invoke-WebRequest -Uri $URL -Method Post -Body $utf8.GetBytes($json) -ContentType 'text/plain; charset=utf-8' -UseBasicParsing
    $ms = New-Object IO.MemoryStream; $res.RawContentStream.CopyTo($ms)
    $r = $utf8.GetString($ms.ToArray()) | ConvertFrom-Json
    if (-not $r.ok) { throw ("신고표시 실패: " + [string]$r.error) }
    $n += [int]$r.marked
  }
  Write-Output ("신고 {0}줄에 처리 표시를 했습니다." -f $n)
  return
}
$body = @{ action = @{ '상태' = 'status'; '열기' = 'open'; '닫기' = 'close'; '자동켜기' = 'schedule_on'; '자동끄기' = 'schedule_off'; '기록켜기' = 'cbt_on'; '기록끄기' = 'cbt_off' }[$명령] }
if ($명령 -eq '열기') {
  if (-not $회차) { throw "열기에는 -회차 가 필요합니다(예: -회차 9회차)." }
  $body.round = $회차
  if ($분 -gt 0) { $body.minutes = $분 }
}
$r = Invoke-Auto $body
$sch = if ($r.cfg.schedule -eq 'off') { '꺼짐' } else { '켜짐' }
$cbt = if ($r.cfg.cbt -eq 'off') { '꺼짐' } elseif ($r.cfg.cbt) { '켜짐' } else { '(옛 판)' }
Write-Output ("기록용 CBT {5} / 회차 {0} / 상태 {1} / 제한 {2}분 / 이 회차 제출 {3}건 / 자동 시간표 {4}" -f $r.cfg.round, $r.cfg.state, $r.cfg.minutes, $r.count, $sch, $cbt)