@echo off
rem Huit temps : lance le moteur sur ce PC, puis ouvre l'appli dans le navigateur.
chcp 65001 >nul
cd /d "%~dp0.."

rem Tes reglages a toi (chemin de Python, de Git Bash...) vont dans moteur\reglages-locaux.bat.
rem Ce fichier n'est pas publie. Exemple de contenu :
rem     set "HUIT_TEMPS_PYTHON=C:\chemin\vers\python.exe"
rem     set "CLAUDE_CODE_GIT_BASH_PATH=C:\Program Files\Git\bin\bash.exe"
if exist "%~dp0reglages-locaux.bat" call "%~dp0reglages-locaux.bat"
if not defined HUIT_TEMPS_PYTHON set "HUIT_TEMPS_PYTHON=python"

start "" "http://127.0.0.1:8787/"
"%HUIT_TEMPS_PYTHON%" moteur\serveur.py
pause
