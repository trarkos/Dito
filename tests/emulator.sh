#!/usr/bin/env bash
# Abre o app em um celular virtual, com o modelo de verdade, e faz aulas com texto
# escolhido em outro app e com a leitura da tela. Confere também a notificação.
# Uso: tests/emulator.sh completo|simples app.apk modelo.gguf pasta-de-saida [foto.png]
set -euo pipefail
part=$1 apk=$2 model=$3 out=$4 photo=${5:-}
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
# Toca no último item da tela que contém o pedido, ou no primeiro, com "head".
tap() {
  local box x1 y1 x2 y2
  box=$(screen | tr '>' '\n' | grep -F "$1" | grep -oE 'bounds="[^"]+"' | "${2:-tail}" -1 | grep -oE '[0-9]+' | tr '\n' ' ' || true)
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

# O celular virtual às vezes avisa que a tela inicial dele travou, por cima do app. O travamento do Papadito é conferido em healthy.
adb shell settings put global hide_error_dialogs 1
healthy() {
  if adb logcat -d -b main,crash,system | grep -E "ANR in $app|Process: $app,"; then echo 'O Papadito travou ou fechou sozinho.'; return 1; fi
}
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
if [ "$part" = completo ]; then # a outra parte começa em "Versão simples"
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
tap 'text="Ligar"' # abre os ajustes
wait_for 'Atalho para o texto copiado' 10
shot 3c-ajustes
tap 'text="Ligar"' head
wait_for 'text="Allow"' 20
tap 'text="Allow"'
sleep 2
adb shell dumpsys notification --noredact | grep 'Copie um texto em inglês e toque aqui' > /dev/null || { echo 'A notificação não apareceu.'; exit 1; }

echo '== Ler a tela pelo botão rápido'
allow_reader
adb shell cmd statusbar add-tile "$app/$code.ReadTile"
adb shell am start -W -a android.settings.SETTINGS
sleep 8 # o uiautomator suspende a leitura, e o Android precisa de um tempo para religá-la
# O celular virtual às vezes não coloca o botão no painel; tocar de novo não adianta, é preciso recolocar.
tiles() { adb shell settings get secure sysui_qs_tiles | grep -qF "$code.ReadTile" && echo 'no painel' || echo 'fora do painel'; }
for go in 1 2 3; do
  adb shell cmd statusbar click-tile "$app/$code.ReadTile"
  sleep 6
  if wait_for 'Qual você quer entender' 10; then break; fi
  echo "Tentativa $go: botão $(tiles)"
  adb shell dumpsys activity services "$app" | grep -E 'ServiceRecord|ConnectionRecord' || true
  if [ "$go" = 3 ]; then echo 'O botão rápido não abriu a leitura.'; exit 1; fi
  adb shell cmd statusbar remove-tile "$app/$code.ReadTile"
  sleep 3
  adb shell cmd statusbar add-tile "$app/$code.ReadTile"
  sleep 10
done
echo "Botão rápido: abriu na tentativa $go"
shot 4-tela-lida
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

healthy
echo 'Versão completa: fez aulas com texto de outro app e com a leitura da tela, conferiu o que foi digitado em outro app e abriu com a letra grande.'
exit 0
fi

echo '== Versão simples: sem Acessibilidade, com as aulas'
adb push "$model" "/sdcard/Android/data/$app/files/professor.gguf" > /dev/null
adb shell pm grant "$app" android.permission.POST_NOTIFICATIONS
if adb shell dumpsys package "$app" | grep -qE 'BIND_ACCESSIBILITY|REQUEST_INSTALL'; then echo 'A versão simples pede permissão demais.'; exit 1; fi
adb shell am force-stop "$app"
adb shell am start -W -n "$app/$code.MainActivity"
wait_for 'Usar o que copiei' 30
shot 8-simples
adb shell setprop log.tag.PapaditoCompacto DEBUG # força o modo para pouca memória
adb shell am force-stop "$app"
adb shell "am start -W -a android.intent.action.PROCESS_TEXT -t text/plain -e android.intent.extra.PROCESS_TEXT 'See you at the station' -n $app/$code.MainActivity"
wait_for 'Começou em' 240
shot 9-simples-aula
echo "Aula na versão simples, com pouca memória: $(speed)"
adb logcat -d | grep 'compacto: true' > /dev/null || { echo 'O modo para pouca memória não foi usado.'; exit 1; }

echo '== Por cima dos apps: liga, lê a tela pela arara e abre a aula'
adb shell setprop log.tag.PapaditoCompacto INFO
adb shell appops set "$app" SYSTEM_ALERT_WINDOW allow
adb shell appops set "$app" PROJECT_MEDIA allow # no celular de verdade, é a pergunta do Android
adb shell am force-stop "$app"
adb shell am start -W -n "$app/$code.MainActivity"
wait_for 'por cima dos outros apps' 30
tap 'text="Ligar"'
wait_for 'Ligar com a arara' 10
tap 'text="Ligar com a arara"'
sleep 5
adb shell dumpsys activity services "$app" | grep -q 'isForeground=true' || { echo 'O Papadito não ligou.'; exit 1; }
adb shell dumpsys notification --noredact | grep 'Papadito ligado' > /dev/null || { echo 'Faltou a notificação de ligado.'; exit 1; }
# As janelas flutuantes do Papadito, da mais à frente para trás: visível ou não, e o centro.
floating() {
  adb shell dumpsys window windows | tr -d '\r' | awk -v name="u0 $app}:" '
    /Window #[0-9]+ Window\{/ { mine = index($0, name); spot = "" }
    mine && match($0, / frame=\[[0-9-]+,[0-9-]+\]\[[0-9-]+,[0-9-]+\]/) { spot = substr($0, RSTART + 7, RLENGTH - 7); gsub(/[\[\],]+/, " ", spot) }
    mine && /isVisible=/ { split(spot, n, " "); print (/isVisible=true/ ? "visivel" : "escondida"), int((n[1] + n[3]) / 2), int((n[2] + n[4]) / 2); mine = 0 }'
}
# O balão que dita: a janela larga. Devolve esquerda, topo, direita e base.
card() {
  adb shell dumpsys window windows | tr -d '\r' | awk -v name="u0 $app}:" '
    /Window #[0-9]+ Window\{/ { mine = index($0, name) }
    mine && match($0, / frame=\[[0-9-]+,[0-9-]+\]\[[0-9-]+,[0-9-]+\]/) { spot = substr($0, RSTART + 7, RLENGTH - 7); gsub(/[\[\],]+/, " ", spot); split(spot, n, " "); if (n[3] - n[1] > 1000 && n[4] - n[2] < 1200) { print n[1], n[2], n[3], n[4]; exit } mine = 0 }'
}
marked() { screen | tr '>' '\n' | grep 'class="android.widget.Button"' | grep -oE 'content-desc="[^"]+' | sed 's/content-desc="//'; }
echo "Arara no Papadito: $(floating | tr '\n' ';')"
floating | grep -q '^visivel' || { echo 'A arara não apareceu.'; exit 1; }
shot 10a-arara-papadito
# Alguns apps do Android, como Configurações e Contatos, escondem janelas flutuantes por segurança; outros não têm frases.
done=
try() { # nome, comando que abre o app
  local name=$1 x y; shift
  if [ -n "$done" ]; then return 0; fi
  adb shell "$@" > /dev/null 2>&1 || true
  sleep 5
  echo "Arara em $name: $(floating | tr '\n' ';')"
  shot "10-arara-$name"
  if ! floating | grep -q '^visivel'; then return 0; fi
  read -r _ x y <<< "$(floating | head -1)"
  adb shell input tap "$x" "$y"
  sleep 2
  shot 11-menu
  read -r _ x y <<< "$(floating | head -1)"
  adb shell input tap "$x" $((y - 170)) # "Ler esta tela" é o primeiro dos três botões
  wait_for 'Qual você quer entender|Toque no texto marcado|Não achei texto' 40
  if screen | grep -q 'Não achei texto'; then tap 'text="Fechar"'; sleep 1; else done=$name; fi
}
try telefone am start -W -a android.intent.action.DIAL
try agenda am start -W -a android.intent.action.INSERT -d content://com.android.calendar/events
try arquivos am start -W -a android.intent.action.VIEW_DOWNLOADS
try alarmes am start -W -a android.intent.action.SHOW_ALARMS
try mensagens am start -W -a android.intent.action.SENDTO -d sms:5550100
try inicio input keyevent KEYCODE_HOME
if [ -z "$done" ]; then echo 'A arara não leu inglês em nenhum app.'; exit 1; fi
wait_for 'Qual você quer entender|Toque no texto marcado' 40
shot 12-marcado
echo "Lido na tela: $(marked | tr '\n' '|')"
line=$(marked | awk '{ if (length($0) > length(best)) best = $0 } END { print best }')
tap "content-desc=\"$line\""
wait_for 'Começou em' 240
shot 13-aula-por-cima
echo "Aula pela arara: $(speed)"

echo '== Por cima dos apps: lê pela notificação e desliga'
adb shell am start -W -a android.settings.SETTINGS
sleep 2
adb shell cmd statusbar expand-notifications
wait_for 'Papadito ligado' 20
shot 14-notificacao
tap 'text="Papadito ligado"'
wait_for 'Qual você quer entender' 40
if marked | grep -q 'Papadito'; then echo 'Leu a cortina de notificações, não o app.'; exit 1; fi
tap 'text="Fechar"'
adb shell am startservice -n "$app/$code.Screen" > /dev/null 2>&1 || true # de fora do app, não pode funcionar
adb shell cmd statusbar expand-notifications
wait_for 'Papadito ligado' 20
if ! screen | grep -q 'text="Desligar"'; then adb shell input swipe 610 900 610 1300 200; sleep 1; fi
shot 15-desligar
tap 'text="Desligar"'
sleep 3
adb shell cmd statusbar collapse
if adb shell dumpsys activity services "$app" | grep -q "$code.Screen"; then echo 'O Papadito não desligou.'; exit 1; fi

echo '== Escrever por cima do chat: dita, e confere pela imagem o que foi digitado'
# Uma conversa de mentira no navegador do celular virtual, com o campo embaixo, como nos apps de mensagem.
site=$(mktemp -d)
cp tests/conversa.html "$site/"
python3 -m http.server 8765 --bind 127.0.0.1 --directory "$site" > /dev/null 2>&1 &
server=$!
adb reverse tcp:8765 tcp:8765
adb shell "echo '_ --disable-fre --no-first-run --no-default-browser-check' > /data/local/tmp/chrome-command-line"
adb shell am set-debug-app --persistent com.android.chrome || true
adb shell pm grant com.android.chrome android.permission.POST_NOTIFICATIONS || true
adb shell am start -W -a android.intent.action.VIEW -d http://127.0.0.1:8765/conversa.html || true
sleep 12
shot 16a-conversa
adb shell am start -W -n "$app/$code.MainActivity"
sleep 2
adb shell am start -W -a "$code.ESCREVER" -n "$app/$code.MainActivity" # aula aberta: vai responder
wait_for 'O que você quer dizer|Do seu jeito' 20
adb shell am force-stop "$app"
adb shell am start -W -n "$app/$code.MainActivity"
wait_for 'por cima dos outros apps' 30
tap 'text="Ligar"'
wait_for 'Ligar com a arara' 10
tap 'text="Ligar com a arara"'
sleep 5
adb shell am start -W -a "$code.ESCREVER" -n "$app/$code.MainActivity"
wait_for 'Passar para o inglês' 20
shot 16b-escrever
adb shell input keyevent KEYCODE_ESCAPE
tap 'text="Frases"'
wait_for 'Desculpa a demora para responder' 10
tap 'text="Desculpa a demora para responder."'
wait_for 'Escrever no chat' 10
tap 'text="Escrever no chat"'
wait_for 'Entendi, começar' 10
tap 'text="Entendi, começar"'
sleep 4
adb shell am start -a android.intent.action.VIEW -d http://127.0.0.1:8765/conversa.html > /dev/null || true
sleep 6
shot 16c-balao
read -r x1 y1 x2 y2 <<< "$(card)" || { echo 'O balão não apareceu.'; exit 1; }
echo "Balão em $x1,$y1 até $x2,$y2"
check() { adb shell input tap $((x1 + (x2 - x1) / 4)) $(($(card | cut -d' ' -f4) - 100)); sleep 7; }
# O campo fica no pé da página; a altura vem da imagem, porque o celular virtual pode ter menos que o pedido.
tall=$(python3 -c "import struct,sys; print(struct.unpack('>I', open(sys.argv[1], 'rb').read(24)[20:24])[0])" "$out/16c-balao.png")
adb shell input tap 500 $((tall * 91 / 100))
sleep 4
adb shell dumpsys input_method | grep -q 'mInputShown=true' || { shot 16c-sem-teclado; echo 'O teclado não abriu.'; exit 1; }
adb shell input text 'Sorry%sfor%sthe%slete'
sleep 2
check
shot 16d-balao-erro
for _ in 1 2 3 4; do adb shell input keyevent 67; done
adb shell input text 'late%sreply'
sleep 2
check
shot 16e-balao-certo
adb logcat -d | grep -oE 'conferir: .*' | tail -2
# A página só chega ao fim da aula se o balão achou na imagem a frase certa.
adb shell am start -W -n "$app/$code.MainActivity"
wait_for 'Copiar resposta' 15
shot 16f-pronto
kill "$server"

echo '== Foto compartilhada: lê o texto dentro da imagem'
adb push "$photo" /sdcard/Pictures/cartaz.png > /dev/null
adb shell content call --uri content://media --method scan_volume --arg external_primary > /dev/null
id=$(adb shell content query --uri content://media/external/images/media --projection _id:_display_name | grep cartaz.png | grep -oE '_id=[0-9]+' | tail -1 | cut -d= -f2)
adb shell am start -W -a android.intent.action.SEND -t image/png -d "content://media/external/images/media/$id" --grant-read-uri-permission -n "$app/$code.LookPhoto"
wait_for 'Qual você quer entender|Toque no texto marcado' 40
shot 16-foto
echo "Lido na foto: $(marked | tr '\n' '|')"
marked | grep -qi 'bring your own bag' || { echo 'Não leu o texto da foto.'; exit 1; }
adb logcat -d | grep -oE 'imagem [0-9]+x[0-9]+: .*' | tail -4
healthy
echo 'Versão simples: fez aulas, leu a tela pela arara e pela notificação, desligou, conferiu o que foi escrito em uma conversa e leu uma foto.'
