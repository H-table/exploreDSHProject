# Robust parallel (8-connection) download of a BiRefNet ONNX model from ghproxy.net.
# Watchdog: stalls/partial parts are killed and restarted on a fresh connection.
# Final gate: per-part exact size + full-file md5.
param([Parameter(Mandatory=$true)][string]$Model)  # "general" | "portrait"
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$dir = Join-Path $root 'models'
New-Item -ItemType Directory -Force -Path $dir | Out-Null

switch ($Model) {
  'general'  { $src = 'BiRefNet-general-epoch_244.onnx';  $outName = 'birefnet-general.onnx';  $expectedMd5 = '7a35a0141cbbc80de11d9c9a28f52697' }
  'portrait' { $src = 'BiRefNet-portrait-epoch_150.onnx'; $outName = 'birefnet-portrait.onnx'; $expectedMd5 = 'c3a64a6abf20250d090cd055f12a3b67' }
  default    { throw "unknown model: $Model" }
}
$out = Join-Path $dir $outName
$url = "https://ghproxy.net/https://github.com/danielgatis/rembg/releases/download/v0.0.0/$src"

$headers = curl.exe -sIL --max-time 30 $url
$cl = ($headers | Select-String -Pattern '(?i)content-length:\s*(\d+)' | Select-Object -Last 1).Matches.Groups[1].Value
if (-not $cl) { throw "cannot resolve content-length for $url" }
$size = [long]$cl
$n = 8
$partSize = [math]::Ceiling($size / $n)
Write-Output "Downloading $src ($([math]::Round($size/1MB,1)) MB) via 8 connections with watchdog..."

$partPath = { param($i) Join-Path $dir ("part-{0}-{1}.bin" -f $Model, $i) }
function Start-PartCurl([int]$i, [long]$partSize, [long]$size, [string]$url, [string]$pf) {
  $s = $i * $partSize
  $e = [math]::Min($s + $partSize - 1, $size - 1)
  $p = Start-Process -FilePath 'curl.exe' -ArgumentList @('-sL', '-r', "$s-$e", '-o', $pf, '--max-time', '1800', $url) -WindowStyle Hidden -PassThru
  return $p
}

$procs = @{}
$attempts = @{}
$stall = @{}
$last = @{}
for ($i = 0; $i -lt $n; $i++) {
  $attempts[$i] = 1
  $stall[$i] = 0
  $last[$i] = -1
  $procs[$i] = Start-PartCurl $i $partSize $size $url (& $partPath $i)
}

$deadline = (Get-Date).AddMinutes(50)
while ($procs.Count -gt 0 -and (Get-Date) -lt $deadline) {
  Start-Sleep -Seconds 20
  foreach ($i in @($procs.Keys)) {
    $p = $procs[$i]
    $pf = & $partPath $i
    $cur = if (Test-Path $pf) { (Get-Item $pf).Length } else { 0 }
    $expected = [math]::Min(($i + 1) * $partSize, $size) - $i * $partSize
    if ($p.HasExited) {
      if ($cur -eq $expected) {
        $procs.Remove($i)
        Write-Output "part $i OK ($cur bytes)"
      } elseif ($attempts[$i] -ge 5) {
        throw "part $i failed after 5 attempts ($cur/$expected)"
      } else {
        Remove-Item $pf -ErrorAction SilentlyContinue
        $attempts[$i]++
        Write-Output "part $i short ($cur/$expected), attempt $($attempts[$i])..."
        $procs[$i] = Start-PartCurl $i $partSize $size $url $pf
      }
    } elseif ($cur -eq $last[$i]) {
      $stall[$i]++
      if ($stall[$i] -ge 7) {
        Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue
        Remove-Item $pf -ErrorAction SilentlyContinue
        $attempts[$i]++
        Write-Output "part $i stalled, attempt $($attempts[$i])..."
        $procs[$i] = Start-PartCurl $i $partSize $size $url $pf
        $stall[$i] = 0
        $last[$i] = -1
      }
    } else {
      $stall[$i] = 0
      $last[$i] = $cur
    }
  }
}
if ($procs.Count -gt 0) { throw "download timed out with $($procs.Count) parts incomplete" }

# Merge
$list = (0..($n - 1) | ForEach-Object { "`"$(& $partPath $_)`"" }) -join '+'
cmd /c "copy /b $list `"$out`" > NUL"
0..($n - 1) | ForEach-Object { Remove-Item (& $partPath $_) -ErrorAction SilentlyContinue }

# Verify
$hash = (Get-FileHash $out -Algorithm MD5).Hash
$ok = ($hash -eq $expectedMd5.ToUpper())
$mb = [math]::Round((Get-Item $out).Length/1MB,1)
Write-Output "RESULT=$ok model=$Model size=$mb MB md5=$hash expected=$($expectedMd5.ToUpper())"
if (-not $ok) { Remove-Item $out -ErrorAction SilentlyContinue; exit 1 }
exit 0
