@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -File "%~dp0scripts\install.ps1" %*
if errorlevel 1 (
 echo Check docs\setup.md for alternative npm steps.
 pause
 exit /b 1
)
