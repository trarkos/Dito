// Abre a página no Edge sem janela, com um professor de mentira, e faz as aulas de ponta a ponta.
// Uso: npm run test:page [-- pasta-para-imagens]. Não chama nenhuma IA.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

const shots = process.argv[2];
const web = new URL('../web/', import.meta.url);
const android = await readFile(new URL('../android/app/src/main/assets/android.js', import.meta.url), 'utf8');
const types = { 'index.html': 'text/html', 'core.js': 'text/javascript', 'licencas.txt': 'text/plain', 'phrases.js': 'text/javascript', 'guide.js': 'text/javascript', 'tips.js': 'text/javascript', 'style.css': 'text/css' };
// Imita o ajuste de letra do Android, que aumenta todas as fontes e deixa o resto igual.
let letters = 1;
const enlarge = (css) => css.replace(/(font(?:-size)?:[^;}]*?)(\d+(?:\.\d+)?)px/g, (_all, start, size) => `${start}${size * letters}px`);
const server = createServer(async (req, res) => {
  // A mesma troca que o app faz ao abrir a página (MainActivity.kt).
  if (req.url.startsWith('/app.html')) { // a apresentação aparece quando nada chega de outro app
    const html = (await readFile(new URL('index.html', web), 'utf8')).replace('<script type="module">', () => `<script>${android}</script><script type="module">`);
    return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(html);
  }
  if (req.url === '/marcar.html') return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(await readFile(new URL('../desktop/pages/marcar.html', web)));
  if (req.url === '/style.css') return res.writeHead(200, { 'content-type': 'text/css; charset=utf-8' }).end(enlarge(await readFile(new URL('style.css', web), 'utf8')));
  const name = req.url === '/' ? 'index.html' : req.url.slice(1);
  if (!types[name]) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': `${types[name]}; charset=utf-8` }).end(await readFile(new URL(name, web)));
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}/`;

const profile = await mkdtemp(join(tmpdir(), 'dito-edge-'));
const edge = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--disable-extensions', 'about:blank'], { stdio: 'ignore' });

const fake = () => {
  window.spoken = [];
  window.prompts = [];
  window.answers = [];
  const sample = async (prompt) => {
    window.prompts.push(prompt);
    const next = window.answers.shift();
    if (next?.code) throw next;
    return { text: next, truncated: false };
  };
  const tts = { speak: async (text, options) => { window.spoken.push([text, options.rate]); }, stop() {} };
  window.claude = { use: async (name) => ({ sample, tts })[name] ?? null };
};

// O lado do aparelho, de mentira.
const phone = () => {
  let state = 'missing';
  let arrived = JSON.stringify({ text: 'Can you come?' });
  const settings = { portuguese: true, shortcut: false, reader: false, tile: true, voice: '', voices: [{ id: 'a', place: 'US' }, { id: 'b', place: 'US' }, { id: 'c', place: 'GB' }] };
  let half = '';
  window.spoken = [];
  window.asked = [];
  window.arrive = (what) => { arrived = JSON.stringify(what); window.dito.receive(); };
  window.DitoAndroid = {
    modelStatus: () => JSON.stringify({ state }),
    memory: () => 3.6,
    updateStatus: () => JSON.stringify(window.news ?? { state: 'idle', installed: '0.6.0' }),
    checkUpdate: () => { window.news = { state: 'found', version: '0.7.0', installed: '0.6.0' }; },
    installUpdate: () => { window.news = { state: 'installing', version: '0.7.0', installed: '0.6.0' }; },
    downloadModel: () => { state = 'ready'; },
    stopDownload() {},
    prepare: (bases) => { window.prepared = JSON.parse(bases).length; },
    teach: (id, base, turn, grammar, marks, retry) => {
      window.asked.push({ turn, grammar, marks, retry });
      if (state !== 'ready') return setTimeout(() => window.dito.reply(id, false, 'no_model'), 10);
      const text = window.lessons.shift();
      half = text.slice(0, 21);
      setTimeout(() => { half = ''; window.dito.reply(id, true, JSON.stringify({ text, speed: 8.5 })); }, window.slow ?? 50);
    },
    partial: () => half,
    cancel() {},
    speak: (id, text, rate, language) => { window.spoken.push([text, rate, language]); setTimeout(() => window.dito.reply(id, true, ''), 10); },
    settings: () => JSON.stringify({ ...settings, canFollow: !location.search.includes('simples'), strict: true }),
    turnOn: (bird) => { Object.assign(settings, { over: true, bird }); },
    turnOff: () => { settings.over = false; },
    readBehind: () => { window.read = (window.read ?? 0) + 1; },
    setShortcut: (on) => { settings.shortcut = on; },
    setVoice: (id) => { settings.voice = id; },
    hush() {},
    sheet: (on) => { window.over = on; },
    leave() {},
    follow: () => { window.followed = (window.followed ?? 0) + 1; },
    copy: (text) => { window.copied = text; },
    take: () => { const now = arrived; arrived = ''; return now; },
  };
};

let socket;
try {
  let port;
  for (let i = 0; i < 80 && !port; i++) {
    port = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => '')).split('\n')[0];
    if (!port) await wait(250);
  }
  assert.ok(port, 'O Edge não abriu.');
  const [target] = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).filter((t) => t.type === 'page');
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let id = 0;
  const pending = new Map();
  const errors = [];
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.exception?.description);
    pending.get(message.id)?.(message);
    pending.delete(message.id);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    pending.set(++id, (m) => (m.error ? reject(new Error(m.error.message)) : resolve(m.result)));
    socket.send(JSON.stringify({ id, method, params }));
  });
  const run = async (expression) => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  const until = async (expression) => {
    for (let i = 0; i < 60; i++) {
      if (await run(expression)) return;
      await wait(50);
    }
    throw new Error(`Não aconteceu: ${expression}\nTela: ${await run('document.querySelector("main").innerText')}`);
  };
  const on = (step) => until(`!document.getElementById('${step}').hidden`);
  const click = (selector) => run(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const fill = (field, text) => run(`document.getElementById('${field}').value = ${JSON.stringify(text)}`);
  const text = (selector) => run(`document.querySelector(${JSON.stringify(selector)}).innerText`);
  const answer = (...list) => run(`window.answers = ${JSON.stringify(list)}`);
  const write = async (value) => { await fill('typed', value); await click('#check .main'); };
  const size = (width, height = 820) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: Number(process.env.ESCALA ?? 1), mobile: false });
  const look = async (name) => {
    assert.ok(await run('document.documentElement.scrollWidth <= innerWidth'), `${name}: a página passa da largura`);
    assert.ok(await run('document.documentElement.scrollHeight <= innerHeight'), `${name}: a página passa da altura`);
    // Nas imagens de divulgação, o tempo do professor de mentira não aparece.
    if (process.env.ESCALA) await run('document.getElementById("speed")?.style.setProperty("opacity", 0)');
    if (shots) await writeFile(join(shots, `${name}.png`), Buffer.from((await send('Page.captureScreenshot')).data, 'base64'));
  };

  // Todo botão, campo e título visível precisa de um nome para o leitor de tela.
  const named = async (where) => {
    const { nodes } = await send('Accessibility.getFullAXTree');
    const roles = ['button', 'textbox', 'combobox', 'heading', 'dialog', 'list', 'image', 'progressbar', 'navigation'];
    const bare = nodes.filter((n) => !n.ignored && roles.includes(n.role?.value) && !n.name?.value && !(n.role.value === 'list'));
    assert.deepEqual(bare.map((n) => n.role.value), [], `${where}: há itens sem nome para o leitor de tela`);
  };
  const key = async (name, modifiers = 0) => {
    for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: name, code: name, modifiers, windowsVirtualKeyCode: { Tab: 9, Enter: 13, Escape: 27, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 }[name], ...(name === 'Enter' && type === 'keyDown' ? { text: '\r' } : {}) });
  };
  // Nada cortado nem saindo da tela com a letra dobrada; aqui pode rolar.
  const roomy = async (name) => {
    assert.ok(await run('document.documentElement.classList.contains("large")'), `${name}: não percebeu a letra grande`);
    if (shots) await writeFile(join(shots, `${name}.png`), Buffer.from((await send('Page.captureScreenshot')).data, 'base64'));
    const bad = await run(`[...document.querySelectorAll('button, h1, h2, h3, p, input, select, label')].filter((e) => e.offsetHeight && !e.closest('.unseen, .strip') && (() => { const r = e.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1 || (e.tagName !== 'INPUT' && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline'); })()).map((e) => e.id || e.textContent.slice(0, 40))`);
    assert.deepEqual(bad, [], `${name}: cortado com letra grande`);
  };

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${fake})()` });
  // Tudo cabe em uma tela, sem rolar nem a folha de baixo.
  const fits = async (name) => {
    await look(name);
    const [inside, room] = await run('[document.getElementById("main").scrollHeight, document.getElementById("main").clientHeight]');
    assert.ok(inside <= room, `${name}: a folha tem ${inside} px e só cabem ${room}`);
  };
  await size(760);
  await send('Page.navigate', { url });
  await until('document.querySelectorAll("#phrases button").length > 20');
  assert.ok(await run('document.getElementById("use-copied").hidden'), 'atalhos do celular não valem na página');
  await look('1-inicio');

  // Exemplo: não chama o professor, revela só depois de 3 erros e termina com a frase inteira.
  await click('#example');
  await on('learn');
  assert.ok(!(await text('body')).includes('doing'), 'a resposta apareceu antes do ditado');
  await look('2-entender');
  await click('#start');
  await on('dictate');
  await until('window.spoken.length === 1');
  await click('#slow');
  await until('window.spoken.length === 2');
  assert.deepEqual(await run('window.spoken'), [["I'm doing well,", 1], ["I'm doing well,", 0.7]]);
  await write('');
  assert.equal(await text('#result'), '', 'campo vazio não conta como erro');
  for (let i = 1; i <= 3; i++) {
    assert.ok(await run('document.getElementById("reveal").hidden'), `revelar apareceu com ${i - 1} erros`);
    await write('I am dooing');
  }
  assert.match(await text('#says'), /Posso mostrar/);
  assert.ok(!(await text('body')).includes('doing'), 'a correção entregou a palavra');
  await click('#hint');
  await look('3-ditado');
  await click('#reveal');
  assert.match(await text('#slots'), /doing/);
  await write('i am doing well');
  await write('thank you');
  await write('how about you');
  await on('done');
  assert.equal(await text('#final'), "I'm doing well, thank you. How about you?");
  await look('4-pronto');
  assert.equal(await run('window.prompts.length'), 0);

  // Pedido vazio avisa e não gasta uso.
  await click('#done .again');
  await click('[data-goal=understand]');
  assert.match(await text('#error'), /Cole um texto/);
  assert.equal(await run('window.prompts.length'), 0);

  // Pergunta antes da resposta; o texto do modelo aparece como texto, nunca como HTML.
  const explain = 'Em português:\n1. <img src=x onerror="window.hacked=1">Você pode vir?\nDica: Uma dica.';
  const reply = 'Resposta: Sim, posso.\nInglês: Yes, I can.';
  await fill('text', 'Can you come?');
  await answer(explain, 'Pergunta: Você pode ir?', 'Inglês: Yes, I can.');
  await click('[data-goal=understand]');
  await until('document.getElementById("reply").offsetHeight > 0');
  await click('#reply');
  await on('respond');
  await click('#suggest');
  await until('document.getElementById("question-text").textContent === "Você pode ir?"');
  await click('#question .main');
  assert.equal(await run('window.prompts.length'), 2, 'a pergunta do professor precisa de resposta');
  await fill('answer', 'Sim');
  await click('#question .tones button:last-child');
  await click('#question .main');
  await until('document.getElementById("start").offsetHeight > 0');
  assert.match(await run('window.prompts[2]'), /<intencao>\nSim\n<\/intencao>\nJeito: formal/);
  assert.ok(!(await text('body')).includes('Yes'), 'a resposta apareceu antes do ditado');
  assert.equal(await run('window.hacked ?? document.querySelectorAll("#chunks img").length'), 0);

  // Voltar leva à explicação, sem perder a aula; de lá, ao início, onde ela fica entre as últimas.
  await click('#learn .back');
  assert.ok(await run('document.getElementById("reply").offsetHeight > 0'));
  await click('#learn .back');
  await on('ask');
  assert.equal(await text('#recent .strip'), 'Can you come?');

  // Aula ruim: tenta de novo uma única vez e mostra uma saída.
  await fill('text', 'Can you come today?');
  await answer('ruim', 'ruim', explain);
  await run('window.prompts = []');
  await click('[data-goal=teach]');
  await until('/incompleta duas vezes/.test(document.getElementById("error").textContent)');
  assert.equal(await run('window.prompts.length'), 2);
  await on('ask');

  // Pedido repetido e saudação conhecida: respondem na hora, sem novo pedido.
  await run('window.prompts = []');
  for (const known of ['Can you come?', 'Hello, how are you?']) {
    await fill('text', known);
    await click('[data-goal=understand]');
    await until('document.getElementById("reply").offsetHeight > 0');
    await click('#learn .back');
    await on('ask');
  }
  assert.equal(await run('window.prompts.length'), 0);
  await fill('text', 'Can you come today?');

  // Limite do plano atingido.
  await answer({ code: 'rate_limited' });
  await click('[data-goal=understand]');
  await until('/limite do seu plano/.test(document.getElementById("error").textContent)');

  // Treinar o próprio texto: um pedido só.
  await run('window.prompts = []');
  await answer(explain);
  await click('[data-goal=teach]');
  await until('document.getElementById("start").offsetHeight > 0');
  assert.equal(await run('window.prompts.length'), 1);

  // Escrever em inglês, em tela estreita e escura.
  await run('document.querySelector("[data-open=write]").click()');
  await size(390);
  await run('document.documentElement.dataset.theme = "dark"');
  await fill('draft', 'Sim, eu posso.');
  await click('[data-goal=fix]');
  assert.match(await text('#error'), /parece português/);
  await answer("Inglês: Yes, I can.\nDica: 'Can' quer dizer poder.");
  await look('5-escrever-escuro');
  await click('[data-goal=write]');
  await until('document.getElementById("start").offsetHeight > 0');
  assert.ok(await run('document.getElementById("chunks").hidden'));
  await click('#start');
  await on('dictate');
  await write('yes I could');
  await look('6-ditado-escuro');

  // Dentro do app, em uma tela menor que a de um celular comum: texto vindo de outro app, professor e voz do aparelho.
  await size(407, 592);
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${phone})()` });
  await send('Page.navigate', { url: `${url}app.html` });
  await until('/Baixe o professor/.test(document.getElementById("error")?.textContent)');
  assert.equal(await run('document.getElementById("text").value'), 'Can you come?');
  assert.match(await text('#setup'), /Baixar pelo Wi-Fi/);
  assert.match(await text('#privacy'), /não sai do seu celular/);
  await look('7-app-baixar');
  assert.match(await text('#setup-memory'), /4 GB de memória.*talvez não abra/);
  await click('#download');
  await until('document.getElementById("setup").hidden && window.prepared === 6');
  await run('window.dito.reset(); document.getElementById("text").value = ""');
  await fits('8-app-inicio');
  await named('início');

  // Só com o teclado: todo botão visível recebe o foco.
  await run('document.activeElement.blur(); window.reached = new Set(); document.addEventListener("focusin", (e) => window.reached.add(e.target))');
  const stops = await run('[...document.querySelectorAll("header button, main button, main textarea")].filter((e) => e.offsetHeight).length');
  for (let i = 0; i < stops + 3; i++) await key('Tab');
  assert.deepEqual(await run('[...document.querySelectorAll("header button, main button, main textarea")].filter((e) => e.offsetHeight && !window.reached.has(e)).map((e) => e.id || e.textContent)'), []);

  // O botão PT lê em português o que está na tela.
  await run('window.spoken = []');
  await click('.top .listen');
  await until('window.spoken.length === 1');
  assert.deepEqual(await run('window.spoken[0]'), ['Oi! O que vamos ler? Um toque e eu explico.', 1, 'pt']);

  // Apresentação: três passos, e só o último guarda que ela já foi vista.
  await run('window.dito.tour()');
  await on('intro');
  await fits('8a-app-apresentacao');
  await click('#next');
  await fits('8b-app-apresentacao');
  await click('#next');
  assert.match(await text('#intro'), /Sou uma IA/);
  // O último passo leva à ajuda, que mostra cada tarefa com desenhos.
  assert.equal(await text('#skip'), 'Ver como usar');
  await fits('8c-app-apresentacao');
  assert.equal(await run('localStorage.getItem("apresentado")'), null);
  await click('#next');
  await on('ask');
  assert.equal(await run('localStorage.getItem("apresentado")'), '1');

  // Ajuda: todos os passos cabem na tela e nenhum desenho fica cortado.
  const tutorial = async (name) => {
    const topics = await run('[...document.querySelectorAll("#guide .list button")].map((b) => b.textContent)');
    assert.equal(topics.length, 4);
    for (let topic = 0; topic < topics.length; topic++) {
      await run(`document.querySelectorAll("#guide .list button")[${topic}].click()`);
      for (let step = 0; ; step++) {
        await look(`${name}-${topic + 1}-${step + 1}`);
        const where = `${topics[topic]}, passo ${step + 1}`;
        assert.equal(await run('document.activeElement.id'), 'guide-title', `${where}: o foco não foi para o passo novo`);
        if (await run('Boolean(document.querySelector("#guide .shot"))')) {
          assert.ok(await run('(() => { const g = document.getElementById("guide"); return g.scrollHeight <= g.clientHeight; })()'), `${where}: precisa rolar`);
          assert.deepEqual(await run('(() => { const s = document.querySelector("#guide .shot").getBoundingClientRect(); return [...document.querySelectorAll("#guide .shot *")].filter((e) => { const r = e.getBoundingClientRect(); return !e.closest("svg") && r.width && (r.left < s.left || r.right > s.right || r.top < s.top || r.bottom > s.bottom || !e.matches(".aim, :has(.aim)") && e.scrollWidth > e.clientWidth + 3 && getComputedStyle(e).display !== "inline"); }).map((e) => e.textContent); })()'), [], `${where}: desenho cortado`);
          const [balloon, field] = await run('[".balloon", ".field"].map((q) => document.querySelector(`#guide ${q}`)?.getBoundingClientRect()).map((r) => r && [r.top, r.bottom])');
          if (balloon) assert.ok(balloon[1] <= field[0], `${where}: o balão cobre o campo`);
        }
        const next = await run('document.querySelector("#guide .row .main").textContent');
        if (next === 'Entendi') break;
        await click('#guide .row .main');
      }
      while (!(await run('Boolean(document.querySelector("#guide .list"))'))) await click('#guide .row button');
    }
    await click('#guide .row .main');
    assert.ok(!(await run('document.getElementById("guide").open')));
  };
  await click('#help');
  await named('ajuda');
  await look('8d-ajuda');
  await tutorial('8e-ajuda');
  // O botão "voltar" fecha a ajuda sem mexer na aula.
  await click('#help');
  assert.equal(await run('window.dito.back()'), true);
  assert.ok(!(await run('document.getElementById("guide").open')));

  // Por cima dos apps: liga pelos ajustes, e "Ler a tela" passa a ler de verdade.
  await click('#shortcut-card button');
  assert.ok(await run('document.querySelector("dialog").open'));
  await fits('9a-app-por-cima');
  assert.equal(await run('document.getElementById("over-off").offsetHeight'), 0);
  await click('#over-bird');
  await until('document.getElementById("shortcut-card").hidden');
  await click('#read-screen');
  assert.equal(await run('window.read'), 1);
  await run('DitoAndroid.turnOff()');
  await until('!document.getElementById("shortcut-card").hidden');
  await click('[data-open=write]');
  await fits('9-app-escrever');
  await click('[data-open=phrases]');
  await look('10-app-frases');

  // Frase pronta: abre o ditado na hora, sem o professor e sem mostrar o inglês.
  const before = await run('window.asked.length');
  await run('(() => { const f = document.getElementById("find"); f.value = "reuniao"; f.dispatchEvent(new Event("input")); })()');
  assert.equal(await run('document.querySelectorAll("#phrases button").length'), 1);
  assert.ok(!(await text('#phrases')).includes('meeting'));
  await click('#phrases button');
  await on('dictate');
  assert.equal(await run('window.asked.length'), before);

  // Sem som: não fala, dá a primeira letra e o tamanho, e não entrega a palavra.
  await click('#mute');
  await run('window.spoken = []');
  assert.match(await text('#slots'), /_/);
  assert.ok(!(await text('body')).includes('meeting'));
  assert.ok(await run('document.getElementById("hear").hidden'));
  await fits('10b-app-sem-som');
  await named('ditado');
  assert.match(await run('document.querySelector("#slots span").getAttribute("aria-label")'), /^palavra 1, em branco, começa com ., \d+ letras$/);
  // O português lido durante o ditado não entrega o inglês.
  await click('.top .listen');
  await until('window.spoken.length === 1');
  assert.ok(!(await run('window.spoken[0][0]')).includes('meeting'));
  await run('window.spoken = []');
  await write('wrong');
  assert.ok(!(await text('body')).includes('meeting'));
  assert.equal(await run('window.spoken.length'), 0);
  await click('#mute');
  await until('window.spoken.length === 1');
  assert.equal(await run('window.dito.back()'), true);
  await on('ask');

  // Ajustes: a voz escolhida é guardada. Sem permissão, "Ler a tela" leva aos ajustes.
  await click('[data-open=read]');
  await click('#read-screen');
  assert.ok(await run('document.querySelector("dialog").open'));
  await look('11-app-ajustes');
  await named('ajustes');
  assert.equal(await run('document.getElementById("voice").options.length'), 3);
  assert.equal(await text('#update-text'), 'Você tem a versão 0.6.0.');
  await click('#update');
  assert.equal(await text('#update-text'), 'Saiu a versão 0.7.0. Você tem a 0.6.0.');
  assert.equal(await text('#update'), 'Atualizar');
  await click('#update');
  assert.match(await text('#update-text'), /Confirme a instalação/);
  await run('document.getElementById("licenses").open = true');
  await until('/SIL Open Font License/.test(document.querySelector("#licenses pre").textContent)');
  await run('(() => { const v = document.getElementById("voice"); v.value = "c"; v.dispatchEvent(new Event("change")); })()');
  assert.equal(await run('JSON.parse(DitoAndroid.settings()).voice'), 'c');

  // Tela lida: folha por cima do app, só com o inglês; um toque começa a aula, que surge aos poucos.
  await run('window.lessons = ["Em português:\\n1. Você pode vir à minha festa\\n2. no sábado?\\nDica: Uma dica bem curta.", "Significado: festa, comemoração", "Pergunta: Você quer ir à festa?", "Inglês: Yes, I would love to."]');
  await run('window.slow = 700');
  await run('window.arrive({ lines: ["14:32", "Mensagens", "Oi, você viu?", "Can you come to my party on Saturday?", "I will bring the cake and the drinks.", "Digite uma mensagem"] })');
  await on('pick');
  assert.ok(!(await run('document.querySelector("dialog").open')));
  assert.equal(await run('window.over'), true);
  assert.equal(await run('document.querySelectorAll("#lines button").length'), 2);
  await fits('12-app-tela-lida');
  await click('#all-lines');
  assert.equal(await run('document.querySelectorAll("#lines button").length'), 4);
  await run('[...document.querySelectorAll("#lines button")].find((b) => /party/.test(b.textContent)).click()');
  await on('learn');
  assert.match(await text('#chunks'), /Can you come to my party/);
  await until('document.querySelector("#chunks dd").textContent === "Você"');
  assert.equal(await text('#speed'), '', 'o tempo da aula anterior ficou na tela');
  await until('document.getElementById("reply").offsetHeight > 0');
  assert.match(await text('#speed'), /Começou em .* s e terminou em .*8,5 tokens/);
  await fits('13-app-folha');
  await named('aula');
  assert.match(await run('document.getElementById("live").textContent'), /^Aula pronta\. Você pode vir à minha festa no sábado\?/);
  assert.ok(await run('document.getElementById("sheet-says").contains(document.activeElement)'), 'na folha, o foco foi para um título escondido');
  await run('window.spoken = []');
  await click('#sheet-top .listen');
  await until('window.spoken.length === 1');
  assert.match(await run('window.spoken[0][0]'), /Você pode vir à minha festa no sábado\?/);

  // Palavra tocada: fala na hora e explica; a segunda vez não pergunta ao professor.
  await run('[...document.querySelectorAll(".tap")].find((w) => w.textContent === "party").click()');
  await until('document.querySelector("#word p").textContent === "festa, comemoração"');
  assert.match(await run('window.asked.at(-1).turn'), /Palavra: party$/);
  assert.equal(await run('window.asked.at(-1).marks'), 'Significado:');
  const words = await run('window.asked.length');
  await run('[...document.querySelectorAll(".tap")].find((w) => w.textContent === "party").click()');
  assert.equal(await run('window.asked.length'), words);
  await click('#expand');
  assert.equal(await run('window.over'), false);
  await fits('14-app-entender');

  // Refazer: pede de novo, mesmo com a resposta guardada, e mostra a nova.
  await run('window.lessons.unshift("Em português:\\n1. Você consegue vir à minha festa\\n2. no sábado?")');
  await click('#redo');
  await until('/consegue/.test(document.getElementById("chunks").textContent) && document.getElementById("reply").offsetHeight > 0');
  assert.equal(await run('window.asked.at(-1).retry'), true);
  await run('window.lessons.unshift("Em português:\\n1. Você pode vir à minha festa\\n2. no sábado?")');
  await click('#redo');
  await until('/pode vir/.test(document.getElementById("chunks").textContent) && document.getElementById("reply").offsetHeight > 0');
  await click('#copy-pt');
  await until('window.copied === "Você pode vir à minha festa no sábado?"');

  await click('#reply');
  await on('respond');
  await fits('15-app-responder');
  await click('#suggest');
  await until('document.getElementById("question-text").textContent === "Você quer ir à festa?"');
  await fill('answer', 'Quero sim');
  await click('#question .main');
  await until('document.getElementById("start").offsetHeight > 0');
  await fits('16-app-resposta');
  await run('window.spoken = []');
  await click('#start');
  await until('window.spoken.length === 1');
  // Escrever no chat: pede a permissão, explica uma vez e confere o que é digitado fora.
  await click('#dictate .in-chat');
  assert.ok(await run('document.getElementById("settings-title").closest("dialog").open'), 'sem permissão, precisa abrir os ajustes');
  await click('#close-settings');
  await run('(() => { const old = DitoAndroid.settings; DitoAndroid.settings = () => JSON.stringify({ ...JSON.parse(old()), reader: true }); })()');
  await click('#dictate .in-chat');
  assert.ok(await run('document.getElementById("consent-title").closest("dialog").open && !window.followed'), 'precisa explicar antes de acompanhar');
  await look('17a-app-chat');
  await click('#allow-chat');
  assert.equal(await run('window.followed'), 1);
  const typing = (value, settled) => run(`JSON.stringify(window.dito.typed(${JSON.stringify(value)}, ${settled}))`).then(JSON.parse);
  assert.match((await typing('', true)).text, /Quero sim/);
  assert.equal((await typing('Yes, I wuld', true)).text, 'Olhe de novo a palavra "wuld".');
  assert.match(await run('window.dito.clue().text'), /começa com "w" e tem 5 letras/);
  await run('window.spoken = []; window.dito.hear()');
  await until('window.spoken.length === 1');
  assert.equal(await run('window.spoken[0][0]'), 'Yes, I would love to.');
  assert.ok(!JSON.stringify([await typing('yes', true), await typing('yes i love', true)]).includes('would'), 'o balão entregou a palavra');
  await write('yes I wood love to');
  await fits('17-app-ditado');
  await size(407, 330);
  await look('18-app-teclado');
  assert.ok(await run('["typed", "result"].every((id) => document.getElementById(id).getBoundingClientRect().bottom <= innerHeight)'), 'o teclado esconde o campo ou a correção');
  await size(407, 592);
  await write('yes I would love to');
  await on('done');
  await fits('19-app-pronto');
  await click('#copy');
  await until('window.copied === "Yes, I would love to."');

  // Voltar: da aula para a lista, e da lista para o app de antes.
  await run('window.dito.back()');
  await on('pick');
  assert.equal(await run('window.dito.back()'), false);

  // Corrigir: mostra onde está o erro antes de mostrar a frase certa.
  await click('[data-open=write]');
  await run('window.lessons = ["Corrigido: She doesn\'t like coffee.\\nDica: Com \'she\', use \'doesn\\\'t\'.", "Corrigido: See you!\\nDica: Está certo!"]');
  await fill('draft', 'She dont like coffee');
  await click('[data-goal=fix]');
  await until('document.getElementById("show-fixed").offsetHeight > 0');
  assert.equal(await run('document.querySelector("#mine .wrong").textContent'), 'dont');
  assert.ok(!(await text('#main')).includes("She doesn't"), 'a correção apareceu antes da hora');
  assert.match(await text('#why'), /'do' vira 'does'/);
  await fits('20-app-corrigir');
  await click('#show-fixed');
  assert.equal(await text('#fixed'), "She doesn't like coffee.");
  assert.match(await text('#why'), /"dont" vira "doesn't"/);
  await click('#copy-fixed');
  await until('window.copied === "She doesn\'t like coffee."');
  await click('#fix .back');
  await fill('draft', 'see you');
  await click('[data-goal=fix]');
  await until('document.getElementById("says").textContent === "Está certo!"');

  // Texto copiado: em português vai para "Escrever"; vazio avisa.
  await run('window.arrive({ text: "Oi, você pode vir hoje?", copied: true })');
  assert.equal(await run('document.getElementById("draft").value'), 'Oi, você pode vir hoje?');
  await run('window.arrive({ text: "", copied: true })');
  assert.match(await text('#error'), /ainda não copiou/);

  // Letra do aparelho no dobro: nada cortado, e a tela rola.
  letters = 2;
  await send('Page.navigate', { url: `${url}app.html` });
  await until('window.dito?.tour && document.documentElement.classList.contains("large") && document.getElementById("text").value');
  await run('window.dito.reset()');
  await roomy('21-grande-baixar');
  await click('#download');
  await until('document.getElementById("setup").hidden');
  await roomy('22-grande-inicio');
  await click('[data-open=write]');
  await roomy('23-grande-escrever');
  await click('[data-open=phrases]');
  await roomy('24-grande-frases');
  await click('#phrases button');
  await on('dictate');
  await write('wrong');
  await roomy('25-grande-ditado');
  await run('window.dito.back()');
  await run('window.lessons = ["Em português:\\n1. Você pode vir à minha festa\\n2. no sábado?"]; window.arrive({ lines: ["Can you come to my party on Saturday?"] })');
  await on('pick');
  await roomy('26-grande-lista');
  await click('#lines button');
  await until('document.getElementById("reply").offsetHeight > 0');
  await roomy('27-grande-folha');
  await click('#expand');
  await roomy('28-grande-aula');
  await click('#reply');
  await on('respond');
  await roomy('29-grande-responder');
  await run('window.dito.tour()');
  await roomy('30-grande-apresentacao');
  await click('#gear');
  await roomy('31-grande-ajustes');
  await click('#close-settings');
  await click('#help');
  await click('#guide .list button');
  await roomy('31b-grande-ajuda');
  letters = 1;

  // Versão simples do Android: lê a tela e confere o chat pela captura; nada da Acessibilidade aparece.
  await size(407, 592);
  await send('Page.navigate', { url: `${url}app.html?simples` });
  await until('window.dito?.reset && document.querySelectorAll("#phrases button").length > 20');
  await run('window.dito.reset()');
  await look('33-simples-inicio');
  assert.ok(await run('document.getElementById("read-screen").offsetHeight') > 0);
  await click('#gear');
  assert.equal(await run('document.getElementById("reader-option").offsetHeight'), 0);
  await click('#close-settings');
  await click('[data-open=phrases]');
  await click('#phrases button');
  await on('dictate');
  await click('#dictate .in-chat');
  assert.ok(await run('document.getElementById("settings-title").closest("dialog").open'), 'desligado, precisa abrir os ajustes');
  await run('(() => { const old = DitoAndroid.settings; DitoAndroid.settings = () => JSON.stringify({ ...JSON.parse(old()), over: true, floats: false }); })()');
  await until('!document.getElementById("over-bird").hidden && document.getElementById("over-note").hidden');
  await run('(() => { const old = DitoAndroid.settings; DitoAndroid.settings = () => JSON.stringify({ ...JSON.parse(old()), floats: true }); })()');
  await until('document.getElementById("over-bird").hidden');
  await click('#close-settings');
  await run('localStorage.removeItem("chat-imagem"); window.followed = 0');
  await click('#dictate .in-chat');
  assert.match(await text('#consent-text'), /Conferir/);
  await look('34-simples-chat');
  await click('#allow-chat');
  assert.equal(await run('window.followed'), 1);
  const seen = (...lines) => run(`JSON.stringify(window.dito.seen(${JSON.stringify([['Did you see it?', 300], ...lines].map(([words, top]) => ({ text: words, left: 60, top, bottom: top + 40 })))}))`).then(JSON.parse);
  await run('window.spoken = []; window.dito.begin()');
  await until('window.spoken.length === 1');
  assert.equal((await seen()).state, 'lost');
  assert.equal(await run('window.dito.reveal()'), null, 'mostrou a frase sem três erros');
  for (let i = 1; i <= 3; i++) {
    const answer = await seen(['Sorry for the lete', 1500]);
    assert.equal(answer.text, 'Olhe de novo a palavra "lete".');
    assert.equal(answer.show, i === 3);
    assert.ok(!JSON.stringify(answer).includes('late'), 'o cartão entregou a palavra');
  }
  assert.match(await run('window.dito.reveal().text'), /late/);
  await run('window.spoken = []');
  const next = await seen(['Sorry for the late', 1500]);
  assert.equal(`${next.state} ${next.show}`, 'going false');
  await until('window.spoken.length === 1');
  assert.equal((await seen(['Sorry for the late reply', 1500])).state, 'done');
  await on('done');
  // "Escrever", na arara: começa uma frase nova ou responde o que acabou de ser lido.
  await run('window.arrive({ write: true })');
  assert.ok(await run('document.getElementById("draft").offsetHeight > 0 && document.activeElement.id === "draft"'));
  await run('document.getElementById("download").click()');
  await until('document.getElementById("setup").hidden');
  await run('window.lessons = ["Em português:\\n1. Você pode vir à minha festa\\n2. no sábado?"]; window.arrive({ text: "Can you come to my party on Saturday?" })');
  await until('document.getElementById("reply").offsetHeight > 0');
  await run('window.arrive({ write: true })');
  await on('respond');

  // Ajuda do Windows, na janela do computador.
  await size(420, 640);
  await run('import("./guide.js").then(({ guide }) => { document.getElementById("guide").remove(); guide("computador")(); })');
  await tutorial('35-ajuda-pc');

  // Windows: marcar a área só com o teclado.
  await size(1280, 720);
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.calls = []; window.ditoPC = { call: (name, value) => window.calls.push([name, value]) };' });
  await send('Page.navigate', { url: `${url}marcar.html` });
  await until('document.getElementById("use")');
  await key('ArrowUp');
  assert.deepEqual(await run('[area.x, area.y, area.width, area.height]'), [380, 280, 520, 160]);
  await key('ArrowUp');
  await key('ArrowLeft', 2);
  await key('ArrowRight', 8);
  if (shots) await look('32-marcar-teclado');
  await key('Enter');
  assert.deepEqual(await run('window.calls'), [['area', { x: 376, y: 256, width: 544, height: 160 }]]);
  await key('Escape');
  assert.equal(await run('window.calls.at(-1)[0]'), 'unmark');

  assert.deepEqual(errors, []);
  console.log('Página: todas as aulas de teste passaram.');
} finally {
  socket?.close();
  edge.kill();
  server.close();
  server.closeAllConnections();
  await wait(800);
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 400 }).catch(() => console.warn(`Pasta temporária não apagada: ${profile}`));
}
