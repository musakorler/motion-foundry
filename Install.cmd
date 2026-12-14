@echo off
setlocal EnableExtensions DisableDelayedExpansion
pushd "%~dp0" || exit /b 1
set "agent="
set "full=--full"
set "start="
if /i "%~1"=="-Agent" goto agent
:options
if "%~1"=="" goto prepare
if /i "%~1"=="-Base" goto base
if /i "%~1"=="-NoStart" goto nostart
goto usage
:base
set "full="
shift
goto options
:nostart
set "start=--no-start"
shift
goto options

:agent
if /i "%~2"=="claude" set "agent=claude"
if /i "%~2"=="codex" set "agent=codex"
if not defined agent goto usage
if not "%~3"=="" goto usage
:prepare
call scripts\windows-node.cmd
if errorlevel 1 goto failed
if defined agent goto assistant
"%MF_NODE%" scripts\launch.mjs %full% %start%
goto done
:assistant
"%MF_NODE%" scripts\install-agent.mjs %agent%
:done
if errorlevel 1 goto failed
popd
exit /b 0
:usage
echo Use Install.cmd -Agent codex or Install.cmd -Agent claude for a chat assistant. 1>&2
echo For Studio use Install.cmd [-Base] [-NoStart]. 1>&2
popd
exit /b 2
:failed
echo Installation stopped. See docs\setup.md for Windows recovery. 1>&2
popd
exit /b 1
