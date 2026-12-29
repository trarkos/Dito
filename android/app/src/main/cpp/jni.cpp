#include <jni.h>

#include "engine.h"
#include "ggml-backend.h"

namespace {
// Texto vai e volta em UTF-8 puro: o formato de String do JNI não aceita emojis.
std::string text(JNIEnv * env, jbyteArray bytes) {
    std::string out(env->GetArrayLength(bytes), '\0');
    env->GetByteArrayRegion(bytes, 0, static_cast<jsize>(out.size()), reinterpret_cast<jbyte *>(out.data()));
    return out;
}
Engine * engine(jlong handle) { return reinterpret_cast<Engine *>(handle); }
}  // namespace

extern "C" {

JNIEXPORT jlong JNICALL
Java_io_github_trarkos_dito_Engine_load(JNIEnv * env, jobject, jbyteArray path, jbyteArray libs, jint threads) {
    static const bool ready = [&] {
        // O registro do modelo poderia conter trechos do texto: nada é gravado.
        llama_log_set([](ggml_log_level, const char *, void *) {}, nullptr);
        ggml_backend_load_all_from_path(text(env, libs).c_str());
        llama_backend_init();
        return true;
    }();
    (void) ready;
    return reinterpret_cast<jlong>(Engine::load(text(env, path), threads));
}

// Preenche stats com [resultado, tokens do pedido, ms do pedido, tokens escritos, ms da escrita].
JNIEXPORT jbyteArray JNICALL
Java_io_github_trarkos_dito_Engine_generate(JNIEnv * env, jobject, jlong handle, jbyteArray prompt, jbyteArray grammar,
                                            jint max_tokens, jboolean vary, jdoubleArray stats) {
    std::string out;
    Stats s;
    const Outcome outcome = engine(handle)->generate(text(env, prompt), text(env, grammar), max_tokens, vary, out, s);
    const jdouble values[] = {double(int(outcome)), double(s.prompt_tokens), s.prompt_ms, double(s.tokens), s.ms};
    env->SetDoubleArrayRegion(stats, 0, 5, values);
    jbyteArray result = env->NewByteArray(static_cast<jsize>(out.size()));
    if (result) env->SetByteArrayRegion(result, 0, static_cast<jsize>(out.size()), reinterpret_cast<const jbyte *>(out.data()));
    return result;
}

JNIEXPORT jint JNICALL
Java_io_github_trarkos_dito_Engine_progress(JNIEnv *, jobject, jlong handle) { return engine(handle)->progress(); }

JNIEXPORT void JNICALL
Java_io_github_trarkos_dito_Engine_cancel(JNIEnv *, jobject, jlong handle) { engine(handle)->cancel(); }

JNIEXPORT void JNICALL
Java_io_github_trarkos_dito_Engine_reset(JNIEnv *, jobject, jlong handle) { engine(handle)->reset(); }

JNIEXPORT void JNICALL
Java_io_github_trarkos_dito_Engine_free(JNIEnv *, jobject, jlong handle) { delete engine(handle); }
}
