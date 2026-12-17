@echo off
title Employee Task Management System (ETMS) Launcher
echo ========================================================
echo   Starting Employee Task Management System (ETMS)
echo   Frontend + Node.js Backend (Port 5050)
echo   Python FastAPI Microservice (Port 8000)
echo ========================================================

cd /d "%~dp0"

echo [1/2] Starting Python FastAPI Microservice on port 8000...
start "ETMS Python FastAPI Microservice" cmd /k "cd python-backend && py -m uvicorn main:app --port 8000"

echo [2/2] Starting Node.js Backend and Web Server on port 5050...
start "ETMS Node.js Server" cmd /k "cd node-backend && node server.js"

timeout /t 3 /nobreak >nul
echo Opening web application in browser...
start http://localhost:5050

echo Application is running!
