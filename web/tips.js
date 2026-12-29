// Dicas e regras escritas à mão. Não passam pela IA: aparecem na hora e não mudam de uma vez para outra.

// Expressão em inglês (com variações entre barras) e o que ela quer dizer. A primeira que aparecer no texto vira a dica.
export const TIPS = [
  // Expressões que não se traduzem palavra por palavra
  ['looking forward to|look forward to', "'Look forward to' quer dizer esperar por algo com vontade."],
  ['get back to you|getting back to you|get back to me', "'Get back to you' quer dizer te dar um retorno."],
  ['let me know|let us know|let you know', "'Let me know' quer dizer me avise."],
  ['stuck in traffic', "'Stuck in traffic' é ficar preso no trânsito."],
  ['on my way|on our way|on his way|on her way|on the way', "'On my way' quer dizer a caminho."],
  ['running late', "'Running late' quer dizer estar atrasado."],
  ['give me a hand|give us a hand|need a hand|lend a hand', "'Give a hand' quer dizer dar uma ajuda."],
  ['touch base', "'Touch base' é ter uma conversa rápida para se atualizar."],
  ['follow up|following up', "'Follow up' é retomar um assunto para dar continuidade."],
  ['heads up', "'Heads up' é um aviso antecipado."],
  ['on the same page', "'On the same page' é estar de acordo, entendendo o mesmo."],
  ['as soon as possible|asap', "'As soon as possible' (ou ASAP) quer dizer o quanto antes."],
  ['as soon as', "'As soon as' quer dizer assim que."],
  ['by the way|btw', "'By the way' (ou BTW) quer dizer a propósito."],
  ['fyi', "'FYI' vem de 'for your information': para sua informação."],
  ['eod|end of the day|end of day', "'End of day' (ou EOD) é o fim do dia de trabalho."],
  ['tbh|to be honest', "'To be honest' (ou TBH) quer dizer para ser sincero."],
  ['idk', "'IDK' vem de 'I don't know': não sei."],
  ['brb', "'BRB' vem de 'be right back': já volto."],
  ['take your time', "'Take your time' quer dizer sem pressa."],
  ['no worries', "'No worries' quer dizer sem problema."],
  ["you're welcome|you are welcome", "'You're welcome' é a resposta comum para 'thank you': de nada."],
  ['make sure', "'Make sure' quer dizer garantir ou verificar."],
  ['make sense|makes sense|made sense', "'Make sense' quer dizer fazer sentido."],
  ['make it to|make it at|make it on|make it tomorrow|make it today|make it tonight', "'Make it', falando de um compromisso, quer dizer conseguir ir."],
  ['up to you', "'It's up to you' quer dizer você decide."],
  ['how come', "'How come' é um jeito informal de perguntar por quê."],
  ['what about|how about', "'How about' serve para sugerir algo ou devolver a pergunta."],
  ['used to', "'Used to' mais um verbo fala de algo que era costume e não é mais; 'be used to' é estar acostumado."],
  ['would you mind', "'Would you mind' é um pedido bem educado. Para aceitar, responda 'not at all'."],
  ['feel free', "'Feel free' quer dizer fique à vontade."],
  ["can't wait|cannot wait", "'I can't wait' quer dizer mal posso esperar."],
  ['never mind|nevermind', "'Never mind' quer dizer deixa para lá."],
  ['hang out|hanging out', "'Hang out' é passar um tempo junto, sem nada formal."],
  ['catch up', "'Catch up' é colocar a conversa ou o trabalho em dia."],
  ['in charge of', "'In charge of' quer dizer responsável por."],
  ['due to', "'Due to' quer dizer por causa de."],
  ['instead of', "'Instead of' quer dizer em vez de."],
  ['even though', "'Even though' quer dizer mesmo que ou embora."],
  ['so far', "'So far' quer dizer até agora."],
  ['right away', "'Right away' quer dizer imediatamente."],
  ['at least', "'At least' quer dizer pelo menos."],
  ['according to', "'According to' quer dizer de acordo com."],
  ['each other', "'Each other' quer dizer um ao outro."],
  ['sold out', "'Sold out' quer dizer esgotado."],
  ['out of stock', "'Out of stock' quer dizer em falta no estoque."],
  ['out of office|ooo', "'Out of office' quer dizer fora do trabalho, ausente."],
  ['day off', "'Day off' é dia de folga."],
  ['sick leave', "'Sick leave' é licença médica."],
  // Verbos com partícula
  ['find out|found out', "'Find out' quer dizer descobrir."],
  ['figure out|figured out', "'Figure out' quer dizer entender ou descobrir como resolver."],
  ['set up', "'Set up' quer dizer montar, configurar ou marcar."],
  ['pick up|picking up|picked up|pick me up|pick you up', "'Pick up' quer dizer buscar ou pegar."],
  ['drop off', "'Drop off' quer dizer deixar alguém ou algo em um lugar."],
  ['call off|called off', "'Call off' quer dizer cancelar."],
  ['put off', "'Put off' quer dizer adiar."],
  ['turn on|turned on', "'Turn on' quer dizer ligar um aparelho."],
  ['turn off|turned off', "'Turn off' quer dizer desligar um aparelho."],
  ['turn down', "'Turn down' quer dizer recusar, ou abaixar o volume."],
  ['give up|gave up', "'Give up' quer dizer desistir."],
  ['run out of|ran out of|running out of', "'Run out of' quer dizer ficar sem."],
  ['look for|looking for', "'Look for' quer dizer procurar."],
  ['look after|looking after', "'Look after' quer dizer cuidar de."],
  ['look into|looking into', "'Look into' quer dizer verificar ou investigar."],
  ['fill in|fill out', "'Fill in' e 'fill out' querem dizer preencher."],
  ['sign up', "'Sign up' quer dizer se inscrever."],
  ['log in|sign in', "'Log in' quer dizer entrar com a sua conta."],
  ['check out', "'Check out' quer dizer dar uma olhada, ou sair do hotel."],
  ['work out|worked out', "'Work out' quer dizer dar certo, ou fazer exercício."],
  ['show up|showed up', "'Show up' quer dizer aparecer, comparecer."],
  ['hurry up', "'Hurry up' quer dizer se apressar."],
  ['hold on', "'Hold on' quer dizer espere um pouco."],
  ['go ahead', "'Go ahead' quer dizer pode ir em frente."],
  ['carry on', "'Carry on' quer dizer continuar."],
  ['get along', "'Get along' quer dizer se dar bem com alguém."],
  ['wake up|woke up', "'Wake up' quer dizer acordar."],
  // Falsos amigos
  ['actually', "'Actually' quer dizer na verdade. Atualmente é 'currently'."],
  ['eventually', "'Eventually' quer dizer no fim, mais cedo ou mais tarde. Não é eventualmente."],
  ['pretend|pretending', "'Pretend' quer dizer fingir. Pretender é 'intend'."],
  ['attend|attending|attended', "'Attend' quer dizer comparecer. Atender o telefone é 'answer'."],
  ['realize|realized|realise|realised', "'Realize' quer dizer perceber, se dar conta."],
  ['parents', "'Parents' são os pais. Parentes são 'relatives'."],
  ['library', "'Library' é biblioteca. Livraria é 'bookstore'."],
  ['push', "'Push' quer dizer empurrar. Puxar é 'pull'."],
  ['assist|assistance', "'Assist' quer dizer ajudar. Assistir a algo é 'watch'."],
  ['lunch', "'Lunch' é almoço. Lanche é 'snack'."],
  ['college', "'College' é faculdade. Colégio é 'high school'."],
  ['exquisite', "'Exquisite' quer dizer refinado. Esquisito é 'weird'."],
  ['sensible', "'Sensible' quer dizer sensato. Sensível é 'sensitive'."],
  ['appointment', "'Appointment' é hora marcada, como em um médico."],
  ['schedule|scheduled|rescheduled|reschedule', "'Schedule' é a agenda, ou marcar um horário. 'Reschedule' é remarcar."],
  ['deadline', "'Deadline' é o prazo final."],
  ['invoice', "'Invoice' é a fatura ou nota de cobrança."],
  ['attached|attachment', "'Attached' quer dizer em anexo."],
  ['available', "'Available' quer dizer disponível."],
  ['issue|issues', "'Issue' costuma ser um problema ou assunto a resolver."],
  ['update|updates', "'Update' é uma atualização, uma novidade sobre o assunto."],
  // Gramática que aparece muito
  ['should have|should\'ve', "'Should have' fala de algo que devia ter sido feito e não foi."],
  ['could you|can you', "'Can you' e 'could you' servem para pedir algo."],
  ['would like|i\'d like|we\'d like', "'Would like' é um jeito educado de dizer quero."],
  ['gonna', "'Gonna' é a forma falada de 'going to'."],
  ['wanna', "'Wanna' é a forma falada de 'want to'."],
  ['gotta', "'Gotta' é a forma falada de 'have got to': tenho que."],
  ['have to|has to|had to', "'Have to' quer dizer ter que."],
  ['going to', "'Going to' mais um verbo fala do que vai acontecer."],
  ['might', "'Might' quer dizer que talvez aconteça."],
  ['since', "'Since' marca desde quando; 'for' marca por quanto tempo."],
  ['until|till', "'Until' quer dizer até, falando de tempo."],
  ['already', "'Already' quer dizer já; 'yet', em perguntas, também."],
  ['still', "'Still' quer dizer ainda."],
  ['late', "'Late' quer dizer atrasado ou tarde; 'later' quer dizer mais tarde."],
  ['please', "'Please' deixa qualquer pedido mais educado."],
];

// Mensagens muito comuns, com tradução revisada.
export const KNOWN = [
  ['Hi!', 'Oi!'], ['Hello!', 'Olá!'], ['Hey!', 'Oi!'], ['Hi there!', 'Oi!'], ['Good morning!', 'Bom dia!'], ['Good afternoon!', 'Boa tarde!'],
  ['Good evening!', 'Boa noite!'], ['Good night!', 'Boa noite!'], ['How are you?', 'Como você está?'], ['How are you doing?', 'Como você está?'],
  ['Hello, how are you?', 'Olá, como você está?'], ['Hi, how are you?', 'Oi, como você está?'], ['Hey, how are you?', 'Oi, como você está?'], ["How's it going?", 'Como vão as coisas?'], ['How is it going?', 'Como vão as coisas?'],
  ["What's up?", 'E aí?'], ['Nice to meet you!', 'Prazer em te conhecer!'], ['Thank you!', 'Obrigado!'], ['Thanks!', 'Obrigado!'], ['Thank you so much!', 'Muito obrigado!'],
  ['Thank you very much!', 'Muito obrigado!'], ['Thanks a lot!', 'Muito obrigado!'], ["You're welcome!", 'De nada!'], ['No problem!', 'Sem problema!'], ['No worries!', 'Sem problema!'],
  ['Sorry!', 'Desculpa!'], ["I'm sorry.", 'Desculpa.'], ['See you!', 'Até mais!'], ['See you later!', 'Até mais tarde!'], ['See you soon!', 'Até logo!'], ['See you tomorrow!', 'Até amanhã!'],
  ['Have a nice day!', 'Tenha um bom dia!'], ['Have a great day!', 'Tenha um ótimo dia!'], ['Have a nice weekend!', 'Tenha um bom fim de semana!'], ['Have a great weekend!', 'Tenha um ótimo fim de semana!'],
  ['Take care!', 'Se cuida!'], ['Congratulations!', 'Parabéns!'], ['Happy birthday!', 'Feliz aniversário!'], ['Good luck!', 'Boa sorte!'], ['Sounds good!', 'Combinado!'], ['Of course!', 'Claro!'],
  ['Got it!', 'Entendi!'], ['Let me know.', 'Me avise.'], ['Are you there?', 'Você está aí?'], ['Can you help me?', 'Você pode me ajudar?'], ['Can I call you?', 'Posso te ligar?'], ['Are you busy?', 'Você está ocupado?'],
  ['Where are you?', 'Onde você está?'], ['What time is it?', 'Que horas são?'], ["I don't know.", 'Eu não sei.'], ["I'm on my way.", 'Estou a caminho.'],
];

// ---- Correção: descobre a regra comparando o que a pessoa escreveu com a frase certa.
const set = (words) => new Set(words.split(' '));
const PREPOSITIONS = set('in on at to for from with about of by into onto over under between during through against without');
const MODALS = set("can can't cannot could couldn't must mustn't should shouldn't will won't would wouldn't may might");
const DID = set("did didn't does doesn't do don't");
const HAVE = set("have has had haven't hasn't hadn't i've you've we've they've");
const BE = set("am is are was were be been i'm you're we're they're he's she's it's isn't aren't wasn't weren't");
const HE = set('he she it this that everyone everybody someone somebody nobody who');
const MANY = set('two three four five six seven eight nine ten many some these those several few all both hundred');
const ING_AFTER = set('enjoy enjoyed finish finished avoid mind stop stopped keep kept suggest suggested');
const SUBJECTS = set('i you he she it we they there');
const PAST = Object.fromEntries("be:was|were become:became begin:began break:broke bring:brought build:built buy:bought catch:caught choose:chose come:came cost:cost do:did drink:drank drive:drove eat:ate fall:fell feel:felt find:found fly:flew forget:forgot get:got give:gave go:went have:had hear:heard is:was are:were keep:kept know:knew leave:left lose:lost make:made meet:met pay:paid put:put read:read ride:rode run:ran say:said see:saw sell:sold send:sent sit:sat sleep:slept speak:spoke spend:spent swim:swam take:took teach:taught tell:told think:thought understand:understood wake:woke wear:wore win:won write:wrote"
  .split(' ').map((pair) => { const [base, past] = pair.split(':'); return [base, past.split('|')]; }));
const PARTICIPLE = Object.fromEntries("be:been become:become begin:begun break:broken choose:chosen come:come do:done drink:drunk drive:driven eat:eaten fall:fallen fly:flown forget:forgotten get:gotten give:given go:gone know:known ride:ridden run:run see:seen speak:spoken swim:swum take:taken wake:woken wear:worn write:written"
  .split(' ').map((pair) => pair.split(':')));
const withS = (word) => (/(?:s|x|z|ch|sh|o)$/.test(word) ? `${word}es` : /[^aeiou]y$/.test(word) ? `${word.slice(0, -1)}ies` : `${word}s`);
const withEd = (word) => (/e$/.test(word) ? `${word}d` : /[^aeiou]y$/.test(word) ? `${word.slice(0, -1)}ied` : `${word}ed`);
const doubled = (word, end) => word + word.at(-1) + end;
const isPast = (base, word) => (PAST[base] ?? [withEd(base), doubled(base, 'ed')]).includes(word);
const isParticiple = (base, word) => (PARTICIPLE[base] ? PARTICIPLE[base] === word : isPast(base, word));
const isIng = (base, word) => [`${base}ing`, `${base.replace(/e$/, '')}ing`, doubled(base, 'ing')].includes(word);
const isForm = (base, word) => word === withS(base) || isPast(base, word) || isParticiple(base, word) || isIng(base, word);
const distance = (a, b) => {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
};
const UNCOUNTABLE = set('information advice furniture homework equipment news luggage software research knowledge feedback');
const both = (a, b, words) => words.has(a) && words.has(b);

// Cada regra recebe o trecho trocado (de, para), as palavras vizinhas e a frase certa inteira.
const RULES = [
  [({ from, to }) => from && from !== to && from.replace(/'/g, '') === to.replace(/'/g, ''), "Atenção ao apóstrofo: ele marca a contração, como em 'don't' e 'I'm'."],
  [({ from, to, fixed }) => /^(i )?(have|has|had)$/.test(from) && /\b(am|is|are|was|were|i'm|he's|she's)$/.test(to) && /\byears?\b|\d/.test(fixed), "Em inglês, idade usa o verbo 'to be', e não 'have'."],
  [({ from, to }) => /^(have|has|had)$/.test(from) && /^there('s| is| are| was| were)$/.test(to), "Para dizer que existe algo, use 'there is' ou 'there are', e não 'have'."],
  [({ from, to, after }) => ['am', 'is', 'are'].includes(from) && !to && after === 'agree', "'Agree' já é o verbo concordar, então não leva 'to be' antes."],
  [({ from, to }) => from === "i'm" && to === 'i', "Aqui o verbo já está na frase, então não se usa 'am' antes dele."],
  [({ from, to }) => (['dont', "don't", 'do not'].includes(from) && to === "doesn't") || (from === 'do' && to === 'does') || (from === 'have' && to === 'has'), "Com 'he', 'she' e 'it', 'do' vira 'does' e 'have' vira 'has'."],
  [({ from, to, before }) => DID.has(before) && isForm(to, from), "Depois de 'do', 'does' e 'did', o verbo volta para a forma simples."],
  [({ from, to, before }) => MODALS.has(before) && isForm(to, from), "Depois de 'can', 'should', 'will' e parecidos, o verbo fica na forma simples."],
  [({ from, to, before }) => to === withS(from) && MANY.has(before), 'Falando de mais de um, a palavra vai para o plural.'],
  [({ from, to, before }) => to === withS(from) && HE.has(before), "Com 'he', 'she' e 'it', o verbo no presente ganha 's'."],
  [({ from, to, before }) => HAVE.has(before) && from !== to && (isParticiple(from, to) || (PARTICIPLE[from] === undefined && Object.keys(PAST).some((base) => PAST[base].includes(from) && isParticiple(base, to)))), "Depois de 'have' e 'has', o verbo vai para o particípio, como 'done' e 'seen'."],
  [({ from, to, before }) => isIng(from, to) && BE.has(before), "Para algo que está acontecendo, use 'to be' e o verbo com '-ing'."],
  [({ from, to, before }) => (isIng(from, to) || (from.startsWith('to ') && isIng(from.slice(3), to))) && (PREPOSITIONS.has(before) || ING_AFTER.has(before)), "Depois de preposição, e de verbos como 'enjoy' e 'finish', o próximo verbo leva '-ing'."],
  [({ from, to, before }) => from !== to && isParticiple(from, to) && BE.has(before), "Depois de 'to be', essa palavra vai para o particípio, como em 'it was done'."],
  [({ from, to, before }) => isPast(from, to) && from !== to && !BE.has(before), 'A ação já aconteceu, então o verbo vai para o passado.'],
  [({ from, to }) => both(from, to, set('am is are')) || both(from, to, set('was were')), "O verbo 'to be' combina com a pessoa: 'I am', 'he is', 'they are'."],
  [({ from, to }) => both(from, to, set('do make does makes did made doing making')) && from !== to, "'Do' e 'make' querem dizer fazer. 'Do' é para tarefas e atividades; 'make' é para criar ou produzir algo."],
  [({ from, to }) => both(from, to, set('say said says tell told tells')), "'Tell' pede para quem se conta: 'tell me'. 'Say' não pede: 'say something'."],
  [({ from, to }) => both(from, to, set('much many')), "'Many' é para o que se conta (many days); 'much' é para o que não se conta (much time)."],
  [({ from, to, after }) => from === 'more' && !to && /er$|^worse$/.test(after), "Palavras como 'better' e 'bigger' já têm a ideia de mais."],
  [({ from, to }) => /^more \S+$/.test(from) && /er$/.test(to), "Palavras curtas comparam com '-er', sem 'more': 'taller', 'faster'."],
  [({ from, to }) => both(from, to, set('then than')), "'Than' serve para comparar; 'then' quer dizer então ou depois."],
  [({ from, to }) => both(from, to, set('a an')), "Use 'an' antes de som de vogal e 'a' antes de som de consoante."],
  [({ from, to }) => both(from, to, set('for since')), "'For' diz por quanto tempo; 'since' diz desde quando."],
  [({ from, to }) => [...UNCOUNTABLE].some((word) => to === word && from === withS(word)), "Essa palavra não tem plural em inglês, mesmo que tenha em português."],
  [({ from, to }) => ['peoples', 'persons'].includes(from) && to === 'people', "'People' já é plural."],
  [({ from, to }) => !from && ['do', 'does', 'did', "don't", "doesn't", "didn't"].includes(to), "Perguntas e negações costumam pedir 'do', 'does' ou 'did'."],
  [({ from, to, before }) => from === 'to' && !to && MODALS.has(before), "Depois de 'can', 'must' e 'should', o verbo vem sem 'to'."],
  [({ from, to }) => !from && to === 'to', "Faltou 'to': ele liga este verbo ao que vem depois."],
  [({ from, to }) => !from && ['a', 'an', 'the'].includes(to), "Faltou um artigo: 'a', 'an' ou 'the'."],
  [({ from, to }) => ['a', 'an', 'the'].includes(from) && !to, 'Aqui o inglês não usa artigo.'],
  [({ from, to }) => !from && SUBJECTS.has(to), "Em inglês, a frase precisa de sujeito, mesmo que seja só 'it'."],
  [({ from, to }) => !from && BE.has(to), "Faltou o verbo 'to be' ('am', 'is', 'are')."],
  [({ from, to }) => both(from, to, PREPOSITIONS), 'A preposição é outra: em inglês, ela nem sempre combina com a do português.'],
  [({ from, to }) => !from && PREPOSITIONS.has(to), 'Faltou uma preposição.'],
  [({ from, to }) => PREPOSITIONS.has(from) && !to, 'Aqui o inglês não usa preposição.'],
  [({ from, to }) => /^[a-z']{4,}$/.test(from) && /^[a-z']{4,}$/.test(to) && !isForm(from, to) && !isForm(to, from) && distance(from, to) <= (from.length > 6 ? 2 : 1), 'Confira a grafia da palavra sublinhada.'],
];

const simple = (text) => text.toLowerCase().replace(/[’‘ʼ`´]/g, "'").replace(/[^\p{L}\p{N}' ]/gu, ' ').split(/\s+/).map((word) => word.replace(/^'+|'+$/g, '')).filter(Boolean);

/** O que mudou entre as duas frases, com as palavras vizinhas: [{ from, to, before, after }]. */
export const changesOf = (source, fixed) => {
  const a = simple(source);
  const b = simple(fixed);
  const best = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) best[i][j] = a[i] === b[j] ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1]);
  }
  const found = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) { i++; j++; continue; }
    const from = i;
    const to = j;
    while ((i < a.length || j < b.length) && !(i < a.length && j < b.length && a[i] === b[j])) {
      if (j >= b.length || (i < a.length && best[i + 1][j] >= best[i][j + 1])) i++;
      else j++;
    }
    found.push({ from: a.slice(from, i).join(' '), to: b.slice(to, j).join(' '), before: b[to - 1] ?? '', after: b[j] ?? '' });
  }
  return found;
};

/** A regra que explica a correção, ou '' se nenhuma servir: melhor não explicar do que explicar errado. */
export const ruleFor = (source, fixed) => {
  const line = simple(fixed).join(' ');
  if (simple(source).sort().join(' ') === simple(fixed).sort().join(' ')) return line === simple(source).join(' ') ? '' : 'As palavras estão certas, mas a ordem em inglês é outra.';
  for (const change of changesOf(source, fixed)) {
    const rule = RULES.find(([fits]) => fits({ ...change, fixed: line }));
    if (rule) return rule[1];
  }
  return '';
};

const finders = TIPS.map(([words, tip]) => [new RegExp(`(?:^| )(?:${words})(?= |$)`), tip]);
/** Até duas explicações revisadas do que aparece no texto, para o professor traduzir com elas à mão. */
export const helpFor = (text) => {
  const line = simple(text).join(' ');
  return finders.filter(([words]) => words.test(line)).slice(0, 2).map(([, tip]) => tip).join(' ');
};
/** A dica de um texto em inglês, ou '' se não houver uma boa. */
export const tipFor = (text) => {
  const line = simple(text).join(' ');
  return finders.find(([words]) => words.test(line))?.[1] ?? '';
};

const known = new Map(KNOWN.map(([en, pt]) => [simple(en).join(' '), pt]));
export const knownPt = (piece) => known.get(simple(piece).join(' ')) ?? '';

// ---- Conferência: números, dias, meses e negação não podem se perder na tradução.
const NUMBERS = [['one', 'um|uma'], ['two', 'dois|duas'], ['three', 'três'], ['four', 'quatro'], ['five', 'cinco'], ['six', 'seis|meia'], ['seven', 'sete'], ['eight', 'oito'], ['nine', 'nove'], ['ten', 'dez'], ['eleven', 'onze'], ['twelve', 'doze']];
const NAMES = [
  ['monday|mondays', 'segundas?'], ['tuesday|tuesdays', 'terças?'], ['wednesday|wednesdays', 'quartas?'], ['thursday|thursdays', 'quintas?'], ['friday|fridays', 'sextas?'], ['saturday|saturdays', 'sábados?'], ['sunday|sundays', 'domingos?'],
  ['january', 'janeiro'], ['february', 'fevereiro'], ['april', 'abril'], ['june', 'junho'], ['july', 'julho'], ['august', 'agosto'], ['september', 'setembro'], ['october', 'outubro'], ['november', 'novembro'], ['december', 'dezembro'],
  ['yesterday|last night', 'ontem|noite passada'], ['tomorrow', 'amanhã'],
];
const whole = (words) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${words})(?![\\p{L}\\p{N}])`, 'iu');
const names = NAMES.map(([en, pt]) => [whole(en), whole(pt)]);
const DAYS = Object.fromEntries(NAMES.slice(0, 7).map(([en, pt]) => [pt.replace('s?', ''), en.split('|')[0].replace(/^./, (c) => c.toUpperCase())]));
/** Dias da semana citados em português e o nome certo em inglês: "quarta = Wednesday". */
export const daysIn = (pt) => Object.entries(DAYS).filter(([day]) => whole(`${day}s?`).test(pt)).map(([day, en]) => `${day} = ${en}`).join(', ');

// Respostas de sempre, que não dependem de nenhum fato da vida da pessoa.
const REPLIES = [
  [/^(?:thank you|thanks|many thanks)(?: so much| very much| a lot)?(?: .{1,60})?$/, 'De nada! Foi um prazer.', "You're welcome! It was my pleasure."],
  [/^happy birthday(?: .{1,30})?$/, 'Muito obrigado! Fico muito feliz.', "Thank you so much! That's very kind of you."],
  [/^congratulations(?: .{1,40})?$/, 'Muito obrigado! Fico feliz.', 'Thank you so much! I really appreciate it.'],
  [/^(?:have a|enjoy your) (?:(?:nice|great|good|lovely|safe) )?(?:day|weekend|evening|night|trip|week|holiday|vacation)$/, 'Obrigado, igualmente!', 'Thank you! Same to you!'],
  [/^(?:(?:hi|hello|hey)(?: there| \S+)? )?(?:how are you(?: doing)?(?: today)?|how's it going|how is it going)$/, 'Oi! Estou bem, obrigado. E você?', "Hi! I'm doing well, thank you. How about you?"],
  [/^(?:it's |it is )?(?:nice|great|good|pleased) to meet you(?: too)?$/, 'O prazer é meu!', 'Nice to meet you too!'],
  [/^see you tomorrow$/, 'Até amanhã!', 'See you tomorrow!'],
  [/^see you(?: later| soon| then)?$/, 'Até mais!', 'See you!'],
  [/^good (?:morning|afternoon|evening)(?: \S+)?$/, '', ''],
  [/^good luck(?: .{1,40})?$/, 'Muito obrigado!', 'Thank you very much!'],
];
/** Resposta pronta, em português e em inglês, para mensagens de sempre; ou null. */
export const readyReply = (text) => {
  if (/\?/.test(text.replace(/\?\s*$/, ''))) return null;
  const line = simple(text).join(' ');
  const [, pt, en] = REPLIES.find(([words]) => words.test(line)) ?? [];
  if (pt) return { pt, en };
  const time = line.match(/^good (morning|afternoon|evening)/)?.[1];
  if (!time || !REPLIES[8][0].test(line)) return null;
  return { pt: `${time === 'morning' ? 'Bom dia' : time === 'afternoon' ? 'Boa tarde' : 'Boa noite'}! Tudo bem?`, en: `Good ${time}! How are you?` };
};
// Perguntas de cortesia, que têm resposta padrão. As outras só a pessoa sabe responder.
const POLITE = /^(?:.* )?(?:how are you(?: doing| feeling)?(?: today)?|how's it going|how is it going|how have you been|what's up|did you sleep well)$/;
/** true quando a mensagem pergunta algo que só a pessoa sabe: o professor não pode inventar a resposta. */
export const mustAsk = (text) => text.split(/(?<=[.!?])\s+/).some((part) => /\?["')\]]*\s*$/.test(part) && !POLITE.test(simple(part).join(' ')));

const NOT_EN = whole("not|never|cannot|without|nobody|nothing|\\p{L}+n't");
const NOT_PT = whole('não|nunca|jamais|nem|sem|nada|ninguém|nenhuma?|né|impossível|mal');
// Nestas, a negação do inglês costuma virar outra coisa em português.
const SOFT = /why (?:don't|not)|can't wait|don't hesitate|not at all|no (?:worries|problem)|n't (?:it|you|he|she|they|we|i)\b|not only|if not|don't mind/i;
const digitsOf = (text) => (text.match(/\d+/g) ?? []).map(Number);

/** Compara um texto em inglês com o português dele. Devolve o que parece ter se perdido: 'número', 'dia' ou 'não'. */
export const lost = (en, pt) => {
  const doubts = new Set();
  const line = en.replace(/[’‘]/g, "'");
  const there = digitsOf(pt);
  const fits = (n) => there.includes(n) || there.includes(n + 12) || there.includes(n - 12) || (NUMBERS[n - 1] && whole(NUMBERS[n - 1][1]).test(pt)) || (n === 0) || (n === 30 && whole('meia').test(pt));
  if (!digitsOf(line).every(fits)) doubts.add('número');
  const here = digitsOf(line);
  const said = (n) => here.includes(n) || here.includes(n - 12) || here.includes(n + 12) || NUMBERS.some(([word], i) => [i + 1, i + 13].includes(n) && whole(word).test(line)) || n === 0;
  // Números escritos por extenso acima de doze não são conferidos.
  if (here.length && !there.every(said)) doubts.add('número');
  for (const [inEn, inPt] of names) if (inEn.test(line) !== inPt.test(pt) && inEn.test(line)) doubts.add('dia');
  if (NOT_EN.test(line) && !SOFT.test(line) && !NOT_PT.test(pt)) doubts.add('não');
  return [...doubts];
};
/** O mesmo, partindo do português: o que a pessoa quis dizer não pode mudar no inglês. */
export const lostInEnglish = (pt, en) => {
  const line = en.replace(/[’‘]/g, "'");
  const doubts = new Set(lost(line, pt).filter((what) => what === 'número'));
  for (const [inEn, inPt] of names) if (inPt.test(pt) && !inEn.test(line) && !/amanhã/i.test(pt)) doubts.add('dia');
  if (whole('não|nunca|jamais').test(pt) && !/\bnão (?:é|foi|acha)\?/i.test(pt) && !NOT_EN.test(line) && !whole("no|none|unable|un\\p{L}+|afraid|sorry|neither|hardly|have yet|fail\\p{L}*|miss\\p{L}*").test(line)) doubts.add('não');
  return [...doubts];
};
