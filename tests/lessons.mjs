// Aplica a prova (tests/exam.mjs) no modelo de verdade e mede acertos e tempo.
// Uso: node tests/lessons.mjs pasta-com-professor.gguf caminho/dito-motor [parte/total]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Motor } from '../desktop/src/motor.mjs';
import { BASES, buildPrompt, grammarFor, marksFor, parseAnswer, readyAnswer, readyMade } from '../web/core.js';
import { EXAM } from './exam.mjs';

const [folder, program, share = '1/1'] = process.argv.slice(2);
const [mine, total] = share.split('/').map(Number);
const PASS = 0.9;
const orders = Object.entries({
  explain: ([text, pt]) => ({ text, test: ({ chunks }) => pt.test(chunks.map((c) => c.pt).join(' ')) }),
  reply: ([text, en]) => ({ text, test: ({ questionPt, replyParts }) => (en ? en.test(replyParts.join(' ')) : Boolean(questionPt) && !/minha festa/i.test(questionPt)) }),
  answer: ([text, want, en, tone]) => ({ text, want, tone, test: ({ replyParts }) => en.test(replyParts.join(' ')) }),
  write: ([text, en]) => ({ text, test: ({ replyParts }) => en.test(replyParts.join(' ')) }),
  fix: ([text, right]) => ({ text, test: ({ fixed }) => right.test(fixed) }),
  word: ([text, word, pt]) => ({ text, word, test: ({ meaning }) => pt.test(meaning) }),
}).flatMap(([kind, make]) => EXAM[kind].map((item) => ({ kind, ...make(item) }))).filter((_, i) => i % total === mine - 1);

const show = ({ chunks = [], fixed, meaning, tipPt, questionPt, replyPt, replyParts, doubts }) => [
  ...chunks.map(({ en, pt }) => `${en} = ${pt}`), fixed && `corrigido: ${fixed}`, meaning && `significado: ${meaning}`, tipPt && `dica: ${tipPt}`,
  questionPt && `pergunta: ${questionPt}`, replyParts?.length && `resposta: ${replyPt} => ${replyParts.join(' / ')}`, doubts?.length && `CONFERIR: ${doubts.join(', ')}`,
].filter(Boolean).map((line) => `  ${line}`).join('\n');

mkdirSync(join(folder, 'prontos'), { recursive: true });
const motor = new Motor(resolve(program), folder);
const done = [];
try {
  motor.prepare(BASES);
  while (motor.busy || motor.bases.length) await new Promise((next) => setTimeout(next, 200));
  if (!motor.child) throw new Error('O motor não abriu.');
  let id = 0;
  for (const { test, ...order } of orders) {
    const start = performance.now();
    let first = 0;
    let answer = order.kind === 'explain' ? readyMade(order.text) : order.kind === 'reply' ? readyAnswer(order.text) : null;
    let raw = '';
    // Como no app: uma segunda tentativa se vier fora do formato ou com algo a conferir.
    for (let i = 0; i < 2 && (!answer || answer.doubts?.length); i++) {
      ({ text: raw } = await motor.teach({ id: ++id, ...buildPrompt(order), grammar: grammarFor(order), marks: marksFor(order), retry: i > 0 }, () => { first ||= performance.now() - start; }));
      const now = parseAnswer(raw, order);
      if (now && (!answer || !now.doubts?.length)) answer = now;
    }
    const seconds = (performance.now() - start) / 1000;
    const right = Boolean(answer && test(answer));
    done.push({ kind: order.kind, right, seconds, doubt: Boolean(answer?.doubts?.length) });
    console.log(`\n### ${order.kind}: ${order.text}${order.want ? ` [${order.want}]` : ''}${order.word ? ` [${order.word}]` : ''}\n${right ? 'certo' : answer ? 'SENTIDO A CONFERIR' : 'FORMATO ERRADO'} | ${seconds.toFixed(1)} s, começou em ${(first / 1000).toFixed(1)} s\n${answer ? show(answer) : raw}`);
  }
} finally {
  motor.close();
}
const line = (name, list) => `${name}: ${list.filter((x) => x.right).length} de ${list.length} certas, ${(list.reduce((sum, x) => sum + x.seconds, 0) / list.length).toFixed(1)} s em média, ${list.filter((x) => x.doubt).length} com aviso`;
console.log(`\n${Object.keys(EXAM).map((kind) => [kind, done.filter((x) => x.kind === kind)]).filter(([, list]) => list.length).map(([kind, list]) => line(kind, list)).join('\n')}\n${line('TOTAL', done)}`);
writeFileSync(`prova-${mine}.json`, JSON.stringify(done));
process.exitCode = done.filter((x) => x.right).length / done.length >= PASS ? 0 : 1;
