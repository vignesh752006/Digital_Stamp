# Run this in PowerShell AS ADMINISTRATOR (right-click PowerShell → Run as administrator)
# Opens ports 3001, 3002, 3003, 5000 so your phone on the same WiFi can access the apps

netsh advfirewall firewall add rule name="StampCard API"             dir=in action=allow protocol=TCP localport=5000
netsh advfirewall firewall add rule name="StampCard SuperAdmin"      dir=in action=allow protocol=TCP localport=3001
netsh advfirewall firewall add rule name="StampCard Business"        dir=in action=allow protocol=TCP localport=3002
netsh advfirewall firewall add rule name="StampCard Customer PWA"    dir=in action=allow protocol=TCP localport=3003

Write-Host "✅ Firewall rules added! Your phone can now reach the apps on the local network." -ForegroundColor Green
