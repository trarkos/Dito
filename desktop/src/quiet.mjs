// O ONNX Runtime registra eventos técnicos no Windows, que pode enviá-los à Microsoft.
// Aqui usamos a opção oficial dele para desligar esse registro (DisableTelemetryEvents), que a versão para Node não oferece.
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import koffi from 'koffi';

const require = createRequire(import.meta.url);
/** Cada peça traz o seu próprio ONNX Runtime. */
export const RUNTIMES = {
  ocr: () => join(dirname(require.resolve('@arcships/light-ocr-win32-x64')), 'onnxruntime.dll'),
  voz: () => join(dirname(require.resolve('onnxruntime-node')), '..', 'bin', 'napi-v3', 'win32', 'x64', 'onnxruntime.dll'),
};

// Posição na tabela de funções do ONNX Runtime, que não muda entre versões (onnxruntime_c_api.h).
const DISABLE_TELEMETRY = 6;
const VERSION = 17;

/** Desliga o registro neste processo, antes de abrir qualquer modelo. Devolve a função que confirma o desligamento de novo. */
export const quiet = (path) => {
  const pointer = koffi.sizeof('void *');
  const at = (table, index) => koffi.decode(table, index * pointer, 'void *');
  const base = koffi.load(path).func('const void *OrtGetApiBase()')();
  const api = koffi.call(at(base, 0), koffi.proto('const void *(uint32_t version)'), VERSION);
  if (!api) throw new Error('eventos');
  // O ONNX Runtime ignora o "env" aqui. Criar um antes já registraria o primeiro evento.
  const disable = koffi.decode(at(api, DISABLE_TELEMETRY), koffi.proto('void *(void *env)'));
  // O Windows pode religar o registro sozinho; por isso, desligamos antes de cada trabalho.
  const again = () => { if (disable(null)) throw new Error('eventos'); };
  again();
  return again;
};
