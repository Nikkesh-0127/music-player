@echo off
title ZENOVA Music Player
cd /d "%~dp0"
set PORT=8420
set URL=http://127.0.0.1:%PORT%/

echo.
echo   ==========================================
echo     ZENOVA - Next-Gen Music Experience
echo   ==========================================
echo.

where python >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo [INFO] Python not found. Opening index.html directly in your browser.
    start "" "%~dp0index.html"
    exit /b 0
)

start /B "" python "%~dp0server.py"
timeout /t 1 /nobreak >nul

:: Prefer Microsoft Edge or Chrome in native-looking lightweight --app mode
set EDGE="%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
set EDGE64="%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
set CHROME="%ProgramFiles%\Google\Chrome\Application\chrome.exe"

if exist %EDGE% (
    start "" %EDGE% --app=%URL% --window-size=1280,800
    exit /b 0
)
if exist %EDGE64% (
    start "" %EDGE64% --app=%URL% --window-size=1280,800
    exit /b 0
)
if exist %CHROME% (
    start "" %CHROME% --app=%URL% --window-size=1280,800
    exit /b 0
)

start "" %URL%
exit /b 0
