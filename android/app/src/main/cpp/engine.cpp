#include "engine.h"

#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <memory>

namespace {
constexpr int CONTEXT = 4096;
constexpr int BATCH = 512;

double now_ms() {
    using namespace std::chrono;
    return duration<double, std::milli>(steady_clock::now().time_since_epoch()).count();
}

struct SamplerFree {
    void operator()(llama_sampler * s) const { llama_sampler_free(s); }
};
using Sampler = std::unique_ptr<llama_sampler, SamplerFree>;
}  // namespace

Engine * Engine::load(const std::string & path, int threads, bool compact) {
    std::unique_ptr<Engine> engine(new Engine());

    llama_model_params mp = llama_model_default_params();
    mp.n_gpu_layers = 0;
    mp.use_extra_bufts = !compact;
    engine->model = llama_model_load_from_file(path.c_str(), mp);
    if (!engine->model) return nullptr;
    engine->vocab = llama_model_get_vocab(engine->model);

    llama_context_params cp = llama_context_default_params();
    cp.n_ctx = CONTEXT;
    cp.n_batch = BATCH;
    cp.n_threads = threads;
    cp.n_threads_batch = threads;
    cp.abort_callback = [](void * self) { return static_cast<Engine *>(self)->stop.load(); };
    cp.abort_callback_data = engine.get();
    engine->ctx = llama_init_from_model(engine->model, cp);
    if (!engine->ctx) return nullptr;
    engine->batch = llama_batch_ext_init(engine->ctx);
    return engine->batch ? engine.release() : nullptr;
}

Engine::~Engine() {
    if (batch) llama_batch_ext_free(batch);
    if (ctx) llama_free(ctx);
    if (model) llama_model_free(model);
}

std::vector<llama_token> Engine::tokenize(const std::string & text, bool special) const {
    const int size = static_cast<int>(text.size());
    std::vector<llama_token> tokens(text.size() + 8);
    const int n = llama_tokenize(vocab, text.data(), size, tokens.data(), static_cast<int>(tokens.size()), false, special);
    tokens.resize(n > 0 ? n : 0);
    return tokens;
}

bool Engine::process(const std::vector<llama_token> & tokens, int position) {
    for (size_t start = 0; start < tokens.size(); start += BATCH) {
        const size_t end = std::min(tokens.size(), start + BATCH);
        llama_batch_ext_clear(batch);
        for (size_t i = start; i < end; i++) {
            const int32_t index = llama_batch_ext_add_token(batch, 0, tokens[i]);
            const llama_pos pos = position + static_cast<llama_pos>(i);
            if (index < 0 || !llama_batch_ext_set_pos(batch, index, &pos)) return false;
            llama_batch_ext_set_output_logits(batch, index, i + 1 == tokens.size());
        }
        if (llama_process(ctx, LLAMA_PROCESS_TYPE_DECODE, batch) != 0) return false;
    }
    return true;
}

int Engine::recall(const std::string & base, const std::string & saved, bool & reused) {
    std::vector<llama_token> tokens = tokenize("<|im_start|>user\n", true);
    for (llama_token t : tokenize(base, false)) tokens.push_back(t);
    const int count = static_cast<int>(tokens.size());
    if (count >= CONTEXT) return 0;

    llama_memory_clear(llama_get_memory(ctx), true);
    std::vector<llama_token> found(tokens.size() + 1);
    size_t n = 0;
    reused = false;
    if (FILE * file = std::fopen(saved.c_str(), "rb")) {
        std::fclose(file);
        reused = llama_state_seq_load_file(ctx, saved.c_str(), 0, found.data(), found.size(), &n) > 0;
        found.resize(reused ? n : 0);
        if (found == tokens) return count;
        // Arquivo de outra versão ou incompleto: lê tudo de novo.
        reused = false;
        llama_memory_clear(llama_get_memory(ctx), true);
    }
    if (!process(tokens, 0)) return 0;
    const std::string part = saved + ".parte";
    if (llama_state_seq_save_file(ctx, part.c_str(), 0, tokens.data(), tokens.size()) == 0 ||
        (std::remove(saved.c_str()), std::rename(part.c_str(), saved.c_str())) != 0) {
        std::remove(part.c_str());
    }
    return count;
}

bool Engine::prepare(const std::string & base, const std::string & saved) {
    if (FILE * file = std::fopen(saved.c_str(), "rb")) {
        std::fclose(file);
        return true;
    }
    bool reused;
    return recall(base, saved, reused) > 0;
}

std::string Engine::partial() {
    const std::lock_guard<std::mutex> guard(lock);
    return written;
}

Outcome Engine::generate(const std::string & base, const std::string & saved, const std::string & prompt,
                         const std::string & grammar, const std::string & marks, int max_tokens, bool vary,
                         std::string & out, Stats & stats) {
    out.clear();
    stats = {};
    {
        const std::lock_guard<std::mutex> guard(lock);
        written.clear();
    }
    double start = now_ms();
    bool reused;
    const int before = recall(base, saved, reused);
    if (before == 0) return stop ? Outcome::cancelled : Outcome::failed;
    stats.reused = reused ? before : 0;

    // O pedido entra como texto comum: marcas especiais escritas nele não têm efeito.
    std::vector<llama_token> tokens = tokenize(prompt, false);
    for (llama_token t : tokenize("<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n", true)) tokens.push_back(t);
    std::vector<std::string> fixed;
    for (size_t from = 0, end; from <= marks.size(); from = end + 1) {
        end = std::min(marks.find('\x1F', from), marks.size());
        fixed.push_back(marks.substr(from, end - from));
    }
    const std::vector<llama_token> opening = tokenize(fixed[0], false);
    tokens.insert(tokens.end(), opening.begin(), opening.end());
    stats.prompt_tokens = before + static_cast<int>(tokens.size());
    if (stats.prompt_tokens + max_tokens > CONTEXT) return Outcome::too_long;

    Sampler rules(llama_sampler_init_grammar(vocab, grammar.c_str(), "root"));
    Sampler pick(llama_sampler_chain_init(llama_sampler_chain_default_params()));
    if (!rules) return Outcome::failed;
    for (llama_token t : opening) llama_sampler_accept(rules.get(), t);
    out = fixed[0];
    size_t line = 1;
    if (vary) {
        llama_sampler_chain_add(pick.get(), llama_sampler_init_top_k(20));
        llama_sampler_chain_add(pick.get(), llama_sampler_init_temp(0.6f));
        llama_sampler_chain_add(pick.get(), llama_sampler_init_dist(LLAMA_DEFAULT_SEED));
    } else {
        llama_sampler_chain_add(pick.get(), llama_sampler_init_greedy());
    }

    if (!process(tokens, before)) return stop ? Outcome::cancelled : Outcome::failed;
    stats.prompt_ms = now_ms() - start;

    const int n_vocab = llama_vocab_n_tokens(vocab);
    std::vector<llama_token_data> data(n_vocab);
    int position = stats.prompt_tokens;
    start = now_ms();
    while (stats.tokens < max_tokens) {
        if (stop) return Outcome::cancelled;
        const float * logits = llama_get_logits_ith(ctx, -1);
        if (!logits) return Outcome::failed;
        const auto choose = [&](bool with_rules) {
            for (int i = 0; i < n_vocab; i++) data[i] = {i, logits[i], 0.0f};
            llama_token_data_array all = {data.data(), data.size(), -1, false};
            if (with_rules) llama_sampler_apply(rules.get(), &all);
            llama_sampler_apply(pick.get(), &all);
            return all.selected < 0 ? LLAMA_TOKEN_NULL : all.data[all.selected].id;
        };
        // Conferir as regras em todo o vocabulário é lento: só acontece se a primeira escolha não servir.
        llama_token token = choose(false);
        llama_token_data one = {token, 1.0f, 0.0f};
        llama_token_data_array single = {&one, 1, -1, false};
        llama_sampler_apply(rules.get(), &single);
        if (std::isinf(one.logit)) token = choose(true);
        if (token == LLAMA_TOKEN_NULL) return Outcome::failed;
        if (llama_vocab_is_eog(vocab, token)) break;
        llama_sampler_accept(rules.get(), token);

        char piece[256];
        const int n = llama_token_to_piece(vocab, token, piece, sizeof(piece), 0, false);
        if (n < 0) return Outcome::failed;
        out.append(piece, n);
        stats.tokens++;
        {
            const std::lock_guard<std::mutex> guard(lock);
            written = out;
        }
        std::vector<llama_token> next = {token};
        // Em uma linha nova, o começo já conhecido entra junto, sem custar mais tempo.
        if (!out.empty() && out.back() == '\n' && line < fixed.size()) {
            for (llama_token t : tokenize(fixed[line], false)) {
                llama_sampler_accept(rules.get(), t);
                next.push_back(t);
            }
            out += fixed[line++];
        }
        const int at = position;
        position += static_cast<int>(next.size());
        if (!process(next, at)) return stop ? Outcome::cancelled : Outcome::failed;
    }
    stats.ms = now_ms() - start;
    return Outcome::ok;
}
