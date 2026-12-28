@echo off
title Restore Windows Mouse Cursor
echo Restoring default Windows mouse cursor scheme...
powershell -NoProfile -Command "Add-Type -MemberDefinition '[DllImport(\"user32.dll\")] public static extern bool SystemParametersInfo(uint uiAction, uint uiParam, IntPtr pvParam, uint fWinIni);' -Name Win32Cursor -Namespace Restore; [Restore.Win32Cursor]::SystemParametersInfo(0x0057, 0, [IntPtr]::Zero, 0) | Out-Null"
echo Done! Your standard Windows cursor has been restored.
timeout /t 2 >nul
