package io.github.trarkos.dito

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.ComponentCallbacks2
import android.content.Intent
import android.content.res.Configuration
import android.os.Bundle
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import org.json.JSONObject
import java.util.Locale
import java.util.concurrent.Executors

/** Mostra as telas de `web/` e liga nelas o professor e a voz que rodam no aparelho. */
class MainActivity : Activity() {
    private lateinit var page: WebView
    private lateinit var model: Model
    private val teacher = Executors.newSingleThreadExecutor()
    @Volatile private var engine: Engine? = null
    @Volatile private var current = ""
    private val cancelled = mutableSetOf<String>()
    private var voice: TextToSpeech? = null
    @Volatile private var voiceReady = false
    private var shared = ""

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        model = Model(this)
        page = WebView(this)
        page.setBackgroundColor(getColor(R.color.sky))
        page.settings.javaScriptEnabled = true
        page.settings.allowFileAccess = false
        page.settings.allowContentAccess = false
        page.settings.mediaPlaybackRequiresUserGesture = false
        page.webViewClient = Files()
        page.addJavascriptInterface(Bridge(), "DitoAndroid")

        val root = FrameLayout(this)
        root.setBackgroundColor(getColor(R.color.sky))
        root.addView(page)
        setContentView(root)
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            root.setOnApplyWindowInsetsListener { view, insets ->
                val space = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout() or WindowInsets.Type.ime())
                view.setPadding(space.left, space.top, space.right, space.bottom)
                WindowInsets.CONSUMED
            }
            val night = resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_YES
            val light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS or WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
            window.insetsController?.setSystemBarsAppearance(if (night) 0 else light, light)
        }

        voice = TextToSpeech(this) { status -> voiceReady = status == TextToSpeech.SUCCESS }
        voice?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(id: String) = Unit
            override fun onDone(id: String) = reply(id, true, "")
            override fun onStop(id: String, interrupted: Boolean) = reply(id, true, "")
            @Deprecated("Exigido pela classe") override fun onError(id: String) = reply(id, false, "voice")
        })
        receive(intent)
        page.loadUrl("$HOME/index.html")
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        receive(intent)
    }

    /** Texto selecionado em outro app (menu "Dito") ou enviado por "Compartilhar". */
    private fun receive(intent: Intent) {
        val text = intent.getCharSequenceExtra(Intent.EXTRA_PROCESS_TEXT) ?: intent.getCharSequenceExtra(Intent.EXTRA_TEXT) ?: return
        synchronized(this) { shared = text.toString().trim() }
        page.evaluateJavascript("window.dito?.receive?.()", null)
    }

    @Deprecated("O gesto novo não permite perguntar à página antes")
    override fun onBackPressed() {
        page.evaluateJavascript("window.dito?.back?.() === true") { handled -> if (handled != "true") finish() }
    }

    override fun onStop() {
        super.onStop()
        voice?.stop()
    }

    override fun onTrimMemory(level: Int) {
        super.onTrimMemory(level)
        // Com o app fora da tela e pouca memória, solta o modelo; ele abre de novo na próxima aula.
        if (level >= ComponentCallbacks2.TRIM_MEMORY_BACKGROUND) teacher.execute { release() }
    }

    override fun onDestroy() {
        engine?.cancel()
        teacher.execute { release() }
        teacher.shutdown()
        voice?.shutdown()
        page.destroy()
        super.onDestroy()
    }

    private fun release() {
        engine?.close()
        engine = null
    }

    private fun reply(id: String, ok: Boolean, value: String) = runOnUiThread {
        if (!isDestroyed) page.evaluateJavascript("window.dito.reply(${JSONObject.quote(id)}, $ok, ${JSONObject.quote(value)})", null)
    }

    private fun teach(id: String, prompt: String, grammar: String, vary: Boolean) {
        if (!model.ready()) return reply(id, false, "no_model")
        val now = engine ?: Engine.open(model.file.path, applicationInfo.nativeLibraryDir).also { engine = it }
            ?: return reply(id, false, "no_memory")
        synchronized(cancelled) {
            now.reset()
            if (cancelled.remove(id)) return
            current = id
        }
        val lesson = now.generate(prompt, grammar, vary)
        synchronized(cancelled) { current = ""; cancelled.remove(id) }
        when (lesson.outcome) {
            Engine.OK -> reply(id, true, JSONObject().put("text", lesson.text).put("seconds", lesson.seconds).put("speed", lesson.tokensPerSecond).toString())
            Engine.CANCELLED -> Unit
            Engine.TOO_LONG -> reply(id, false, "too_long")
            else -> reply(id, false, "failed")
        }
    }

    /** O que a página pode pedir ao aparelho. A página é só a que vem dentro do app. */
    private inner class Bridge {
        @JavascriptInterface fun modelStatus() = model.status()
        @JavascriptInterface fun downloadModel() = model.start()
        @JavascriptInterface fun stopDownload() = model.stop()
        @JavascriptInterface fun teach(id: String, prompt: String, grammar: String, vary: Boolean) =
            teacher.execute { this@MainActivity.teach(id, prompt, grammar, vary) }

        /** -1 enquanto o modelo abre, 0 enquanto lê, depois o quanto já escreveu. */
        @JavascriptInterface fun progress(): Int = if (current.isEmpty()) -1 else engine?.progress() ?: -1

        @JavascriptInterface fun cancel(id: String) = synchronized(cancelled) {
            cancelled.add(id)
            if (current == id) engine?.cancel()
        }

        @JavascriptInterface fun speak(id: String, text: String, rate: Float) {
            val speaker = voice
            if (speaker == null || !voiceReady || speaker.setLanguage(Locale.US) < TextToSpeech.LANG_AVAILABLE) return reply(id, false, "voice")
            speaker.setSpeechRate(rate)
            if (speaker.speak(text, TextToSpeech.QUEUE_FLUSH, null, id) != TextToSpeech.SUCCESS) reply(id, false, "voice")
        }

        @JavascriptInterface fun hush() { voice?.stop() }

        @JavascriptInterface fun copy(text: String) = runOnUiThread {
            getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newPlainText("Dito", text))
        }

        @JavascriptInterface fun takeText(): String = synchronized(this@MainActivity) { shared.also { shared = "" } }
    }

    /** Entrega os arquivos de dentro do app. A página não tem acesso à internet. */
    private inner class Files : WebViewClient() {
        private val types = mapOf("html" to "text/html", "css" to "text/css", "js" to "text/javascript", "ttf" to "font/ttf")

        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse {
            val name = when (request.url.host) {
                "dito.local" -> request.url.path.orEmpty().removePrefix("/")
                "fonts.googleapis.com" -> "fonts.css"
                else -> ""
            }
            val type = types[name.substringAfterLast('.')]
            val bytes = if (type == null) null else runCatching { assets.open(name).use { it.readBytes() } }.getOrNull()
            if (bytes == null) return WebResourceResponse("text/plain", "utf-8", 404, "Not Found", emptyMap(), "".byteInputStream())
            val body = if (name != "index.html") bytes
                else String(bytes).replace("<script type=\"module\">", "<script src=\"android.js\"></script>\n<script type=\"module\">").toByteArray()
            return WebResourceResponse(type, "utf-8", body.inputStream())
        }

        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = true
    }

    private companion object { const val HOME = "https://dito.local" }
}
