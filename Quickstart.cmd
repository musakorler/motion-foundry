@echo off
setlocal EnableExtensions DisableDelayedExpansion
pushd "%~dp0" || exit /b 1
if /i "%~1"=="-NoStart" goto prepare
call Install.cmd -Base
goto done
:prepare
call Install.cmd -Base -NoStart
:done
set "result=%errorlevel%"
popd
exit /b %result%
