param(
  [switch]$Base,
  [switch]$NoStart,
  [ValidateSet('codex','claude')][string]$Agent
)
$ErrorActionPreference = 'Stop'
$Options = @()
if ($Agent) {
  if ($Base -or $NoStart) { throw 'Use -Agent codex or -Agent claude without Studio options.' }
  $Options = @('-Agent', $Agent)
}
if ($Base) { $Options += '-Base' }
if ($NoStart) { $Options += '-NoStart' }
& (Join-Path $PSScriptRoot '..\Install.cmd') @Options
exit $LASTEXITCODE
