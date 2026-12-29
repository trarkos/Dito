// Liga as telas de web/ ao aparelho: professor, voz e cópia sem internet.
(() => {
  const native = window.DitoAndroid;
  const $ = (id) => document.getElementById(id);
  const waiting = new Map();
  let last = 0;
  const call = (start) => new Promise((resolve, reject) => {
    const id = String(++last);
    waiting.set(id, { resolve, reject });
    start(id);
  });

  const sample = async (prompt, { signal, grammar, retry }) => {
    let stop;
    try {
      const lesson = JSON.parse(await call((id) => {
        stop = () => {
          native.cancel(id);
          waiting.get(id)?.reject({ code: 'cancelled' });
          waiting.delete(id);
        };
        signal.addEventListener('abort', stop);
        native.teach(id, prompt, grammar, retry);
      }));
      const speed = lesson.speed.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
      $('speed').textContent = `Aula feita no seu celular em ${Math.round(lesson.seconds)} s (${speed} tokens por segundo).`;
      return { text: lesson.text };
    } finally {
      signal.removeEventListener('abort', stop);
    }
  };
  const tts = {
    speak: (text, { rate }) => call((id) => native.speak(id, text, rate)),
    stop: () => native.hush(),
  };
  window.claude = { use: async (name) => ({ sample, tts })[name] ?? null };
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (text) => native.copy(text) } });

  window.dito = {
    limit: { read: 600, write: 200 },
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
    receive: () => {
      const text = window.dito.open && native.takeText();
      if (text) window.dito.open(text);
    },
  };

  $('privacy').textContent = 'O texto é lido aqui mesmo e não sai do seu celular. O professor é um modelo pequeno e pode errar.';
  $('example').textContent = 'Treinar com um exemplo';
  $('learn').append(Object.assign(document.createElement('p'), { id: 'speed', className: 'note' }));

  // Enquanto a aula é feita, a arara conta em que ponto está.
  setInterval(() => {
    if ($('busy').hidden) return;
    const done = native.progress();
    $('more').textContent = done < 0 ? 'Abrindo o professor…' : done === 0 ? 'Lendo o texto…' : `Escrevendo a aula… ${done}`;
  }, 500);

  // Download do modelo, uma única vez.
  const setup = Object.assign(document.createElement('div'), { id: 'setup', className: 'goal', hidden: true });
  setup.innerHTML = '<h3>Falta baixar o professor</h3><p id="setup-text" role="status"></p><div class="row"><button class="main" id="download">Baixar pelo Wi-Fi (1,2 GB)</button><button id="stop-download">Cancelar</button></div>';
  $('ask').prepend(setup);
  const watch = () => {
    const { state, percent, problem } = JSON.parse(native.modelStatus());
    setup.hidden = state === 'ready';
    const text = {
      missing: problem || 'É só uma vez. Depois disso, o Dito funciona sem internet.',
      waiting: `Esperando o Wi-Fi. Já baixou ${percent}%.`,
      downloading: `Baixando: ${percent}%. Você pode sair do app.`,
      checking: 'Conferindo o arquivo…',
    }[state] ?? '';
    if ($('setup-text').textContent !== text) $('setup-text').textContent = text;
    $('download').hidden = state !== 'missing';
    $('stop-download').hidden = !['waiting', 'downloading'].includes(state);
    if (state !== 'ready') setTimeout(watch, 1000);
  };
  $('download').addEventListener('click', () => native.downloadModel());
  $('stop-download').addEventListener('click', () => native.stopDownload());
  watch();
})();
