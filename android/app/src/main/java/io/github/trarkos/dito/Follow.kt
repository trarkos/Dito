package io.github.trarkos.dito

import android.content.Context
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.widget.Button
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import org.json.JSONObject

/**
 * "Escrever no chat": enquanto o balão está na tela, confere o que a pessoa digita em um único app.
 * Só lê o campo em uso, nunca campos de senha, e não guarda o texto. Não digita, não toca em nada e não envia.
 * Para sozinho quando a pessoa sai do app, toca em "Parar" ou fica muito tempo sem escrever.
 */
class Follow(private val reader: Reader, private val ended: () -> Unit) {
    private val clock = Handler(Looper.getMainLooper())
    private val screen = reader.getSystemService(Context.WINDOW_SERVICE) as WindowManager
    private val dense = reader.resources.displayMetrics.density
    private val title = TextView(reader)
    private val more = TextView(reader)
    private val balloon = LinearLayout(reader)
    private val place = WindowManager.LayoutParams(
        WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.WRAP_CONTENT,
        WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
        PixelFormat.TRANSLUCENT,
    )

    /** O único app acompanhado. */
    private var target: String? = null
    private var typed = ""
    private var finished = false
    private var away = 0
    private var quiet = 0
    private var open = false

    private fun dp(value: Int) = (value * dense).toInt()

    fun start() {
        draw()
        say(JSONObject().put("title", "Só um instante…").put("text", ""))
        screen.addView(balloon, place)
        open = true
        clock.postDelayed(::watch, 600)
    }

    fun stop() {
        if (!open) return
        open = false
        clock.removeCallbacksAndMessages(null)
        typed = ""
        runCatching { screen.removeView(balloon) }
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
        val color = when (state) { "done" -> OK; "wrong" -> BAD; else -> reader.getColor(R.color.sky) }
        (balloon.background as GradientDrawable).setColor(color)
        // Só muda o que mudou, para o leitor de tela não repetir.
        if (title.text.toString() != answer.optString("title")) title.text = answer.optString("title")
        if (more.text.toString() != answer.optString("text")) more.text = answer.optString("text")
        more.visibility = if (more.text.isEmpty()) View.GONE else View.VISIBLE
    }

    private fun button(name: String, action: () -> Unit) = Button(reader).apply {
        text = name
        isAllCaps = false
        textSize = 15f
        minHeight = dp(48)
        minimumHeight = dp(48)
        setTextColor(Color.WHITE)
        stateListAnimator = null
        background = GradientDrawable().apply { cornerRadius = dp(24).toFloat(); setColor(0x33FFFFFF) }
        setOnClickListener { action() }
        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(6) }
    }

    private fun draw() {
        val bird = ImageView(reader).apply {
            setImageResource(R.drawable.glyph)
            imageTintList = ColorStateList.valueOf(reader.getColor(R.color.icon))
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
        }
        title.apply { textSize = 18f; setTextColor(Color.WHITE); setTypeface(typeface, android.graphics.Typeface.BOLD) }
        more.apply { textSize = 15f; setTextColor(Color.WHITE) }
        val texts = LinearLayout(reader).apply {
            orientation = LinearLayout.VERTICAL
            accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE
            addView(title)
            addView(more)
        }
        val head = LinearLayout(reader).apply {
            gravity = Gravity.CENTER_VERTICAL
            addView(bird, LinearLayout.LayoutParams(dp(32), dp(32)).apply { marginEnd = dp(10) })
            addView(texts, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
        }
        val buttons = LinearLayout(reader).apply {
            setPadding(0, dp(8), 0, 0)
            addView(button("Ouvir") { MainActivity.ask("window.dito.hear()") {} })
            addView(button("Dica") { ask("window.dito.clue()") })
            addView(button("Parar") { stop() })
        }
        balloon.apply {
            orientation = LinearLayout.VERTICAL
            background = GradientDrawable().apply { cornerRadius = dp(22).toFloat(); setStroke(dp(2), Color.WHITE) }
            setPadding(dp(14), dp(10), dp(8), dp(10))
            addView(head)
            addView(buttons)
        }
        place.gravity = Gravity.TOP
        place.y = dp(48)
        drag(head)
    }

    /** Arrastar para cima ou para baixo, se o balão cobrir a conversa. */
    @android.annotation.SuppressLint("ClickableViewAccessibility")
    private fun drag(handle: View) {
        var from = 0f
        var before = 0
        handle.setOnTouchListener { _, event ->
            when (event.action) {
                MotionEvent.ACTION_DOWN -> { from = event.rawY; before = place.y }
                MotionEvent.ACTION_MOVE -> {
                    place.y = (before + (event.rawY - from).toInt()).coerceIn(0, reader.resources.displayMetrics.heightPixels - balloon.height)
                    if (open) screen.updateViewLayout(balloon, place)
                }
            }
            true
        }
    }

    private companion object {
        const val MAX_LETTERS = 600
        const val MAX_QUIET = 300 // cinco minutos sem escrever
        const val OK = 0xFF0F6B4A.toInt()
        const val BAD = 0xFFB3261E.toInt()
    }
}
