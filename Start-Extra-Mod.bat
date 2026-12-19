@echo off
setlocal EnableExtensions DisableDelayedExpansion
title Extra Mod 0.2.0
set "folder=Extra-Mod-0.1.0-win-x64"
if exist "%~dp0release\current.txt" set /p "folder="<"%~dp0release\current.txt"
pushd "%~dp0release\%folder%" || goto missing
if not exist "Extra Mod.exe" goto missing
if not exist "resources\app.asar" goto missing
if exist "resources\app.asar.sidebar" (
  powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; $p=Join-Path $PWD 'resources\app.asar'; $n=$p+'.sidebar'; if ([BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash([IO.File]::ReadAllBytes($n))).Replace('-','') -ne 'f43be2cdbb76b7a8613fa838525dbf59929a9dddcad02a0801ac567d24156ac4') {throw 'Checksum mismatch'}; [IO.File]::Replace($n,$p,($p+'.before-sidebar'))"
  if errorlevel 1 (
    echo Close Extra Mod in the system tray and try again.
    popd
    pause
    exit /b 1
  )
)
start "" /wait "Extra Mod.exe"
set "result=%errorlevel%"
popd
if "%result%"=="0" exit /b 0
echo Extra Mod exited with code %result%.
pause
exit /b %result%

:missing
echo Could not find the application. Run Build-Extra-Mod.bat first.
pause
exit /b 1
