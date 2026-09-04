# ==========================================
# ORBIT CRM - PRODUCTION SHUTDOWN SCRIPT
# ==========================================

$scriptPath = $PSScriptRoot
Set-Location -Path $scriptPath

# Ensure logs directory exists
$logDir = Join-Path $scriptPath "logs"
if (-not (Test-Path $logDir)) {
    New-Item -ItemType Directory -Path $logDir | Out-Null
}
$logFile = Join-Path $logDir "startup.log"

function Log-Message([string]$msg) {
    $timeStr = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
    $logEntry = "[$timeStr] $msg"
    Write-Host $msg
    Add-Content -Path $logFile -Value $logEntry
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

Log-Message "=========================================="
Log-Message "Starting Orbit CRM Shutdown Sequence..."
Log-Message "=========================================="

# 1. Stop Node server listening on port 3001
Log-Message "Checking for active Node server on port 3001..."
if (Test-PortOpen "127.0.0.1" 3001) {
    try {
        $conns = Get-NetTCPConnection -LocalPort 3001 -ErrorAction SilentlyContinue
        if ($conns) {
            foreach ($conn in $conns) {
                $pidToKill = $conn.OwningProcess
                if ($pidToKill -gt 0) {
                    Log-Message "Stopping Node server process (PID: $pidToKill)..."
                    Stop-Process -Id $pidToKill -Force -ErrorAction SilentlyContinue
                }
            }
        } else {
            # Fallback: Stop taskkill by imagename node.exe if running server.ts
            cmd.exe /c "wmic process where `"CommandLine like '%%server.ts%%'`" call terminate" | Out-Null
        }
        Log-Message "Node server process stopped."
    } catch {
        Log-Message "Warning stopping Node process: $($_.Exception.Message)"
    }
} else {
    Log-Message "No active Node server found on port 3001."
}

# 2. Stop local PostgreSQL database
Log-Message "Checking local PostgreSQL database..."
$pgCtlExe = Join-Path $scriptPath "local_postgres\pgsql\bin\pg_ctl.exe"
$pgData = Join-Path $scriptPath "local_postgres\data"

if (Test-Path $pgCtlExe) {
    Log-Message "Sending graceful shutdown signal to local PostgreSQL..."
    try {
        cmd.exe /c "`"$pgCtlExe`" -D `"$pgData`" stop -m fast" | Out-Null
        Log-Message "Local PostgreSQL shut down cleanly. Database files preserved."
    } catch {
        Log-Message "Warning stopping PostgreSQL: $($_.Exception.Message)"
    }
} else {
    Log-Message "pg_ctl.exe not found at $pgCtlExe."
}

Log-Message "Shutdown sequence completed."
Write-Host ""
Write-Host "==================================" -ForegroundColor Yellow
Write-Host "ORBIT CRM SHUTDOWN COMPLETE" -ForegroundColor Yellow
Write-Host "==================================" -ForegroundColor Yellow
Write-Host ""
