package io.github.trarkos.dito

import android.os.Handler
import android.os.Looper
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import org.json.JSONObject

/**
 * "Escrever no chat": enquanto o balão está na tela, confere o que a pessoa digita em um único app.
 * Só lê o campo em uso, nunca campos de senha, e não guarda o texto. Não digita, não toca em nada e não envia.
 * Para sozinho quando a pessoa sai do app, toca em "Parar" ou fica muito tempo sem escrever.
 */
class Follow(private val reader: Reader, private val ended: () -> Unit) {
    private val clock = Handler(Looper.getMainLooper())
    private val balloon = Balloon(reader, WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY).apply {
        row(button("Ouvir") { MainActivity.ask("window.dito.hear()") {} }, button("Dica") { ask("window.dito.clue()") }, button("Parar") { stop() })
    }

    /** O único app acompanhado. */
    private var target: String? = null
    private var typed = ""
    private var finished = false
    private var away = 0
    private var quiet = 0
    private var open = false

    fun start() {
        say(JSONObject().put("title", "Só um instante…").put("text", ""))
        balloon.show()
        open = true
        clock.postDelayed(::watch, 600)
    }

    fun stop() {
        if (!open) return
        open = false
        clock.removeCallbacksAndMessages(null)
        typed = ""
        balloon.hide()
        ended()
    }

    /** Confere uma vez por segundo se a pessoa continua no app escolhido. */
    private fun watch() {
        val apps = reader.onScreen()
        if (target == null) {
            val root = apps.firstOrNull()
            if (root != null) {
                target = root.packageName.toString()
                reader.listenTo(target)
                // Pode já haver algo escrito no campo.
                read(root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT)?.takeIf { it.isEditable })
            } else if (++away > 8) return stop()
        } else {
            away = if (apps.any { it.packageName.toString() == target }) 0 else away + 1
            if (away >= 3 || ++quiet > MAX_QUIET) return stop()
        }
        clock.postDelayed(::watch, 1000)
    }

    fun changed(event: AccessibilityEvent) {
        if (!open || target == null || event.packageName?.toString() != target || event.isPassword) return
        read(event.source ?: return)
    }

    private fun read(node: AccessibilityNodeInfo?) {
        if (node == null) return ask("") // nenhum campo em uso ainda
        node.refresh()
        if (!node.isEditable || node.isPassword) return
        quiet = 0
        val text = if (node.isShowingHintText) "" else node.text?.toString().orEmpty().take(MAX_LETTERS)
        if (finished && text.isBlank()) {
            // O campo esvaziou depois da frase certa: a mensagem foi enviada.
            clock.removeCallbacksAndMessages(null)
            say(JSONObject().put("title", "Mandou bem!").put("text", "Você escreveu tudo em inglês.").put("state", "done"))
            clock.postDelayed(::stop, 3000)
            return
        }
        typed = text
        clock.removeCallbacks(settle)
        ask("window.dito.typed(${JSONObject.quote(text)}, false)")
        clock.postDelayed(settle, 1200)
    }

    /** A pessoa parou de digitar: agora a última palavra também conta. */
    private val settle = Runnable { ask("window.dito.typed(${JSONObject.quote(typed)}, true)") }

    /** A correção é a mesma do ditado e fica na página do app; daqui só vai o texto do campo. */
    private fun ask(order: String) {
        val asked = MainActivity.ask(order.ifEmpty { "window.dito.typed('', true)" }) { answer -> if (open) { if (answer == null) stop() else say(answer) } }
        if (!asked) stop()
    }

    private fun say(answer: JSONObject) {
        val state = answer.optString("state")
        finished = state == "done"
        balloon.say(state, answer.optString("title"), answer.optString("text"))
    }

    private companion object {
        const val MAX_LETTERS = 600
        const val MAX_QUIET = 300 // cinco minutos sem escrever
    }
}
