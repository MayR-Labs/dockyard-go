# Installs Dockyard with its installer, uses it, and uninstalls it. For CI: it
# deletes the Dockyard of whoever runs it, with its data.
param([Parameter(Mandatory)][string]$Setup)
$ErrorActionPreference = 'Stop'
if (-not $env:CI) { throw 'This deletes the Dockyard of this computer. It is only for CI.' }

$programs = Join-Path $env:LOCALAPPDATA 'Programs'
$app = Join-Path $programs 'Dockyard\Dockyard.exe'
$folder = Join-Path $programs 'Dockyard command'
$command = Join-Path $folder 'dockyard.exe'
$entry = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*'
$link = Join-Path ([Environment]::GetFolderPath('Programs')) 'Dockyard.lnk'

function Check($what, $ok) { if ($ok) { "ok    $what" } else { throw "FAIL  $what" } }
function Run($file, $with) { (Start-Process $file -ArgumentList $with -Wait -PassThru).ExitCode }
function Listed { Get-ItemProperty $entry | Where-Object DisplayName -eq 'Dockyard' }
function OnPath { @(([Environment]::GetEnvironmentVariable('Path', 'User') -split ';') -eq $folder).Count }
# The uninstaller goes on from a copy of itself, so its end isn't the end
function Uninstall { Start-Process (Join-Path $folder 'Uninstall Dockyard.exe') '/S' -Wait; foreach ($i in 1..60) { if (-not (Test-Path $folder)) { return }; Start-Sleep 1 } }

$before = [Environment]::GetEnvironmentVariable('Path', 'User')
foreach ($time in 'first', 'second') {
  Check "the $time time it installs" ((Run $Setup '/S') -eq 0)
  Check 'the app is there' (Test-Path $app)
  Check 'it is in the Start menu' (Test-Path $link)
  Check 'the command is found in a terminal, once' ((OnPath) -eq 1)
  Check 'it is in the list of installed apps, with its uninstaller' ((Listed).UninstallString -eq "`"$folder\Uninstall Dockyard.exe`"")
  Check 'nothing is left behind' (-not (Test-Path (Join-Path $programs '.dockyard-setup*')))
}
& $command doctor
Check 'the command finds the app' ($LASTEXITCODE -eq 0)

$open = Start-Process $app -PassThru
Start-Sleep 8
Check 'it opens and stays open' (-not $open.HasExited)
Check 'while it is open it is not replaced' ((Run $Setup '/S') -eq 1)
Check 'and it is still whole' (Test-Path $app)
Get-Process Dockyard -ErrorAction SilentlyContinue | Where-Object Path -eq $app | Stop-Process -Force
Start-Sleep 3

Uninstall
Check 'the app is gone' (-not (Test-Path (Split-Path $app)))
Check 'the command is gone' (-not (Test-Path $folder))
Check 'the Start menu is as before' (-not (Test-Path $link))
Check 'the list of installed apps too' (-not (Listed))
Check 'and the way to the command' ((OnPath) -eq 0)
Check 'every other folder is still on the path' (([Environment]::GetEnvironmentVariable('Path', 'User')).TrimEnd(';') -eq "$before".TrimEnd(';'))
Check 'the apps and logins are kept' (Test-Path (Join-Path $env:APPDATA 'MayR Labs\Dockyard'))
'All good'
