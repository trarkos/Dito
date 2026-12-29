# Privacidade

O Papadito não tem conta, anúncio, estatística de uso nem servidor próprio.

- **Seus textos e sua voz:** as mensagens, o que você escreve e o que o Papadito lê da tela são usados só no seu aparelho e só em memória. Não são gravados nem enviados. As últimas aulas somem quando o app fecha. O Papadito não usa o microfone.
- **Internet:** usada para baixar, uma vez, o professor (2,6 GB) do site Hugging Face. Como em qualquer download, esse site recebe o seu endereço de internet e aplica a [política dele](https://huggingface.co/privacy).
- **Procurar atualização no Android:** só quando você toca no botão, em Ajustes. O app consulta o GitHub e, se você quiser, baixa de lá a versão nova. O GitHub recebe o seu endereço de internet, e nenhum texto seu é enviado.
- **Por cima dos apps, no Android:** opcional e desligado de início. O Android pede sua confirmação para capturar a tela ao ligar. Enquanto estiver ligado, há um aviso nas notificações, e o Papadito só recebe uma imagem quando você toca em "Ler" ou, ao escrever no chat, em "Conferir". Ele lê o texto no próprio celular e descarta a imagem. A imagem pode conter tudo o que estiver visível, então evite usar com senhas ou dados de outras pessoas na tela. Para desligar, toque em "Desligar".
- **Escrever no chat, no Android:** o balão dita a frase, e você digita no seu app. Ao tocar em "Conferir", o Papadito procura a sua frase em uma imagem da tela, diz o que corrigir e descarta a imagem. Entre um toque e outro, ele não vê a tela. Ele não digita e não envia.
- **Foto compartilhada, no Android:** o Papadito lê só a imagem que você enviou para ele e não guarda uma cópia.
- **Ler a tela pela Acessibilidade (só na versão completa, que não está no download):** opcional e desligado de início. Lê, uma vez, o texto visível quando você toca no atalho. Pula campos de senha, não toca em nada e não acompanha o que acontece no celular.
- **Escrever no chat pela Acessibilidade (também só na versão completa):** opcional. Usa a mesma permissão. Enquanto o balão do Papadito estiver na tela, ele lê o campo em que você digita, só no app em que você estava, para dizer o que corrigir. Não lê senhas, não guarda o texto, não digita e não envia. Para quando você sai do app, toca em "Parar" ou fica cinco minutos sem escrever.
- **Marcar área no Windows:** quando você confirma a marcação, o Papadito tira uma imagem da tela em memória, lê só o pedaço marcado e descarta a imagem.
- **Voz e leitura no Windows:** usam o ONNX Runtime, da Microsoft, que por padrão registra eventos técnicos no Windows. A partir da versão 0.6.0, o Papadito desliga esse registro, e a montagem do app mede isso. Nas versões 0.4.0 e 0.5.0, o registro ficava ligado, e o Windows podia enviá-lo à Microsoft conforme a sua opção em Configurações → Privacidade e segurança → Diagnóstico e comentários ([explicação da Microsoft](https://github.com/microsoft/onnxruntime/blob/v1.21.0/docs/Privacy.md)). No Android, usamos uma edição sem envio de dados, e a montagem do app é recusada se isso mudar.
- **Voz no Android:** a fala é feita pelo programa de voz instalado no celular, com vozes que funcionam sem internet quando elas existem. Se não houver nenhuma, vale a voz padrão do aparelho e a política de quem a fez.
- **O que fica guardado:** a voz escolhida, os atalhos, o tamanho das letras, o aviso de que você já viu a apresentação, o professor baixado e um preparo dele, sem nenhum texto seu. Desinstalar apaga tudo.

As mensagens que você lê com o Papadito podem ser de outras pessoas ou do seu trabalho. Respeite as regras da sua empresa.
