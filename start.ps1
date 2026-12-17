# PowerShell Startup Script for ETMS
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "  Starting Employee Task Management System (ETMS)" -ForegroundColor Green
Write-Host "  Frontend & Node.js API: http://localhost:5050" -ForegroundColor Yellow
Write-Host "  Python FastAPI Engine:  http://127.0.0.1:8000" -ForegroundColor Magenta
Write-Host "========================================================" -ForegroundColor Cyan

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path

# Start Python FastAPI in background
Start-Process -FilePath "py" -ArgumentList "-m", "uvicorn", "main:app", "--port", "8000" -WorkingDirectory "$scriptDir\python-backend"

# Start Node.js backend
Start-Process -FilePath "node" -ArgumentList "server.js" -WorkingDirectory "$scriptDir\node-backend"

Start-Sleep -Seconds 2
Start-Process "http://localhost:5050"
Write-Host "ETMS is running successfully!" -ForegroundColor Green
