// O ONNX Runtime registra eventos técnicos no Windows, que pode enviá-los à Microsoft.
// Aqui usamos a opção oficial dele para desligar esse registro (DisableTelemetryEvents), que a versão para Node não oferece.
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import koffi from 'koffi';

const require = createRequire(import.meta.url);
/** Cada peça traz o seu próprio ONNX Runtime. */
export const RUNTIMES = {
  ocr: () => join(dirname(require.resolve('@arcships/light-ocr-win32-x64/package.json')), 'native', 'onnxruntime.dll'),
  voz: () => join(dirname(require.resolve('onnxruntime-node/package.json')), 'bin', 'napi-v3', 'win32', 'x64', 'onnxruntime.dll'),
};

// Posições na tabela de funções do ONNX Runtime, que não mudam entre versões (onnxruntime_c_api.h).
const CREATE_ENV = 3;
const DISABLE_TELEMETRY = 6;
const VERSION = 17;

/** Desliga o registro neste processo, antes de abrir qualquer modelo. Devolve a função que confirma o desligamento de novo. */
export const quiet = (path) => {
  const pointer = koffi.sizeof('void *');
  const at = (table, index) => koffi.decode(table, index * pointer, 'void *');
  const base = koffi.load(path).func('const void *OrtGetApiBase()')();
  const api = koffi.call(at(base, 0), koffi.proto('const void *(uint32_t version)'), VERSION);
  if (!api) throw new Error('eventos');
  const box = [null];
  if (koffi.call(at(api, CREATE_ENV), koffi.proto('void *(int level, const char *name, _Out_ void **env)'), 3, 'papadito', box)) throw new Error('eventos');
  const disable = koffi.decode(at(api, DISABLE_TELEMETRY), koffi.proto('void *(void *env)'));
  // O Windows pode religar o registro sozinho; por isso, desligamos antes de cada trabalho.
  const again = () => { if (disable(box[0])) throw new Error('eventos'); };
  again();
  return again;
};
