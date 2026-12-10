@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"
title Agencia Virtual - Dating.co (Agents Office)

echo ==================================================
echo   AGENCIA VIRTUAL - DATING.CO (AGENTS OFFICE)
echo ==================================================

if not exist "node_modules" (
  echo [1/3] Instalando dependencias...
  call npm.cmd install
  if errorlevel 1 (
    echo Error instalando dependencias.
    pause
    exit /b 1
  )
)

if not exist "dist\command-centre-v2.html" (
  echo [2/3] Compilando interfaz...
  call npm.cmd run build
  if errorlevel 1 (
    echo Error compilando el proyecto.
    pause
    exit /b 1
  )
)

if exist ".env" (
  for /f "usebackq tokens=1,* delims==" %%A in (".env") do (
    if not "%%A"=="" set "%%A=%%B"
  )
)

if "%OPENROUTER_API_KEY%"=="" (
  set /p OPENROUTER_API_KEY="Pega tu OPENROUTER_API_KEY (se guardara en .env): "
  echo OPENROUTER_API_KEY=!OPENROUTER_API_KEY!> .env
  echo OPENROUTER_MODEL=anthropic/claude-3.5-sonnet>> .env
)

echo [3/3] Iniciando servidor en http://localhost:4520 ...
start "" http://localhost:4520
node serve.mjs
pause
