// Baixa a voz Kokoro (92 MB, Apache 2.0) para dentro do instalador e confere cada arquivo.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const FROM = 'https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/1939ad2a8e416c0acfeecc08a694d14ef25f2231/';
const FILES = {
  'config.json': 'df34b4f930b23447cd4dc410fabfb42eb3f24e803e6c3f97d618fb359380a36f',
  'tokenizer.json': '77a02c8e164413299b4b4c403b14f8e0e1c1b727db4d46a09d6327b861060a34',
  'tokenizer_config.json': 'be1cb066d6ef6b074b3f15e6a6dd21ac88ff3cdaedf325f0aaed686c70f75d20',
  'onnx/model_quantized.onnx': 'fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478',
};
const sha = (data) => createHash('sha256').update(data).digest('hex');
await Promise.all(Object.entries(FILES).map(async ([name, expected]) => {
  const path = fileURLToPath(new URL(`../voz/kokoro/${name}`, import.meta.url));
  const have = await readFile(path).catch(() => null);
  if (have && sha(have) === expected) return;
  const answer = await fetch(FROM + name);
  if (!answer.ok) throw new Error(`${name}: ${answer.status}`);
  const data = Buffer.from(await answer.arrayBuffer());
  if (sha(data) !== expected) throw new Error(`${name} chegou diferente do esperado`);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, data);
}));
console.log('Voz pronta em desktop/voz.');
