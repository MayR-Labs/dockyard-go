# Dockyard for Windows, for everybody.
#
# Open PowerShell or the Command Prompt (press the Windows key, type cmd, press Enter),
# paste this and press Enter. The line is the same for both:
#
#   powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://raw.githubusercontent.com/MayR-Labs/dockyard-go/main/install.ps1 | iex"
#
# It gets Scoop and Git if they aren't there, installs Dockyard with them, and opens it.
# Everything goes into your own user folder, and no administrator is needed.
# Run it again at any time to get the newest version.
#
# Only plain letters in this file: older versions of PowerShell misread the others.

function Install-Dockyard {
    $ErrorActionPreference = 'Stop'
    $bucket = 'https://github.com/MayR-Labs/scoop-bucket'

    function Say($text) { Write-Host "-> $text" -ForegroundColor Cyan }
    function Good($text) { Write-Host "OK $text" -ForegroundColor Green }
    function Has($name) { $null -ne (Get-Command $name -ErrorAction SilentlyContinue) }
    # Scoop speaks through its exit code, and writes harmless things where errors go
    function Run-Scoop {
        $ErrorActionPreference = 'Continue'
        $global:LASTEXITCODE = 0
        & scoop @args | Out-Host
        return $LASTEXITCODE -eq 0
    }

    Write-Host ''
    Write-Host 'Setting up Dockyard' -ForegroundColor White
    Write-Host 'This takes a few minutes. You can keep using your computer.'
    Write-Host ''

    if ($env:OS -ne 'Windows_NT') { throw 'This is for Windows. On macOS and Linux use install.sh.' }
    if ($PSVersionTable.PSVersion.Major -lt 5) { throw 'This PowerShell is too old. Windows 10 and newer have a newer one.' }

    # Scoop is for one person, so it doesn't want an administrator
    $me = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
    $admin = $me.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
    if ($admin -and -not $env:DOCKYARD_AS_ADMIN) {
        throw 'This window runs as administrator. Close it, open a new one the usual way (not "Run as administrator"), and paste the line again.'
    }

    # Only for this window. The setting of the computer stays as it is
    try { Set-ExecutionPolicy Bypass -Scope Process -Force } catch { }
    if ((Get-ExecutionPolicy) -in 'Restricted', 'AllSigned') {
        throw 'This computer does not allow scripts, probably because a company or a school looks after it. Ask them to allow Scoop.'
    }
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

    # ---------- Scoop, which installs programs ----------
    $home_ = if ($env:SCOOP) { $env:SCOOP } else { Join-Path $env:USERPROFILE 'scoop' }
    $shims = Join-Path $home_ 'shims'
    if (-not (Has 'scoop') -and (Test-Path (Join-Path $shims 'scoop.ps1'))) { $env:PATH = "$shims;$env:PATH" }
    if (Has 'scoop') { Good 'Scoop is here' }
    else {
        Say 'Getting Scoop, which installs programs'
        $file = Join-Path ([IO.Path]::GetTempPath()) "scoop-$([Guid]::NewGuid()).ps1"
        try {
            Invoke-WebRequest 'https://get.scoop.sh' -OutFile $file -UseBasicParsing
            # In a PowerShell of its own, so that it can't close this window
            $more = @(); if ($admin) { $more += '-RunAsAdmin' }
            & (Get-Process -Id $PID).Path -NoProfile -ExecutionPolicy Bypass -File $file @more | Out-Host
        } finally { Remove-Item $file -ErrorAction SilentlyContinue }
        $env:PATH = "$shims;$env:PATH"
        if (-not (Has 'scoop')) { throw 'Scoop could not be installed. What it says above tells why.' }
        Good 'Scoop is ready'
    }

    # ---------- Git, with which Scoop keeps its lists up to date ----------
    if (Has 'git') { Good 'Git is here' }
    else {
        Say 'Getting Git, which Scoop needs'
        $null = Run-Scoop install git
        if (-not (Has 'git')) { throw 'Git could not be installed. What Scoop says above tells why.' }
        Good 'Git is ready'
    }

    # ---------- Dockyard ----------
    if (-not (Test-Path (Join-Path $home_ 'buckets\mayr-labs'))) {
        Say 'Adding the list that Dockyard is in'
        if (-not (Run-Scoop bucket add mayr-labs $bucket)) { throw 'The list could not be added. Are you online?' }
    }
    if (Test-Path (Join-Path $home_ 'apps\dockyard\current')) {
        Say 'Looking for a newer Dockyard'
        $null = Run-Scoop update
        if (-not (Run-Scoop update dockyard)) { throw 'Dockyard could not be updated. What Scoop says above tells why.' }
    } else {
        Say 'Getting Dockyard'
        if (-not (Run-Scoop install mayr-labs/dockyard)) { throw 'Dockyard could not be installed. What Scoop says above tells why.' }
    }
    if (-not (Has 'dockyard')) { throw 'Dockyard was installed, but it is not found. Open a new window like this one and type: dockyard' }

    # It makes the app, puts it into the Start menu, and opens it
    $ErrorActionPreference = 'Continue'
    if ($env:DOCKYARD_NO_OPEN) { & dockyard --no-open } else { & dockyard }
    if ($LASTEXITCODE -ne 0) { throw 'Dockyard could not be set up. What it says above tells why.' }

    Write-Host ''
    Good 'All done. From now on, open Dockyard from the Start menu.'
    Write-Host '   For a newer version, paste the same line again.'
    Write-Host '   The command "dockyard" works in windows that you open from now on.'
}

# No "exit" anywhere: it would close the window, and nobody could read what went wrong
try { Install-Dockyard }
catch {
    Write-Host ''
    Write-Host "It didn't work: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host 'Help: https://github.com/MayR-Labs/dockyard-go/issues'
    if ($env:CI) { throw }
}
