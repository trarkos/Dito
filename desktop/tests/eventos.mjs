// Conta os eventos que o ONNX Runtime registra no Windows, com e sem o desligamento. Só roda no GitHub: precisa de administrador.
// Uso: node tests/eventos.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [kind, off] = process.argv.slice(2);
if (kind) {
  // O mesmo caminho do app: desliga, abre o modelo e usa uma vez.
  if (off === 'sim') { const { RUNTIMES, quiet } = await import('../src/quiet.mjs'); quiet(RUNTIMES[kind]())(); }
  if (kind === 'voz') {
    const { env } = await import('@huggingface/transformers');
    Object.assign(env, { localModelPath: 'voz', allowLocalModels: true, allowRemoteModels: false, useFSCache: false });
    const { KokoroTTS } = await import('kokoro-js');
    const tts = await KokoroTTS.from_pretrained('kokoro', { dtype: 'q8', device: 'cpu' });
    const { audio } = await tts.generate('Hello there.', { voice: 'af_heart' });
    assert.ok(audio.length > 1000);
  } else {
    const { createEngine } = await import('@arcships/light-ocr');
    const engine = await createEngine({ execution: { provider: 'cpu' } });
    const { lines } = await engine.recognizeEncoded(readFileSync('../tests/cartaz.png'));
    assert.ok(lines.length > 0);
  }
  process.exit(0);
}

const PROVIDER = '{3a26b1ff-7484-7484-7484-15261f42614d}'; // Microsoft.ML.ONNXRuntime
const run = (program, ...args) => {
  const { status, stdout, stderr } = spawnSync(program, args, { encoding: 'utf8' });
  assert.equal(status, 0, `${program} ${args.join(' ')}\n${stdout}\n${stderr}`);
  return stdout;
};
const count = (what, quietly) => {
  const folder = mkdtempSync(join(tmpdir(), 'eventos-'));
  const trace = join(folder, 'a.etl');
  run('logman', 'start', 'papadito', '-p', PROVIDER, '0xffffffffffffffff', '5', '-ets', '-o', trace);
  try {
    run(process.execPath, fileURLToPath(import.meta.url), what, quietly ? 'sim' : 'nao');
  } finally {
    run('logman', 'stop', 'papadito', '-ets');
  }
  run('tracerpt', trace, '-o', join(folder, 'a.xml'), '-of', 'XML', '-y');
  const raw = readFileSync(join(folder, 'a.xml'));
  const text = raw[0] === 0xff ? raw.toString('utf16le') : raw.toString('utf8');
  // O nome de cada evento, para saber o que sobrou.
  return text.split('<Event ').slice(1).filter((event) => event.toLowerCase().includes(PROVIDER))
    .map((event) => {
      const name = event.match(/<RenderingInfo[\s\S]*?<Task>([^<]*)</)?.[1] ?? '?';
      const keywords = event.match(/<Keywords>([^<]*)</)?.[1] ?? '?';
      const data = [...event.matchAll(/<Data Name="([^"]+)">([^<]*)</g)].slice(0, 12).map(([, field, value]) => `${field}=${value.trim()}`);
      return `${name} [${keywords}] ${data.join('; ')}`;
    });
};
// Os eventos que o Windows pode enviar à Microsoft levam uma destas três marcas; os outros são diagnóstico local.
const sent = (events) => events.filter((event) => BigInt(event.match(/\[(0x[0-9a-fA-F]+)\]/)?.[1] ?? '0xE00000000000') & 0xE00000000000n);
const left = [];
for (const what of ['voz', 'ocr']) {
  const before = count(what, false);
  const after = count(what, true);
  console.log(`${what}, sem desligar: ${before.join('\n  ')}\n${what}, depois de desligar: ${after.join('\n  ') || 'nenhum'}`);
  assert.ok(sent(before).length > 0, 'a medição não viu nada, então não prova nada');
  left.push(...sent(after));
}
assert.deepEqual(left, [], 'ainda há eventos que podem ser enviados');
