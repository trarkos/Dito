// Abre o app instalado, baixa o professor, faz aulas de verdade, lê uma área da tela, fala e pausa.
// Uso: node tests/app.mjs caminho/Papadito.exe pasta-das-imagens
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const [program, out] = process.argv.slice(2).map((path) => resolve(path));
mkdirSync(out, { recursive: true });
const script = (name) => fileURLToPath(new URL(name, import.meta.url));
const powershell = (...args) => ['powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', ...args]];
const photo = (name) => spawnSync(...powershell('-File', script('foto.ps1'), join(out, `${name}.png`)));
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const begin = Date.now();
const log = (text) => console.log(`[${Math.round((Date.now() - begin) / 1000)} s] ${text}`);
const PORT = 9333;

// Uma pasta com acento, como em muitos nomes de usuário.
const data = mkdtempSync(join(tmpdir(), 'joão dito '));
const message = spawn(...powershell('-File', script('janela.ps1')), { stdio: 'inherit' });
await wait(3000);
const app = spawn(program, [`--remote-debugging-port=${PORT}`, '--remote-allow-origins=*'], { env: { ...process.env, DITO_TESTE: data }, stdio: 'inherit' });

const connect = async (page) => {
  let target;
  for (let i = 0; i < 120 && !target; i++) {
    const list = await fetch(`http://127.0.0.1:${PORT}/json`).then((r) => r.json()).catch(() => []);
    target = list.find(({ url }) => url.endsWith(page));
    if (!target) await wait(250);
  }
  assert.ok(target, `${page} não abriu`);
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((done, bad) => { socket.onopen = done; socket.onerror = bad; });
  let last = 0;
  const calls = new Map();
  socket.onmessage = ({ data: raw }) => {
    const { id, result, error, method, params } = JSON.parse(raw);
    if (method === 'Runtime.exceptionThrown') console.log('ERRO NA TELA', params.exceptionDetails.exception?.description);
    if (error) calls.get(id)?.bad(new Error(error.message));
    else calls.get(id)?.done(result);
    calls.delete(id);
  };
  const send = (method, params = {}) => new Promise((done, bad) => {
    calls.set(++last, { done, bad });
    socket.send(JSON.stringify({ id: last, method, params }));
  });
  await send('Runtime.enable');
  const run = async (expression) => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  const until = async (expression, seconds = 20) => {
    for (const end = Date.now() + seconds * 1000; Date.now() < end; await wait(250)) if (await run(expression)) return;
    throw new Error(`Não aconteceu: ${expression}\nTela: ${await run('document.body.innerText')}`);
  };
  return { send, run, until, click: (selector) => run(`document.querySelector(${JSON.stringify(selector)}).click()`), text: (selector) => run(`document.querySelector(${JSON.stringify(selector)}).innerText`) };
};
const seen = (id) => `document.getElementById('${id}').offsetHeight > 0`;
const running = () => spawnSync('tasklist', ['/FI', 'IMAGENAME eq dito-motor.exe'], { encoding: 'utf8' }).stdout.includes('dito-motor');

let failed = false;
try {
  const panel = await connect('index.html');
  const bar = await connect('barra.html');
  await panel.until(seen('intro'));
  await wait(1000);
  photo('0-apresentacao');
  await panel.click('#skip');
  await panel.until(seen('setup'));
  await wait(1000);
  photo('1-abrir');
  assert.ok(await bar.run('(() => { const { left, right } = document.getElementById("bar").getBoundingClientRect(); return left >= 0 && right <= innerWidth; })()'), 'a barra está cortada');
  assert.equal(await panel.run('document.fonts.ready.then(() => document.fonts.check("16px \'Baloo 2\'"))'), true, 'a fonte não carregou');
  assert.equal(await panel.run('fetch("https://example.com").then(() => "saiu", () => "bloqueado")'), 'bloqueado', 'a tela tem acesso à internet');

  log('Voz: exemplo pronto, antes de baixar o professor');
  await panel.click('#example');
  await panel.click('#start');
  await panel.until('Number(document.body.dataset.spoken) > 0.3', 60);
  log(`Voz: ${await panel.run('document.body.dataset.spoken')} s de áudio`);
  photo('2-ditado');

  log('Baixando o professor pelo app');
  await panel.run('window.dito.reset()');
  await panel.click('#download');
  await panel.until('document.getElementById("setup").hidden', 900);
  log('Professor pronto');

  spawnSync(...powershell('-Command', "Set-Clipboard 'I got the job!'"));
  await panel.click('#use-copied');
  await panel.until(seen('reply'), 240);
  log(`Texto copiado: ${await panel.text('#speed')}`);
  assert.match(await panel.text('#chunks'), /emprego|trabalho|vaga/i);
  await panel.click('#reply');
  await panel.click('#suggest');
  await panel.until(seen('start'), 120);
  log(`Resposta: ${await panel.text('#speed')}`);
  photo('3-resposta');

  log('Marcar uma área da tela');
  await panel.run('window.dito.reset()');
  await wait(20_000); // deixa os outros pedidos prontos
  await bar.click('#mark');
  const area = await connect('marcar.html');
  await wait(1500);
  const mouse = (type, x, y) => area.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
  const scale = await area.run('devicePixelRatio');
  const at = (value) => Math.round(value / scale);
  await mouse('mousePressed', at(30), at(110));
  await mouse('mouseMoved', at(300), at(180));
  await mouse('mouseMoved', at(570), at(230));
  await mouse('mouseReleased', at(570), at(230));
  await area.until(seen('tools'));
  photo('4-marcar');
  // A janela fecha durante a resposta, então não dá para esperar por ela.
  area.click('#use').catch(() => {});
  await panel.until('document.getElementById("text").value.includes("report")', 40);
  assert.equal(await panel.run('document.getElementById("text").value'), 'Could you send me the report before lunch?');
  await panel.until(seen('reply'), 120);
  log(`Área da tela: ${await panel.text('#speed')}`);
  assert.match(await panel.text('#chunks'), /relatório/i);
  photo('5-aula-da-tela');

  log('Marcar só com o teclado');
  await panel.run('window.dito.reset()');
  await bar.click('#mark');
  const again = await connect('marcar.html');
  await wait(1500);
  const press = async (key, code, modifiers = 0) => {
    await again.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, modifiers, windowsVirtualKeyCode: code, ...(key === 'Enter' ? { text: '\r' } : {}) });
    if (key !== 'Enter') await again.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, modifiers, windowsVirtualKeyCode: code });
  };
  // Leva a marcação até a mensagem, no alto à esquerda.
  await press('ArrowUp', 38);
  for (let i = 0; i < 40; i++) await press('ArrowLeft', 37);
  for (let i = 0; i < 40 && await again.run('area.y') > at(100); i++) await press('ArrowUp', 38);
  for (let i = 0; i < 40 && await again.run('area.x + area.width') < at(600); i++) await press('ArrowRight', 39, 8);
  photo('6-marcar-teclado');
  press('Enter', 13).catch(() => {});
  await panel.until('document.getElementById("text").value.includes("report")', 40);

  log('Letra maior');
  await panel.run('window.dito.reset()');
  await panel.run('window.ditoPC.call("letters", 1.5)');
  await panel.until('devicePixelRatio >= 1.5');
  await wait(1000);
  photo('7-letra-maior');
  assert.ok(await panel.run(seen('gear')), 'os ajustes sumiram com a letra maior');
  const whole = '(() => { const { left, right, top, bottom } = document.getElementById("bar").getBoundingClientRect(); return left >= 0 && right <= innerWidth && top >= 0 && bottom <= innerHeight; })()';
  assert.ok(await bar.run(whole), 'a barra ficou cortada com a letra maior');
  await bar.click('#mark');
  const big = await connect('marcar.html');
  await wait(1500);
  const ratio = await big.run('devicePixelRatio');
  for (const [type, x, y] of [['mousePressed', 30, 110], ['mouseMoved', 300, 180], ['mouseMoved', 570, 230], ['mouseReleased', 570, 230]]) await big.send('Input.dispatchMouseEvent', { type, x: Math.round(x / ratio), y: Math.round(y / ratio), button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
  await big.until(seen('tools'));
  photo('8-marcar-letra-maior');
  big.click('#use').catch(() => {});
  await panel.until('document.getElementById("text").value === "Could you send me the report before lunch?"', 40);
  await panel.run('window.dito.reset()');
  await panel.run('window.ditoPC.call("letters", 2)');
  await panel.until('devicePixelRatio >= 2');
  await wait(1000);
  photo('9-letra-dobrada');
  assert.ok(await panel.run(seen('gear')), 'os ajustes sumiram com a letra dobrada');
  assert.ok(await bar.run(whole), 'a barra ficou cortada com a letra dobrada');
  assert.ok(await panel.run('document.documentElement.scrollWidth <= innerWidth'), 'a janela não acompanhou a letra maior');
  log(`Vozes em português no Windows: ${await panel.run('speechSynthesis.getVoices().filter((v) => v.lang.startsWith("pt")).length')}; memória informada: ${await panel.run('window.dito.memory')} GB`);
  await panel.run('window.ditoPC.call("letters", 1)');

  log('Pausar');
  assert.ok(running(), 'o motor deveria estar aberto');
  await bar.click('#pause');
  await panel.until('document.getElementById("read-screen").disabled');
  await wait(1500);
  assert.ok(!running(), 'pausado, o motor continuou aberto');
  await bar.click('#pause');
  await panel.until('!document.getElementById("read-screen").disabled');

  log('Sair');
  panel.run('window.ditoPC.call("quit")').catch(() => {});
  for (let i = 0; i < 40 && app.exitCode === null; i++) await wait(250);
  assert.equal(app.exitCode, 0, 'o app não fechou direito');
  assert.ok(!running(), 'o motor ficou aberto depois de sair');
  log('Computador: tudo certo.');
} catch (error) {
  failed = true;
  photo('falha');
  console.error(error);
} finally {
  message.kill();
  app.kill();
}
process.exit(failed ? 1 : 0);
