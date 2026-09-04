# ==========================================
# ORBIT CRM - SYSTEM STATUS CHECK SCRIPT
# ==========================================

$scriptPath = $PSScriptRoot
Set-Location -Path $scriptPath

function Run-Cmd([string]$cmdLine) {
    $outFile = [System.IO.Path]::GetTempFileName()
    $errFile = [System.IO.Path]::GetTempFileName()
    
    $pinfo = New-Object System.Diagnostics.ProcessStartInfo
    $pinfo.FileName = "cmd.exe"
    $pinfo.Arguments = "/c $cmdLine > `"$outFile`" 2> `"$errFile`""
    $pinfo.UseShellExecute = $false
    $pinfo.CreateNoWindow = $true
    $pinfo.WorkingDirectory = $scriptPath

    $process = [System.Diagnostics.Process]::Start($pinfo)
    $process.WaitForExit()

    $stdout = Get-Content $outFile -Raw -ErrorAction SilentlyContinue
    $stderr = Get-Content $errFile -Raw -ErrorAction SilentlyContinue

    Remove-Item $outFile -Force -ErrorAction SilentlyContinue
    Remove-Item $errFile -Force -ErrorAction SilentlyContinue

    return [PSCustomObject]@{
        ExitCode = $process.ExitCode
        Stdout   = $stdout
        Stderr   = $stderr
    }
}

function Test-PortOpen([string]$hostStr, [int]$port) {
    try {
        $client = New-Object System.Net.Sockets.TcpClient
        $iar = $client.BeginConnect($hostStr, $port, $null, $null)
        $success = $iar.AsyncWaitHandle.WaitOne(1000, $false)
        if ($success) {
            $client.EndConnect($iar)
            $client.Close()
            return $true
        }
        $client.Close()
        return $false
    } catch {
        return $false
    }
}

Write-Host "==================================" -ForegroundColor Cyan
Write-Host "ORBIT CRM SYSTEM STATUS" -ForegroundColor Cyan
Write-Host "==================================" -ForegroundColor Cyan

# 1. Port 5432 & PostgreSQL Status
$pgIsReadyExe = Join-Path $scriptPath "local_postgres\pgsql\bin\pg_isready.exe"
$pgStatus = "STOPPED"
$port5432Status = "CLOSED"

if (Test-PortOpen "127.0.0.1" 5432) {
    $port5432Status = "LISTENING"
}

if (Test-Path $pgIsReadyExe) {
    $res = Run-Cmd "$pgIsReadyExe -h 127.0.0.1 -p 5432"
    if ($res.ExitCode -eq 0) {
        $pgStatus = "RUNNING (Accepting Connections)"
    }
}

# 2. Port 3001 & Backend Status
$backendStatus = "STOPPED"
$frontendStatus = "STOPPED"
$port3001Status = "CLOSED"
$lastHealthResult = "N/A"

if (Test-PortOpen "127.0.0.1" 3001) {
    $port3001Status = "LISTENING"
}

try {
    $wc = New-Object System.Net.WebClient
    $wc.Headers.Add("User-Agent", "PowerShell-StatusCheck")
    $respContent = $wc.DownloadString("http://127.0.0.1:3001/api/health")
    if ($respContent -match "healthy" -or $respContent -match "200" -or $respContent -match "ok") {
        $backendStatus = "RUNNING (HTTP 200 OK)"
        $frontendStatus = "AVAILABLE (Unified Server at http://localhost:3001)"
        $lastHealthResult = "HTTP 200 OK - $respContent"
    } else {
        $lastHealthResult = "HTTP Response: $respContent"
    }
} catch {
    $lastHealthResult = "UNREACHABLE ($($_.Exception.Message))"
}

# 3. Read Last Startup Time & Log Status from logs/startup.log
$logFile = Join-Path $scriptPath "logs\startup.log"
$lastStartupTime = "No log found"

if (Test-Path $logFile) {
    $logLines = Get-Content $logFile -ErrorAction SilentlyContinue
    $startupLines = $logLines | Select-String -Pattern "Starting Orbit CRM Startup Sequence"
    if ($startupLines) {
        $lastLine = $startupLines[-1].Line
        if ($lastLine -match "\[(.*?)\]") {
            $lastStartupTime = $matches[1]
        }
    }
}

$pgColor = if ($pgStatus.StartsWith("RUNNING")) { "Green" } else { "Red" }
$p5432Color = if ($port5432Status -eq "LISTENING") { "Green" } else { "Red" }
$backendColor = if ($backendStatus.StartsWith("RUNNING")) { "Green" } else { "Red" }
$frontendColor = if ($frontendStatus.StartsWith("AVAILABLE")) { "Green" } else { "Red" }
$p3001Color = if ($port3001Status -eq "LISTENING") { "Green" } else { "Red" }
$healthColor = if ($lastHealthResult.StartsWith("HTTP 200")) { "Green" } else { "Yellow" }

Write-Host "Database Status:       $pgStatus" -ForegroundColor $pgColor
Write-Host "Port 5432 Status:      $port5432Status" -ForegroundColor $p5432Color
Write-Host "Backend Status:        $backendStatus" -ForegroundColor $backendColor
Write-Host "Frontend Status:       $frontendStatus" -ForegroundColor $frontendColor
Write-Host "Port 3001 Status:      $port3001Status" -ForegroundColor $p3001Color
Write-Host "Last Health Check:     $lastHealthResult" -ForegroundColor $healthColor
Write-Host "Last Startup Time:     $lastStartupTime" -ForegroundColor Yellow
Write-Host "==================================" -ForegroundColor Cyan
Write-Host ""
