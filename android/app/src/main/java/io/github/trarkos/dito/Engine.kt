package io.github.trarkos.dito

/** Ponte para o motor em C++. Só `cancel` e `progress` podem ser chamados de outra thread. */
class Engine private constructor(private var handle: Long) {
    class Lesson(val text: String, val outcome: Int, val seconds: Double, val tokensPerSecond: Double)

    fun generate(prompt: String, grammar: String, vary: Boolean): Lesson {
        val stats = DoubleArray(5)
        val bytes = generate(handle, prompt.toByteArray(), grammar.toByteArray(), MAX_TOKENS, vary, stats)
        val speed = if (stats[4] > 0) stats[3] * 1000 / stats[4] else 0.0
        return Lesson(String(bytes), stats[0].toInt(), (stats[2] + stats[4]) / 1000, speed)
    }

    @Synchronized fun progress(): Int = if (handle == 0L) 0 else progress(handle)
    @Synchronized fun cancel() { if (handle != 0L) cancel(handle) }
    @Synchronized fun reset() { if (handle != 0L) reset(handle) }
    @Synchronized fun close() { if (handle != 0L) free(handle); handle = 0 }

    private external fun generate(handle: Long, prompt: ByteArray, grammar: ByteArray, maxTokens: Int, vary: Boolean, stats: DoubleArray): ByteArray
    private external fun progress(handle: Long): Int
    private external fun cancel(handle: Long)
    private external fun reset(handle: Long)
    private external fun free(handle: Long)
    private external fun load(path: ByteArray, libs: ByteArray, threads: Int): Long

    companion object {
        const val OK = 0
        const val CANCELLED = 1
        const val TOO_LONG = 2
        private const val MAX_TOKENS = 900

        init { System.loadLibrary("dito") }

        fun open(path: String, libs: String): Engine? {
            val threads = (Runtime.getRuntime().availableProcessors() / 2).coerceIn(2, 6)
            val engine = Engine(0)
            engine.handle = engine.load(path.toByteArray(), libs.toByteArray(), threads)
            return engine.takeIf { it.handle != 0L }
        }
    }
}
