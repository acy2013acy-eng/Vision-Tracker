@echo off
setlocal
cd /d "%~dp0"
if not exist "node_modules\@mediapipe\tasks-vision\vision_bundle.mjs" (echo Run Setup.cmd first. & exit /b 1)
if not exist "models\face_landmarker.task" (echo Run Setup.cmd first. & exit /b 1)
node server.mjs
