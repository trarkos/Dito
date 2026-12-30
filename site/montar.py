"""Monta docs/index.html e acerta os downloads do README.
Uso: python site/montar.py <versão do Android> <versão do Windows>
Os desenhos do passo a passo vêm de site/imagens.mjs."""
import json, os, re, shutil, sys
android, windows = sys.argv[1:3]
here = os.path.dirname(os.path.abspath(__file__))
os.chdir(os.path.dirname(here))
URL = 'https://trarkos.github.io/Papadito/'
REPO = 'https://github.com/trarkos/Papadito'
APK = f'{REPO}/releases/download/v{android}/papadito.apk'
EXE = f'{REPO}/releases/download/pc-v{windows}/Papadito-Instalador.exe'
bird = re.search(r'<svg viewBox="0 0 200 190"[\s\S]*?</svg>', open('web/index.html', encoding='utf8').read()).group(0)
bird = re.sub(r' id="[^"]*"', '', bird)
css = open(here + '/estilo.css', encoding='utf8').read()
os.makedirs('docs/fontes', exist_ok=True)
shutil.copy('android/app/src/main/assets/fonts/atkinson.ttf', 'docs/fontes/')
shutil.copy('android/app/src/main/assets/fonts/atkinson-OFL.txt', 'docs/fontes/')

title = 'Papadito: professor de inglês grátis e sem internet para Android e Windows'
about = 'App gratuito para aprender inglês com as mensagens do seu dia. Uma IA explica em português, dita a resposta e corrige o que você escreve, dentro do seu aparelho.'
questions = [
    ('O Papadito é grátis mesmo?', 'Sim. Não tem mensalidade, anúncio nem conta. O professor roda no seu aparelho, então não existe servidor para pagar. O código é aberto.'),
    ('Funciona sem internet?', 'Sim. A internet é usada para baixar o professor, uma única vez (2,6 GB). Depois disso, as aulas funcionam sem conexão.'),
    ('Meu celular ou computador aguenta?', 'No Android, é preciso ter a versão 10 ou mais nova, de 64 bits, e de preferência 8 GB de memória. No Windows, a versão 10 ou 11 de 64 bits e, de preferência, 16 GB. Com menos memória, as aulas podem demorar mais ou o professor pode não abrir.'),
    ('As minhas mensagens são enviadas para algum lugar?', 'Não. Os textos são usados só no seu aparelho e não ficam guardados.'),
    ('Dá para confiar no que ele ensina?', 'Na maioria das vezes, mas não sempre. O professor é uma inteligência artificial pequena, e ela erra. Confira antes de usar em algo importante.'),
    ('Tem para iPhone, Mac ou Linux?', 'Ainda não.'),
]
data = {'@context': 'https://schema.org', '@graph': [
    {'@type': 'SoftwareApplication', 'name': 'Papadito', 'url': URL, 'description': about, 'inLanguage': 'pt-BR',
     'applicationCategory': 'EducationalApplication', 'operatingSystem': 'Android 10+, Windows 10+', 'isAccessibleForFree': True,
     'license': 'https://www.apache.org/licenses/LICENSE-2.0', 'image': URL + 'img/compartilhar.jpg', 'sameAs': [REPO],
     'offers': {'@type': 'Offer', 'price': '0', 'priceCurrency': 'BRL'}},
    {'@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in questions]},
]}
steps = [
    ('entender', 'Entenda', 'A mensagem vem em pedaços, com o português ao lado.', 'Mensagem em inglês dividida em pedaços com a tradução'),
    ('responder', 'Responda', 'Diga em português o que você quer responder.', 'Campo para escrever em português o que responder'),
    ('escrever', 'Escreva', 'Ele dita em inglês, você escreve e ele corrige.', 'Ditado com uma palavra errada sublinhada'),
    ('pronto', 'Pronto', 'A frase é sua. É só copiar e enviar.', 'Frase completa em inglês com o botão de copiar'),
]
frames = [
    ('01', 'Chegou uma mensagem em inglês? Clique em "Marcar área".'), ('02', 'Arraste em volta da mensagem.'), ('03', 'Confirme a área marcada.'),
    ('04', 'O Papadito explica em português.'), ('05', 'Você escolhe o que quer responder.'), ('06', 'Ele dita em inglês.'), ('07', 'Você escreve o que ouviu.'),
    ('08', 'Errou? Ele mostra onde, sem entregar a resposta.'), ('09', 'Pronto! Copie a frase.'), ('10', 'Cole na conversa e envie.'),
]
features = [
    ('Corrige palavra por palavra', 'O erro aparece sublinhado antes da frase certa. Assim, você tem a chance de acertar.'),
    ('Ajuda do seu jeito', 'Escolha o tom normal, com amigo ou formal. A resposta segue o que você quis dizer.'),
    ('Frases prontas', 'Atraso, reunião, conta, agradecimento: procure em português e treine em inglês.'),
    ('Treino sem som', 'Está em público? Treine pela primeira letra e pelo tamanho de cada palavra.'),
    ('Também confere o seu inglês', 'Escreva uma frase e veja o que mudar, com a explicação em português.'),
    ('Pensado para mais gente', 'Tem letra grande, leitura em português e nomes para leitores de tela. No Windows, dá para usar só o teclado.'),
]
read = [
    ('Toque na arara', 'Ela fica por cima do app em que você está.'),
    ('Peça para ler', 'Só nessa hora o Papadito olha a tela.'),
    ('Escolha o texto', 'O inglês aparece marcado, até dentro de uma foto.'),
    ('Entenda', 'O português fica embaixo de cada pedaço.'),
]
write = [
    ('Diga em português', 'Toque na arara, em "Escrever", e conte o que quer dizer.'),
    ('Ouça e escreva', 'Um balão dita a frase, e você digita na própria conversa.'),
    ('Confira', 'Ele diz qual palavra olhar de novo, sem mostrar a certa.'),
    ('Envie', 'Quem envia é você. Ele não toca em nada na conversa.'),
]
drawn = lambda name, items: '\n'.join(f'      <li><h4>{n}. {t}</h4><p>{p}</p><img src="img/{name}-{n}.webp" width="814" height="1184" loading="lazy" alt=""></li>' for n, (t, p) in enumerate(items, 1))
trouble = [
    ('O Android não deixou instalar', f'O Google Play Protect pode barrar apps baixados fora da loja. Não desligue essa proteção para instalar o Papadito. <a href="{REPO}/issues/new/choose">Conte o que apareceu</a>.'),
    ('A arara sumiu', 'Alguns celulares a desligam ao bloquear a tela. Abra o Papadito e ligue de novo.'),
    ('Toco na arara e nada abre', 'Use os botões "Ler" e "Escrever" da notificação. Em alguns celulares, é preciso permitir "Abrir novas janelas enquanto está em segundo plano".'),
    ('Ele não achou o texto em inglês', 'Alguns apps, como os de banco, não deixam ler a tela. Se der, copie o texto e toque em "Usar o que copiei".'),
    ('A aula demora', 'A primeira é a mais lenta. Fechar outros apps ajuda. Com pouca memória, o professor pode não abrir.'),
]
li = lambda items: '\n'.join(f'      <li><h3>{a}</h3><p>{b}</p></li>' for a, b in items)

html = f'''<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title>
<meta name="description" content="{about}">
<link rel="canonical" href="{URL}">
<link rel="icon" href="img/icone.png">
<meta name="theme-color" content="#2438b8">
<meta property="og:type" content="website">
<meta property="og:locale" content="pt_BR">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{about}">
<meta property="og:url" content="{URL}">
<meta property="og:image" content="{URL}img/compartilhar.jpg">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">{json.dumps(data, ensure_ascii=False)}</script>
<style>
{css}</style>
</head>
<body>
<a class="pular" href="#conteudo">Ir para o conteúdo</a>
<header class="topo">
  <div class="meio">
    <nav aria-label="Partes da página"><strong>Papadito</strong><a href="#celular">No celular</a><a href="#computador">No computador</a><a href="#instalar">Instalar</a><a href="#perguntas">Perguntas</a><a href="{REPO}">Código</a></nav>
    <div class="fala">
      <h1>Aprenda inglês com as mensagens do seu dia</h1>
      <p>O Papadito explica em português, dita a resposta em inglês e corrige o que você escreve. É grátis e funciona sem internet.</p>
      <div class="baixar"><a href="{APK}">Baixar para Android<small>45 MB, Android 10 ou mais novo</small></a><a href="{EXE}">Baixar para Windows<small>309 MB, Windows 10 ou 11</small></a></div>
      <p class="aviso">Em fase de teste. No primeiro uso, o app baixa o professor (2,6 GB), uma única vez.</p>
    </div>
    <div class="arara" aria-hidden="true">{bird}</div>
  </div>
</header>
<main id="conteudo">
<section id="como">
  <div class="meio">
    <h2>Você responde e aprende ao mesmo tempo</h2>
    <p>O professor não entrega a resposta pronta. Ele ajuda você a chegar nela.</p>
    <ol class="passos">
{chr(10).join(f'      <li><h3>{n}. {t}</h3><p>{p}</p><img src="img/{i}.webp" width="814" height="1184" loading="lazy" alt="Tela do app: {a}."></li>' for n, (i, t, p, a) in enumerate(steps, 1))}
    </ol>
  </div>
</section>
<section id="celular" class="chat">
  <div class="meio">
    <h2>No celular, sem sair da conversa</h2>
    <p>Em Ajustes, toque em "Ligar com a arara" e aceite o que o Android pedir. Depois, ela ajuda por cima dos outros apps.</p>
    <h3>Para entender um texto</h3>
    <ol class="passos">
{drawn('ler', read)}
    </ol>
    <h3>Para responder em inglês</h3>
    <ol class="passos">
{drawn('chat', write)}
    </ol>
    <p class="nota">Desenhos do passo a passo, com uma conversa inventada. No app, toque em "Ajuda" para ver de novo.</p>
  </div>
</section>
<section class="pc" id="computador">
  <div class="meio">
    <h2>No computador, marque e pergunte</h2>
    <p>Funciona com o texto de qualquer janela que você marcar.</p>
    <div class="cena" role="group" aria-label="Simulação do app de Windows">
      <img id="quadro" src="img/pc-01.webp" width="1200" height="736" loading="lazy" alt="Uma conversa em inglês e, embaixo, a barra do Papadito com o botão Marcar área.">
      <div class="controle"><p id="legenda">{frames[0][1].replace('"', '&quot;')}</p><button id="volta" type="button">Voltar</button><button id="segue" type="button">Próximo passo</button></div>
    </div>
    <p class="nota">Simulação com as telas do app e uma conversa inventada. O tempo de cada aula depende do computador.</p>
  </div>
</section>
<section>
  <div class="meio">
    <h2>O que mais ele faz</h2>
    <ul class="lista">
{li(features)}
    </ul>
  </div>
</section>
<section class="privado">
  <div class="meio">
    <h2>Seus textos são só seus</h2>
    <ul class="lista">
{li([('Nada sai do aparelho', 'A inteligência artificial roda no seu celular ou computador. As mensagens não são enviadas nem guardadas.'),
     ('Só lê quando você pede', 'No Windows, só a área que você marca. No Android, só o que você copia, seleciona ou compartilha, e a tela quando você toca em Ler ou Conferir.'),
     ('Sem conta e sem anúncio', 'Você instala e usa. Ninguém pede e-mail, cartão ou cadastro.'),
     ('Código aberto', f'Qualquer pessoa pode conferir como ele funciona no <a href="{REPO}">GitHub</a>.')])}
    </ul>
  </div>
</section>
<section id="instalar">
  <div class="meio">
    <h2>Instalar</h2>
    <div class="rola"><table>
      <tr><td></td><th scope="col">Android</th><th scope="col">Windows</th></tr>
      <tr><th scope="row">Baixe</th><td><a href="{APK}">papadito.apk</a></td><td><a href="{EXE}">Papadito-Instalador.exe</a></td></tr>
      <tr><th scope="row">Precisa de</th><td>Android 10 ou mais novo, de 64 bits</td><td>Windows 10 ou 11, de 64 bits</td></tr>
      <tr><th scope="row">Memória</th><td>De preferência, 8 GB</td><td>De preferência, 16 GB</td></tr>
      <tr><th scope="row">Espaço livre</th><td>Cerca de 3 GB</td><td>Cerca de 4 GB</td></tr>
      <tr><th scope="row">Ao abrir o arquivo</th><td>Permita a instalação pelo navegador</td><td>O Windows mostra um aviso, porque o instalador ainda não tem assinatura digital</td></tr>
    </table></div>
    <p>Baixe só por aqui ou pela <a href="{REPO}/releases">página de versões</a>. Em um computador da empresa, peça autorização antes.</p>
  </div>
</section>
<section id="ajuda" class="junto">
  <div class="meio">
    <h2>Se algo não funcionar</h2>
{chr(10).join(f'    <details><summary>{q}</summary><p>{a}</p></details>' for q, a in trouble)}
  </div>
</section>
<section id="perguntas">
  <div class="meio">
    <h2>Perguntas frequentes</h2>
{chr(10).join(f'    <details><summary>{q}</summary><p>{a}</p></details>' for q, a in questions)}
  </div>
</section>
</main>
<footer><div class="meio">
  <p>Papadito é um projeto gratuito e de código aberto. <a href="{REPO}/blob/main/PRIVACIDADE.md">Privacidade</a>, <a href="{REPO}/blob/main/SECURITY.md">segurança</a> e <a href="{REPO}/issues/new/choose">contar um problema</a>.</p>
  <p>Android e Windows são marcas de seus donos. O Papadito não tem ligação com essas empresas.</p>
</div></footer>
<script>
const passos = {json.dumps([f[1] for f in frames], ensure_ascii=False)};
let agora = 0;
const id = (nome) => document.getElementById(nome);
const mostra = () => {{
  id('quadro').src = `img/pc-${{String(agora + 1).padStart(2, '0')}}.webp`;
  id('quadro').alt = `Passo ${{agora + 1}} de ${{passos.length}}: ${{passos[agora]}}`;
  id('legenda').textContent = passos[agora];
  id('volta').disabled = agora === 0;
  id('volta').style.opacity = agora ? 1 : 0.5;
  id('segue').textContent = agora + 1 < passos.length ? 'Próximo passo' : 'Ver de novo';
}};
id('legenda').setAttribute('role', 'status');
id('volta').addEventListener('click', () => {{ agora = Math.max(0, agora - 1); mostra(); }});
id('segue').addEventListener('click', () => {{ agora = (agora + 1) % passos.length; mostra(); }});
id('volta').disabled = true;
id('volta').style.opacity = 0.5;
</script>
</body>
</html>
'''
open('docs/index.html', 'w', encoding='utf8', newline='\n').write(html)
open('docs/.nojekyll', 'w').close()
open('docs/sitemap.xml', 'w', encoding='utf8', newline='\n').write(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>{URL}</loc></url></urlset>\n')
readme = open('README.md', encoding='utf8', newline='').read()
readme = re.sub(r'releases/download/v[\d.]+/', f'releases/download/v{android}/', readme)
readme = re.sub(r'releases/download/pc-v[\d.]+/', f'releases/download/pc-v{windows}/', readme)
open('README.md', 'w', encoding='utf8', newline='').write(readme)
