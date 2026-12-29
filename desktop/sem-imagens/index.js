// A biblioteca da voz importa o "sharp" mesmo sem usar imagens.
// Este módulo ocupa o lugar dele: evita levar código que lê arquivos de imagem no app.
module.exports = () => { throw new Error('O Papadito não processa imagens com o sharp.') }
