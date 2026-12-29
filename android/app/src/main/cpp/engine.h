// Motor do professor: roda o modelo de linguagem no próprio aparelho, sem rede.
#pragma once

#include <atomic>
#include <string>
#include <vector>

#include "llama.h"

struct Stats {
    int prompt_tokens = 0;
    int tokens = 0;
    double prompt_ms = 0;
    double ms = 0;
};

enum class Outcome { ok = 0, cancelled = 1, too_long = 2, failed = 3 };

class Engine {
public:
    // Devolve nullptr se o modelo não puder ser aberto.
    static Engine * load(const std::string & path, int threads);
    ~Engine();
    Engine(const Engine &) = delete;
    Engine & operator=(const Engine &) = delete;

    // vary: usa um pouco de acaso, para uma segunda tentativa não repetir a primeira.
    Outcome generate(const std::string & prompt, const std::string & grammar, int max_tokens, bool vary,
                     std::string & out, Stats & stats);
    void cancel() { stop = true; }
    void reset() { stop = false; }
    // Palavras (tokens) já escritas; 0 enquanto ainda lê o pedido.
    int progress() const { return written; }

private:
    Engine() = default;
    std::vector<llama_token> tokenize(const std::string & text, bool special) const;
    bool process(const std::vector<llama_token> & tokens, int position);

    llama_model * model = nullptr;
    llama_context * ctx = nullptr;
    llama_batch_ext * batch = nullptr;
    const llama_vocab * vocab = nullptr;
    std::atomic<bool> stop{false};
    std::atomic<int> written{0};
};
