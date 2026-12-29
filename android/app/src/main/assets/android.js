// Liga as telas de web/ ao aparelho: professor, voz, cópia, leitura da tela e ajustes. Nada usa a internet.
(() => {
  const native = window.DitoAndroid;
  const $ = (id) => document.getElementById(id);
  // Só a versão completa usa a Acessibilidade; a outra confere o chat por uma imagem, quando a pessoa pede.
  const canFollow = JSON.parse(native.settings()).canFollow !== false;
  const waiting = new Map();
  let last = 0;
  const call = (start) => new Promise((resolve, reject) => {
    const id = String(++last);
    waiting.set(id, { resolve, reject });
    start(id);
  });
  const number = (value) => value.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

  const sample = async ({ base, turn, grammar, marks, retry, signal, onText }) => {
    const start = performance.now();
    $('speed').textContent = '';
    let first = 0;
    let stop;
    let watch;
    try {
      const lesson = JSON.parse(await call((id) => {
        stop = () => {
          native.cancel(id);
          waiting.get(id)?.reject({ code: 'cancelled' });
          waiting.delete(id);
        };
        signal.addEventListener('abort', stop);
        native.teach(id, base, turn, grammar, marks, retry);
        // Mostra a aula enquanto o professor escreve.
        let shown = '';
        watch = setInterval(() => {
          const text = native.partial(id);
          if (!text || text === shown) return;
          shown = text;
          first ||= performance.now() - start;
          onText?.(text);
        }, 100);
      }));
      const total = performance.now() - start;
      $('speed').textContent = `Começou em ${number((first || total) / 1000)} s e terminou em ${number(total / 1000)} s (${number(lesson.speed)} tokens/s).`;
      return { text: lesson.text };
    } finally {
      clearInterval(watch);
      signal.removeEventListener('abort', stop);
    }
  };
  const tts = {
    speak: (text, { rate, language = 'en' }) => call((id) => native.speak(id, text, rate, language)),
    stop: () => native.hush(),
  };
  window.claude = { use: async (name) => ({ sample, tts })[name] ?? null };
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (text) => native.copy(text) } });

  const make = (html) => {
    const box = document.createElement('template');
    box.innerHTML = html;
    return box.content.firstElementChild;
  };

  $('privacy').textContent = 'O texto não sai do seu celular. O professor pode errar.';
  $('learn').querySelector('.foot').before(make('<p id="speed" class="note"></p>'));

  // Ajustes: atalho, leitura da tela e voz.
  const gear = make('<button id="gear" aria-label="Ajustes"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.500"/><circle cx="8" cy="17" r="2.500"/></svg></button>');
  document.querySelector('.top').append(gear);
  const card = make('<div class="card" id="shortcut-card" hidden><p>Use o Papadito por cima dos outros apps, sem sair da conversa.</p><button class="main">Ligar</button></div>');
  document.querySelector('[data-tab=read]').append(card);
  $('use-copied').addEventListener('click', () => native.paste());
  $('read-screen').addEventListener('click', () => {
    const { reader, over } = JSON.parse(native.settings());
    if (reader || over) native.readBehind();
    else settings.showModal();
  });
  const settings = make(`<dialog aria-labelledby="settings-title">
    <h2 id="settings-title">Ajustes</h2>
    <div class="option"><h3>Por cima dos outros apps</h3><p class="note">"Ler" explica um texto que está na tela, até dentro de uma foto. "Escrever" dita a sua frase enquanto você digita no chat. O Android pede sua confirmação ao ligar. Só vejo a tela quando você toca em "Ler" ou "Conferir", e a imagem é descartada em seguida.</p>
      <div class="row"><button class="main" id="over-bird">Ligar com a arara</button><button id="over-note">Só na notificação</button><button id="over-off">Desligar</button></div>
      <div id="bird-help" hidden><p class="note">A arara não abre? Neste celular, permita "Abrir novas janelas enquanto está em segundo plano".</p><button id="open-help">Abrir permissões</button></div></div>
    <div class="option"><h3>Atalho para o texto copiado</h3><p class="note">Copie um texto, puxe a cortina e toque no Papadito. A aula já começa.</p><button id="set-shortcut"></button></div>
    <div class="option" id="reader-option"><h3>Ler a tela e escrever no chat</h3><p class="note">O Papadito lê o texto da tela só quando você toca no atalho. Em "Escrever no chat", confere o que você digita enquanto o balão estiver aparecendo. Usa a permissão de Acessibilidade do Android. Alguns apps de banco podem não abrir com ela ligada; nesse caso, desligue aqui.</p>
      <ol class="note" id="reader-steps"><li>Toque em "Ligar" e procure "Papadito: ler a tela".</li><li>Se o Android disser que é uma configuração restrita, volte, toque em "Liberar", abra os três pontinhos e permita as configurações restritas.</li></ol>
      <div class="row"><button id="set-reader"></button><button id="free-reader">Liberar</button></div></div>
    <div class="option" id="tile-option"><h3>Botão nas configurações rápidas</h3><p class="note">Fica ao lado do Wi-Fi e da lanterna.</p><button id="add-tile">Colocar botão</button></div>
    <div class="option"><h3><label for="voice">Voz em inglês</label></h3><div class="line"><select id="voice"></select><button id="try-voice">Ouvir</button></div><p class="note" id="voice-note" role="status"></p><p class="note" id="pt-note"></p></div>
    <div class="option"><h3>Atualização</h3><p class="note" id="update-text" role="status"></p><progress id="update-bar" max="100" aria-label="Download da atualização" hidden></progress><button id="update"></button><p class="note">O Papadito consulta o GitHub só quando você toca aqui. O professor e os ajustes continuam no celular.</p></div>
    <div class="option"><h3>Sobre o Papadito</h3><p class="note">Gratuito e de código aberto: github.com/trarkos/Papadito. Seus textos não são guardados nem enviados. O professor é um modelo de IA e pode errar.</p><button id="tour">Ver a apresentação</button><details id="licenses"><summary>Licenças</summary><pre class="note"></pre></details></div>
    <button class="main" id="close-settings">Pronto</button>
  </dialog>`);
  document.body.append(settings);
  $('reader-option').hidden = !canFollow;
  $('over-bird').addEventListener('click', () => { settings.close(); native.turnOn(true); });
  $('over-note').addEventListener('click', () => { settings.close(); native.turnOn(false); });
  $('over-off').addEventListener('click', () => native.turnOff());
  $('open-help').addEventListener('click', () => native.birdHelp());

  // Antes do primeiro uso, diz com clareza o que o balão lê.
  const consent = make(`<dialog aria-labelledby="consent-title">
    <h2 id="consent-title">Escrever no chat</h2>
    <p id="consent-text"></p>
    <p class="note" style="margin-block:10px" id="consent-more"></p>
    <div class="row"><button class="main" id="allow-chat">Entendi, começar</button><button id="deny-chat">Agora não</button></div>
  </dialog>`);
  document.body.append(consent);
  const usesReader = () => JSON.parse(native.settings()).reader;
  const followKey = () => (usesReader() ? 'chat' : 'chat-imagem');
  const explainFollow = () => {
    const [what, more] = usesReader()
      ? ['Abro o app em que você estava e mostro um balão. Enquanto ele estiver na tela, leio o que você digita só naquele app, para dizer o que corrigir.', 'Não leio senhas, não guardo o texto e não envio nada. Quem escreve e envia é você. O balão some quando você sai do app ou toca em "Parar".']
      : ['Abro o app em que você estava e dito a frase em um cartão. Escreva no chat e toque em "Conferir": só aí vejo a tela, para achar a sua frase e dizer o que corrigir.', 'A imagem é lida no seu celular e descartada. Não guardo nem envio nada. Quem escreve e envia é você.'];
    $('consent-text').textContent = what;
    $('consent-more').textContent = more;
    consent.showModal();
  };
  $('deny-chat').addEventListener('click', () => consent.close());
  $('allow-chat').addEventListener('click', () => {
    localStorage.setItem(followKey(), '1');
    consent.close();
    native.follow();
  });

  const PLACES = { US: 'americana', GB: 'britânica', AU: 'australiana', IN: 'indiana' };
  let known = '';
  let readsPortuguese = false;
  const drawSettings = () => {
    const raw = native.settings();
    if (raw === known) return;
    known = raw;
    const { shortcut, reader, over, floats, strict, tile, voice, voices, portuguese } = JSON.parse(raw);
    readsPortuguese = portuguese;
    window.dito?.voices?.();
    $('pt-note').textContent = portuguese ? 'O botão "PT", no alto da tela, lê em português.' : 'Para ouvir também em português, instale a voz "Português (Brasil)" nas configurações de texto em voz do Android.';
    card.hidden = Boolean(over || reader);
    // Ligado só na notificação, ainda dá para chamar a arara.
    $('over-bird').hidden = Boolean(over && floats);
    $('over-note').hidden = Boolean(over);
    $('over-off').hidden = !over;
    $('bird-help').hidden = !strict;
    for (const [button, on] of [[$('set-shortcut'), shortcut], [$('set-reader'), reader]]) {
      button.textContent = on ? 'Desligar' : 'Ligar';
      button.className = on ? '' : 'main';
    }
    $('reader-steps').hidden = $('free-reader').hidden = reader;
    $('tile-option').hidden = !tile;
    const count = {};
    $('voice').replaceChildren(...voices.map(({ id, place }) => {
      const kind = PLACES[place] ?? 'outra';
      count[kind] = (count[kind] ?? 0) + 1;
      return new Option(`Voz ${kind} ${count[kind]}`, id);
    }));
    if (voices.some(({ id }) => id === voice)) $('voice').value = voice;
    $('voice').hidden = !voices.length;
    $('voice-note').textContent = voices.length > 1 ? 'Experimente: algumas soam mais naturais.' : 'Para ter mais vozes, instale as vozes em inglês nas configurações de texto em voz do Android.';
  };
  let news = '';
  const drawUpdate = () => {
    const raw = native.updateStatus();
    if (raw === news) return;
    news = raw;
    const { state, version, percent, problem, installed, browser } = JSON.parse(raw);
    const text = {
      idle: `Você tem a versão ${installed}.`,
      checking: 'Procurando…',
      latest: `Você já tem a versão mais nova (${installed}).`,
      found: `Saiu a versão ${version}. Você tem a ${installed}.${browser ? ' O navegador baixa o arquivo; depois, é só abrir.' : ''}`,
      downloading: `Baixando a versão ${version}…`,
      installing: 'Confirme a instalação na tela do Android.',
      problem,
    }[state];
    if ($('update-text').textContent !== text) $('update-text').textContent = text;
    $('update-bar').hidden = state !== 'downloading';
    $('update-bar').value = percent ?? 0;
    $('update').hidden = ['checking', 'downloading'].includes(state);
    $('update').textContent = state === 'found' ? 'Atualizar' : 'Procurar atualização';
    $('update').className = state === 'found' ? 'main' : '';
    $('update').onclick = () => { if (state === 'found') native.installUpdate(); else native.checkUpdate(); drawUpdate(); };
  };
  drawSettings();
  drawUpdate();
  // As vozes demoram um pouco para aparecer, e a pessoa pode mudar algo nas telas do Android.
  setInterval(() => { if (!document.hidden) { drawSettings(); drawUpdate(); } }, 1000);
  gear.addEventListener('click', () => settings.showModal());
  $('licenses').addEventListener('toggle', async () => {
    const box = $('licenses').querySelector('pre');
    box.textContent ||= await fetch('licencas.txt').then((answer) => answer.text());
  });
  $('tour').addEventListener('click', () => { settings.close(); window.dito.tour(); });
  $('close-settings').addEventListener('click', () => settings.close());
  card.querySelector('button').addEventListener('click', () => settings.showModal());
  $('set-shortcut').addEventListener('click', () => native.setShortcut(!JSON.parse(known).shortcut));
  $('set-reader').addEventListener('click', () => native.setReader(!JSON.parse(known).reader));
  $('free-reader').addEventListener('click', () => native.appInfo());
  $('add-tile').addEventListener('click', () => native.addTile());
  $('voice').addEventListener('change', () => native.setVoice($('voice').value));
  $('try-voice').addEventListener('click', () => tts.speak('Hi! How was your day? I would love to hear about it.', { rate: 1 })
    .catch(() => { $('voice-note').textContent = 'Não consegui tocar esta voz. Escolha outra.'; }));

  window.dito = {
    sheet: (on) => native.sheet(on),
    reads: true,
    follow: () => {
      const { reader, over, floats } = JSON.parse(native.settings());
      if (!reader && !(over && floats)) return settings.showModal();
      if (localStorage.getItem(followKey())) native.follow();
      else explainFollow();
    },
    leave: () => { window.dito.reset(); native.leave(); },
    device: 'celular',
    memory: native.memory(),
    portuguese: () => readsPortuguese,
    limit: { read: 600, write: 200 },
    // Apresentação da primeira abertura: o que a arara diz e a lista de cada passo.
    intro: [
      { says: ['Oi, eu sou o Papadito!', 'Seu professor de inglês, de graça.'], list: ['Explico textos em inglês, pedaço por pedaço.', 'Ajudo você a responder: eu dito, você escreve e eu corrijo.', 'Corrijo seu inglês e tenho frases prontas para o dia a dia.'] },
      { says: ['Como me chamar', 'Escolha o jeito mais fácil para você.'], list: ['Deixe a arara por cima dos outros apps: ela lê a tela e ajuda você a escrever no chat. Ligue em Ajustes.', 'Ou selecione um texto em outro app e escolha "Papadito".', 'Ou compartilhe uma foto ou um texto com o Papadito.'] },
      { says: ['Seus textos são só seus', 'E eu também posso errar.'], list: ['Nada do que você lê ou escreve sai do celular nem fica guardado.', 'Só uso a internet para baixar o professor (2,6 GB) e quando você procura uma atualização.', 'Sou uma IA. Confira antes de usar em algo importante.'] },
    ],
    busy: 'Tudo acontece no seu celular, sem internet.',
    failed: 'O professor não conseguiu montar a aula. Tente de novo ou use um texto menor.',
    reasons: {
      no_model: 'Baixe o professor primeiro, ou treine com o exemplo.',
      no_memory: 'Faltou memória para abrir o professor. Feche outros apps e tente de novo.',
      too_long: 'O texto é grande demais. Use um pedaço menor.',
    },
    reply: (id, ok, value) => {
      const call = waiting.get(id);
      waiting.delete(id);
      if (ok) call?.resolve(value);
      else call?.reject({ code: value });
    },
    // Chegou algo de fora: texto escolhido em outro app, texto copiado ou o que estava na tela.
    receive: () => {
      const raw = window.dito.open && native.take();
      if (!raw) return;
      settings.close();
      const { text, copied, lines, inside, write } = JSON.parse(raw);
      if (write) return window.dito.write();
      if (lines) return window.dito.pick(lines);
      window.dito.open(text, Boolean(text) && !inside);
      if (copied && !text) window.dito.fail('Você ainda não copiou nenhum texto. Copie em outro app e tente de novo.');
    },
  };

  // Download do modelo, uma única vez.
  const setup = make('<div id="setup" hidden><h3>Falta baixar o professor</h3><p id="setup-text"></p><progress id="setup-bar" max="100" aria-label="Download do professor" hidden></progress><p id="setup-memory"></p><div class="row"><button class="main" id="download">Baixar pelo Wi-Fi (2,6 GB)</button><button id="stop-download">Cancelar</button></div></div>');
  document.querySelector('[data-tab=read]').prepend(setup);
  let told = '';
  const watch = () => {
    const { state, percent, problem } = JSON.parse(native.modelStatus());
    setup.hidden = state === 'ready';
    const text = {
      missing: problem || 'É só uma vez. Depois disso, o Papadito funciona sem internet.',
      waiting: `Esperando o Wi-Fi. Já baixou ${percent}%.`,
      downloading: `Baixando: ${percent}%. Você pode sair do app.`,
      checking: 'Conferindo o arquivo…',
    }[state] ?? '';
    if ($('setup-text').textContent !== text) $('setup-text').textContent = text;
    $('setup-bar').hidden = !['waiting', 'downloading'].includes(state);
    $('setup-bar').value = percent ?? 0;
    // O leitor de tela avisa de 25 em 25%, não a cada segundo.
    const news = `${state} ${Math.floor((percent ?? 0) / 25)}`;
    if (told && news !== told) window.dito.announce?.(state === 'ready' ? 'Professor pronto.' : text);
    told = news;
    $('download').hidden = state !== 'missing';
    $('stop-download').hidden = !['waiting', 'downloading'].includes(state);
    // Com o modelo no lugar, abre o professor antes de a pessoa precisar dele.
    if (state === 'ready' && window.dito.bases) native.prepare(JSON.stringify(window.dito.bases));
    else setTimeout(watch, state === 'ready' ? 50 : 1000);
  };
  $('download').addEventListener('click', () => native.downloadModel());
  $('stop-download').addEventListener('click', () => native.stopDownload());
  watch();
})();
