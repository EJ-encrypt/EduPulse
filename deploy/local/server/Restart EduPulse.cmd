@echo off
rem Use if the site stops responding.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\restart.ps1" 
