# Papadito

O nome anterior era Dito.

Um professor de inglês gratuito, que roda **dentro do seu celular ou computador**. Você mostra uma mensagem em inglês; ele explica em português, dita a resposta e corrige o que você escreve.

## O que faz

- **Atalho nas notificações e botão rápido:** copie um texto em inglês e toque no Papadito. A aula já começa.
- **Ler a tela, se você permitir:** um toque no atalho mostra os textos em inglês que estão na tela; toque em um para entender.
- **Menu de texto:** selecione um texto em outro app e escolha **Papadito**, ou use **Compartilhar**.
- **Por cima do app:** a explicação abre em uma folha, e a conversa continua visível atrás.
- Explicação em pedaços, com o português ao lado, que aparece enquanto é escrita. Toque em uma palavra para ouvir e saber o que ela quer dizer ali.
- **Respostas rápidas:** escolha "Sim", "Não posso", "Talvez" ou "Aviso depois", ou diga do seu jeito, em tom normal, com amigo ou formal.
- **Corrigir meu inglês:** mostra onde está o erro e por quê, antes de mostrar a frase certa.
- **Frases prontas**, com busca, para treinar na hora.
- **Últimas aulas**, só enquanto o app está aberto. Nada fica guardado.
- Ditado por voz, com correção palavra por palavra. A resposta em inglês só aparece depois que você tenta. Dá para treinar também **sem som**, pela primeira letra e pelo tamanho de cada palavra.
- Depois do primeiro download, tudo funciona sem internet. O texto não sai do aparelho.

### Sobre ler a tela

É opcional e vem desligado. Usa a permissão de Acessibilidade do Android, que é ampla; por isso, vale saber o que o Papadito faz com ela: lê uma vez o texto visível, só quando você toca no atalho, pula campos de senha, não toca em nada e não guarda o que leu. O código está em [Reader.kt](android/app/src/main/java/io/github/trarkos/dito/Reader.kt). Alguns apps de banco podem não abrir com um serviço de acessibilidade ligado; dá para desligar nos ajustes do Papadito.

### Quanto dá para confiar

O projeto está em **fase de teste**. O professor é um modelo pequeno: ele erra, e a velocidade depende do aparelho. Para errar menos:

- as dicas e as explicações de gramática vêm de uma lista escrita no código, não da IA;
- o app confere se números, dias, meses e o "não" continuam na tradução; se algo sumir, pede de novo e, se continuar, avisa;
- se a resposta parecer errada, **Refazer** pede outra;
- em perguntas pessoais, o professor pergunta antes, em vez de inventar a sua resposta;
- cada versão passa por uma prova de 146 casos, em [tests/exam.mjs](tests/exam.mjs), e só sai com 90% ou mais. O app foi ajustado com essas mesmas frases, então espere mais erros em textos novos.

## Instalar no celular

Precisa de Android 10 ou mais novo (64 bits), cerca de 3 GB livres e, de preferência, 8 GB de memória ou mais.

1. No celular, abra a página de [versões](../../releases) e baixe `papadito.apk`.
2. Abra o arquivo e permita a instalação por esse navegador.
3. No Papadito, toque em **Baixar pelo Wi-Fi**. É uma vez só, 2,6 GB.

Instale só o que vier da página de versões daqui, e veja o porquê em [Segurança](SECURITY.md). O que o Papadito faz com os seus textos está em [Privacidade](PRIVACIDADE.md).

## Instalar no Windows

Precisa de Windows 10 ou 11 de 64 bits, cerca de 4 GB livres e, de preferência, 16 GB de memória. Não precisa de senha de administrador.

1. Na página de [versões](../../releases), abra a mais recente "Papadito para Windows" e baixe `Papadito-Instalador.exe`.
2. Abra o arquivo. O instalador ainda não tem assinatura digital, então o Windows mostra um aviso. Continue só se você baixou daqui.
3. No Papadito, clique em **Baixar**. É uma vez só, 2,6 GB.

Use a barra de baixo para marcar um pedaço da tela, copiar um texto ou pausar. Em um computador da empresa, peça autorização antes.

## Como é feito

| Pasta | O que tem |
|---|---|
| `web/` | Telas e lógica da aula, sem dependências |
| `android/` | O app: Kotlin e o motor em C++ |
| `desktop/` | O app de Windows: Electron, com o mesmo motor em C++ |
| `tests/` | Testes da correção, das telas, de aulas reais e do app em um celular virtual |

```
npm test                 # correção do ditado (Node 22 ou mais novo)
npm run test:page        # telas, no Edge do Windows
gradle -p android :app:assembleRelease   # APK (JDK 17, Android SDK 36, NDK 29, Gradle 8.14)
```

A correção do ditado é código comum, não IA. O modelo só monta a aula, e o texto recebido é tratado como dado, nunca como ordem.

## Licença

O código é [Apache 2.0](LICENSE). O Papadito usa:

- [llama.cpp](https://github.com/ggml-org/llama.cpp), licença MIT
- [Qwen3.5 4B](https://huggingface.co/Qwen/Qwen3.5-4B), Apache 2.0, na [versão compacta da Unsloth](https://huggingface.co/unsloth/Qwen3.5-4B-GGUF)
- Fontes Atkinson Hyperlegible Next e Baloo 2, licença OFL

Os textos completos estão em [web/licencas.txt](web/licencas.txt). O app de Windows inclui também o eSpeak NG (GPL 3); por isso, o instalador é distribuído sob a GPL 3. Veja [desktop/LICENCAS-WINDOWS.txt](desktop/LICENCAS-WINDOWS.txt).

Os desenhos, a arara e os textos das aulas foram feitos para este projeto. Os nomes de produtos e empresas citados pertencem aos seus donos e aparecem só para dizer o que o Papadito usa ou onde ele funciona. O Papadito não tem ligação com essas empresas nem é recomendado por elas.

Achou algo seu usado aqui sem autorização? Abra uma [issue](../../issues), e nós corrigimos.
