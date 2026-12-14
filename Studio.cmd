@echo off
setlocal EnableExtensions DisableDelayedExpansion
pushd "%~dp0" || exit /b 1
call Quickstart.cmd
set "result=%errorlevel%"
popd
exit /b %result%
