package io.github.trarkos.dito

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.ImageDecoder
import android.graphics.Rect
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import kotlin.concurrent.thread
import kotlin.math.min

/**
 * Mostra o que o Papadito leu na tela, marcado em amarelo, para a pessoa escolher.
 * Enquanto a captura não chega, esta janela é transparente e o app de baixo aparece inteiro.
 */
open class Look : Activity() {
    private val clock = Handler(Looper.getMainLooper())
    private lateinit var root: FrameLayout
    private var image: Bitmap? = null
    private val dp by lazy { resources.displayMetrics.density }

    /** Imagem que veio de outro app; null: captura a tela. */
    protected open fun shared(): Uri? = null

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        opened++
        window.addFlags(WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS)
        window.attributes = window.attributes.apply {
            layoutInDisplayCutoutMode = if (Build.VERSION.SDK_INT >= 30) WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                else WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
        }
        root = FrameLayout(this)
        setContentView(root)
        val photo = shared()
        when {
            photo != null -> thread { val got = open(photo); runOnUiThread { arrived(got) } }
            this is LookPhoto -> finish()
            // Dá tempo de a cortina de notificações ou o menu sumirem.
            else -> clock.postDelayed({ capture(15) }, 600)
        }
    }

    private fun capture(left: Int) {
        val screen = Screen.running
        if (screen == null) {
            if (left > 0) clock.postDelayed({ capture(left - 1) }, 200) else finish()
            return
        }
        screen.birdVisible(false)
        clock.postDelayed({ screen.take { arrived(it) } }, 100)
    }

    private fun open(uri: Uri): Bitmap? = runCatching {
        ImageDecoder.decodeBitmap(ImageDecoder.createSource(contentResolver, uri)) { decoder, info, _ ->
            decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
            val by = Eyes.fit(info.size.width, info.size.height)
            if (by < 1) decoder.setTargetSize((info.size.width * by).toInt().coerceAtLeast(1), (info.size.height * by).toInt().coerceAtLeast(1))
        }
    }.getOrNull()

    private fun arrived(got: Bitmap?) {
        if (isDestroyed) { got?.recycle(); return }
        if (got == null) return say("Não consegui ver a imagem.", "Tente de novo ou copie o texto.")
        image = got
        root.setBackgroundColor(if (shared() != null) 0xFF10152B.toInt() else 0)
        root.addView(ImageView(this).apply { setImageBitmap(got); scaleType = ImageView.ScaleType.FIT_CENTER; importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO }, full())
        root.addView(View(this).apply { setBackgroundColor(0x73101A3C) }, full())
        say("Lendo…", "Tudo acontece no seu celular.")
        thread {
            val start = System.currentTimeMillis()
            val all = runCatching { Eyes(applicationContext).use { it.read(got) } }
            val found = all.getOrDefault(emptyList()).filter { Eyes.english(it.text) }
            // Só nos testes, e só quantidades: nunca o que está escrito.
            if (Log.isLoggable("Papadito", Log.DEBUG)) Log.d("Papadito", "imagem ${got.width}x${got.height}: ${all.getOrNull()?.size ?: all.exceptionOrNull()} trechos, ${found.size} em inglês, ${System.currentTimeMillis() - start} ms")
            runOnUiThread { if (!isDestroyed) { if (all.isFailure) say("Não consegui ler agora.", "Feche outros apps e tente de novo.") else show(got, found) } }
        }
    }

    private fun full() = FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT)

    private fun show(got: Bitmap, found: List<Found>) {
        if (found.isEmpty()) return say("Não achei texto em inglês.", "Alguns apps, como os de banco, não deixam ler a tela.")
        val by = min(root.width / got.width.toFloat(), root.height / got.height.toFloat())
        val left = (root.width - got.width * by) / 2
        val top = (root.height - got.height * by) / 2
        val space = (4 * dp).toInt()
        // Os maiores primeiro, para um trecho pequeno nunca ficar escondido.
        for (one in found.sortedByDescending { it.box.width() * it.box.height() }) {
            val box = Eyes.scaled(one.box, by)
            val part = runCatching { crop(got, one.box) }.getOrNull()
            root.addView(Button(this).apply {
                contentDescription = one.text
                stateListAnimator = null
                minWidth = 0; minHeight = 0; minimumWidth = 0; minimumHeight = 0
                // O trecho aparece claro, com contorno amarelo, sobre o resto escurecido.
                background = part?.let { android.graphics.drawable.BitmapDrawable(resources, it) }
                foreground = GradientDrawable().apply { cornerRadius = 8 * dp; setStroke((3 * dp).toInt(), getColor(R.color.icon)) }
                setOnClickListener { choose(one.text) }
            }, FrameLayout.LayoutParams(box.width(), box.height()).apply { leftMargin = left.toInt() + box.left; topMargin = top.toInt() + box.top })
        }
        say(if (found.size == 1) "Toque no texto marcado." else "Qual você quer entender?", if (found.size == 1) "" else "Toque em um dos textos marcados.", space)
    }

    private fun crop(from: Bitmap, box: Rect) = Bitmap.createBitmap(from, box.left, box.top, box.width(), box.height())

    private fun choose(text: String) {
        startActivity(Intent(this, MainActivity::class.java).setAction(Intent.ACTION_PROCESS_TEXT).putExtra(Intent.EXTRA_PROCESS_TEXT, text).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        finish()
    }

    private var bar: View? = null

    /** A faixa azul com o aviso e o botão de fechar; vai para baixo se cobrir algum texto marcado. */
    private fun say(title: String, more: String, space: Int = 0) {
        bar?.let { root.removeView(it) }
        val words = TextView(this).apply {
            text = if (more.isEmpty()) title else "$title\n$more"
            textSize = 16f
            setTextColor(0xFFFFFFFF.toInt())
            accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE
        }
        val line = LinearLayout(this).apply {
            gravity = Gravity.CENTER_VERTICAL
            setPadding((18 * dp).toInt(), (10 * dp).toInt(), (10 * dp).toInt(), (10 * dp).toInt())
            background = GradientDrawable().apply { cornerRadius = 22 * dp; setColor(0xFF2438B8.toInt()) }
            elevation = 8 * dp
            addView(words, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
            addView(pill(context, "Fechar", false).apply { setOnClickListener { finish() } })
        }
        bar = line
        val edge = (12 * dp).toInt()
        // Fica do lado da tela que tem menos texto marcado.
        val boxes = (0 until root.childCount).map { root.getChildAt(it) }.filterIsInstance<Button>()
        val low = boxes.count { (it.layoutParams as FrameLayout.LayoutParams).topMargin < 120 * dp } > boxes.count { val p = it.layoutParams as FrameLayout.LayoutParams; p.topMargin + p.height > root.height - 120 * dp }
        root.addView(line, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.WRAP_CONTENT, if (low) Gravity.BOTTOM else Gravity.TOP)
            .apply { setMargins(edge, (44 * dp).toInt() + space, edge, (36 * dp).toInt()) })
    }

    override fun onStop() {
        super.onStop()
        // Outra tela veio para a frente: a imagem não fica guardada.
        if (!isFinishing) finish()
    }

    override fun onDestroy() {
        clock.removeCallbacksAndMessages(null)
        Screen.running?.birdVisible(true)
        root.removeAllViews()
        image = null
        super.onDestroy()
    }

    companion object {
        /** Quantas vezes esta tela já abriu; a arara usa para saber se o celular deixou. */
        @Volatile var opened = 0

        fun intent(context: Context): Intent = Intent(context, Look::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION)
    }
}

/** Foto ou captura compartilhada por outro app. Só lê a imagem recebida, nunca a tela. */
class LookPhoto : Look() {
    @Suppress("DEPRECATION")
    override fun shared(): Uri? = (intent.getParcelableExtra(Intent.EXTRA_STREAM) as? Uri ?: intent.data)?.takeIf { it.scheme == "content" }
}
