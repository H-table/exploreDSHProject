# Start the local rembg background-removal server (detached, survives this shell).
# Models are stored under .bg-tools\models (U2NET_HOME), logs under server.out.log / server.err.log
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$python = Join-Path $root 'venv\Scripts\python.exe'
$runner = Join-Path $root 'bg_server.py'
$models = Join-Path $root 'models'
$tmp = Join-Path $root 'tmp'
New-Item -ItemType Directory -Force -Path $models, $tmp | Out-Null

$env:U2NET_HOME = $models
$env:TMP = $tmp
$env:TEMP = $tmp

# Make the pip-installed NVIDIA CUDA 13 runtime libraries visible to onnxruntime
$cudaBins = @(
    (Join-Path $root 'venv\Lib\site-packages\nvidia\cu13\bin\x86_64'),
    (Join-Path $root 'venv\Lib\site-packages\nvidia\cudnn\bin')
) | Where-Object { Test-Path $_ }
if ($cudaBins) {
    $env:PATH = ($cudaBins -join ';') + ';' + $env:PATH
    Write-Output "CUDA libs on PATH: $($cudaBins.Count) dir(s)"
}

$outLog = Join-Path $root 'server.out.log'
$errLog = Join-Path $root 'server.err.log'
$serverArgs = @('s', '-p', '7000', '-h', '127.0.0.1', '--no-ui')

Start-Process -FilePath $python -ArgumentList (@($runner) + $serverArgs) -WorkingDirectory $root -WindowStyle Hidden -RedirectStandardOutput $outLog -RedirectStandardError $errLog
Start-Sleep -Seconds 3
Write-Output "rembg server launching on http://127.0.0.1:7000 (logs: $outLog, $errLog)"
