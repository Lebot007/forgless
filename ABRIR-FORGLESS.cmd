@echo off
setlocal
where node.exe >nul 2>nul
if errorlevel 1 (
  echo O launcher precisa do Node.js. O index.html continua funcionando offline.
  pause
  exit /b 1
)
node "%~dp0scripts\serve-local.mjs" --open
if errorlevel 1 pause
