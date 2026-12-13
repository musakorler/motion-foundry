@echo off
cd /d "%~dp0"
if exist ".motion\base-1.2.0-dev.1" if exist "node_modules\hyperframes\package.json" goto launch
call Install.cmd -Base -NoStart
if errorlevel 1 exit /b 1
type nul > ".motion\base-1.2.0-dev.1"
:launch
if /i "%~1"=="-NoStart" exit /b 0
call Studio.cmd
