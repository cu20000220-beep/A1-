@echo off
setlocal
rem Optional A1_LOCAL_PYTHON is the full path to the dedicated venv python.exe.
rem This launcher never installs packages or changes PowerShell policy.
if defined A1_LOCAL_PYTHON (
  "%A1_LOCAL_PYTHON%" -B "%~dp0local_tryon.py" %*
) else (
  py -3 -B "%~dp0local_tryon.py" %*
)
exit /b %errorlevel%
