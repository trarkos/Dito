// Papadito para Windows: barra, marcação da tela e painel da aula. Não digita, não clica e não envia nada em outro programa.
import { app, BrowserWindow, clipboard, desktopCapturer, globalShortcut, ipcMain, Menu, nativeImage, net, protocol, screen, session, Tray, utilityProcess } from 'electron';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { totalmem } from 'node:os';
import { basename, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { joinLines, toPixels, validArea } from './area.mjs';
import { Model } from './model.mjs';
import { Motor, savedName } from './motor.mjs';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const packed = app.isPackaged ? process.resourcesPath : null;
const WEB = packed ? join(packed, 'web') : here('../../web/');
const FONTS = packed ? join(packed, 'fonts') : here('../../android/app/src/main/assets/fonts/');
const MOTOR = packed ? join(packed, 'motor', 'dito-motor.exe') : here('../motor/dito-motor.exe');
const VOICE = packed ? join(packed, 'voz') : here('../voz/');
const DATA = process.env.DITO_TESTE || join(process.env.LOCALAPPDATA || app.getPath('appData'), 'Papadito');
app.setPath('userData', DATA);
mkdirSync(join(DATA, 'prontos'), { recursive: true });

const VOICES = [
  { id: 'af_heart', name: 'Americana 1' }, { id: 'af_bella', name: 'Americana 2' }, { id: 'am_michael', name: 'Americana 3' },
  { id: 'bf_emma', name: 'Britânica 1' }, { id: 'bm_george', name: 'Britânica 2' },
];
const KEYS = ['Ctrl+Alt', 'Ctrl+Shift'];
const LETTERS = [1, 1.25, 1.5, 2];

// ---- Ajustes: só voz, teclas e tamanho das letras. Nenhum texto é guardado.
const settingsFile = join(DATA, 'ajustes.json');
let saved = { voice: VOICES[0].id, keys: KEYS[0], letters: 1 };
try {
  const found = JSON.parse(readFileSync(settingsFile, 'utf8'));
  if (VOICES.some(({ id }) => id === found.voice)) saved.voice = found.voice;
  if (KEYS.includes(found.keys)) saved.keys = found.keys;
  if (LETTERS.includes(found.letters)) saved.letters = found.letters;
} catch { /* primeira abertura */ }
const save = (changes) => {
  Object.assign(saved, changes);
  writeFileSync(settingsFile, JSON.stringify(saved));
};

const model = new Model(DATA, (url, options) => net.fetch(url, options));
const motor = new Motor(MOTOR, DATA);
let bases = [];
let paused = false;
let busyKeys = [];
let bar;
let panel;
let tray;
let marking = [];
let quitting = false;

// ---- Voz e leitura de imagem, cada uma em um processo próprio.
class Helper {
  constructor(kind, ...args) { Object.assign(this, { kind, args, child: null, last: 0, waiting: new Map() }); }

  ask(order) {
    if (!this.child) {
      const child = utilityProcess.fork(here('worker.mjs'), [this.kind, ...this.args], { serviceName: `Papadito ${this.kind}`, stdio: process.env.DITO_TESTE ? 'inherit' : 'ignore' });
      child.on('message', ({ id, value, error }) => {
        const call = this.waiting.get(id);
        this.waiting.delete(id);
        if (error) call?.reject(new Error(error));
        else call?.resolve(value);
      });
      child.on('exit', () => { if (this.child === child) this.close(); });
      this.child = child;
    }
    return new Promise((resolve, reject) => {
      const id = ++this.last;
      this.waiting.set(id, { resolve, reject });
      this.child.postMessage({ id, ...order });
    });
  }

  close() {
    const { child } = this;
    this.child = null;
    child?.kill();
    for (const { reject } of this.waiting.values()) reject(new Error('fechado'));
    this.waiting.clear();
  }
}
const ocr = new Helper('ocr');
const voice = new Helper('voz', VOICE);
// Falas recentes, para "Ouvir" de novo responder na hora. Somem ao fechar ou pausar.
const spoken = new Map();
const speak = async ({ text, rate }) => {
  const key = `${saved.voice} ${rate} ${text}`;
  if (!spoken.has(key)) {
    const sound = await voice.ask({ text, rate, voice: saved.voice });
    if (paused) throw new Error('pausado');
    spoken.set(key, sound);
    if (spoken.size > 20) spoken.delete(spoken.keys().next().value);
  }
  return spoken.get(key);
};

// ---- Janelas
const window = (page, options) => {
  const view = new BrowserWindow({
    show: false, title: 'Papadito', icon: here('../pages/icon.png'), ...options,
    webPreferences: { preload: here('preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required', additionalArguments: [`--memoria=${(totalmem() / 2 ** 30).toFixed(1)}`] },
  });
  view.setMenu(null);
  view.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  view.webContents.on('will-navigate', (event) => event.preventDefault());
  view.loadURL(`dito://app/${page}`);
  return view;
};
const status = () => ({ paused, keys: saved.keys, busyKeys, allKeys: KEYS, letters: saved.letters, allLetters: LETTERS, voice: saved.voice, voices: VOICES, model: model.status() });
const tell = () => { for (const view of [bar, panel]) if (view && !view.isDestroyed()) view.webContents.send('status', status()); };

const placePanel = (width) => {
  const { workArea } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const height = Math.min(Math.round(720 * saved.letters), workArea.height - Math.round(84 * saved.letters) - 28); // sem cobrir a barra
  panel.setBounds({ x: workArea.x + workArea.width - width - 20, y: workArea.y + Math.max(8, Math.round((workArea.height - 84 * saved.letters - 16 - height) / 2)), width, height });
};
const placeBar = ({ workArea }) => {
  const width = Math.min(Math.round(740 * saved.letters), workArea.width);
  const height = Math.round(84 * saved.letters);
  bar.setBounds({ x: workArea.x + Math.round((workArea.width - width) / 2), y: workArea.y + workArea.height - height - 8, width, height });
};
/** Letra maior: as janelas crescem junto, até onde a tela deixa. O zoom vale para todas as telas do app. */
const setLetters = () => {
  const { workArea } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  for (const view of [bar, panel]) view.webContents.setZoomFactor(saved.letters);
  placeBar(screen.getDisplayMatching(bar.getBounds()));
  placePanel(Math.min(Math.round(440 * saved.letters), workArea.width - 40));
};
const showPanel = () => {
  if (!panel.isVisible()) placePanel(panel.getSize()[0]);
  panel.show();
  panel.focus();
};
const arrive = (what) => {
  showPanel();
  panel.webContents.send('arrive', what);
};

// ---- Marcar a tela
const endMarking = () => {
  for (const view of marking) if (!view.isDestroyed()) view.destroy();
  marking = [];
};
const mark = () => {
  if (paused || marking.length) return;
  panel.hide();
  bar.hide();
  marking = screen.getAllDisplays().map((display) => {
    const view = window('marcar.html', { ...display.bounds, frame: false, transparent: true, hasShadow: false, resizable: false, movable: false, skipTaskbar: true, enableLargerThanScreen: true, fullscreenable: false });
    view.display = display;
    view.setAlwaysOnTop(true, 'screen-saver');
    view.once('ready-to-show', () => {
      view.setBounds(display.bounds);
      view.show();
      if (display.id === screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).id) view.focus();
    });
    return view;
  });
};
/** Tira uma imagem da tela, separa só o pedaço marcado e lê. A imagem nunca vai para o disco. */
const readArea = async (view, area) => {
  const { display } = view;
  const zoom = view.webContents.getZoomFactor(); // com letra maior, a página mede em pontos maiores
  endMarking();
  if (!validArea(area)) return stopMarking();
  await new Promise((resolve) => setTimeout(resolve, 250));
  let text = '';
  try {
    const thumbnailSize = { width: Math.round(display.size.width * display.scaleFactor), height: Math.round(display.size.height * display.scaleFactor) };
    const shots = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize });
    const shot = shots.find((source) => source.display_id === String(display.id)) ?? (shots.length === 1 ? shots[0] : null);
    if (!shot || shot.thumbnail.isEmpty()) throw new Error('sem imagem');
    const image = shot.thumbnail.crop(toPixels(area, { width: display.size.width / zoom, height: display.size.height / zoom }, shot.thumbnail.getSize())).toPNG();
    bar.showInactive();
    arrive({ reading: true });
    text = joinLines(await ocr.ask({ image }));
  } catch {
    bar.showInactive();
    if (!paused) arrive({ problem: 'Não consegui ler esta área. Tente de novo ou copie o texto.' });
    return;
  }
  if (paused) return;
  arrive(text ? { text } : { problem: 'Não achei texto nesta área. Marque de novo, um pouco maior.' });
};
const stopMarking = () => {
  endMarking();
  bar.showInactive();
};

const setPaused = (on) => {
  paused = on;
  if (paused) {
    if (marking.length) stopMarking();
    motor.close();
    voice.close();
    ocr.close();
    spoken.clear();
  } else if (model.ready() && bases.length) motor.prepare(bases);
  tell();
};

const ACTIONS = { T: () => arrive({}), A: mark, P: () => setPaused(!paused) };
const setKeys = () => {
  globalShortcut.unregisterAll();
  busyKeys = Object.entries(ACTIONS).filter(([key, action]) => !globalShortcut.register(`${saved.keys}+${key}`, action)).map(([key]) => `${saved.keys}+${key}`);
};

// ---- O que as telas podem pedir
const CALLS = {
  status,
  open: () => arrive({}),
  tab: (tab) => { if (['write', 'phrases'].includes(tab)) arrive({ tab }); },
  paste: async () => arrive({ text: (await clipboard.readText()).trim().slice(0, 20_000), copied: true }),
  mark,
  area: (area, view) => { if (marking.includes(view)) readArea(view, area); },
  unmark: stopMarking,
  pause: (on) => setPaused(on === true),
  download: () => { model.start().then(tell); tell(); },
  stopDownload: () => model.stop(),
  prepare: (list) => {
    if (!Array.isArray(list) || !list.every((base) => typeof base === 'string') || !model.ready()) return;
    bases = list;
    const keep = bases.map((base) => basename(savedName(base)));
    for (const name of readdirSync(join(DATA, 'prontos'))) if (!keep.includes(name)) rmSync(join(DATA, 'prontos', name), { force: true });
    if (!paused) motor.prepare(bases);
  },
  teach: async ({ id, base, turn, grammar, marks, retry }) => {
    if (![base, turn, grammar, marks].every((text) => typeof text === 'string')) return { code: 'failed' };
    if (paused) return { code: 'paused' };
    if (!model.ready()) return { code: 'no_model' };
    try {
      return await motor.teach({ id, base, turn, grammar, marks, retry }, (text) => panel.webContents.send('text', { id, text }));
    } catch (error) {
      return { code: error?.code ?? 'failed' };
    }
  },
  cancel: (id) => motor.cancel(id),
  speak: ({ text, rate }) => {
    if (paused || typeof text !== 'string' || !(rate > 0.4 && rate < 1.6)) throw new Error('voz');
    return speak({ text: text.slice(0, 600), rate });
  },
  copy: (text) => { if (typeof text === 'string') return clipboard.writeText(text); },
  voice: (id) => { if (VOICES.some((voiceOf) => voiceOf.id === id)) save({ voice: id }); tell(); },
  keys: (keys) => { if (KEYS.includes(keys)) { save({ keys }); setKeys(); } tell(); },
  letters: (size) => { if (LETTERS.includes(size)) { save({ letters: size }); setLetters(); } tell(); },
  quit: () => app.quit(),
};

// ---- Arquivos das telas. Nenhuma página remota.
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.ttf': 'font/ttf', '.txt': 'text/plain' };
const OWN = ['barra.html', 'marcar.html', 'desktop.js', 'desktop.css'];
const SAFE = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src data:; connect-src 'self'";
const FACES = '@font-face{font-family:"Atkinson Hyperlegible Next";src:url(atkinson.ttf);font-weight:200 800}@font-face{font-family:"Baloo 2";src:url(baloo2.ttf);font-weight:400 800}';
const serve = async (request) => {
  const name = new URL(request.url).pathname.slice(1);
  const type = TYPES[extname(name)];
  if (!type || name !== basename(name)) return new Response('', { status: 404 });
  const headers = { 'content-type': `${type}; charset=utf-8`, 'content-security-policy': SAFE };
  if (name === 'fonts.css') return new Response(FACES, { headers });
  const path = join(extname(name) === '.ttf' ? FONTS : OWN.includes(name) ? here('../pages/') : WEB, name);
  if (!existsSync(path)) return new Response('', { status: 404 });
  const body = await readFile(path);
  if (name === 'barra.html') {
    const bird = readFileSync(join(WEB, 'index.html'), 'utf8').match(/<svg viewBox="0 0 200 190"[\s\S]*?<\/svg>/)[0];
    return new Response(body.toString('utf8').replace('<!--arara-->', bird), { headers });
  }
  if (name !== 'index.html') return new Response(body, { headers });
  const page = body.toString('utf8')
    .replace(/https:\/\/fonts\.googleapis\.com[^"]+/, 'fonts.css')
    .replace('</head>', '<link rel="stylesheet" href="desktop.css"></head>')
    .replace('<script type="module">', '<script src="desktop.js"></script>\n<script type="module">');
  return new Response(page, { headers });
};
protocol.registerSchemesAsPrivileged([{ scheme: 'dito', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (panel) arrive({}); });
  app.on('window-all-closed', () => {});
  app.on('before-quit', () => { quitting = true; });
  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
    model.stop();
    motor.close();
    voice.close();
    ocr.close();
  });
  app.whenReady().then(() => {
    protocol.handle('dito', serve);
    session.defaultSession.setPermissionRequestHandler((_view, _name, answer) => answer(false));
    ipcMain.handle('dito', (event, name, value) => {
      if (!event.senderFrame?.url.startsWith('dito://app/') || !Object.hasOwn(CALLS, name)) throw new Error('recusado');
      return CALLS[name](value, BrowserWindow.fromWebContents(event.sender));
    });

    const { workArea } = screen.getPrimaryDisplay();
    bar = window('barra.html', { width: 740, height: 84, x: workArea.x + Math.round((workArea.width - 740) / 2), y: workArea.y + workArea.height - 92, frame: false, transparent: true, hasShadow: false, resizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true });
    bar.setAlwaysOnTop(true, 'floating');
    bar.once('ready-to-show', () => bar.showInactive());
    panel = window('index.html', { width: 440, height: 720, minWidth: 380, minHeight: 480, maximizable: false, fullscreenable: false, titleBarStyle: 'hidden', titleBarOverlay: { color: '#00000000', symbolColor: '#ffffff', height: 44 }, backgroundColor: '#2438b8' });
    panel.setAlwaysOnTop(true, 'floating');
    panel.once('ready-to-show', () => { setLetters(); showPanel(); });
    for (const view of [bar, panel]) {
      view.on('close', (event) => {
        if (quitting) return;
        event.preventDefault();
        if (view === panel) panel.hide();
      });
    }

    tray = new Tray(nativeImage.createFromPath(here('../pages/icon.png')).resize({ width: 32, height: 32 }));
    tray.setToolTip('Papadito');
    tray.on('click', () => arrive({}));
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Chamar o Papadito', click: () => arrive({}) },
      { label: 'Marcar área', click: mark },
      { label: 'Pausar ou voltar', click: () => setPaused(!paused) },
      { type: 'separator' },
      { label: 'Sair do Papadito', click: () => app.quit() },
    ]));
    setKeys();
    setInterval(() => { if (model.state) tell(); }, 1000);
  });
}
