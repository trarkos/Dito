// Roda o motor no computador, para testar aulas reais sem um celular.
// Uso: dito-cli modelo.gguf regras.gbnf parte-fixa.txt parte-fixa.bin < pedido.txt
#include <cstdio>
#include <fstream>
#include <iostream>
#include <iterator>
#include <thread>

#include "engine.h"
#include "ggml-backend.h"

int main(int argc, char ** argv) {
    if (argc != 5) return 64;
    const auto read = [](const char * path) {
        std::ifstream file(path, std::ios::binary);
        return std::string(std::istreambuf_iterator<char>(file), {});
    };
    const std::string grammar = read(argv[2]), base = read(argv[3]);
    const std::string prompt((std::istreambuf_iterator<char>(std::cin)), {});
    llama_log_set([](ggml_log_level level, const char * line, void *) { if (level >= GGML_LOG_LEVEL_ERROR) std::fputs(line, stderr); }, nullptr);
    ggml_backend_load_all();
    llama_backend_init();
    Engine * engine = Engine::load(argv[1], static_cast<int>(std::max(1u, std::thread::hardware_concurrency())));
    if (!engine) return 1;
    std::string out;
    Stats s;
    const Outcome outcome = engine->generate(base, argv[4], prompt, grammar, 900, false, out, s);
    std::cout << out << std::endl;
    std::fprintf(stderr, "resultado %d | pedido %d tokens (%d prontos) em %.1f s | aula %d tokens em %.1f s\n",
                 int(outcome), s.prompt_tokens, s.reused, s.prompt_ms / 1000, s.tokens, s.ms / 1000);
    delete engine;
    return outcome == Outcome::ok ? 0 : 1;
}
