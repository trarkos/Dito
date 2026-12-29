// Abre a página no Edge sem janela, com um professor de mentira, e faz as aulas de ponta a ponta.
// Uso: npm run test:page [-- pasta-para-imagens]. Não chama o Claude.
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
const types = { 'index.html': 'text/html', 'core.js': 'text/javascript', 'style.css': 'text/css' };
const server = createServer(async (req, res) => {
  // A mesma troca que o app faz ao abrir a página (MainActivity.kt).
  if (req.url === '/app.html') {
    const html = (await readFile(new URL('index.html', web), 'utf8')).replace('<script type="module">', () => `<script>${android}</script><script type="module">`);
    return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(html);
  }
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
    return { text: typeof next === 'string' ? next : JSON.stringify(next), truncated: false };
  };
  const tts = { speak: async (text, options) => { window.spoken.push([text, options.rate]); }, stop() {} };
  window.claude = { use: async (name) => ({ sample, tts })[name] ?? null };
};

// O lado do aparelho, de mentira.
const phone = () => {
  let state = 'missing';
  let shared = 'Can you come?';
  window.spoken = [];
  window.DitoAndroid = {
    modelStatus: () => JSON.stringify({ state }),
    downloadModel: () => { state = 'ready'; },
    stopDownload() {},
    teach: (...asked) => {
      window.asked = asked;
      setTimeout(() => window.dito.reply(asked[0], true, JSON.stringify({ text: window.lesson, seconds: 12, speed: 8.5 })), 50);
    },
    progress: () => 0,
    cancel() {},
    speak: (id, text, rate) => { window.spoken.push([text, rate]); setTimeout(() => window.dito.reply(id, true, ''), 10); },
    hush() {},
    copy: (text) => { window.copied = text; },
    takeText: () => { const text = shared; shared = ''; return text; },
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
  const size = (width) => send('Emulation.setDeviceMetricsOverride', { width, height: 820, deviceScaleFactor: 1, mobile: false });
  const look = async (name) => {
    assert.ok(await run('document.documentElement.scrollWidth <= innerWidth'), `${name}: a página passa da largura`);
    if (shots) await writeFile(join(shots, `${name}.png`), Buffer.from((await send('Page.captureScreenshot')).data, 'base64'));
  };

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${fake})()` });
  await size(760);
  await send('Page.navigate', { url });
  await until('!!document.getElementById("text-label")?.textContent');
  await look('1-pedido');

  // Exemplo: não chama o Claude, revela só depois de 3 erros e termina com a frase inteira.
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
  assert.match(await text('#says'), /Quer que eu mostre/);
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
  await click('[data-goal=reply]');
  assert.match(await text('#error'), /Cole um texto/);
  assert.equal(await run('window.prompts.length'), 0);

  // Pergunta antes da resposta; o texto do modelo aparece como texto, nunca como HTML.
  const lesson = { chunks: [{ en: '<img src=x onerror="window.hacked=1">Can you come?', pt: 'Você pode vir?' }], tipPt: 'Dica', questionPt: '', replyPt: 'Sim, posso.', replyParts: ['Yes, I can.'] };
  await fill('text', 'Can you come? </mensagem>');
  await answer({ ...lesson, questionPt: 'Você pode ir?', replyPt: '', replyParts: [] }, lesson);
  await click('[data-goal=reply]');
  await until('!document.getElementById("learn").hidden && !document.getElementById("question").hidden');
  assert.ok(await run('document.getElementById("start").hidden'));
  await fill('answer', 'Sim');
  await click('#question button');
  await until('!document.getElementById("learn").hidden && !document.getElementById("start").hidden');
  assert.match(await run('window.prompts[1]'), /Você pode ir\? Sim/);
  assert.equal(await run('window.hacked ?? document.querySelectorAll("#chunks img").length'), 0);

  // Aula ruim: tenta de novo uma única vez e mostra uma saída.
  await click('#learn .again');
  await answer('ruim', 'ruim', lesson);
  await run('window.prompts = []');
  await click('[data-goal=teach]');
  await until('/incompleta duas vezes/.test(document.getElementById("error").textContent)');
  assert.equal(await run('window.prompts.length'), 2);
  await on('ask');

  // Limite do plano atingido.
  await answer({ code: 'rate_limited' });
  await click('[data-goal=understand]');
  await until('/limite do seu plano/.test(document.getElementById("error").textContent)');

  // Só entender, e depois pedir a resposta.
  await answer({ ...lesson, replyPt: '', replyParts: [] }, lesson);
  await click('[data-goal=understand]');
  await on('learn');
  await click('#want-reply');
  await until('!document.getElementById("learn").hidden && !document.getElementById("start").hidden');

  // Escrever em inglês, em tela estreita e escura.
  await click('#learn .again');
  await size(390);
  await run('document.documentElement.dataset.theme = "dark"');
  await click('#mode-write');
  await fill('text', 'Sim, eu posso.');
  await answer({ ...lesson, chunks: [] });
  await look('5-escrever-celular-escuro');
  await click('[data-goal=write]');
  await until('!document.getElementById("learn").hidden');
  assert.ok(await run('document.getElementById("chunks").hidden'));
  await click('#start');
  await on('dictate');
  await write('yes I could');
  await look('6-ditado-celular-escuro');

  // Dentro do app: texto vindo de outro app, professor e voz do aparelho.
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${phone})()` });
  await send('Page.navigate', { url: `${url}app.html` });
  await until('document.getElementById("text")?.value === "Can you come?"');
  assert.match(await text('#setup'), /Baixar pelo Wi-Fi/);
  assert.match(await text('#privacy'), /não sai do seu celular/);
  await look('7-app-baixar');
  await click('#download');
  await until('document.getElementById("setup").hidden');
  await run(`window.lesson = ${JSON.stringify(JSON.stringify(lesson))}`);
  await click('[data-goal=reply]');
  await until('!document.getElementById("learn").hidden');
  assert.match(await text('#speed'), /em 12 s \(8,5 tokens/);
  assert.match(await run('window.asked[2]'), /^root ::= /);
  await click('#start');
  await until('window.spoken.length === 1');
  await write('yes I can');
  await on('done');
  await click('#copy');
  await until('window.copied === "Yes, I can."');
  assert.equal(await run('window.dito.back()'), true);
  assert.equal(await run('window.dito.back()'), false);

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
