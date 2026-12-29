// Conversa com o motor do professor (dito-motor), um pedido por vez.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpus } from 'node:os';

const OUTCOMES = ['ok', 'cancelled', 'too_long', 'failed'];
// Muda junto com a versão do llama.cpp, para não usar uma leitura guardada por outra versão.
const VERSION = 'b13801';
export const savedName = (base) => `prontos/${createHash('sha256').update(VERSION + base).digest('hex').slice(0, 24)}.bin`;

/** Junta os pedaços que chegam e entrega mensagens inteiras: { kind, values, body }. */
export const reader = (onMessage) => {
  let kept = Buffer.alloc(0);
  return (data) => {
    kept = Buffer.concat([kept, data]);
    for (;;) {
      const end = kept.indexOf(10);
      if (end < 0) return;
      const [kind, ...values] = kept.toString('latin1', 0, end).trim().split(' ');
      const size = kind === 'P' || kind === 'D' ? Number(values.pop()) : 0;
      if (kept.length < end + 1 + size) return;
      const body = kept.subarray(end + 1, end + 1 + size);
      kept = kept.subarray(end + 1 + size);
      onMessage({ kind, values: values.map(Number), body });
    }
  };
};

export const order = (kind, flags, texts) => {
  const parts = texts.map((text) => Buffer.from(text, 'utf8'));
  return Buffer.concat([Buffer.from(`${[kind, ...flags, ...parts.map((p) => p.length)].join(' ')}\n`), ...parts]);
};

export class Motor {
  /** folder: onde está professor.gguf e a pasta prontos/. Os caminhos relativos evitam problemas com acentos. */
  constructor(program, folder) {
    Object.assign(this, { program, folder, child: null, busy: null, lessons: [], bases: [] });
  }

  open() {
    if (this.child) return;
    const cores = cpus().length;
    const child = spawn(this.program, ['professor.gguf', String(Math.max(Math.min(cores, 4), Math.ceil(cores / 2)))], { cwd: this.folder, stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
    this.child = child;
    this.busy = { kind: 'O' };
    child.stdin.on('error', () => {});
    child.stdout.on('data', reader((message) => { if (this.child === child) this.receive(message); }));
    const gone = () => {
      if (this.child !== child) return;
      this.child = null;
      this.finish('no_memory');
    };
    child.on('error', gone);
    child.on('exit', gone);
  }

  receive({ kind, values, body }) {
    const now = this.busy;
    if (kind === 'P') return now?.onText?.(new TextDecoder().decode(body, { stream: true }));
    this.busy = null;
    if (kind === 'O' && !values[0]) {
      this.close('no_memory');
      return;
    }
    if (kind === 'R' && !values[0] && !now.dropped) this.bases = this.bases.filter((base) => base !== now.base);
    if (kind === 'R' && values[0]) this.bases = this.bases.filter((base) => base !== now.base);
    if (kind === 'D') {
      const [outcome, tokens, ms] = values;
      if (outcome === 0) now.resolve({ text: body.toString('utf8'), speed: ms ? (tokens * 1000) / ms : 0 });
      else now.reject({ code: OUTCOMES[outcome] });
    }
    this.next();
  }

  /** Aulas passam na frente do preparo. */
  next() {
    if (this.busy || !this.child) return;
    const lesson = this.lessons.shift();
    if (lesson) {
      this.busy = lesson;
      const { base, turn, grammar, marks, retry } = lesson;
      this.child.stdin.write(order('T', [retry ? 1 : 0], [base, savedName(base), turn, grammar, marks]));
    } else if (this.bases.length) {
      this.busy = { kind: 'B', base: this.bases[0] };
      this.child.stdin.write(order('B', [], [this.bases[0], savedName(this.bases[0])]));
    }
  }

  prepare(bases) {
    this.bases = [...bases];
    this.open();
    this.next();
  }

  teach({ id, base, turn, grammar, marks, retry }, onText) {
    return new Promise((resolve, reject) => {
      this.lessons.push({ kind: 'T', id, base, turn, grammar, marks, retry, onText, resolve, reject });
      this.open();
      // Um preparo em andamento é interrompido e volta para a fila.
      if (this.busy?.kind === 'B') {
        this.busy.dropped = true;
        this.child.stdin.write('C\n');
      }
      this.next();
    });
  }

  cancel(id) {
    const waiting = this.lessons.find((lesson) => lesson.id === id);
    if (waiting) {
      this.lessons = this.lessons.filter((lesson) => lesson !== waiting);
      waiting.reject({ code: 'cancelled' });
    } else if (this.busy?.id === id) this.child?.stdin.write('C\n');
  }

  finish(code) {
    const all = [this.busy, ...this.lessons];
    this.busy = null;
    this.lessons = [];
    for (const lesson of all) lesson?.reject?.({ code });
  }

  /** Fecha o professor e devolve a memória. */
  close(code = 'cancelled') {
    const { child } = this;
    this.child = null;
    child?.kill();
    this.finish(code);
  }
}
