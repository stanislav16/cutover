#!/bin/sh
# Builds dist/helper-windows.zip and dist/helper-mac: the engine, the model and a start file. About 1.3 GB each.
# Downloads what is missing into $HP_CACHE (1.3 GB) and checks it against the checksums below.
set -e
cd "$(dirname "$0")/.."
C=${HP_CACHE:-$HOME/Library/Caches/cutover-helper}; V=b13793; L=https://github.com/ggml-org/llama.cpp/releases/download/$V; mkdir -p "$C" dist
get() { [ -f "$C/$1" ] || curl -L --fail -o "$C/$1" "$2"; [ "$(shasum -a 256 "$C/$1" | cut -d' ' -f1)" = "$3" ] || { echo "Wrong checksum: $C/$1"; exit 1; }; }
get model.gguf https://huggingface.co/unsloth/Qwen3.5-2B-GGUF/resolve/main/Qwen3.5-2B-Q4_K_M.gguf aaf42c8b7c3cab2bf3d69c355048d4a0ee9973d48f16c731c0520ee914699223
get win.zip $L/llama-$V-bin-win-cpu-x64.zip e99a7a8c4a5e202fc4e6f50c5aee971fbec8d798e76e8627b721b955b195ed08
get mac.tgz $L/llama-$V-bin-macos-arm64.tar.gz 626cdbf592652394573cd67b3d4ce501b513294fe6931e32970fb4c0430835aa
[ -f "$C/model-licence.txt" ] || curl -L --fail -o "$C/model-licence.txt" https://huggingface.co/Qwen/Qwen3.5-2B/resolve/main/LICENSE
T=$(mktemp -d); mkdir -p "$T/mac"; tar -xzf "$C/mac.tgz" -C "$T/mac"; M="$T/mac/llama-$V"
make() { mkdir -p "$1/engine" "$1/model"; ln "$C/model.gguf" "$1/model/model.gguf" 2>/dev/null || cp "$C/model.gguf" "$1/model/model.gguf"; cp "$C/model-licence.txt" "$1/model/LICENSE.txt"; cp "$M/LICENSE" "$1/engine/LICENSE.txt"; cp helper/README.txt "$1/"; }
W="$T/Cutover search helper"; make "$W"; cp "helper/Start helper.bat" "$W/"
unzip -q -j "$C/win.zip" llama-server.exe 'llama-server-impl.dll' 'llama-common.dll' llama.dll mtmd.dll 'ggml*.dll' libomp.dll LICENSE-LLVM-OpenMP -d "$W/engine"
rm -f dist/helper-windows.zip; (cd "$T" && zip -q -r -1 -X helper.zip "Cutover search helper"); mv "$T/helper.zip" dist/helper-windows.zip
[ ! -e dist/helper-mac ] || { echo "dist/helper-mac is there already, so it was left as it is"; exit 0; }
make dist/helper-mac; cp "helper/Start helper.command" dist/helper-mac/; chmod +x "dist/helper-mac/Start helper.command"
cp -R "$M/llama-server" "$M"/libggml*.dylib "$M"/libllama.*dylib "$M"/libllama-common*.dylib "$M"/libllama-server-impl.dylib "$M"/libmtmd*.dylib dist/helper-mac/engine/
ls -lh dist/helper-windows.zip; du -sh dist/helper-mac
