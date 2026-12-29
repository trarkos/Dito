// Baixa o professor uma única vez, continua de onde parou e confere o arquivo.
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, statSync } from 'node:fs';
import { mkdir, rename, rm, statfs } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const PROFESSOR = {
  url: 'https://huggingface.co/unsloth/Qwen3.5-4B-GGUF/resolve/e87f176479d0855a907a41277aca2f8ee7a09523/Qwen3.5-4B-Q4_0.gguf',
  sha256: '298fcb5fe7a77ccc79745ae24751560c5ac56874caff4bb39b1f2055bd72b8bb',
  size: 2583221408,
};
const sizeOf = (path) => (existsSync(path) ? statSync(path).size : 0);

export class Model {
  constructor(folder, fetcher = fetch, what = PROFESSOR) {
    Object.assign(this, { folder, fetcher, what, state: '', done: 0, problem: '', control: null });
    this.file = join(folder, 'professor.gguf');
    this.part = `${this.file}.parte`;
  }

  ready() { return sizeOf(this.file) === this.what.size; }

  status() {
    if (this.state) return { state: this.state, percent: Math.floor((this.done / this.what.size) * 100), problem: '' };
    return { state: this.ready() ? 'ready' : 'missing', percent: 0, problem: this.problem };
  }

  stop() { this.control?.abort(); }

  async start() {
    if (this.state || this.ready()) return;
    this.problem = '';
    this.state = 'downloading';
    this.control = new AbortController();
    try {
      await mkdir(this.folder, { recursive: true });
      this.done = sizeOf(this.part);
      const { bavail, bsize } = await statfs(this.folder);
      if (bavail * bsize < (this.what.size - this.done) * 1.1) throw new Error('space');
      if (this.done < this.what.size) await this.fetchRest();
      this.state = 'checking';
      const digest = createHash('sha256');
      await pipeline(createReadStream(this.part), digest);
      if (digest.digest('hex') !== this.what.sha256) {
        await rm(this.part, { force: true });
        throw new Error('broken');
      }
      await rename(this.part, this.file);
    } catch (error) {
      if (!this.control.signal.aborted) {
        this.problem = {
          space: 'Falta espaço no computador. Libere cerca de 3 GB e tente de novo.',
          broken: 'O arquivo chegou com defeito. Baixe de novo.',
        }[error.message] ?? 'A internet falhou no meio do caminho. Toque em baixar para continuar de onde parou.';
      }
    } finally {
      this.state = '';
    }
  }

  async fetchRest() {
    const answer = await this.fetcher(this.what.url, { headers: this.done ? { range: `bytes=${this.done}-` } : {}, signal: this.control.signal });
    if (!answer.ok) throw new Error('network');
    // Sem resposta parcial, o servidor mandou tudo desde o começo.
    if (answer.status !== 206) this.done = 0;
    const count = async function* (source) {
      for await (const piece of source) {
        this.done += piece.length;
        yield piece;
      }
    }.bind(this);
    await pipeline(Readable.fromWeb(answer.body), count, createWriteStream(this.part, { flags: this.done ? 'a' : 'w' }), { signal: this.control.signal });
    if (sizeOf(this.part) !== this.what.size) throw new Error('network');
  }
}
