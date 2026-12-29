// Liga as telas de web/ ao computador: professor, voz, cópia, marcação da tela e ajustes.
(() => {
  const { call, onText, onArrive, onStatus } = window.ditoPC;
  const $ = (id) => document.getElementById(id);
  const make = (html) => {
    const box = document.createElement('template');
    box.innerHTML = html;
    return box.content.firstElementChild;
  };
  const number = (value) => value.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

  const writing = new Map();
  onText(({ id, text }) => writing.get(id)?.(text));
  const sample = async ({ base, turn, grammar, marks, retry, signal, onText: show }) => {
    const id = crypto.randomUUID();
    const start = performance.now();
    let first = 0;
    $('speed').textContent = '';
    writing.set(id, (text) => {
      first ||= performance.now() - start;
      show?.(text);
    });
    const stop = () => call('cancel', id);
    signal.addEventListener('abort', stop);
    try {
      const lesson = await call('teach', { id, base, turn, grammar, marks, retry });
      if (lesson.code) throw lesson;
      const total = performance.now() - start;
      $('speed').textContent = `Começou em ${number((first || total) / 1000)} s e terminou em ${number(total / 1000)} s (${number(lesson.speed)} tokens/s).`;
      return { text: lesson.text };
    } finally {
      writing.delete(id);
      signal.removeEventListener('abort', stop);
    }
  };

  let now = null;
  let sound;
  let playing;
  let turn = 0;
  const hush = () => {
    turn++;
    try { playing?.stop(); } catch { /* já tinha acabado */ }
    speechSynthesis.cancel();
  };
  // O português usa a voz que já vem no Windows, sem internet.
  const portuguese = () => speechSynthesis.getVoices().filter(({ lang, localService }) => localService && lang.startsWith('pt')).sort((a, b) => (b.lang === 'pt-BR') - (a.lang === 'pt-BR'))[0];
  const speakPortuguese = (text) => new Promise((resolve, reject) => {
    const voice = portuguese();
    if (!voice || now?.paused) return reject(new Error('voz'));
    const line = Object.assign(new SpeechSynthesisUtterance(text), { voice, lang: voice.lang });
    line.onend = resolve;
    line.onerror = ({ error }) => (['canceled', 'interrupted'].includes(error) ? resolve() : reject(new Error(error)));
    speechSynthesis.speak(line);
  });
  const speak = async (text, { rate, language }) => {
    hush();
    if (language === 'pt') return speakPortuguese(text);
    const mine = turn;
    const { audio, hertz } = await call('speak', { text, rate });
    document.body.dataset.spoken = String(audio.length / hertz);
    if (mine !== turn) return;
    sound ??= new AudioContext();
    await sound.resume();
    const buffer = sound.createBuffer(1, audio.length, hertz);
    buffer.copyToChannel(audio, 0);
    playing = Object.assign(sound.createBufferSource(), { buffer });
    playing.connect(sound.destination);
    await new Promise((resolve) => {
      playing.onended = resolve;
      playing.start();
    });
  };
  window.claude = { use: async (name) => ({ sample, tts: { speak, stop: hush } })[name] ?? null };
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: (text) => call('copy', text) } });

  $('privacy').textContent = 'O texto não sai do seu computador. O professor pode errar.';
  $('learn').querySelector('.foot').before(make('<p id="speed" class="note"></p>'));
  $('read-screen').querySelector('span').replaceChildren('Marcar área', Object.assign(document.createElement('small'), { textContent: 'De qualquer janela' }));
  $('use-copied').addEventListener('click', () => call('paste'));
  $('read-screen').addEventListener('click', () => call('mark'));

  const gear = make('<button id="gear" aria-label="Ajustes"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.500"/><circle cx="8" cy="17" r="2.500"/></svg></button>');
  document.querySelector('.top').append(gear);
  const settings = make(`<dialog aria-labelledby="settings-title">
    <h2 id="settings-title">Ajustes</h2>
    <div class="option"><h3><label for="voice">Voz em inglês</label></h3><div class="line"><select id="voice"></select><button id="try-voice">Ouvir</button></div><p class="note" id="voice-note" role="status"></p><p class="note" id="pt-note"></p></div>
    <div class="option"><h3><label for="letters">Tamanho das letras</label></h3><select id="letters"></select></div>
    <div class="option"><h3><label for="keys">Teclas de atalho</label></h3><select id="keys"></select><p class="note">T chama o Papadito, A marca uma área e P pausa. Para marcar sem o mouse, use as setas; com Shift, elas mudam o tamanho.</p><p class="error" id="busy-keys"></p></div>
    <div class="option"><h3>Pausar</h3><p class="note">Pausado, o Papadito não lê a tela, não fala e devolve a memória do professor.</p><button id="pause"></button></div>
    <div class="option"><button id="quit">Sair do Papadito</button></div>
    <div class="option"><h3>Sobre o Papadito</h3><p class="note">Gratuito e de código aberto: github.com/trarkos/Papadito. Seus textos não são guardados nem enviados. O professor é um modelo de IA e pode errar.</p><button id="tour">Ver a apresentação</button><details id="licenses"><summary>Licenças</summary><pre class="note"></pre></details></div>
    <button class="main" id="close-settings">Pronto</button>
  </dialog>`);
  document.body.append(settings);
  gear.addEventListener('click', () => settings.showModal());
  $('licenses').addEventListener('toggle', async () => {
    const box = $('licenses').querySelector('pre');
    box.textContent ||= await fetch('licencas.txt').then((answer) => answer.text());
  });
  $('tour').addEventListener('click', () => { settings.close(); window.dito.tour(); });
  $('close-settings').addEventListener('click', () => settings.close());
  $('voice').addEventListener('change', () => call('voice', $('voice').value));
  $('keys').addEventListener('change', () => call('keys', $('keys').value));
  $('letters').addEventListener('change', () => call('letters', Number($('letters').value)));
  const drawVoices = () => {
    window.dito?.voices?.();
    $('pt-note').textContent = portuguese() ? 'O botão "PT", no alto da tela, lê em português.' : 'Para ouvir também em português, adicione a voz "Português (Brasil)" nas configurações de fala do Windows.';
  };
  speechSynthesis.addEventListener('voiceschanged', drawVoices);
  $('quit').addEventListener('click', () => call('quit'));
  $('try-voice').addEventListener('click', () => {
    $('voice-note').textContent = 'Preparando a voz…';
    speak('Hi! How was your day? I would love to hear about it.', { rate: 1 })
      .then(() => { $('voice-note').textContent = ''; }, () => { $('voice-note').textContent = 'Não consegui tocar a voz. Tente de novo.'; });
  });

  const setup = make('<div id="setup" hidden><h3>Falta baixar o professor</h3><p id="setup-text"></p><progress id="setup-bar" max="100" aria-label="Download do professor" hidden></progress><p id="setup-memory"></p><div class="row"><button class="main" id="download">Baixar (2,6 GB)</button><button id="stop-download">Cancelar</button></div></div>');
  const stopped = make('<div class="card" id="stopped" hidden><p>O Papadito está pausado.</p><button class="main">Voltar</button></div>');
  document.querySelector('[data-tab=read]').prepend(setup, stopped);
  stopped.querySelector('button').addEventListener('click', () => call('pause', false));
  $('download').addEventListener('click', () => call('download'));
  $('stop-download').addEventListener('click', () => call('stopDownload'));

  const draw = (status) => {
    const before = now;
    now = status;
    const { state, percent, problem } = status.model;
    setup.hidden = state === 'ready';
    $('setup-text').textContent = {
      missing: problem || 'É só uma vez. Depois disso, o Papadito funciona sem internet.',
      downloading: `Baixando: ${percent}%. Você pode continuar usando o computador.`,
      checking: 'Conferindo o arquivo…',
    }[state] ?? '';
    $('setup-bar').hidden = state !== 'downloading';
    $('setup-bar').value = percent;
    // O leitor de tela avisa de 25 em 25%, não a cada segundo.
    if (before && (before.model.state !== state || Math.floor(before.model.percent / 25) !== Math.floor(percent / 25))) window.dito.announce(state === 'ready' ? 'Professor pronto.' : $('setup-text').textContent);
    $('download').hidden = state !== 'missing';
    $('stop-download').hidden = state !== 'downloading';
    stopped.hidden = !status.paused;
    $('use-copied').disabled = $('read-screen').disabled = status.paused;
    $('pause').textContent = status.paused ? 'Voltar' : 'Pausar agora';
    $('pause').onclick = () => call('pause', !status.paused);
    if (status.paused && !before?.paused) hush();
    if ($('voice').options.length !== status.voices.length) $('voice').replaceChildren(...status.voices.map(({ id, name }) => new Option(name, id)));
    $('voice').value = status.voice;
    if (!$('keys').options.length) $('keys').replaceChildren(...status.allKeys.map((keys) => new Option(`${keys} + T, A ou P`, keys)));
    $('keys').value = status.keys;
    if (!$('letters').options.length) $('letters').replaceChildren(...status.allLetters.map((size) => new Option(size === 1 ? 'Normal' : `${size * 100}%`, size)));
    $('letters').value = status.letters;
    $('busy-keys').textContent = status.busyKeys.length ? `Em uso por outro programa: ${status.busyKeys.join(', ')}. Escolha outra opção.` : '';
    if (state === 'ready' && before?.model.state !== 'ready') call('prepare', window.dito.bases);
  };

  const waiting = [];
  const take = (what) => {
    settings.close();
    const { text, copied, problem, reading, tab } = what;
    if (tab) return document.querySelector(`[data-open=${tab}]`).click();
    if (reading) {
      window.dito.reset();
      document.querySelector('[data-open=read]').click();
      $('says').textContent = 'Lendo a área…';
      $('more').textContent = 'Leva só um instante.';
      return;
    }
    if (problem || (copied && !text)) {
      window.dito.reset();
      return window.dito.fail(problem ?? 'Você ainda não copiou nenhum texto. Copie em outro programa e tente de novo.');
    }
    if (text) window.dito.open(text, false);
  };
  onArrive((what) => { if (window.dito.open) take(what); else waiting.push(what); });

  window.dito = {
    device: 'computador',
    memory: window.ditoPC.memory,
    portuguese: () => Boolean(portuguese()),
    limit: { read: 600, write: 200 },
    // Apresentação da primeira abertura: o que a arara diz e a lista de cada passo.
    intro: [
      { says: ['Oi, eu sou o Papadito!', 'Seu professor de inglês, de graça.'], list: ['Explico textos em inglês, pedaço por pedaço.', 'Ajudo você a responder: eu dito, você escreve e eu corrijo.', 'Corrijo seu inglês e tenho frases prontas para o dia a dia.'] },
      { says: ['Como me chamar', 'Escolha o jeito mais fácil para você.'], list: ['Na barra de baixo, clique em "Marcar área" e arraste em volta do texto.', 'Ou copie um texto e clique em "Usar o que copiei".', 'Pausado, eu não leio a tela, não falo e libero a memória.'] },
      { says: ['Seus textos são só seus', 'E eu também posso errar.'], list: ['Nada do que você lê ou escreve sai do computador nem fica guardado.', 'Só uso a internet para baixar o professor, uma vez: 2,6 GB.', 'Sou uma IA. Confira antes de usar em algo importante.'] },
    ],
    busy: 'Tudo acontece no seu computador, sem internet.',
    failed: 'O professor não conseguiu montar a aula. Tente de novo ou use um texto menor.',
    reasons: {
      no_model: 'Baixe o professor primeiro, ou treine com o exemplo.',
      no_memory: 'Não consegui abrir o professor. Feche outros programas e tente de novo.',
      too_long: 'O texto é grande demais. Use um pedaço menor.',
      paused: 'O Papadito está pausado. Clique em "Voltar" para continuar.',
      cancelled: 'A aula foi interrompida.',
    },
    receive: () => {
      drawVoices();
      onStatus(draw);
      call('status').then(draw);
      for (const what of waiting.splice(0)) take(what);
    },
  };
  addEventListener('keydown', (event) => { if (event.key === 'Escape' && !settings.open) window.dito.back(); });
})();
