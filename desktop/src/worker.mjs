// Trabalho pesado fora da janela: "ocr" lê uma imagem, "voz" fala inglês. Tudo fica só em memória.
const [kind, folder] = process.argv.slice(2);

const open = {
  ocr: async () => {
    const { createEngine } = await import('@arcships/light-ocr');
    const engine = await createEngine({ execution: { provider: 'cpu' } });
    return async ({ image }) => (await engine.recognizeEncoded(image)).lines.map((line) => line.text);
  },
  voz: async () => {
    const { env } = await import('@huggingface/transformers');
    Object.assign(env, { localModelPath: folder, allowLocalModels: true, allowRemoteModels: false, useFSCache: false });
    const { KokoroTTS } = await import('kokoro-js');
    const tts = await KokoroTTS.from_pretrained('kokoro', { dtype: 'q8', device: 'cpu' });
    return async ({ text, voice, rate }) => {
      const { audio, sampling_rate: hertz } = await tts.generate(text, { voice, speed: rate });
      return { audio, hertz };
    };
  },
}[kind];

let work;
let line = Promise.resolve();
process.parentPort.on('message', ({ data: { id, ...order } }) => {
  line = line.then(async () => {
    try {
      work ??= open();
      process.parentPort.postMessage({ id, value: await (await work)(order) });
    } catch (error) {
      work = undefined;
      // O motivo não inclui o texto da pessoa.
      process.parentPort.postMessage({ id, error: String(error?.code ?? error?.name ?? 'erro') });
      if (process.env.DITO_TESTE) console.error(error);
    }
  });
});
