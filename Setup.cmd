@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>nul || (echo Install supported Node.js LTS first. & exit /b 1)
where npm.cmd >nul 2>nul || (echo npm not found. & exit /b 1)
call npm.cmd ci --ignore-scripts --no-audit --no-fund || exit /b 1
if not exist models mkdir models
if not exist "models\face_landmarker.task" (
  curl.exe --fail --location --proto "=https" --tlsv1.2 -o "models\face_landmarker.task.download" "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task" || exit /b 1
  move /Y "models\face_landmarker.task.download" "models\face_landmarker.task" >nul || exit /b 1
)
echo Ready. Run Start.cmd
