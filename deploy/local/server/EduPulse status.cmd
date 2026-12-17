@echo off
rem Is EduPulse running, and what address do students use?
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\status.ps1" 
