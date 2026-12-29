// Motor do app de computador: recebe pedidos pela entrada padrão e responde pela saída, sem rede.
//
// Entrada (linha e, depois dela, os textos em UTF-8, um atrás do outro):
//   B <base> <arquivo>                              lê e guarda uma parte fixa
//   T <variar> <base> <arquivo> <pedido> <regras> <trechos fixos>   escreve uma aula
//   C                                               cancela o que está em andamento
// Os números são os tamanhos em bytes. O programa de fora manda um pedido por vez.
//
// Saída: "O 1" ao abrir o modelo, "R 1" depois de B, "P <tamanho>" + texto escrito até agora,
// "D <resultado> <tokens> <ms> <tamanho>" + aula completa.
#include <algorithm>
#include <chrono>
#include <condition_variable>
#include <cstdio>
#include <iostream>
#include <memory>
#include <mutex>
#include <sstream>
#include <string>
#include <thread>
#include <vector>

#ifdef _WIN32
#include <fcntl.h>
#include <io.h>
#endif

#include "engine.h"
#include "ggml-backend.h"

namespace {
struct Order {
    char kind = 0;
    bool vary = false;
    std::vector<std::string> texts;
};

std::mutex out_lock;
void send(const std::string & head, const std::string & body = "") {
    const std::lock_guard<std::mutex> guard(out_lock);
    std::fwrite(head.data(), 1, head.size(), stdout);
    std::fputc('\n', stdout);
    std::fwrite(body.data(), 1, body.size(), stdout);
    std::fflush(stdout);
}

bool read_order(Order & order) {
    std::string line;
    if (!std::getline(std::cin, line)) return false;
    std::istringstream head(line);
    order = {};
    head >> order.kind;
    if (order.kind == 'T') head >> order.vary;
    std::vector<size_t> sizes;
    for (size_t size; head >> size;) sizes.push_back(size);
    for (size_t size : sizes) {
        if (size > 1 << 20) return false;
        std::string text(size, '\0');
        if (!std::cin.read(text.data(), static_cast<std::streamsize>(size))) return false;
        order.texts.push_back(std::move(text));
    }
    return order.kind == 'C' || (order.kind == 'B' && sizes.size() == 2) || (order.kind == 'T' && sizes.size() == 5);
}
}  // namespace

int main(int argc, char ** argv) {
    if (argc != 3) return 64;
#ifdef _WIN32
    _setmode(_fileno(stdin), _O_BINARY);
    _setmode(_fileno(stdout), _O_BINARY);
#endif
    // O registro do modelo poderia conter trechos do texto: nada é gravado.
    llama_log_set([](ggml_log_level, const char *, void *) {}, nullptr);
    ggml_backend_load_all();
    llama_backend_init();
    std::unique_ptr<Engine> engine(Engine::load(argv[1], std::max(1, std::atoi(argv[2]))));
    send(engine ? "O 1" : "O 0");
    if (!engine) return 1;

    std::mutex lock;
    std::condition_variable wake;
    Order next;
    bool waiting = false, writing = false, closing = false;

    std::thread worker([&] {
        for (;;) {
            Order order;
            {
                std::unique_lock<std::mutex> guard(lock);
                wake.wait(guard, [&] { return waiting || closing; });
                if (closing) return;
                order = std::move(next);
                waiting = false;
                writing = order.kind == 'T';
            }
            if (order.kind == 'B') {
                send(engine->prepare(order.texts[0], order.texts[1]) ? "R 1" : "R 0");
                continue;
            }
            std::string text;
            Stats s;
            const Outcome outcome = engine->generate(order.texts[0], order.texts[1], order.texts[2], order.texts[3], order.texts[4], 900, order.vary, text, s);
            {
                const std::lock_guard<std::mutex> guard(lock);
                writing = false;
            }
            std::ostringstream head;
            head << "D " << int(outcome) << ' ' << s.tokens << ' ' << static_cast<long>(s.ms) << ' ' << text.size();
            send(head.str(), text);
        }
    });

    // Mostra a aula enquanto ela é escrita.
    std::thread teller([&] {
        std::string shown;
        for (;;) {
            std::this_thread::sleep_for(std::chrono::milliseconds(100));
            const std::lock_guard<std::mutex> guard(lock);
            if (closing) return;
            if (!writing) { shown.clear(); continue; }
            const std::string now = engine->partial();
            if (now.empty() || now == shown) continue;
            shown = now;
            send("P " + std::to_string(now.size()), now);
        }
    });

    Order order;
    while (read_order(order)) {
        if (order.kind == 'C') {
            engine->cancel();
            continue;
        }
        const std::lock_guard<std::mutex> guard(lock);
        engine->reset();
        next = std::move(order);
        waiting = true;
        wake.notify_all();
    }
    {
        const std::lock_guard<std::mutex> guard(lock);
        closing = true;
        engine->cancel();
        wake.notify_all();
    }
    worker.join();
    teller.join();
    return 0;
}
