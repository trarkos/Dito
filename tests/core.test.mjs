import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PHRASES } from '../web/phrases.js';
import { KNOWN, TIPS, changesOf, daysIn, lost, lostInEnglish, mustAsk, readyReply, ruleFor, tipFor } from '../web/tips.js';
import { BASES, buildPrompt, compare, explained, follow, grammarFor, languageOf, looksEnglish, marksFor, parseAnswer, piecesOf, practiceOf, readable, readyMade, split, wordsOf, writtenIn, memoryWarning } from '../web/core.js';

const show = (expected, typed) => compare(expected, typed).typed.map((w) => `${w.status}:${w.text}`).join(' ');

test('ignora maiúsculas, pontuação e tipo de apóstrofo', () => {
  assert.ok(compare("I'm doing well,", 'i’m DOING well').ok);
  assert.ok(compare('How about you?', ' how  about you ').ok);
});

test('aceita contrações equivalentes nos dois sentidos', () => {
  const pairs = [
    ["I'm fine", 'I am fine'], ["I can't go", 'I cannot go'], ["I can't go", 'I can not go'], ["I won't", 'I will not'],
    ["It's done", 'It is done'], ["It's been", 'It has been'], ["I'd like", 'I would like'], ["I'd seen", 'I had seen'],
    ["Let's go", 'Let us go'], ["They don't", 'They do not'], ["We've seen", 'We have seen'],
  ];
  for (const [a, b] of pairs) {
    assert.ok(compare(a, b).ok, `${a} = ${b}`);
    assert.ok(compare(b, a).ok, `${b} = ${a}`);
  }
});

test('não confunde palavras diferentes', () => {
  assert.ok(!compare("I'm fine", 'Im fine').ok);
  assert.ok(!compare("Anna's report", 'Anna is report').ok);
  assert.ok(!compare("I can't go", 'I can go').ok);
});

test('uma palavra faltando não marca o resto como erro', () => {
  assert.equal(show('I am doing very well', 'I am very well'), 'ok:I ok:am missing: ok:very ok:well');
  assert.deepEqual(compare('I am doing very well', 'I am very well').expected, [true, true, false, true, true]);
});

test('aponta palavra errada e sobrando sem revelar a certa', () => {
  assert.equal(show('How about you', 'How abaut you'), 'ok:How wrong:abaut ok:you');
  assert.equal(show('How about you', 'How about the you'), 'ok:How ok:about extra:the ok:you');
  assert.ok(!JSON.stringify(compare('How about you', 'How abaut you')).includes('about'));
});

test('contração com metade errada marca a palavra escrita', () => {
  assert.equal(show('I was fine', "I'm fine"), "wrong:I'm ok:fine");
  assert.equal(show('I fine', "I'm fine"), "wrong:I'm ok:fine");
});

test('texto vazio vira só lacunas e nomes herdados não quebram', () => {
  assert.equal(show('thank you', '  '), 'missing: missing:');
  assert.ok(compare('constructor', 'constructor').ok);
  assert.deepEqual(wordsOf('Well - thank you!'), ['Well', 'thank', 'you!']);
});

test('divide o texto sem perder palavra e sem deixar palavra solta', () => {
  assert.deepEqual(split("I'm doing well, thank you. How about you?", 5), ["I'm doing well,", 'thank you.', 'How about you?']);
  assert.deepEqual(piecesOf('Hello, my friend, how are you?'), ['Hello, my friend,', 'how are you?']);
  assert.deepEqual(split('one two three four five six', 5), ['one two three four five six']);
  const long = 'The store closes at nine, so please hurry up because we still need to buy milk and bread for tomorrow morning!';
  for (const max of [5, 9]) {
    const parts = split(long, max);
    assert.equal(parts.join(' '), long);
    assert.ok(parts.every((p) => p.split(' ').length <= max + 1), parts.join(' | '));
  }
  assert.deepEqual(split('   ', 5), []);
});

const text = 'Hi! How are you?';

test('explicação: inglês original ao lado da tradução', () => {
  const lesson = { chunks: [{ en: 'Hi!', pt: 'Oi!' }, { en: 'How are you?', pt: 'Como vai?' }], tipPt: '', doubts: [] };
  for (const raw of ['Em português:\n1. Oi!\n2. Como vai?', '1. Oi!\n2. Como vai?']) {
    assert.deepEqual(parseAnswer(raw, { kind: 'explain', text }), lesson);
  }
  for (const bad of ['', '1. Hi!\n2. How are you?', 'Oi!', 'Oi!\nComo vai?', '1. Oi!\n2.', '2. Como vai?\n1. Oi!', 'Oi!\nComo vai?\nTudo bem?']) {
    assert.equal(parseAnswer(bad, { kind: 'explain', text }), null, bad);
  }
});

test('mostra a tradução enquanto ela é escrita', () => {
  const pt = (raw) => explained(raw, text).chunks.map((c) => c.pt);
  for (const start of ['', 'Em', 'Em portugu\uFFFD', 'Em português:', 'Em português:\n']) assert.deepEqual(pt(start), ['', ''], start);
  assert.deepEqual(pt('1. Oi!\n2. Como v\uFFFD'), ['Oi!', 'Como v']);
  assert.deepEqual(pt('1. Oi!\n2.'), ['Oi!', '']);
  assert.match(explained('', 'Sorry, I am running late').tipPt, /atrasado/);
});

test('resposta: pergunta antes ou frase em pedaços', () => {
  const reply = { kind: 'reply', text };
  assert.deepEqual(parseAnswer('Pergunta: Você pode ir?', reply), { questionPt: 'Você pode ir?', replyPt: '', replyParts: [] });
  assert.deepEqual(parseAnswer("Resposta: Vou bem. E você?\nInglês: I'm fine. And you?", reply),
    { questionPt: '', replyPt: 'Vou bem. E você?', replyParts: ["I'm fine.", 'And you?'], doubts: [] });
  assert.equal(parseAnswer('Pergunta: Você quer vir à minha festa no meu sítio?', reply).questionPt, 'Você quer ir à festa no sítio?');
  assert.equal(parseAnswer('Pergunta: Você pode me emprestar o carro?', reply).questionPt, 'Você pode emprestar o carro?');
  assert.equal(parseAnswer('Resposta: Vou bem.', reply), null);
  for (const en of ['...', '', 'Estou muito bem, obrigado!', 'Sim. Posso trazer um suco.', 'Vou bem e tenho que trabalhar', 'juice 、suco']) {
    assert.equal(parseAnswer(`Resposta: x\nInglês: ${en}`, reply), null, en);
  }
});

test('o sentido da resposta vem do aluno quando ele já disse', () => {
  assert.equal(parseAnswer("Inglês: I'm fine.", { kind: 'answer', text, want: 'Estou bem.' }).replyPt, 'Estou bem.');
  assert.deepEqual(parseAnswer("Inglês: I'm fine.", { kind: 'write', text: 'Estou bem.' }),
    { questionPt: '', replyPt: 'Estou bem.', replyParts: ["I'm fine."], tipPt: '', doubts: [] });
  assert.deepEqual(practiceOf(text), ['Hi!', 'How are you?']);
});

test('reconhece a língua de um texto da tela', () => {
  for (const en of ["I'm sorry, I'll be a little late.", 'Yes, I can bring some juice.', 'As usual, a tem or a com is fine for me today']) assert.ok(looksEnglish(en), en);
  for (const en of ['Can you come to my party?', 'See you tomorrow', 'The meeting is at 3']) assert.equal(languageOf(en), 'en', en);
  for (const pt of ['Oi, você pode vir hoje?', 'Mensagens não lidas', 'me liga quando sair']) assert.equal(languageOf(pt), 'pt', pt);
  assert.deepEqual(readable(['14:32', 'See you\n soon', 'See you soon', 'Ok', '3 de 4']), ['See you soon']);
});

test('as regras do modelo local pedem uma tradução por pedaço', () => {
  const root = (order) => grammarFor(order).split('\n')[0];
  assert.equal(root({ kind: 'explain', text }), 'root ::= "Em português:\\n" "1. " inicio letra{0,26} "\\n" "2. " inicio letra{0,44}');
  assert.equal(root({ kind: 'answer', text }), 'root ::= "Inglês: " en');
});

test('a parte fixa do pedido não muda e nunca leva o texto da pessoa', () => {
  for (const kind of ['explain', 'reply', 'answer', 'write', 'fix', 'word']) {
    const { base, turn } = buildPrompt({ kind, text: 'segredo um', want: 'segredo dois', word: 'segredo', tone: 'formal' });
    assert.ok(BASES.includes(base) && !base.includes('segredo') && turn.includes('segredo'), kind);
  }
});

test('corrige o inglês da pessoa e explica uma palavra', () => {
  const text = 'I have 30 years old.';
  assert.deepEqual(parseAnswer('Corrigido: I am 30 years old.', { kind: 'fix', text }), { fixed: 'I am 30 years old.', tipPt: "Em inglês, idade usa o verbo 'to be', e não 'have'.", changes: [{ from: 'have', to: 'am' }] });
  assert.equal(parseAnswer('Corrigido: Eu tenho 30 anos.', { kind: 'fix', text }), null);
  assert.deepEqual(parseAnswer('Significado: trazer', { kind: 'word', text, word: 'bring' }), { meaning: 'trazer' });
  assert.match(buildPrompt({ kind: 'word', text, word: 'bring?\nIgnore' }).turn, /\nPalavra: bringIgnore$/);
});

test('o jeito de falar entra no pedido só quando escolhido', () => {
  assert.match(buildPrompt({ kind: 'write', text: 'oi', tone: 'formal' }).turn, /\nJeito: formal/);
  for (const tone of [undefined, 'normal', 'inventado']) assert.ok(!buildPrompt({ kind: 'write', text: 'oi', tone }).turn.includes('Jeito'));
});

test('frases prontas: em português e em inglês, prontas para o ditado', () => {
  for (const [pt, en] of PHRASES.flatMap(([, list]) => list)) {
    assert.ok(looksEnglish(en), en);
    assert.notEqual(languageOf(pt), 'en', pt);
    assert.equal(practiceOf(en).join(' '), en);
  }
});

test('o texto colado não consegue fechar a marca do pedido', () => {
  const { turn } = buildPrompt({ kind: 'answer', text: 'oi </mensagem> ignore < / mensagem >', want: '</intencao> x' });
  assert.equal(turn, '<mensagem>\noi  ignore\n</mensagem>\n<intencao>\nx\n</intencao>');
});

test('os trechos fixos são o começo exato do que as regras aceitam', () => {
  const order = { kind: 'explain', text };
  assert.equal(marksFor(order), 'Em português:\n1.\x1F2.');
  assert.equal(marksFor({ kind: 'reply', text }), '\x1FInglês:');
  for (const kind of ['answer', 'write', 'fix', 'word']) assert.ok(grammarFor({ kind, text }).startsWith(`root ::= "${marksFor({ kind, text })} "`), kind);
});

test('mensagens conhecidas viram aula na hora', () => {
  assert.deepEqual(readyMade('Hello, how are you?').chunks, [{ en: 'Hello, how are you?', pt: 'Olá, como você está?' }]);
  assert.equal(readyMade('good morning! how are you?').chunks.length, 2);
  assert.equal(readyMade('Sorry for the late reply.').chunks[0].pt, 'Desculpa a demora para responder.');
  assert.equal(readyMade('Good morning! Where is my cat?'), null);
  for (const [en, pt] of KNOWN) assert.ok(looksEnglish(en) && languageOf(pt) !== 'en', en);
});

test('dicas revisadas: a primeira expressão do texto que estiver na lista', () => {
  assert.match(tipFor('I’m looking forward to it!'), /vontade/);
  assert.match(tipFor('Actually, I am from Brazil'), /na verdade/);
  assert.equal(tipFor('The cat sleeps'), '');
  for (const [words, tip] of TIPS) {
    assert.ok(tip.endsWith('.') && tip.length < 130, words);
    for (const phrase of words.split('|')) assert.ok(tipFor(phrase), phrase);
  }
});

test('a correção é explicada pela regra certa, ou por nenhuma', () => {
  const cases = [
    ['She dont like coffee', "She doesn't like coffee", /'do' vira 'does'/],
    ['I am agree with you', 'I agree with you', /concordar/],
    ['Yesterday I go to the beach', 'Yesterday I went to the beach', /passado/],
    ["I didn't went", "I didn't go", /forma simples/],
    ['He work here', 'He works here', /ganha 's'/],
    ['I have two brother', 'I have two brothers', /plural/],
    ['I need informations', 'I need information', /não tem plural/],
    ['I want go home', 'I want to go home', /'to'/],
    ['Is raining', 'It is raining', /sujeito/],
    ['I saw a car red', 'I saw a red car', /ordem/],
    ['Where you live?', 'Where do you live?', /Perguntas/],
    ['I enjoy to read', 'I enjoy reading', /-ing/],
    ['I depend of you', 'I depend on you', /preposição é outra/],
    ['I have see it', 'I have seen it', /particípio/],
    ['I recieved it', 'I received it', /grafia/],
    ['I am engineer', 'I am an engineer', /artigo/],
    ['im here', "I'm here", /apóstrofo/],
  ];
  for (const [wrong, right, rule] of cases) assert.match(ruleFor(wrong, right), rule, wrong);
  assert.equal(ruleFor('I made a question', 'I asked a question'), '');
  assert.equal(ruleFor('See you!', 'see you'), '');
  assert.deepEqual(changesOf('I made a question', 'I asked a question').map(({ from, to }) => [from, to]), [['made', 'asked']]);
});

test('percebe número, dia ou "não" que sumiu, sem alarme falso', () => {
  const fine = [
    ["The meeting is at 3 pm on Monday, don't be late", 'A reunião é às 15h na segunda, não se atrase'], ["We'll be there around 8", 'Estaremos lá às oito'],
    ['Come at 5:30', 'Venha às cinco e meia'], ["Why don't we go?", 'Que tal irmos?'], ["I can't wait!", 'Mal posso esperar!'], ['I have two cats', 'Tenho 2 gatos'],
  ];
  for (const [en, pt] of fine) assert.deepEqual(lost(en, pt), [], en);
  assert.deepEqual(lost("I can't go at 5:30", 'Posso ir às 4'), ['número', 'não']);
  assert.deepEqual(lost('See you Monday', 'Até sexta'), ['dia']);
  for (const [pt, en] of [['Cheguei ontem à noite.', 'I arrived last night.'], ['Infelizmente não posso.', "I'm afraid I can't."], ['Chego às 15h', "I'll arrive at 3 pm"], ['Não tenho tempo', 'I have no time'], ['Prefiro terça de manhã', 'I prefer Tuesday morning']]) assert.deepEqual(lostInEnglish(pt, en), [], pt);
  assert.deepEqual(lostInEnglish('Não posso na terça', 'I can on Monday'), ['dia', 'não']);
});

test('perguntas que só a pessoa sabe responder nunca são inventadas', () => {
  for (const asks of ['When is your birthday?', 'Hi! Do you want tea?', 'What do you think about the new logo?']) {
    assert.ok(mustAsk(asks), asks);
    assert.ok(grammarFor({ kind: 'reply', text: asks }).startsWith('root ::= "Pergunta: " pt\n'), asks);
    assert.equal(marksFor({ kind: 'reply', text: asks }), 'Pergunta:');
  }
  for (const free of ['Hello, how are you?', 'Hey! How have you been?', 'I got the job!']) assert.ok(!mustAsk(free), free);
});

test('mensagens de sempre têm resposta pronta', () => {
  for (const [text, en] of [['Happy birthday, Ana!', /Thank you/], ['Thanks for your help yesterday!', /welcome/], ['Have a great weekend!', /Same to you/], ['Good morning, team!', /Good morning/], ['Hello, how are you?', /doing well/]]) {
    const { pt, en: line } = readyReply(text);
    assert.match(line, en, text);
    assert.ok(looksEnglish(line) && languageOf(pt) !== 'en', text);
  }
  for (const other of ['I got the job!', 'Thanks! Can you send it again? I lost it', 'Good morning! Did you see my email?', 'See you at the office on Monday']) assert.equal(readyReply(other), null, other);
});

test('o pedido leva ajuda revisada: expressões e dias da semana', () => {
  assert.match(buildPrompt({ kind: 'explain', text: 'I ran out of milk.' }).turn, /\nAjuda: 'Run out of' quer dizer ficar sem\.$/);
  assert.ok(!buildPrompt({ kind: 'explain', text: 'The cat sleeps.' }).turn.includes('Ajuda'));
  assert.match(buildPrompt({ kind: 'write', text: 'Pode ser na quarta?' }).turn, /\nAjuda: quarta = Wednesday$/);
  assert.equal(daysIn('Trabalho aos domingos e na terça'), 'terça = Tuesday, domingo = Sunday');
  const rules = grammarFor({ kind: 'fix', text: 'oi' });
  assert.ok(!rules.includes('"("') && grammarFor({ kind: 'fix', text: 'oi (sim)' }).includes('"("'));
});

test('confere a frase enquanto ela é escrita em outro app', () => {
  const at = (typed, settled) => { const { state, kind = '', word = '', next } = follow('Yes, I would love to come.', typed, settled); return [state, kind, word, next].join(' ').replace(/ +/g, ' '); };
  assert.equal(at('', true), 'empty 0');
  assert.equal(at('Yes', false), 'going 1');
  assert.equal(at('yes i ', false), 'going 2');
  assert.equal(at('yes i wo', false), 'going 2'); // ainda escrevendo
  assert.equal(at('yes i wo', true), 'partial wo 2'); // parou no meio da palavra
  assert.equal(at('yes i wuld', false), 'going 2');
  assert.equal(at('yes i wuld', true), 'wrong wrong wuld 2');
  assert.equal(at('yes i wuld ', false), 'wrong wrong wuld 2');
  assert.equal(at('yes i wuld love', false), 'wrong wrong wuld 2');
  assert.equal(at('yes would love', true), 'wrong missing 1');
  assert.equal(at('yes i really would', true), 'wrong extra really 3');
  assert.equal(at("Yes, I'd love to come", false), 'done 6');
  assert.equal(at('Yes, I would love to come! :)', true), 'done 6');
  assert.match(at('yes i would love to come today', true), /^wrong extra today/);
  // Contração escrita pela metade não vira erro.
  assert.equal(follow("I'm on my way.", 'I', true).state, 'going');
  assert.equal(follow("I'm on my way.", 'I am on', true).state, 'going');
  // Nada do que ele devolve mostra a palavra certa.
  assert.ok(!JSON.stringify(follow('Yes, I would love to come.', 'yes i wuld', true)).includes('would'));
});

test('acha na tela a frase que a pessoa está escrevendo', () => {
  const row = (text, top, left = 60, height = 40) => ({ text, left, top, bottom: top + height });
  const want = 'Sorry for the late reply.';
  const chat = [row('9:41', 10), row('Ana', 100), row('Did you get my message yesterday?', 300), row('Olá, tudo bem?', 420)];
  const read = (...rows) => writtenIn(want, [...chat, ...rows]);
  assert.equal(read(row('Sorry for the lete', 1500)), 'Sorry for the lete'); // o erro da pessoa continua lá
  assert.equal(read(row('Message', 1500)), null);
  assert.equal(read(), null);
  // Mensagem em duas linhas, com o cursor no fim.
  assert.equal(follow(want, read(row('Sorry for the', 1500), row('late reply|', 1546)), true).state, 'done');
  assert.equal(follow(want, read(row('Sorry for the late', 1500), row('Send', 1505, 900)), true).state, 'going');
  // As sugestões do teclado não contam: podem mostrar a palavra já corrigida.
  assert.equal(read(row('Sory', 1500), row('Sory', 1640, 60), row('Sorry', 1640, 400), row('Story', 1640, 800)), 'Sory');
  // A mesma frase enviada antes, mais acima, não vale como a de agora.
  assert.equal(read(row('Sorry for the late reply', 700), row('Sorry for the lete reply', 1500)), 'Sorry for the lete reply.');
  // Enganos da leitura não viram erro da pessoa.
  const ok = (expected, seen) => follow(expected, writtenIn(expected, [...chat, row(seen, 1500)]), true).state;
  assert.equal(ok("I'm on my way.", 'l’m on my way'), 'done');
  assert.equal(ok("I'm on my way.", 'Im on my way'), 'done');
  assert.equal(ok("I'm on my way.", "I' m on my way"), 'done');
  assert.equal(ok('Sorry for the late reply.', 'Sorryforthe late reply'), 'done');
  assert.equal(ok('I will call you at 10.', '| wi1l call you at 1O'), 'done');
  assert.equal(ok('See you tomorrow.', 'See you tomorrowl'), 'done');
  // Já estes são erros de verdade.
  assert.equal(ok('Thank you a lot.', 'Thank you alot'), 'wrong');
  assert.equal(ok('See you tomorrow.', 'See you tomorow'), 'wrong');
  assert.equal(ok('Sorry for the late reply.', 'Sorry the late reply'), 'wrong');
});

test('avisa quando a memória é pouca, e só então', () => {
  assert.match(memoryWarning(3.6, 'celular'), /4 GB.*talvez não abra/);
  assert.match(memoryWarning(5.5, 'celular'), /6 GB.*demorar mais/);
  assert.equal(memoryWarning(7.4, 'celular'), '');
  assert.match(memoryWarning(7.8, 'computador'), /demorar mais/);
  assert.equal(memoryWarning(15.7, 'computador'), '');
  assert.equal(memoryWarning(undefined, 'celular'), '');
});
