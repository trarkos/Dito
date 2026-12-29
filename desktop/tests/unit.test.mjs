import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { joinLines, toPixels, validArea } from '../src/area.mjs';
import { Model } from '../src/model.mjs';
import { Motor, order, reader } from '../src/motor.mjs';

test('a marcação vira pixels reais em telas com escala', () => {
  const area = { x: 100, y: 50, width: 200, height: 40 };
  assert.deepEqual(toPixels(area, { width: 1280, height: 720 }, { width: 1920, height: 1080 }), { x: 150, y: 75, width: 300, height: 60 });
  assert.deepEqual(toPixels({ x: 1200, y: 700, width: 200, height: 90 }, { width: 1280, height: 720 }, { width: 1280, height: 720 }), { x: 1200, y: 700, width: 80, height: 20 });
  assert.ok(!validArea({ x: 0, y: 0, width: 5, height: 50 }));
  assert.ok(!validArea(null));
});

test('as linhas lidas viram um texto só', () => {
  assert.equal(joinLines(['Could you send me the re-', 'port  before', '', 'lunch?']), 'Could you send me the report before lunch?');
  assert.equal(joinLines([]), '');
});

test('mensagens do motor chegam inteiras mesmo partidas', () => {
  const got = [];
  const read = reader(({ kind, values, body }) => got.push([kind, values, body.toString()]));
  const all = Buffer.from('O 1\nP 5\nvocê' + 'D 0 12 1500 6\nvocê!');
  for (const byte of all) read(Buffer.from([byte]));
  assert.deepEqual(got, [['O', [1], ''], ['P', [], 'você'], ['D', [0, 12, 1500], 'você!']]);
  assert.equal(order('T', [0], ['é', 'ab']).toString(), 'T 0 2 2\néab');
});

const fakeMotor = () => {
  const motor = new Motor('nada', '.');
  const sent = [];
  motor.open = () => { motor.child ??= { stdin: { write: (data) => sent.push(data.toString()[0]) }, kill() {} }; };
  return { motor, sent };
};
const lesson = (id) => ({ id, base: 'b', turn: 't', grammar: 'g', marks: 'm', retry: false });

test('a aula passa na frente do preparo, que depois continua', async () => {
  const { motor, sent } = fakeMotor();
  motor.prepare(['um', 'dois']);
  const answer = motor.teach(lesson('1'));
  assert.deepEqual(sent, ['B', 'C']);
  motor.receive({ kind: 'R', values: [0] });
  assert.deepEqual(sent, ['B', 'C', 'T']);
  motor.receive({ kind: 'D', values: [0, 10, 1000], body: Buffer.from('certo') });
  assert.deepEqual(await answer, { text: 'certo', speed: 10 });
  assert.deepEqual(motor.bases, ['um', 'dois']);
  assert.deepEqual(sent, ['B', 'C', 'T', 'B']);
});

test('cancelar e fechar respondem a quem espera', async () => {
  const { motor, sent } = fakeMotor();
  const first = motor.teach(lesson('1'));
  const second = motor.teach(lesson('2'));
  motor.cancel('2');
  await assert.rejects(second, { code: 'cancelled' });
  motor.cancel('1');
  assert.deepEqual(sent, ['T', 'C']);
  motor.close();
  await assert.rejects(first, { code: 'cancelled' });
});

test('o download continua de onde parou e recusa arquivo com defeito', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'dito-'));
  try {
    const data = Buffer.from('professor de mentira');
    const what = { url: 'x', size: data.length, sha256: createHash('sha256').update(data).digest('hex') };
    writeFileSync(join(folder, 'professor.gguf.parte'), data.subarray(0, 8));
    let asked;
    const model = new Model(folder, async (_url, { headers }) => { asked = headers.range; return new Response(data.subarray(8), { status: 206 }); }, what);
    await model.start();
    assert.equal(asked, 'bytes=8-');
    assert.equal(model.status().state, 'ready');
    assert.deepEqual(readFileSync(model.file), data);

    rmSync(model.file);
    const bad = new Model(folder, async () => new Response(Buffer.alloc(data.length)), what);
    await bad.start();
    assert.equal(bad.status().state, 'missing');
    assert.match(bad.status().problem, /defeito/);
    const offline = new Model(folder, async () => { throw new Error('sem rede'); }, what);
    await offline.start();
    assert.match(offline.status().problem, /internet falhou/);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
