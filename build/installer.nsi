Unicode true
!include "MUI2.nsh"
!define NAME "Line of Contact"
!define EXE "LineOfContact.exe"
!define UKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\LineOfContact"
!ifndef VER
  !define VER "33"
!endif
Name "${NAME}"
OutFile "dist\Line-of-Contact-Setup.exe"
; installs for the current Windows user only, so no admin password is needed
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\${NAME}"
InstallDirRegKey HKCU "${UKEY}" "InstallLocation"
SetCompressor /SOLID lzma
BrandingText "${NAME}"
VIProductVersion "1.0.${VER}.0"
VIAddVersionKey "ProductName" "${NAME}"
VIAddVersionKey "FileDescription" "${NAME} Setup"
VIAddVersionKey "FileVersion" "1.0.${VER}.0"
VIAddVersionKey "CompanyName" "JumpyGem"
VIAddVersionKey "LegalCopyright" ""

!define MUI_ICON "..\icon\icon.ico"
!define MUI_UNICON "..\icon\icon.ico"
!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "Play ${NAME} now"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_COMPONENTS
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Section "Game (required)" SecMain
  SectionIn RO
  ; close the game if it is open so its files can be replaced
  nsExec::Exec 'taskkill /F /IM "${EXE}"'
  Sleep 500
  SetOutPath "$INSTDIR"
  RMDir /r "$INSTDIR\resources"
  File /r "dist\Line of Contact-win32-x64\*.*"
  File "..\icon\icon.ico"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortCut "$SMPROGRAMS\${NAME}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\icon.ico" 0
  WriteRegStr HKCU "${UKEY}" "DisplayName" "${NAME}"
  WriteRegStr HKCU "${UKEY}" "DisplayIcon" "$INSTDIR\icon.ico"
  WriteRegStr HKCU "${UKEY}" "DisplayVersion" "${VER}"
  WriteRegStr HKCU "${UKEY}" "Publisher" "JumpyGem"
  WriteRegStr HKCU "${UKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "${UKEY}" "URLInfoAbout" "https://github.com/JumpyGem/line-of-contact"
  WriteRegDWORD HKCU "${UKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UKEY}" "NoRepair" 1
  WriteRegDWORD HKCU "${UKEY}" "EstimatedSize" 270000
SectionEnd

Section "Desktop shortcut" SecDesk
  CreateShortCut "$DESKTOP\${NAME}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\icon.ico" 0
SectionEnd

LangString DESC_Main ${LANG_ENGLISH} "The game and its launcher, with a Start menu entry."
LangString DESC_Desk ${LANG_ENGLISH} "A ${NAME} icon on your desktop."
!insertmacro MUI_FUNCTION_DESCRIPTION_BEGIN
  !insertmacro MUI_DESCRIPTION_TEXT ${SecMain} $(DESC_Main)
  !insertmacro MUI_DESCRIPTION_TEXT ${SecDesk} $(DESC_Desk)
!insertmacro MUI_FUNCTION_DESCRIPTION_END

Section "Uninstall"
  nsExec::Exec 'taskkill /F /IM "${EXE}"'
  Sleep 500
  Delete "$SMPROGRAMS\${NAME}.lnk"
  Delete "$DESKTOP\${NAME}.lnk"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${UKEY}"
  ; friends, loadouts and settings (in AppData\Roaming\line-of-contact) are kept in case you reinstall
SectionEnd
