package io.github.trarkos.dito

import android.annotation.SuppressLint
import android.content.Context
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Rect
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView

/** O balão da arara por cima do chat: um aviso e botões. Não recebe foco, para o teclado continuar aberto. */
class Balloon(private val home: Context, type: Int) {
    private val screen = home.getSystemService(WindowManager::class.java)
    private val dense = home.resources.displayMetrics.density
    private val title = TextView(home)
    private val more = TextView(home)
    private val box = LinearLayout(home)
    private var open = false
    private val place = WindowManager.LayoutParams(
        WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.WRAP_CONTENT, type,
        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
        PixelFormat.TRANSLUCENT,
    )

    private fun dp(value: Int) = (value * dense).toInt()

    init {
        val bird = ImageView(home).apply {
            setImageResource(R.drawable.glyph)
            imageTintList = ColorStateList.valueOf(home.getColor(R.color.icon))
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
        }
        title.apply { textSize = 18f; setTextColor(Color.WHITE); setTypeface(typeface, Typeface.BOLD) }
        more.apply { textSize = 15f; setTextColor(Color.WHITE) }
        val texts = LinearLayout(home).apply {
            orientation = LinearLayout.VERTICAL
            accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE
            addView(title)
            addView(more)
        }
        val head = LinearLayout(home).apply {
            gravity = Gravity.CENTER_VERTICAL
            addView(bird, LinearLayout.LayoutParams(dp(32), dp(32)).apply { marginEnd = dp(10) })
            addView(texts, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
        }
        box.apply {
            orientation = LinearLayout.VERTICAL
            background = GradientDrawable().apply { cornerRadius = dp(22).toFloat(); setStroke(dp(2), Color.WHITE) }
            setPadding(dp(14), dp(10), dp(8), dp(10))
            addView(head)
        }
        place.gravity = Gravity.TOP
        place.y = dp(48)
        drag(head)
    }

    fun button(name: String, main: Boolean = false, action: () -> Unit) = Button(home).apply {
        text = name
        isAllCaps = false
        textSize = 15f
        minHeight = dp(48)
        minimumHeight = dp(48)
        setPadding(dp(6), 0, dp(6), 0)
        setTextColor(if (main) 0xFF14204A.toInt() else Color.WHITE)
        stateListAnimator = null
        background = GradientDrawable().apply { cornerRadius = dp(24).toFloat(); setColor(if (main) home.getColor(R.color.icon) else 0x33FFFFFF) }
        setOnClickListener { action() }
        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(6) }
    }

    fun row(vararg buttons: Button) = box.addView(LinearLayout(home).apply {
        setPadding(0, dp(8), 0, 0)
        for (one in buttons) addView(one)
    })

    fun show(): Boolean {
        open = runCatching { screen.addView(box, place) }.isSuccess
        return open
    }

    fun hide() {
        open = false
        runCatching { screen.removeView(box) }
    }

    fun visible(on: Boolean) { box.visibility = if (on) View.VISIBLE else View.GONE }

    /** Onde o balão está na tela. */
    fun spot(): Rect {
        val at = IntArray(2)
        box.getLocationOnScreen(at)
        return Rect(at[0], at[1], at[0] + box.width, at[1] + box.height)
    }

    fun say(state: String, first: String, second: String) {
        val color = when (state) { "done" -> OK; "wrong" -> BAD; else -> home.getColor(R.color.sky) }
        (box.background as GradientDrawable).setColor(color)
        // Só muda o que mudou, para o leitor de tela não repetir.
        if (title.text.toString() != first) title.text = first
        if (more.text.toString() != second) more.text = second
        more.visibility = if (second.isEmpty()) View.GONE else View.VISIBLE
    }

    /** Arrastar para cima ou para baixo, se o balão cobrir a conversa. */
    @SuppressLint("ClickableViewAccessibility")
    private fun drag(handle: View) {
        var from = 0f
        var before = 0
        handle.setOnTouchListener { _, event ->
            when (event.action) {
                MotionEvent.ACTION_DOWN -> { from = event.rawY; before = place.y }
                MotionEvent.ACTION_MOVE -> {
                    place.y = (before + (event.rawY - from).toInt()).coerceIn(0, (home.resources.displayMetrics.heightPixels - box.height).coerceAtLeast(0))
                    if (open) screen.updateViewLayout(box, place)
                }
            }
            true
        }
    }

    private companion object {
        const val OK = 0xFF0F6B4A.toInt()
        const val BAD = 0xFFB3261E.toInt()
    }
}
