param([switch]$Base,[switch]$NoStart)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$Architecture = [Runtime.InteropServices.RuntimeInformation]::OSArchitecture.ToString().ToLowerInvariant()
if ($Architecture -eq 'arm64') { $Architecture = 'x64' }
$Version = 'v24.24.0'
$Stem = "node-$Version-win-$Architecture"
$Tools = Join-Path (Get-Location) '.motion\tools.nosync'
$NodeDirectory = Join-Path $Tools $Stem
$env:PATH = "$NodeDirectory;$env:PATH"
$Ready = (Get-Command node.exe -ErrorAction SilentlyContinue) -and (Get-Command npm.cmd -ErrorAction SilentlyContinue)
if ($Ready) { $Ready = ([version](& node.exe -p 'process.versions.node') -ge [version]'22.19.0') }
if ($Ready) { $Ready = ((& node.exe -p 'process.arch') -eq $Architecture) }
if (-not $Ready) {
  New-Item -Force -ItemType Directory -Path $Tools | Out-Null
  $Name = "$Stem.zip"
  $Zip = Join-Path $Tools $Name
  $Expected = (Select-String -Path scripts\node.sha256 -SimpleMatch "  $Name").Line.Split(' ')[0]
  Invoke-WebRequest -UseBasicParsing "https://nodejs.org/dist/$Version/$Name" -OutFile $Zip
  if ((Get-FileHash $Zip -Algorithm SHA256).Hash -ne $Expected) { throw 'Node checksum mismatch' }
  Expand-Archive -LiteralPath $Zip -DestinationPath $Tools
  Remove-Item -LiteralPath $Zip
}
& npm.cmd ci --no-fund --no-audit
if ($LASTEXITCODE -ne 0) { throw 'npm ci failed' }
Write-Host 'Full setup includes Blender and separately licensed Remotion. See https://www.remotion.dev/license'
if ($Base) { & npm.cmd run setup } else { & npm.cmd run setup -- --full }
if ($LASTEXITCODE -ne 0) { throw 'Setup failed' }
& npm.cmd test
if ($LASTEXITCODE -ne 0) { throw 'Test failed' }
if (-not $NoStart) { & npm.cmd start }
