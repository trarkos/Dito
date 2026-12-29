#!/usr/bin/env bash
# Abre o app em um celular virtual, com o modelo de verdade, e faz uma aula.
# Uso: tests/emulator.sh app.apk modelo.gguf pasta-de-saida
set -euo pipefail
apk=$1 model=$2 out=$3
app=io.github.trarkos.dito.teste
mkdir -p "$out"

finish() {
  adb exec-out screencap -p > "$out/ultima.png" || true
  adb logcat -d -b main,crash | grep -E 'AndroidRuntime|DEBUG|chromium|libc  ' | tail -80 > "$out/logcat.txt" || true
}
trap finish EXIT

screen() { adb shell uiautomator dump /sdcard/tela.xml > /dev/null 2>&1 && adb shell cat /sdcard/tela.xml || true; }
wait_for() { # texto, segundos
  for _ in $(seq "$(($2 / 3))"); do
    if screen | grep -qF "$1"; then return 0; fi
    sleep 3
  done
  echo "Não apareceu: $1"
  return 1
}
tap() {
  local box
  box=$(screen | tr '>' '\n' | grep -F "\"$1\"" | grep -oE 'bounds="[^"]+"' | head -1 | grep -oE '[0-9]+' | tr '\n' ' ')
  read -r x1 y1 x2 y2 <<< "$box"
  adb shell input tap $(((x1 + x2) / 2)) $(((y1 + y2) / 2))
}

adb install -r "$apk"
adb shell am start -W -n "$app/io.github.trarkos.dito.MainActivity"
wait_for 'Falta baixar o professor' 60
adb exec-out screencap -p > "$out/1-abrir.png"

adb push "$model" "/sdcard/Android/data/$app/files/professor.gguf" > /dev/null
adb shell am force-stop "$app"
adb shell "am start -W -a android.intent.action.PROCESS_TEXT -t text/plain -e android.intent.extra.PROCESS_TEXT 'Hello, how are you?' -n $app/io.github.trarkos.dito.MainActivity"
wait_for 'Hello, how are you?' 60
adb exec-out screencap -p > "$out/2-texto.png"
tap 'O que está sendo falado?'
wait_for 'Vamos por partes' 400
adb exec-out screencap -p > "$out/3-aula.png"
echo 'App: abriu, recebeu o texto e fez uma aula com o modelo.'
