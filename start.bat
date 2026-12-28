@echo off
cd /d "%~dp0"
if not exist "native\bin\win-hook.exe" (
  echo Compiling native Windows hook helper...
  powershell -ExecutionPolicy Bypass -File scripts\build-hook.ps1
)
if not exist "node_modules\electron\dist\electron.exe" (
  echo Downloading Electron binary...
  node node_modules\electron\install.js
)
start "" "node_modules\electron\dist\electron.exe" .
