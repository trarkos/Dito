// Desenha como o Dito ficaria no celular. É só uma ilustração, não um app.
// node scripts/mockup-android.mjs               docs/telas/android.png (arara flutuante)
// node scripts/mockup-android.mjs notificacao   docs/telas/android-notificacao.png (recomendada)
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const page = readFileSync(join(root, 'web/index.html'), 'utf8');
const bird = page.match(/<g id="bird">[\s\S]*?<\/svg>/)[0].replace('</svg>', '').replaceAll(/ id="\w+"/g, '');
const arara = (box = '0 0 200 190') => `<svg viewBox="${box}">${bird}</svg>`;

const chat = `
  <div class="chat">
    <div class="who"><b>A</b><span>Anna Smith<small>online</small></span></div>
    <p class="in">Hi! Are you coming on Saturday?</p>
    <p class="out">Yes!</p>
    <p class="in" >Great! Could you bring something to drink?</p>
    <div class="type">Mensagem</div>
  </div>`;
const dito = (title, more, body) => `
  <div class="dito">
    <div class="sky"><h2>Dito</h2><div class="scene">${arara()}<div class="bubble"><b>${title}</b><span>${more}</span></div></div></div>
    <div class="body">${body}</div>
  </div>`;

const notice = process.argv[2] === 'notificacao';
const tiles = [['Wi-Fi', 1], ['Bluetooth', 1], ['Lanterna', 0], ['Dito', 2], ['Silencioso', 0], ['Girar tela', 0]];
const floating = [
  ['Toque na arara', 'Ela fica no canto, por cima de qualquer app.', `${chat}<div class="float">${arara('22 0 186 186')}</div>`],
  ['Marque a mensagem', 'Só o trecho marcado é lido, no próprio celular.',
    `${chat}<div class="cut"></div><div class="sheet"><b>Li este texto:</b><p>Great! Could you bring something to drink?</p><i class="main">Copiar e abrir o Dito</i><i>Cancelar</i></div>`],
  ['Cole no Dito', 'A página abre com a sua conta do Claude.',
    dito('O que você precisa agora?', 'Eu explico, dito e corrijo.', `<label>Cole aqui o texto em inglês</label><div class="box">Great! Could you bring something to drink?</div>
      <i>O que está sendo falado?</i><i class="main">Como posso responder isso?</i><i>Me ensina inglês para isso?</i>`)],
  ['Aprenda e responda', 'Ele dita, você escreve e depois copia.',
    dito('Quase! Ouça mais uma vez', 'Pedaço 1 de 2. A frase toda: Claro! Posso levar suco.', `<div class="slots"><u class="hit">Sure!</u><u class="hit">I</u><u class="hit">can</u><u></u></div>
      <i>Ouvir</i><label>Sua frase em inglês</label><div class="box">Sure! I can <s>bringe</s></div><i class="main">Conferir</i>`)],
];
const [, mark, paste] = floating;
const screens = !notice ? floating : [
  ['Ligue o Dito', 'Um botão ao lado do Wi-Fi. O Android pede sua autorização.',
    `${chat}<div class="shade"><div class="tiles">${tiles.map(([name, on]) => `<span class="${['', 'on', 'on me'][on]}">${on === 2 ? arara('22 0 186 186') : '<em></em>'}${name}</span>`).join('')}</div></div>`],
  ['Toque em Ler a tela', 'A notificação fica lá até você desligar.',
    `${chat}<div class="shade"><small>Em andamento</small><div class="card"><div class="face">${arara('22 0 186 186')}</div><div><b>Dito está ligado</b><span>Só leio quando você tocar.</span></div><i class="main">Ler a tela</i><i>Desligar</i></div></div>`],
  mark,
  paste,
];

const html = `<!DOCTYPE html><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible+Next:wght@400;600;700&family=Baloo+2:wght@700;800&display=block">
<style>
*{box-sizing:border-box}
body{margin:0;width:1720px;height:1060px;padding:48px 50px;background:#ffc7b5;color:#2a1f3d;font:17px/1.4 "Atkinson Hyperlegible Next","Segoe UI",sans-serif}
main{display:grid;grid-template-columns:repeat(4,374px);justify-content:space-between}
h1{margin:0;font:800 34px/1.1 "Baloo 2","Segoe UI"}
.cap{margin:4px 0 20px;font-size:18px;height:50px}
.phone{position:relative;width:374px;height:814px;background:#17122a;border-radius:46px;padding:9px;box-shadow:0 22px 40px #2a1f3d45}
.screen{position:relative;height:100%;border-radius:38px;overflow:hidden;background:#fff}
.phone::after{content:"";position:absolute;left:50%;top:21px;width:15px;height:15px;margin-left:-7px;border-radius:50%;background:#17122a}
.bar{position:absolute;z-index:3;inset:10px 26px auto;display:flex;justify-content:space-between;font-size:14px;font-weight:700}
.home{position:absolute;z-index:3;left:50%;bottom:8px;width:120px;height:4px;margin-left:-60px;border-radius:4px;background:#2a1f3d80}
p{margin:0}
.chat{height:100%;background:#eef1f0;padding-top:42px}
.who{display:flex;gap:12px;align-items:center;background:#fff;padding:12px 18px;font-weight:700;margin-bottom:22px}
.who b{display:grid;place-items:center;width:42px;height:42px;border-radius:50%;background:#5c7f78;color:#fff}
.who small{display:block;font-weight:400;color:#5d6664}
.in,.out{max-width:262px;margin:0 16px 14px;padding:12px 16px;border-radius:18px;background:#fff;width:fit-content}
.out{margin-left:auto;background:#cfe6df}
.type{position:absolute;inset:auto 14px 28px;background:#fff;border-radius:26px;padding:13px 20px;color:#5d6664}
.float{position:absolute;right:12px;top:455px;width:78px;height:78px;border-radius:50%;background:#ffc7b5;border:4px solid #fff;overflow:hidden;box-shadow:0 5px 14px #0005}
.float svg{width:100%;margin-top:7px}
.cut{position:absolute;left:10px;top:271px;width:282px;height:88px;border-radius:20px;border:3px solid #a9b7ff;box-shadow:0 0 0 900px #17122aa8}
.shade{position:absolute;inset:0;background:#2b2440f5;padding:58px 14px}
.shade small{display:block;color:#fff;font-size:15px;margin:0 8px 8px}
.tiles{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.tiles span{display:flex;align-items:center;gap:12px;height:72px;padding:0 16px;border-radius:24px;background:#4b4460;color:#fff;font-weight:600}
.tiles em{width:18px;height:18px;border-radius:50%;border:3px solid currentColor}
.tiles .on{background:#a9b7ff;color:#1b1730}
.tiles .me{background:#fff;outline:4px solid #ffc7b5}
.tiles svg{width:46px;margin-left:-6px;border-radius:50%;background:#ffc7b5}
.card{display:grid;grid-template-columns:1fr 1fr;gap:12px;background:#fffaf8;border-radius:26px;padding:16px}
.card .face{position:absolute;width:56px;height:56px;border-radius:50%;background:#ffc7b5;overflow:hidden}.face svg{margin-top:5px}
.card .face+div{grid-column:1/-1;padding-left:70px;min-height:58px}
.card b{display:block;font:700 21px/1.2 "Baloo 2","Segoe UI"}.card span{color:#655a78;font-size:15.5px}
.card i{margin:0;padding:11px}
.on-air{display:inline-block;width:22px;height:22px;border-radius:50%;background:#ffc7b5;vertical-align:-6px;margin-left:8px;overflow:hidden}.on-air svg{display:block;width:100%}
.sheet{position:absolute;inset:auto 0 0;background:#fffaf8;border-radius:28px 28px 0 0;padding:24px 22px 34px}
.sheet b{font:700 22px "Baloo 2","Segoe UI"}.sheet p{font-size:18px;margin:4px 0 18px}
i{display:block;font-style:normal;font-weight:600;text-align:center;padding:13px;border-radius:26px;background:#e6eaff;color:#2f49d1;margin-bottom:10px}
i.main{background:#2f49d1;color:#fff}
.dito{height:100%;background:#fffaf8}
.sky{background:#ffc7b5;padding:42px 16px 0}
h2{margin:0;font:800 27px/1.2 "Baloo 2","Segoe UI"}
.scene{display:grid;grid-template-columns:100px 1fr;gap:14px;align-items:end}
.scene svg{display:block;width:100%}
.bubble{background:#fff;border-radius:20px;padding:13px 16px;margin:6px 0 18px}
.bubble b{display:block;font:700 22px/1.15 "Baloo 2","Segoe UI"}.bubble span{display:block;font-size:14.5px;color:#655a78;margin-top:4px}
.body{padding:24px 16px}
label{display:block;font-weight:600;margin:10px 0 6px}
.box{background:#fff;border:2px solid #9a8ca8;border-radius:18px;padding:13px 16px;font-size:18px;margin-bottom:18px}
s{color:#b3261e;font-weight:700;text-decoration:underline wavy;text-underline-offset:5px}
.slots{display:flex;gap:8px;justify-content:center;margin-bottom:20px}
u{display:grid;place-items:center;text-decoration:none;min-width:62px;height:58px;padding:0 10px;border:2px dashed #9a8ca8;border-radius:16px;font:700 23px "Baloo 2","Segoe UI";background:#fff}
u.hit{border:2px solid #17663a;color:#17663a;background:#dcf5e6}
.foot{margin-top:26px;font-size:17px}
</style>
<main>${screens.map(([title, text, body], i) => `<section><h1>${title}</h1><p class="cap">${text}</p>
<div class="phone"><div class="screen"><div class="bar"${i === (notice ? 2 : 1) || (notice && i < 2) ? ' style="color:#fff"' : ''}><span>10:42${notice && i ? `<span class="on-air">${arara('22 0 186 186')}</span>` : ''}</span><span>85%</span></div>${body}<div class="home"></div></div></div></section>`).join('')}</main>
<p class="foot">Ilustração de como ficaria no POCO X7 Pro. O app ainda não existe; a conversa é fictícia.</p>`;

const temp = mkdtempSync(join(tmpdir(), 'dito-img-'));
try {
  const file = join(temp, 'tela.html');
  const out = join(root, `docs/telas/android${notice ? '-notificacao' : ''}.png`);
  mkdirSync(join(root, 'docs/telas'), { recursive: true });
  writeFileSync(file, html);
  execFileSync('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    ['--headless=new', `--user-data-dir=${join(temp, 'perfil')}`, '--no-first-run', '--hide-scrollbars', '--window-size=1720,1060', '--virtual-time-budget=6000', `--screenshot=${out}`, pathToFileURL(file).href],
    { stdio: 'ignore', timeout: 25_000 });
  console.log(out);
} finally {
  rmSync(temp, { recursive: true, force: true, maxRetries: 8, retryDelay: 400 });
}
