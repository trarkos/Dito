package io.github.trarkos.dito

/** Ponte para o motor em C++. Só `cancel` e `partial` podem ser chamados de outra thread. */
class Engine private constructor(private var handle: Long) {
    class Answer(val text: String, val outcome: Int, val tokensPerSecond: Double)

    /** base: parte fixa do pedido, sem texto da pessoa. saved: arquivo em que ela fica guardada, já lida. */
    fun generate(base: String, saved: String, prompt: String, grammar: String, marks: String, vary: Boolean): Answer {
        val stats = DoubleArray(5)
        val bytes = generate(handle, base.toByteArray(), saved.toByteArray(), prompt.toByteArray(), grammar.toByteArray(), marks.toByteArray(), MAX_TOKENS, vary, stats)
        val speed = if (stats[4] > 0) stats[3] * 1000 / stats[4] else 0.0
        return Answer(String(bytes), stats[0].toInt(), speed)
    }

    fun prepare(base: String, saved: String) = prepare(handle, base.toByteArray(), saved.toByteArray())

    @Synchronized fun partial(): String = if (handle == 0L) "" else String(partial(handle))
    @Synchronized fun cancel() { if (handle != 0L) cancel(handle) }
    @Synchronized fun reset() { if (handle != 0L) reset(handle) }
    @Synchronized fun close() { if (handle != 0L) free(handle); handle = 0 }

    private external fun generate(handle: Long, base: ByteArray, saved: ByteArray, prompt: ByteArray, grammar: ByteArray, marks: ByteArray, maxTokens: Int, vary: Boolean, stats: DoubleArray): ByteArray
    private external fun prepare(handle: Long, base: ByteArray, saved: ByteArray): Boolean
    private external fun partial(handle: Long): ByteArray
    private external fun cancel(handle: Long)
    private external fun reset(handle: Long)
    private external fun free(handle: Long)
    private external fun load(path: ByteArray, libs: ByteArray, threads: Int, compact: Boolean): Long

    companion object {
        const val OK = 0
        const val CANCELLED = 1
        const val TOO_LONG = 2
        private const val MAX_TOKENS = 900

        init { System.loadLibrary("dito") }

        /** compact: para pouca memória livre. Mais lento, mas não aperta os outros apps. */
        fun open(path: String, libs: String, compact: Boolean): Engine? {
            val threads = (Runtime.getRuntime().availableProcessors() / 2).coerceIn(2, 6)
            val engine = Engine(0)
            engine.handle = engine.load(path.toByteArray(), libs.toByteArray(), threads, compact)
            return engine.takeIf { it.handle != 0L }
        }
    }
}
