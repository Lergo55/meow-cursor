Set WshShell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
projectDir = fso.GetParentFolderName(WScript.ScriptFullName)
electronExe = projectDir & "\node_modules\electron\dist\electron.exe"

If fso.FileExists(electronExe) Then
  WshShell.CurrentDirectory = projectDir
  WshShell.Run """" & electronExe & """ .", 0, False
Else
  MsgBox "Electron binary not found. Please run start.bat once to verify installation.", 48, "MeowCursor"
End If
