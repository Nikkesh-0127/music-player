# Creates a Windows Desktop shortcut for ZENOVA (native-looking Edge/Chrome --app launcher)
$AppDir = Split-Path -Parent $PSScriptRoot
$Launcher = Join-Path $AppDir "launch-zenova.bat"
$Desktop = [Environment]::GetFolderPath("Desktop")
$ShortcutPath = Join-Path $Desktop "ZENOVA Music Player.lnk"

$Wsh = New-Object -ComObject WScript.Shell
$Sc = $Wsh.CreateShortcut($ShortcutPath)
$Sc.TargetPath = $Launcher
$Sc.WorkingDirectory = $AppDir
$Sc.Description = "ZENOVA Next-Generation Music Player"
$Sc.Save()

Write-Host "Created desktop shortcut: $ShortcutPath"
