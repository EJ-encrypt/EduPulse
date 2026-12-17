@echo off
rem Extra backup on demand (daily backups are automatic).
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\backup.ps1" 
