@echo off
rem Removes the service, tasks and shortcuts; keeps data and backups.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\uninstall.ps1" 
