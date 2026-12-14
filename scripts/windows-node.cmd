@rem Called from Install.cmd in its local environment. Do not change the user's PATH.
@echo off
set "version=v24.24.0"
set "stem=node-%version%-win-x64"
set "tools=.motion\tools.nosync"
set "private=%tools%\%stem%"
set "system=%SystemRoot%\System32"
if exist "%private%" goto existing
if "%MOTION_PRIVATE_NODE%"=="1" goto download
for %%N in (node.exe) do set "MF_NODE=%%~$PATH:N"
if not defined MF_NODE set "MF_NODE=%ProgramFiles%\nodejs\node.exe"
if not exist "%MF_NODE%" goto download
call :check
if not errorlevel 1 goto ready

:download
if /i "%PROCESSOR_ARCHITECTURE%"=="x86" if not defined PROCESSOR_ARCHITEW6432 goto manual
for %%F in (curl.exe certutil.exe findstr.exe tar.exe) do if not exist "%system%\%%F" goto manual
set "expected="
for /f "tokens=1,2" %%H in (scripts\node.sha256) do if "%%I"=="%stem%.zip" set "expected=%%H"
if not defined expected goto manual
set "stage=%tools%\node-setup-%RANDOM%-%RANDOM%"
mkdir "%stage%" || goto manual
echo Compatible x64 Node.js with npm missing. Installing a private copy in %private%.
"%system%\curl.exe" --disable --fail --location --proto "=https" --proto-redir "=https" --retry 2 --output "%stage%\node.zip" "https://nodejs.org/dist/%version%/%stem%.zip"
if errorlevel 1 goto network
"%system%\certutil.exe" -hashfile "%stage%\node.zip" SHA256 > "%stage%\hash.txt"
if errorlevel 1 goto checksum
"%system%\findstr.exe" /i /x /l /c:"%expected%" "%stage%\hash.txt" >nul
if errorlevel 1 goto checksum
"%system%\tar.exe" -xf "%stage%\node.zip" -C "%stage%"
if errorlevel 1 goto extract
if not exist "%stage%\%stem%\node.exe" goto extract
if exist "%private%" goto extract
move "%stage%\%stem%" "%private%" >nul || goto extract
rmdir /s /q "%stage%"

:existing
set "MF_NODE=%CD%\%private%\node.exe"
if not exist "%MF_NODE%" goto incomplete
call :check
if errorlevel 1 goto incomplete
:ready
for %%N in ("%MF_NODE%") do set "PATH=%%~dpN;%PATH%"
exit /b 0

:check
"%MF_NODE%" -e "const [a,b]=process.versions.node.split('.').map(Number); const npm=require('path').join(require('path').dirname(process.execPath),'node_modules/npm/bin/npm-cli.js'); process.exit(process.arch==='x64' && (a>=24 || (a===22 && b>=19)) && require('fs').existsSync(npm) ? 0 : 1)"
exit /b %errorlevel%

:network
echo Node download failed. Check access to nodejs.org and the Windows certificate chain. 1>&2
goto cleanup
:checksum
echo Cannot verify Node SHA-256. Installation stopped before extraction. 1>&2
goto cleanup
:extract
echo Cannot unpack Node. Check free space, permissions and concurrent setup. 1>&2
:cleanup
rmdir /s /q "%stage%"
:manual
echo Install Node.js 24 LTS x64 with npm from https://nodejs.org/ and reopen your assistant. 1>&2
exit /b 1
:incomplete
echo Private Node folder is incomplete or incompatible. Preserved %private%. See docs\setup.md. 1>&2
exit /b 1
