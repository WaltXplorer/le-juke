; Installeur de Le Juke pour Windows, sans droits d'administrateur.
Unicode true
SetCompressor /SOLID lzma
Name "Le Juke"
OutFile "${SORTIE}"
InstallDir "$LOCALAPPDATA\Programs\Le Juke"
RequestExecutionLevel user
Icon "icone.ico"
UninstallIcon "icone.ico"
VIProductVersion "${VERSION}.0.0"
VIAddVersionKey /LANG=1036 "ProductName" "Le Juke"
VIAddVersionKey /LANG=1036 "FileDescription" "Le Juke, admin de soirée"
VIAddVersionKey /LANG=1036 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=1036 "LegalCopyright" "waltxplorer"
!include "MUI2.nsh"
!define MUI_ICON "icone.ico"
!define MUI_UNICON "icone.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\Le Juke.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Ouvrir Le Juke"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "French"
!define CLE "Software\Microsoft\Windows\CurrentVersion\Uninstall\LeJuke"
Section
  nsExec::Exec 'taskkill /IM "Le Juke.exe" /F'
  Sleep 600
  SetOutPath "$INSTDIR"
  File "/oname=Le Juke.exe" "${EXE}"
  File "icone.ico"
  WriteUninstaller "$INSTDIR\Désinstaller.exe"
  CreateShortcut "$SMPROGRAMS\Le Juke.lnk" "$INSTDIR\Le Juke.exe" "" "$INSTDIR\icone.ico"
  CreateShortcut "$DESKTOP\Le Juke.lnk" "$INSTDIR\Le Juke.exe" "" "$INSTDIR\icone.ico"
  WriteRegStr HKCU "${CLE}" "DisplayName" "Le Juke"
  WriteRegStr HKCU "${CLE}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${CLE}" "Publisher" "waltxplorer"
  WriteRegStr HKCU "${CLE}" "DisplayIcon" "$INSTDIR\icone.ico"
  WriteRegStr HKCU "${CLE}" "UninstallString" '"$INSTDIR\Désinstaller.exe"'
SectionEnd
Section "Uninstall"
  nsExec::Exec 'taskkill /IM "Le Juke.exe" /F'
  Sleep 600
  Delete "$INSTDIR\Le Juke.exe"
  Delete "$INSTDIR\icone.ico"
  Delete "$INSTDIR\Désinstaller.exe"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\Le Juke.lnk"
  Delete "$DESKTOP\Le Juke.lnk"
  RMDir /r "$LOCALAPPDATA\Le Juke\Fenetre"
  DeleteRegKey HKCU "${CLE}"
  ; Les soirées enregistrées restent dans %APPDATA%\Le Juke.
SectionEnd
