; Ao desinstalar, apaga também o professor (2,6 GB) e os ajustes. Em uma atualização, mantém.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    RMDir /r "$LOCALAPPDATA\Papadito"
  ${endIf}
!macroend
