# Stop the local rembg server listening on port 7000.
$conn = Get-NetTCPConnection -LocalPort 7000 -State Listen -ErrorAction SilentlyContinue
if ($conn) {
    $procIds = $conn | Select-Object -ExpandProperty OwningProcess -Unique
    foreach ($procId in $procIds) {
        Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
    }
    Write-Output "Stopped rembg server process(es): $($procIds -join ', ')"
} else {
    Write-Output "No server is listening on port 7000."
}
