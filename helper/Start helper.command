#!/bin/sh
cd "$(dirname "$0")" || exit 1
printf '\n  Cutover search helper\n\n  Leave this window open while you use Cutover. Close it to stop the helper.\n  It runs only on this computer. Nothing is sent to the internet.\n\n'
exec engine/llama-server -m model/model.gguf --host 127.0.0.1 --port 8017 -c 12288 -np 2 -b 512 -ub 256 --cache-ram 0 --no-ui --no-slots --cors-origins null --offline -lv 1
