; The installer for Windows. It is for one person and needs no administrator, no
; internet and no terminal. build.sh makes what is in it, and runs this.
;
; The app goes where `dockyard` puts it, so both ways lead to the same Dockyard. The
; work is done by dockyard.exe (cmd/setup.go): this file is the window around it.

Unicode true
ManifestDPIAware true
ManifestSupportedOS all
RequestExecutionLevel user
SetCompressor /SOLID lzma

!include MUI2.nsh
!include LogicLib.nsh
!include WinVer.nsh
!include x64.nsh
!include nsDialogs.nsh

!define APPS_DIR "$LOCALAPPDATA\Programs"
!define STAGE_DIR "${APPS_DIR}\.dockyard-setup"

Name "Dockyard"
BrandingText "Dockyard ${VERSION}"
OutFile "${OUT}"
InstallDir "${APPS_DIR}\Dockyard command"
ShowInstDetails nevershow
ShowUninstDetails nevershow

!define MUI_ICON "../internal/desktop/icon.ico"
!define MUI_UNICON "../internal/desktop/icon.ico"
!define MUI_WELCOMEPAGE_TITLE "Install Dockyard"
!define MUI_WELCOMEPAGE_TEXT "All your web apps in one window, each with its own login.$\r$\n$\r$\nIf Dockyard is here already, it is brought up to date. Your apps, logins and settings are kept.$\r$\n$\r$\nIf Dockyard is open, quit it first."
!define MUI_FINISHPAGE_TITLE "Dockyard is ready"
!define MUI_FINISHPAGE_TEXT "You find it in the Start menu. It tells you when there is a newer version."
!define MUI_FINISHPAGE_RUN "${APPS_DIR}\Dockyard\Dockyard.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Open Dockyard"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
UninstPage custom un.ask un.asked
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

VIProductVersion "${NUMBER}.0"
VIAddVersionKey ProductName "Dockyard"
VIAddVersionKey ProductVersion "${VERSION}"
VIAddVersionKey FileVersion "${NUMBER}"
VIAddVersionKey FileDescription "Installs Dockyard"
VIAddVersionKey CompanyName "MLabs Technologies Ltd"
VIAddVersionKey LegalCopyright "MIT licence"

Var Box
Var Data

Function .onInit
  ${IfNot} ${AtLeastWin10}
  ${OrIfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "Dockyard needs Windows 10 or newer, 64-bit." /SD IDOK
    SetErrorLevel 2
    Quit
  ${EndIf}
FunctionEnd

Section
  DetailPrint "Unpacking Dockyard"
  ; What an installer left that was stopped in the middle
  RMDir /r "${STAGE_DIR}"
  SetOutPath "${STAGE_DIR}\Dockyard"
  File /r "${FROM}/app/*"
  SetOutPath "$INSTDIR"
  File "${FROM}/dockyard.exe"
  WriteUninstaller "$INSTDIR\Uninstall Dockyard.exe"

  again:
  DetailPrint "Putting it in its place"
  nsExec::ExecToStack '"$INSTDIR\dockyard.exe" settle "${STAGE_DIR}\Dockyard"'
  Pop $0
  Pop $1
  ${If} $0 != 0
    MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "$1" /SD IDCANCEL IDRETRY again
    RMDir /r "${STAGE_DIR}"
    SetErrorLevel 1
    Abort "Dockyard was not installed."
  ${EndIf}
  RMDir /r "${STAGE_DIR}"
SectionEnd

; The question of the uninstaller. It deletes logins only when somebody says so
Function un.ask
  !insertmacro MUI_HEADER_TEXT "Uninstall Dockyard" "Take Dockyard off this computer."
  nsDialogs::Create 1018
  Pop $0
  ${NSD_CreateLabel} 0 0 100% 36u "Dockyard is deleted from this computer. Your apps, logins and settings stay, so they are there if you install it again. If Dockyard is open, quit it first."
  Pop $0
  ${NSD_CreateCheckbox} 0 48u 100% 12u "&Delete my apps, logins and settings too"
  Pop $Box
  ${NSD_CreateLabel} 12u 62u 95% 24u "You are signed out of everything in Dockyard, and this can't be undone. The accounts themselves are not touched."
  Pop $0
  nsDialogs::Show
FunctionEnd

Function un.asked
  ${NSD_GetState} $Box $0
  ${If} $0 == ${BST_CHECKED}
    StrCpy $Data " --data"
  ${EndIf}
FunctionEnd

Section Uninstall
  again:
  nsExec::ExecToStack '"$INSTDIR\dockyard.exe" unsettle$Data'
  Pop $0
  Pop $1
  ${If} $0 != 0
    MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "$1" /SD IDCANCEL IDRETRY again
    SetErrorLevel 1
    Abort "Dockyard was not uninstalled."
  ${EndIf}
  Delete "$INSTDIR\dockyard.exe"
  Delete "$INSTDIR\Uninstall Dockyard.exe"
  SetOutPath "$TEMP" ; a folder that is in use can't be deleted
  RMDir "$INSTDIR"
SectionEnd
