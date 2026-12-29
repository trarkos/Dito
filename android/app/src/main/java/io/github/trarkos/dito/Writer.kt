package io.github.trarkos.dito

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.View
import android.view.WindowManager
import android.widget.Toast
import org.json.JSONArray
import org.json.JSONObject
import kotlin.concurrent.thread

/**
 * "Escrever no chat" sem Acessibilidade: dita a frase e, só quando a pessoa toca em "Conferir",
 * lê uma imagem da tela para achar o que ela escreveu. A imagem é descartada em seguida.
 * Não digita, não toca em nada e não envia.
 */
class Writer(private val home: Screen, private val ended: () -> Unit) {
    private val clock = Handler(Looper.getMainLooper())
    private var open = false
    private var busy = false
    private val balloon = Balloon(home, WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY)
    private val reveal = balloon.button("Mostrar") { ask("window.dito.reveal()") }.apply { visibility = View.GONE }

    init {
        balloon.row(
            balloon.button("Ouvir") { hear(false) },
            balloon.button("Devagar") { hear(true) },
            balloon.button("Dica") { ask("window.dito.clue()") },
        )
        balloon.row(balloon.button("Conferir", true) { check() }, reveal, balloon.button("Parar") { stop() })
    }

    fun start(): Boolean {
        balloon.say("", "Só um instante…", "")
        open = balloon.show()
        // Espera o app de baixo voltar; ao sair da frente, o Papadito para a voz.
        if (open) { clock.postDelayed({ ask("window.dito.begin()") }, 900); keep(MAX_QUIET) }
        return open
    }

    fun stop() {
        if (!open) return
        open = false
        clock.removeCallbacksAndMessages(null)
        balloon.hide()
        ended()
    }

    fun visible(on: Boolean) = balloon.visible(on)

    private val quiet = Runnable { stop() }

    /** Some sozinho depois de um tempo sem uso. */
    private fun keep(time: Long) {
        clock.removeCallbacks(quiet)
        clock.postDelayed(quiet, time)
    }

    private fun hear(slow: Boolean) {
        keep(MAX_QUIET)
        if (!MainActivity.ask("window.dito.hear($slow)") {}) lost()
    }

    private fun check() {
        if (busy) return
        busy = true
        balloon.say("", "Conferindo…", "")
        home.take { image ->
            if (!open || image == null) {
                image?.recycle()
                busy = false
                if (open) balloon.say("", "Não consegui ver a tela.", "Toque em Conferir de novo.")
                return@take
            }
            val mine = balloon.spot()
            thread {
                val start = System.currentTimeMillis()
                val rows = runCatching { Eyes(home.applicationContext).use { it.rows(clean(image, mine)) } }
                image.recycle()
                // Só nos testes, e só quantidades: nunca o que está escrito.
                if (Log.isLoggable("Papadito", Log.DEBUG)) Log.d("Papadito", "conferir: ${rows.getOrNull()?.size ?: rows.exceptionOrNull()} linhas, ${System.currentTimeMillis() - start} ms")
                clock.post {
                    busy = false
                    if (!open) return@post
                    val found = rows.getOrNull() ?: return@post balloon.say("", "Não consegui ler agora.", "Feche outros apps e tente de novo.")
                    val list = JSONArray(found.map { JSONObject().put("text", it.text).put("left", it.box.left).put("top", it.box.top).put("bottom", it.box.bottom) })
                    ask("window.dito.seen($list)")
                }
            }
        }
    }

    /** Apaga o próprio balão da imagem, para não ler o que ele mesmo diz. */
    private fun clean(image: Bitmap, mine: android.graphics.Rect): Bitmap {
        val copy = if (image.isMutable) image else image.copy(Bitmap.Config.ARGB_8888, true)
        Canvas(copy).drawRect(mine, Paint().apply { color = 0xFF808080.toInt() })
        return copy
    }

    /** A correção é a mesma do ditado e fica na página do app. */
    private fun ask(order: String) {
        keep(MAX_QUIET)
        val asked = MainActivity.ask(order) said@{ answer ->
            if (!open) return@said
            if (answer == null) return@said lost()
            val state = answer.optString("state")
            balloon.say(state, answer.optString("title"), answer.optString("text"))
            if (answer.has("show")) reveal.visibility = if (answer.optBoolean("show")) View.VISIBLE else View.GONE
            if (state == "done") keep(AFTER_DONE)
        }
        if (!asked) lost()
    }

    /** O Android pode ter encerrado a tela da aula para liberar memória. */
    private fun lost() {
        Toast.makeText(home, "A aula fechou. Toque em Escrever para começar outra.", Toast.LENGTH_LONG).show()
        stop()
    }

    private companion object {
        const val MAX_QUIET = 600_000L // dez minutos sem uso
        const val AFTER_DONE = 20_000L
    }
}
