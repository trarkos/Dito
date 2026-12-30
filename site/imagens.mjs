// Desenha os passos da ajuda para o README e o site. Uso: node site/imagens.mjs (usa o Edge do Windows e o Python com Pillow).
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { guidesFor } from '../web/guide.js';

const here = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const folder = mkdtempSync(join(tmpdir(), 'papadito-'));
const bird = readFileSync(here('web/index.html'), 'utf8').match(/<g id="bird">[\s\S]*?<\/svg>/)[0].replace('</svg>', '');
const font = (name, file) => `@font-face{font-family:"${name}";src:url(${pathToFileURL(here(`android/app/src/main/assets/fonts/${file}`))});font-weight:200 800}`;
const css = `${font('Atkinson Hyperlegible Next', 'atkinson.ttf')}${font('Baloo 2', 'baloo2.ttf')}
${readFileSync(here('web/style.css'), 'utf8')}
:root{color-scheme:light}body{display:block;background:#eef2ff;height:auto}*{animation:none!important}
.shot{width:264px;height:384px}.one .shot{width:264px;height:384px;zoom:1.894;border:0;border-radius:0}
.all{display:grid;grid-template-columns:repeat(4,264px);gap:22px;padding:30px}
.all h2{display:flex;align-items:center;gap:9px;white-space:nowrap}
.all i{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:#ffd23f;font-size:18px;font-style:normal}
.all .shot i{all:unset;position:absolute;inset:0;z-index:1;background:#0a103073}
.all .why{color:#53608a;margin:6px 0 14px}`;
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const shots = [];
const shoot = (name, body, width, height, scale) => {
  const page = join(folder, `${name}.html`);
  writeFileSync(page, `<!DOCTYPE html><meta charset="utf-8"><style>${css}</style><svg width="0" height="0" style="position:absolute">${bird}</svg>${body}`);
  const picture = join(folder, `${name}.png`);
  // Às vezes o Edge tira a foto e não fecha: o limite de tempo o encerra, e o que vale é a foto existir.
  shots.push(new Promise((done, fail) => execFile(EDGE, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', `--user-data-dir=${join(folder, `edge-${name}`)}`, `--force-device-scale-factor=${scale}`,
    `--window-size=${width},${height}`, `--screenshot=${picture}`, pathToFileURL(page).href], { timeout: 25000 }, (error) => (existsSync(picture) ? done() : fail(error ?? new Error(`Sem foto: ${name}`))))));
};

const [read, write] = guidesFor('celular').map(({ steps }) => steps);
const flows = {
  ler: [[read[1], 'Toque na arara', 'Ela fica por cima do seu app.'], [read[2], 'Peça para ler', 'Ele só olha nessa hora.'], [read[3], 'Escolha o texto', 'O inglês aparece marcado.'], [read[4], 'Entenda', 'Com o português embaixo.']],
  chat: [[write[1], 'Diga em português', 'O que você quer dizer?'], [write[3], 'Ouça e escreva', 'Ele dita, e você digita no chat.'], [write[4], 'Confira', 'Ele diz qual palavra olhar.'], [write[5], 'Envie', 'Quem envia é você.']],
};
for (const [name, steps] of Object.entries(flows)) {
  steps.forEach(([{ art }], i) => shoot(`${name}-${i + 1}`, `<div class="one"><div class="shot">${art}</div></div>`, 500, 727, 2));
  const panels = steps.map(([{ art }, title, why], i) => `<div><h2><i>${i + 1}</i>${title}</h2><p class="why">${why}</p><div class="shot">${art}</div></div>`);
  shoot(name, `<div class="all">${panels.join('')}</div>`, 1182, 516, 2);
}
await Promise.all(shots);
const shrink = `
import sys
from PIL import Image
a, docs, images = sys.argv[1:]
for name in ('ler', 'chat'):
    Image.open(f'{a}/{name}.png').convert('RGB').save(f'{images}/{name}.png', optimize=True)
    for n in range(1, 5):
        Image.open(f'{a}/{name}-{n}.png').convert('RGB').resize((814, 1184), Image.LANCZOS).save(f'{docs}/{name}-{n}.webp', quality=86)
`;
execFileSync('python', ['-c', shrink, folder, here('docs/img'), here('.github/imagens')], { stdio: 'inherit' });
rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 400 });
