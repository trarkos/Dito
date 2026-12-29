#!/usr/bin/env bash
# Abre o app em um celular virtual, com o modelo de verdade, e faz aulas com texto
# escolhido em outro app e com a leitura da tela. Confere também a notificação.
# Uso: tests/emulator.sh completo.apk modelo.gguf pasta-de-saida simples.apk
set -euo pipefail
apk=$1 model=$2 out=$3 simple=$4
app=io.github.trarkos.dito.teste
code=io.github.trarkos.dito
mkdir -p "$out"

finish() {
  adb exec-out screencap -p > "$out/ultima.png" || true
  adb logcat -d -b main,crash,system | grep -E 'E AndroidRuntime|DEBUG   |chromium|dito' | grep -v StrictMode | tail -400 > "$out/logcat.txt" || true
}
trap finish EXIT

shot() { adb exec-out screencap -p > "$out/$1.png"; }
screen() { adb shell uiautomator dump /sdcard/tela.xml > /dev/null 2>&1 && adb shell cat /sdcard/tela.xml || true; }
wait_for() { # expressão, segundos
  local end=$((SECONDS + $2))
  while [ "$SECONDS" -lt "$end" ]; do
    if screen | grep -qE "$1"; then return 0; fi
    sleep 1
  done
  echo "Não apareceu: $1"
  return 1
}
# Toca no último item da tela que contém o pedido.
tap() {
  local box x1 y1 x2 y2
  box=$(screen | tr '>' '\n' | grep -F "$1" | grep -oE 'bounds="[^"]+"' | tail -1 | grep -oE '[0-9]+' | tr '\n' ' ' || true)
  read -r x1 y1 x2 y2 <<< "$box" || true
  if [ -z "$box" ] || [ $((y2 - y1)) -lt 20 ]; then echo "Não consegui tocar em: $1 (${box:-fora da tela})"; return 1; fi
  adb shell input tap $(((x1 + x2) / 2)) $(((y1 + y2) / 2))
}
# Liga a leitura da tela. Encerrar o app a desliga um pouco depois, por isso confere se ela ficou ligada.
allow_reader() {
  local good=0
  for _ in $(seq 20); do
    if adb shell settings get secure enabled_accessibility_services | grep -qF "$code.Reader"; then
      good=$((good + 1))
      if [ "$good" -ge 3 ]; then return 0; fi
    else
      good=0
      adb shell settings put secure enabled_accessibility_services "$app/$code.Reader"
      adb shell settings put secure accessibility_enabled 1
    fi
    sleep 1
  done
  echo 'Não consegui ligar a leitura da tela.'
  return 1
}
speed() { screen | grep -oE 'Começou em [^"]+' | head -1 || true; }

adb shell wm size 1220x2712
adb shell wm density 480
adb install -r "$apk"
adb shell am start -W -n "$app/$code.MainActivity"
wait_for 'text="Pular"' 60
shot 0-apresentacao
tap 'text="Pular"'
wait_for 'Falta baixar o professor' 20
shot 1-abrir

adb shell setprop log.tag.Papadito DEBUG
echo '== Escrever no chat: digita em outro app e o balão confere'
adb shell am force-stop "$app"
allow_reader
adb shell am start -W -a android.settings.APP_SEARCH_SETTINGS
adb shell am start -W -n "$app/$code.MainActivity"
wait_for 'text="Frases"' 30
tap 'text="Frases"'
wait_for 'Desculpa a demora para responder' 10
tap 'text="Desculpa a demora para responder."'
wait_for 'Escrever no chat' 10
allow_reader
tap 'text="Escrever no chat"'
wait_for 'Entendi, começar' 10
box=$(screen | tr '>' '\n' | grep -F 'Entendi, começar' | grep -oE 'bounds="[^"]+"' | tail -1 | grep -oE '[0-9]+' | tr '\n' ' ')
read -r x1 y1 x2 y2 <<< "$box" || true
shot 1a-chat-explicacao
sleep 8 # daqui em diante sem uiautomator, que suspende a leitura
adb shell input tap $(((x1 + x2) / 2)) $(((y1 + y2) / 2))
sleep 4
shot 1b-balao
adb shell dumpsys accessibility > "$out/acessibilidade.txt" || true
adb shell input text 'Sorry%sfor%sthe%slete'
sleep 4
shot 1c-balao-erro
for _ in 1 2 3 4; do adb shell input keyevent 67; done
adb shell input text 'late%sreply'
sleep 3
shot 1d-balao-certo
# A página só chega ao fim da aula se o balão conferiu o que foi digitado no outro app.
adb shell am start -W -n "$app/$code.MainActivity"
wait_for 'Copiar resposta' 15
adb shell settings delete secure enabled_accessibility_services
adb shell settings put secure accessibility_enabled 0

adb push "$model" "/sdcard/Android/data/$app/files/professor.gguf" > /dev/null
adb shell am force-stop "$app"

echo '== Texto escolhido em outro app: a aula começa sozinha'
adb shell "am start -W -a android.intent.action.PROCESS_TEXT -t text/plain -e android.intent.extra.PROCESS_TEXT 'I got the job!' -n $app/$code.MainActivity"
wait_for 'Começou em' 240
shot 2-aula
echo "Primeira aula: $(speed)"
tap 'text="Responder"'
wait_for 'Me dá uma ideia' 10
shot 2b-responder
tap 'text="Me dá uma ideia"'
wait_for 'Bora escrever' 120
sleep 45 # o professor deixa os outros pedidos prontos
shot 3-resposta
echo "Resposta: $(speed)"

echo '== Fora da tela, o professor devolve a memória'
used() { adb shell dumpsys meminfo "$app" | grep -oE 'TOTAL PSS: +[0-9]+' | grep -oE '[0-9]+'; }
echo "Memória com o professor: $(($(used) / 1024)) MB"
adb shell input keyevent KEYCODE_HOME
sleep 20
left=$(($(used) / 1024))
echo "Memória depois de sair: $left MB"
if [ "$left" -gt 700 ]; then echo 'O professor continuou na memória.'; exit 1; fi

echo '== Atalho nas notificações'
adb shell am force-stop "$app"
adb shell am start -W -n "$app/$code.MainActivity"
wait_for 'text="Ligar"' 30
shot 3b-inicio
tap 'text="Ligar"'
wait_for 'text="Allow"' 20
tap 'text="Allow"'
sleep 2
adb shell dumpsys notification --noredact | grep 'Copie um texto em inglês e toque aqui' > /dev/null || { echo 'A notificação não apareceu.'; exit 1; }

echo '== Ler a tela pelo botão rápido'
allow_reader
adb shell cmd statusbar add-tile "$app/$code.ReadTile"
adb shell am start -W -a android.settings.SETTINGS
sleep 8 # o uiautomator suspende a leitura, e o Android precisa de um tempo para religá-la
adb shell cmd statusbar click-tile "$app/$code.ReadTile"
sleep 6
shot 4-tela-lida
wait_for 'Qual você quer entender' 20
# O primeiro texto da lista vira aula.
line=$(screen | tr '>' '\n' | grep 'class="android.widget.Button"' | grep -oE 'text="[^"]+' | sed 's/text="//' | grep -vE 'Abrir tudo|Fechar|Mostrar tudo|Escrever ou colar|Ajustes' | head -1)
echo "Texto lido da tela: $line"
tap "text=\"$line\""
wait_for 'Começou em' 240
shot 5-aula-da-tela
echo "Aula da tela: $(speed)"

adb shell cmd statusbar expand-notifications
sleep 3
shot 6-notificacao
wait_for 'Toque para ler esta tela' 20

echo '== Letra do aparelho no dobro'
adb shell cmd statusbar collapse
adb shell settings put system font_scale 2.0
adb shell am force-stop "$app"
adb shell am start -W -n "$app/$code.MainActivity"
wait_for 'Usar o que copiei' 30
shot 7-letra-grande
adb shell settings put system font_scale 1.0

echo '== Versão simples: sem leitura da tela, com as aulas'
adb install -r "$simple"
if adb shell dumpsys package "$app" | grep -qE 'BIND_ACCESSIBILITY|REQUEST_INSTALL'; then echo 'A versão simples pede permissão demais.'; exit 1; fi
adb shell am force-stop "$app"
adb shell am start -W -n "$app/$code.MainActivity"
wait_for 'Usar o que copiei' 30
shot 8-simples
if screen | grep -q 'Ler a tela'; then echo 'A versão simples mostra "Ler a tela".'; exit 1; fi
adb shell setprop log.tag.PapaditoCompacto DEBUG # força o modo para pouca memória
adb shell am force-stop "$app"
adb shell "am start -W -a android.intent.action.PROCESS_TEXT -t text/plain -e android.intent.extra.PROCESS_TEXT 'See you at the station' -n $app/$code.MainActivity"
wait_for 'Começou em' 240
shot 9-simples-aula
echo "Aula na versão simples, com pouca memória: $(speed)"
adb logcat -d | grep 'compacto: true' > /dev/null || { echo 'O modo para pouca memória não foi usado.'; exit 1; }
echo 'App: fez aulas com texto de outro app e com a leitura da tela, conferiu o que foi digitado em outro app e abriu com a letra grande.'
