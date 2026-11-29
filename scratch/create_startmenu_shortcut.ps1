$WshShell = New-Object -ComObject WScript.Shell
$StartMenuPath = [Environment]::GetFolderPath('Programs')
$ShortcutPath = Join-Path $StartMenuPath "Google Chrome (Antigravity).lnk"
$Shortcut = $WshShell.CreateShortcut($ShortcutPath)
$Shortcut.TargetPath = "C:\Program Files\Google\Chrome\Application\chrome.exe"
$Shortcut.Arguments = "--remote-debugging-port=9222"
$Shortcut.IconLocation = "C:\Program Files\Google\Chrome\Application\chrome.exe,0"
$Shortcut.Description = "Google Chrome with Antigravity Remote Debugging"
$Shortcut.WorkingDirectory = "C:\Program Files\Google\Chrome\Application"
$Shortcut.Save()

Write-Output "Created Start Menu shortcut: $ShortcutPath"
