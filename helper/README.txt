Cutover search helper

A small AI model that helps the search in Cutover understand everyday words.
It picks from what is in Cutover. It does not write commands.

1. Unpack this folder anywhere. Nothing is installed and no admin rights are needed.
2. Windows: open "Start helper.bat". Mac: open "Start helper.command".
   Leave the window open while you work. Close it to stop the helper.
3. In Cutover, open Settings and switch on "Use the search helper".
   If the browser asks whether the page may reach apps on this device, allow it.

It needs about 2 GB of free memory. The first start takes a minute or more.
It listens only on this computer (127.0.0.1, port 8017) and refuses other web pages.
If Windows says that MSVCP140.dll or VCRUNTIME140.dll is missing, ask IT for the Microsoft Visual C++ runtime.
If Windows or your company blocks the program, ask IT. Do not work around it.

What is inside
engine  llama.cpp b13793, MIT licence, https://github.com/ggml-org/llama.cpp
model   Qwen3.5-2B, Q4_K_M, Apache 2.0 licence, https://huggingface.co/unsloth/Qwen3.5-2B-GGUF
