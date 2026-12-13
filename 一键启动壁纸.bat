@echo off
rem Launch wallpaper in a dedicated Edge instance with file access allowed
set "p=%~dp0index.html"
set "p=%p:\=/%"
start "" "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --allow-file-access-from-files --user-data-dir="%~dp0.edge-profile" --no-first-run --no-default-browser-check --autoplay-policy=no-user-gesture-required --new-window "file:///%p%"