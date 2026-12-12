@echo off
cd /d "%~dp0"
for /d %%d in (".motion\tools.nosync\node-v*-win-*") do if exist "%%d\node.exe" set "PATH=%CD%\%%d;%PATH%"
if not exist node_modules\hyperframes\package.json (
 call Install.cmd
 exit /b
)
node src\cli.js studio
if errorlevel 1 pause
