@echo off
rem Replace all data with a backup.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\restore.ps1" 
