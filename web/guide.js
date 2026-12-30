// "Como usar": passo a passo com desenhos, aberto pelo botão "Ajuda". Os mesmos desenhos vão para o README e o site.

// Os desenhos são só ilustração: tudo o que importa está escrito no passo.
const bird = '<svg viewBox="0 0 200 190"><use href="#bird"/></svg>';
const message = (text = 'Can you come to my party on Saturday?', kind = '') => `<p class="in ${kind}">${text}</p>`;
const field = (text = '') => `<p class="field ${text ? 'typed' : ''}">${text || 'Mensagem'}</p>`;
const chat = (inside, foot = field()) => `<p class="name">Ana</p>${message()}${inside}${foot}`;
const float = (aim = '') => `<span class="float ${aim}">${bird}</span>`;
const menu = (chosen) => `<span class="menu">${['Ler esta tela', 'Escrever', 'Desligar'].map((name) => `<b class="${name === chosen ? 'main aim' : ''}">${name}</b>`).join('')}</span>`;
const buttons = (chosen) => `<span class="keys">${['Ouvir', 'Devagar', 'Dica'].map((name) => `<b>${name}</b>`).join('')}</span><span class="keys"><b class="go ${chosen}">Conferir</b><b>Parar</b></span>`;
const balloon = (kind, title, text, aim = '') => `<div class="balloon ${kind}"><strong>${title}</strong><small>${text}</small>${buttons(aim)}</div>`;
const lesson = '<div class="page low"><p><b>Can you come to my party</b><br>Você pode vir à minha festa</p><p><b>on Saturday?</b><br>no sábado?</p><span class="keys"><b class="main">Responder</b><b>Treinar</b></span></div>';
const form = (typed, action) => `<div class="page"><strong>O que você quer dizer?</strong><p class="box">${typed}</p><span class="keys"><b class="main aim">${action}</b></span></div>`;
const bar = (chosen) => `<span class="dock">${bird}${['Marcar área', 'Escrever', 'Frases'].map((name) => `<b class="${name === chosen ? 'main aim' : ''}">${name}</b>`).join('')}</span>`;

const ANSWER = 'Quero sim, vou adorar!';
const GUIDES = {
  celular: [
    { title: 'Ler um texto da tela', steps: [
      { title: 'Ligue a arara', text: 'Toque em "Ligar com a arara", em Ajustes, e aceite o que o Android pedir.', art: `<div class="page"><strong>Por cima dos outros apps</strong><span class="keys"><b class="main aim">Ligar com a arara</b></span><span class="keys"><b>Só na notificação</b></span></div>` },
      { title: 'Toque na arara', text: 'Abra o app em que está o texto em inglês. A arara fica por cima dele e pode ser arrastada.', art: chat(float('aim')) },
      { title: 'Toque em "Ler esta tela"', text: 'Só olho a tela nessa hora. A imagem é lida no celular e descartada.', art: chat(menu('Ler esta tela') + float()) },
      { title: 'Escolha o texto', text: 'O que está em inglês aparece marcado, até dentro de uma foto. Toque no que você quer entender.', art: `<p class="name">Ana</p>${message(undefined, 'marked aim')}${field()}<i class="shade"></i>` },
      { title: 'Veja a explicação', text: 'O português fica embaixo de cada pedaço. Toque em uma palavra para ouvir e saber mais.', art: chat('', lesson) },
    ] },
    { title: 'Escrever em inglês no chat', steps: [
      { title: 'Toque na arara e em "Escrever"', text: 'Se você acabou de ler a mensagem, pode tocar direto em "Responder".', art: chat(menu('Escrever') + float()) },
      { title: 'Diga em português', text: 'Escreva o que você quer dizer e toque em "Passar para o inglês".', art: form(ANSWER, 'Passar para o inglês') },
      { title: 'Toque em "Escrever no chat"', text: 'Volto para a sua conversa com um balão e dito a frase.', art: `<div class="page"><strong>Você vai escrever:</strong><p class="box">${ANSWER}</p><span class="keys"><b class="main aim">Escrever no chat</b></span></div>` },
      { title: 'Ouça e escreva na conversa', text: 'Toque em "Ouvir" ou "Devagar" quantas vezes quiser. "Dica" conta como a próxima palavra começa.', art: `<p class="name">Ana</p>${balloon('', 'Escreva no chat, em inglês', `“${ANSWER}”`)}${field('Yes, I')}` },
      { title: 'Toque em "Conferir"', text: 'Digo qual palavra olhar de novo. Depois de 3 erros, você pode tocar em "Mostrar".', art: `<p class="name">Ana</p>${balloon('bad', 'Quase!', 'Olhe de novo a palavra "wood".', 'aim')}${field('Yes, I wood love to.')}` },
      { title: 'Tudo certo? Envie', text: 'Quem envia é sempre você. Eu não digito nem toco em nada na conversa.', art: `<p class="name">Ana</p>${balloon('good', 'Está certo!', 'Pode enviar.')}${field('Yes, I would love to.')}` },
    ] },
    { title: 'Outros jeitos de me chamar', list: [
      ['Pela notificação', 'Com a arara ligada, puxe a cortina e toque em "Ler" ou "Escrever".'],
      ['Selecionando um texto', 'Segure o dedo no texto e escolha "Papadito". Às vezes, ele fica nos três pontinhos.'],
      ['Compartilhando', 'Em uma foto ou um texto, toque em "Compartilhar" e escolha o Papadito.'],
      ['Copiando', 'Copie o texto, abra o Papadito e toque em "Usar o que copiei".'],
      ['Sem mensagem nenhuma', 'Em "Frases", escolha uma situação e treine.'],
    ] },
    { title: 'Algo não funcionou', list: [
      ['A arara sumiu', 'Alguns celulares a desligam ao bloquear a tela. Abra o Papadito e ligue de novo.'],
      ['Toco na arara e nada abre', 'Use os botões da notificação. Em alguns celulares, é preciso permitir "Abrir novas janelas enquanto está em segundo plano".'],
      ['Não achei texto em inglês', 'Alguns apps, como os de banco, não deixam ler a tela. Copie o texto, se der.'],
      ['Não achei sua frase', 'Deixe o que você escreveu aparecendo na tela e toque em "Conferir" de novo.'],
      ['O balão cobriu a conversa', 'Arraste o balão pela parte de cima.'],
      ['Não ouço a voz', 'Veja o volume e escolha outra voz em Ajustes. No ditado, "Sem som" treina só com a escrita.'],
      ['A aula demora', 'A primeira é a mais lenta. Fechar outros apps ajuda.'],
    ] },
  ],
  computador: [
    { title: 'Entender um texto da tela', steps: [
      { title: 'Clique em "Marcar área"', text: 'O botão fica na barra do Papadito, embaixo. O texto pode estar em qualquer janela.', art: chat(bar('Marcar área'), '') },
      { title: 'Arraste em volta do texto', text: 'Depois, clique em "Usar esta área". Só leio o que está dentro da marca.', art: `<p class="name">Ana</p>${message(undefined, 'marked aim')}<i class="shade"></i>` },
      { title: 'Veja a explicação', text: 'O português fica embaixo de cada pedaço. Clique em uma palavra para ouvir e saber mais.', art: chat('', lesson) },
    ] },
    { title: 'Escrever em inglês', steps: [
      { title: 'Clique em "Escrever"', text: 'Se você acabou de ler uma mensagem, pode clicar direto em "Responder".', art: chat(bar('Escrever'), '') },
      { title: 'Diga em português', text: 'Escreva o que você quer dizer e clique em "Passar para o inglês".', art: form(ANSWER, 'Passar para o inglês') },
      { title: 'Ouça e escreva', text: 'Eu dito um pedaço por vez. Clique em "Conferir", e eu mostro onde está o erro.', art: '<div class="page"><strong>Quase! Ouça de novo</strong><p class="box">Yes, I <u>wood</u> love to.</p><span class="keys"><b>Ouvir</b><b>Devagar</b><b>Dica</b></span><span class="keys"><b class="main aim">Conferir</b></span></div>' },
      { title: 'Copie e envie', text: 'Acertou tudo? Clique em "Copiar resposta" e cole na conversa. Quem envia é você.', art: '<div class="page"><strong>Mandou bem!</strong><p class="box done">Yes, I would love to.</p><span class="keys"><b class="main aim">Copiar resposta</b></span></div>' },
    ] },
    { title: 'Outros jeitos de me chamar', list: [
      ['Pelo teclado', 'Em Ajustes, veja as teclas para me chamar, marcar uma área e pausar.'],
      ['Copiando', 'Copie um texto, me chame e clique em "Usar o que copiei".'],
      ['Sem mensagem nenhuma', 'Em "Frases", escolha uma situação e treine.'],
    ] },
    { title: 'Algo não funcionou', list: [
      ['Não li a área direito', 'Marque de novo, com um pouco de espaço em volta do texto. Você também pode corrigir o texto lido.'],
      ['Os botões não respondem', 'Veja se o Papadito está pausado e clique em "Voltar".'],
      ['Não ouço a voz', 'Veja o volume e escolha outra voz em Ajustes. No ditado, "Sem som" treina só com a escrita.'],
      ['A aula demora', 'A primeira é a mais lenta. Fechar outros programas ajuda.'],
    ] },
  ],
};
export const guidesFor = (device) => GUIDES[device] ?? GUIDES.celular;

const make = (tag, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
const button = (text, act, className = '') => {
  const made = make('button', className, text);
  made.type = 'button';
  made.addEventListener('click', act);
  return made;
};

/** Cria a janela de ajuda. Devolve a função que a abre. */
export const guide = (device) => {
  const guides = guidesFor(device);
  const box = make('dialog');
  box.id = 'guide';
  box.setAttribute('aria-labelledby', 'guide-title');
  document.body.append(box);

  const draw = (chosen = null, step = 0) => {
    const topic = guides[chosen];
    const now = topic?.steps?.[step];
    const title = make('h2', '', now ? now.title : topic ? topic.title : 'Como usar');
    title.id = 'guide-title';
    title.tabIndex = -1;
    const foot = make('div', 'row');
    const parts = [title];
    if (!topic) {
      const list = make('ul', 'list');
      list.append(...guides.map(({ title: name }, i) => {
        const item = make('li');
        item.append(button(name, () => draw(i)));
        return item;
      }));
      parts.push(make('p', 'note', 'O que você quer fazer?'), list);
      foot.append(button('Fechar', () => box.close(), 'main'));
    } else if (now) {
      const art = make('div', `shot ${device}`);
      art.setAttribute('aria-hidden', 'true');
      art.innerHTML = now.art; // texto fixo deste arquivo, nunca da pessoa
      const last = step + 1 === topic.steps.length;
      parts.unshift(make('p', 'note', `${topic.title}: passo ${step + 1} de ${topic.steps.length}`));
      parts.push(make('p', '', now.text), art);
      foot.append(button('Voltar', () => (step ? draw(chosen, step - 1) : draw())), last ? button('Entendi', () => box.close(), 'main') : button('Próximo', () => draw(chosen, step + 1), 'main'));
    } else {
      const list = make('dl');
      list.append(...topic.list.map(([what, how]) => {
        const item = make('div');
        const inside = make('div');
        inside.append(make('dt', '', what), make('dd', '', how));
        item.append(inside);
        return item;
      }));
      parts.push(list);
      foot.append(button('Voltar', () => draw()), button('Entendi', () => box.close(), 'main'));
    }
    box.replaceChildren(...parts, foot);
    box.scrollTop = 0;
    // O leitor de tela lê o passo novo.
    if (box.open) title.focus({ preventScroll: true });
  };
  return () => {
    draw();
    if (!box.open) box.showModal();
    box.querySelector('h2').focus({ preventScroll: true });
  };
};
