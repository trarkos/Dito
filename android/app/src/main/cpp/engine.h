// Motor do professor: roda o modelo de linguagem no próprio aparelho, sem rede.
#pragma once

#include <atomic>
#include <mutex>
#include <string>
#include <vector>

#include "llama.h"

struct Stats {
    int prompt_tokens = 0;
    int reused = 0;  // tokens do pedido que já estavam prontos
    int tokens = 0;
    double prompt_ms = 0;
    double ms = 0;
};

enum class Outcome { ok = 0, cancelled = 1, too_long = 2, failed = 3 };

class Engine {
public:
    // Devolve nullptr se o modelo não puder ser aberto.
    // compact: não copia o modelo para a memória. É mais lento, mas o sistema pode retomar o espaço.
    static Engine * load(const std::string & path, int threads, bool compact = false);
    ~Engine();
    Engine(const Engine &) = delete;
    Engine & operator=(const Engine &) = delete;

    // Deixa a parte fixa de um pedido lida e guardada no arquivo saved. Ela nunca contém texto da pessoa.
    bool prepare(const std::string & base, const std::string & saved);

    // vary: usa um pouco de acaso, para uma segunda tentativa não repetir a primeira.
    // marks: trechos fixos separados por \x1F. O primeiro começa a resposta; os outros começam cada nova linha.
    Outcome generate(const std::string & base, const std::string & saved, const std::string & prompt,
                     const std::string & grammar, const std::string & marks, int max_tokens, bool vary,
                     std::string & out, Stats & stats);
    void cancel() { stop = true; }
    void reset() { stop = false; }
    // O que já foi escrito; pode terminar no meio de uma letra acentuada.
    std::string partial();

private:
    Engine() = default;
    std::vector<llama_token> tokenize(const std::string & text, bool special) const;
    bool process(const std::vector<llama_token> & tokens, int position);
    // Põe a parte fixa na memória do modelo e devolve quantos tokens ela tem; 0 se falhar.
    int recall(const std::string & base, const std::string & saved, bool & reused);

    llama_model * model = nullptr;
    llama_context * ctx = nullptr;
    llama_batch_ext * batch = nullptr;
    const llama_vocab * vocab = nullptr;
    std::atomic<bool> stop{false};
    std::mutex lock;
    std::string written;
};
