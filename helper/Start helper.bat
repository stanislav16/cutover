@echo off
title Cutover search helper
cd /d "%~dp0"
echo.
echo   Cutover search helper
echo.
echo   Leave this window open while you use Cutover. Close it to stop the helper.
echo   It runs only on this computer. Nothing is sent to the internet.
echo.
engine\llama-server.exe -m model\model.gguf --host 127.0.0.1 --port 8017 -c 12288 -np 2 -t 6 -b 512 -ub 256 --cache-ram 0 --no-repack --no-ui --no-slots --cors-origins null --offline -lv 1
echo.
echo   The helper has stopped. If you did not close it yourself, take a photo of this window.
pause
