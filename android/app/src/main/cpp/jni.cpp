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
jbyteArray bytes(JNIEnv * env, const std::string & text) {
    jbyteArray out = env->NewByteArray(static_cast<jsize>(text.size()));
    if (out) env->SetByteArrayRegion(out, 0, static_cast<jsize>(text.size()), reinterpret_cast<const jbyte *>(text.data()));
    return out;
}
Engine * engine(jlong handle) { return reinterpret_cast<Engine *>(handle); }
}  // namespace

extern "C" {

JNIEXPORT jlong JNICALL
Java_io_github_trarkos_dito_Engine_load(JNIEnv * env, jobject, jbyteArray path, jbyteArray libs, jint threads, jboolean compact) {
    static const bool ready = [&] {
        // O registro do modelo poderia conter trechos do texto: nada é gravado.
        llama_log_set([](ggml_log_level, const char *, void *) {}, nullptr);
        ggml_backend_load_all_from_path(text(env, libs).c_str());
        llama_backend_init();
        return true;
    }();
    (void) ready;
    return reinterpret_cast<jlong>(Engine::load(text(env, path), threads, compact));
}

// Preenche stats com [resultado, tokens do pedido, ms do pedido, tokens escritos, ms da escrita].
JNIEXPORT jbyteArray JNICALL
Java_io_github_trarkos_dito_Engine_generate(JNIEnv * env, jobject, jlong handle, jbyteArray base, jbyteArray saved,
                                            jbyteArray prompt, jbyteArray grammar, jbyteArray marks, jint max_tokens, jboolean vary, jdoubleArray stats) {
    std::string out;
    Stats s;
    const Outcome outcome = engine(handle)->generate(text(env, base), text(env, saved), text(env, prompt), text(env, grammar), text(env, marks), max_tokens, vary, out, s);
    const jdouble values[] = {double(int(outcome)), double(s.prompt_tokens), s.prompt_ms, double(s.tokens), s.ms};
    env->SetDoubleArrayRegion(stats, 0, 5, values);
    return bytes(env, out);
}

JNIEXPORT jboolean JNICALL
Java_io_github_trarkos_dito_Engine_prepare(JNIEnv * env, jobject, jlong handle, jbyteArray base, jbyteArray saved) {
    return engine(handle)->prepare(text(env, base), text(env, saved));
}

JNIEXPORT jbyteArray JNICALL
Java_io_github_trarkos_dito_Engine_partial(JNIEnv * env, jobject, jlong handle) { return bytes(env, engine(handle)->partial()); }

JNIEXPORT void JNICALL
Java_io_github_trarkos_dito_Engine_cancel(JNIEnv *, jobject, jlong handle) { engine(handle)->cancel(); }

JNIEXPORT void JNICALL
Java_io_github_trarkos_dito_Engine_reset(JNIEnv *, jobject, jlong handle) { engine(handle)->reset(); }

JNIEXPORT void JNICALL
Java_io_github_trarkos_dito_Engine_free(JNIEnv *, jobject, jlong handle) { delete engine(handle); }
}
