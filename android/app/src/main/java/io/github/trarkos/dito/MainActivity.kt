package io.github.trarkos.dito

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.ActivityManager
import android.app.StatusBarManager
import android.content.ClipData
import android.content.ClipboardManager
import android.content.ComponentCallbacks2
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.drawable.Icon
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.Process
import android.provider.Settings
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.speech.tts.Voice
import android.util.Log
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.LinearLayout
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.lang.ref.WeakReference
import java.security.MessageDigest
import java.util.Locale
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicInteger

/** Mostra as telas de `web/` e liga nelas o professor e a voz que rodam no aparelho. */
class MainActivity : Activity() {
    private lateinit var page: WebView
    private lateinit var model: Model
    private lateinit var update: Update
    private lateinit var above: View
    private lateinit var below: View
    private var sheet = false
    /** O professor cede a vez aos outros apps: o celular precisa continuar respondendo. */
    private val teacher = Executors.newSingleThreadExecutor { work -> Thread { Process.setThreadPriority(5); work.run() } }
    private val clock = Handler(Looper.getMainLooper())
    @Volatile private var visible = false
    @Volatile private var bases = emptyList<String>()
    @Volatile private var engine: Engine? = null
    @Volatile private var current = ""
    private val cancelled = mutableSetOf<String>()
    private var voice: TextToSpeech? = null
    @Volatile private var voiceReady = false
    /** O que chegou de fora e a página ainda não pegou: texto, texto copiado ou linhas da tela. */
    private var arrived: JSONObject? = null
    private var pasteNext = false
    private val lessons = AtomicInteger()
    private val saved by lazy { getSharedPreferences("ajustes", Context.MODE_PRIVATE) }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        model = Model(this)
        update = Update(applicationContext)
        shown = WeakReference(this)
        page = WebView(this)
        page.settings.javaScriptEnabled = true
        page.settings.domStorageEnabled = true // só para lembrar que a apresentação já foi vista
        page.settings.allowFileAccess = false
        page.settings.allowContentAccess = false
        page.settings.mediaPlaybackRequiresUserGesture = false
        page.webViewClient = Files()
        page.addJavascriptInterface(Bridge(), "DitoAndroid")

        // As faixas acima e abaixo da página ficam atrás das barras do Android.
        above = View(this)
        below = View(this)
        val root = LinearLayout(this)
        root.orientation = LinearLayout.VERTICAL
        root.addView(above, LinearLayout.LayoutParams.MATCH_PARENT, 0)
        root.addView(page, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f))
        root.addView(below, LinearLayout.LayoutParams.MATCH_PARENT, 0)
        setContentView(root)
        paintBars()
        if (Build.VERSION.SDK_INT >= 30) {
            root.setOnApplyWindowInsetsListener { view, insets ->
                val space = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout() or WindowInsets.Type.ime())
                view.setPadding(space.left, 0, space.right, 0)
                above.layoutParams = above.layoutParams.apply { height = space.top }
                below.layoutParams = below.layoutParams.apply { height = space.bottom }
                WindowInsets.CONSUMED
            }
            val night = resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_YES
            // Em cima, o fundo é sempre azul; embaixo, acompanha o tema.
            val light = WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
            window.insetsController?.setSystemBarsAppearance(if (night) 0 else light, light or WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS)
        }

        // A voz do Google costuma soar melhor que a do fabricante. Sem ela, usa a padrão do celular.
        val google = GOOGLE_VOICE.takeIf { runCatching { packageManager.getPackageInfo(it, 0) }.isSuccess }
        voice = TextToSpeech(this, { status -> voiceReady = status == TextToSpeech.SUCCESS }, google)
        voice?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(id: String) = Unit
            override fun onDone(id: String) = reply(id, true, "")
            override fun onStop(id: String, interrupted: Boolean) = reply(id, true, "")
            @Deprecated("Exigido pela classe") override fun onError(id: String) = reply(id, false, "voice")
        })
        if (state == null) receive(intent)
        page.loadUrl("$HOME/index.html")
    }

    /** Na folha, o app em que a pessoa estava continua aparecendo atrás. */
    private fun paintBars() {
        above.setBackgroundColor(if (sheet) SHADE else getColor(R.color.sky))
        below.setBackgroundColor(getColor(R.color.card))
        page.setBackgroundColor(if (sheet) Color.TRANSPARENT else getColor(R.color.sky))
        if (Build.VERSION.SDK_INT >= 30) setTranslucent(sheet)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        receive(intent)
    }

    private fun receive(intent: Intent) {
        val text = intent.getCharSequenceExtra(Intent.EXTRA_PROCESS_TEXT) ?: intent.getCharSequenceExtra(Intent.EXTRA_TEXT)
        when {
            intent.action == PASTE -> { pasteNext = true; if (hasWindowFocus()) paste(false) }
            intent.action == SCREEN -> arrive(JSONObject().put("lines", JSONArray(intent.getStringArrayExtra(SCREEN).orEmpty().toList())))
            intent.action == WRITE -> { asked++; arrive(JSONObject().put("write", true)) }
            text != null -> arrive(JSONObject().put("text", text.toString().trim()))
        }
    }

    private fun arrive(what: JSONObject) {
        synchronized(this) { arrived = what }
        page.evaluateJavascript("window.dito?.receive?.()", null)
    }

    /** O Android só mostra o texto copiado para o app que está na frente. */
    override fun onWindowFocusChanged(focused: Boolean) {
        super.onWindowFocusChanged(focused)
        if (focused && pasteNext) paste(false)
    }

    /** inside: a pessoa já estava no Papadito, então não há outro app atrás para mostrar. */
    private fun paste(inside: Boolean) {
        pasteNext = false
        val copied = getSystemService(ClipboardManager::class.java).primaryClip?.takeIf { it.itemCount > 0 }?.getItemAt(0)?.coerceToText(this)
        arrive(JSONObject().put("text", copied?.toString().orEmpty().trim()).put("copied", true).put("inside", inside))
    }

    override fun onResume() {
        super.onResume()
        Shortcut.refresh(this)
    }

    override fun onRequestPermissionsResult(code: Int, names: Array<out String>, results: IntArray) {
        super.onRequestPermissionsResult(code, names, results)
        if (results.firstOrNull() == PackageManager.PERMISSION_GRANTED) Shortcut.set(this, true)
        else startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, packageName))
    }

    @Deprecated("O gesto novo não permite perguntar à página antes")
    override fun onBackPressed() {
        page.evaluateJavascript("window.dito?.back?.() === true") { handled -> if (handled != "true") moveTaskToBack(true) }
    }

    override fun onStart() {
        super.onStart()
        visible = true
        front = true
        Screen.running?.balloonVisible()
        clock.removeCallbacks(rest)
        // Na volta, refaz o que a saída desfez ou interrompeu.
        if (bases.isNotEmpty() && (engine == null || bases.any { !savedFor(it).exists() })) prepare(bases)
    }

    override fun onStop() {
        super.onStop()
        visible = false
        front = false
        Screen.running?.balloonVisible()
        voice?.stop()
        // Fora da tela, só termina a aula que a pessoa pediu.
        if (lessons.get() == 0) engine?.cancel()
        clock.postDelayed(rest, if (memory().availMem < 1000 * MB) 0 else REST_AFTER)
    }

    /** Devolve a memória do professor pouco depois de a pessoa sair, antes que o Android congele o app. */
    private val rest = object : Runnable {
        override fun run() {
            if (visible || isDestroyed) return
            if (lessons.get() > 0) clock.postDelayed(this, REST_AFTER) else teacher.execute { if (!visible) release() }
        }
    }

    @Suppress("DEPRECATION")
    override fun onTrimMemory(level: Int) {
        super.onTrimMemory(level)
        // Desde o Android 14, este é o último aviso antes de o sistema encerrar o app.
        if (level >= ComponentCallbacks2.TRIM_MEMORY_BACKGROUND && !isDestroyed) teacher.execute { if (!visible && lessons.get() == 0) release() }
    }

    override fun onDestroy() {
        if (shown?.get() === this) shown = null
        update.close()
        visible = false
        clock.removeCallbacksAndMessages(null)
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

    private fun memory() = ActivityManager.MemoryInfo().also { getSystemService(ActivityManager::class.java).getMemoryInfo(it) }

    /** Memória que sobraria com o professor aberto. */
    private fun spare() = memory().availMem - model.file.length()

    private fun openEngine() = engine ?: run {
        val compact = spare() < 1000 * MB || Log.isLoggable("PapaditoCompacto", Log.DEBUG)
        if (Log.isLoggable("Papadito", Log.DEBUG)) Log.d("Papadito", "professor aberto, compacto: $compact")
        Engine.open(model.file.path, applicationInfo.nativeLibraryDir, compact).also { engine = it }
    }

    /** Onde fica guardada a parte fixa de um pedido, já lida. O nome muda se o pedido ou o modelo mudarem. */
    private fun savedFor(base: String): File {
        val name = MessageDigest.getInstance("SHA-256").digest((Model.SHA256 + ENGINE + base).toByteArray()).take(12).joinToString("") { "%02x".format(it) }
        return File(File(cacheDir, "prontos").apply { mkdirs() }, "$name.bin")
    }

    /** Abre o professor e deixa os pedidos prontos antes de a pessoa precisar deles. */
    private fun prepare(bases: List<String>) {
        this.bases = bases
        teacher.execute {
            val keep = bases.map { savedFor(it).name }
            File(cacheDir, "prontos").listFiles()?.filter { it.name !in keep }?.forEach { it.delete() }
            // Sem folga de memória, o professor só abre quando a pessoa pede uma aula.
            if (visible && model.ready() && spare() > 1500 * MB) openEngine()
        }
        for (base in bases) teacher.execute {
            engine?.run { reset(); if (visible && lessons.get() == 0) prepare(base, savedFor(base).path) }
        }
    }

    private fun teach(id: String, base: String, prompt: String, grammar: String, marks: String, vary: Boolean) {
        if (!model.ready()) return reply(id, false, "no_model")
        val now = openEngine() ?: return reply(id, false, "no_memory")
        synchronized(cancelled) {
            now.reset()
            if (cancelled.remove(id)) return
            current = id
        }
        val lesson = now.generate(base, savedFor(base).path, prompt, grammar, marks, vary)
        synchronized(cancelled) { current = ""; cancelled.remove(id) }
        when (lesson.outcome) {
            Engine.OK -> reply(id, true, JSONObject().put("text", lesson.text).put("speed", lesson.tokensPerSecond).toString())
            Engine.CANCELLED -> Unit
            Engine.TOO_LONG -> reply(id, false, "too_long")
            else -> reply(id, false, "failed")
        }
    }

    /** Vozes já instaladas, que falam sem internet; as de maior qualidade primeiro. */
    private fun voicesFor(language: String, country: String): List<Voice> = runCatching { voice?.voices }.getOrNull().orEmpty()
        .filter { it.locale.language == language && !it.isNetworkConnectionRequired && TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED !in it.features.orEmpty() }
        .sortedWith(compareByDescending<Voice> { it.quality }.thenBy { it.locale.country != country }.thenBy { it.name.endsWith("-language") }.thenBy { it.name })

    private fun englishVoices() = voicesFor("en", "US")

    /** O que a página pode pedir ao aparelho. A página é só a que vem dentro do app. */
    private inner class Bridge {
        @JavascriptInterface fun modelStatus() = model.status()

        /** Memória do celular, em GB. */
        @JavascriptInterface fun memory(): Double = this@MainActivity.memory().totalMem / (1024.0 * 1024 * 1024)

        @JavascriptInterface fun updateStatus(): String = update.status()
        @JavascriptInterface fun checkUpdate() = update.check()
        @JavascriptInterface fun installUpdate() = update.install()

        @JavascriptInterface fun downloadModel() = model.start()
        @JavascriptInterface fun stopDownload() = model.stop()
        @JavascriptInterface fun prepare(bases: String) = this@MainActivity.prepare(JSONArray(bases).let { list -> List(list.length()) { list.getString(it) } })
        @JavascriptInterface fun teach(id: String, base: String, prompt: String, grammar: String, marks: String, vary: Boolean) {
            lessons.incrementAndGet()
            teacher.execute {
                try { this@MainActivity.teach(id, base, prompt, grammar, marks, vary) } finally { lessons.decrementAndGet() }
            }
        }

        /** O que o professor já escreveu neste pedido, ou "" se ainda não começou. */
        @JavascriptInterface fun partial(id: String): String = if (current == id) engine?.partial().orEmpty() else ""

        @JavascriptInterface fun cancel(id: String) = synchronized(cancelled) {
            cancelled.add(id)
            if (current == id) engine?.cancel()
        }

        @JavascriptInterface fun speak(id: String, text: String, rate: Float, language: String) {
            val speaker = voice
            if (speaker == null || !voiceReady) return reply(id, false, "voice")
            val portuguese = language == "pt"
            val chosen = if (portuguese) voicesFor("pt", "BR").firstOrNull()
                else englishVoices().let { all -> all.find { it.name == saved.getString("voz", "") } ?: all.firstOrNull() }
            val ready = if (chosen != null) speaker.setVoice(chosen) == TextToSpeech.SUCCESS
                else !portuguese && speaker.setLanguage(Locale.US) >= TextToSpeech.LANG_AVAILABLE
            if (!ready) return reply(id, false, "voice")
            speaker.setSpeechRate(rate)
            if (speaker.speak(text, TextToSpeech.QUEUE_FLUSH, null, id) != TextToSpeech.SUCCESS) reply(id, false, "voice")
        }

        @JavascriptInterface fun paste() = runOnUiThread { this@MainActivity.paste(true) }

        /** Sai da frente e lê o app que estava atrás. */
        @JavascriptInterface fun readBehind() = runOnUiThread {
            moveTaskToBack(true)
            if (Reader.allowed(this@MainActivity)) Reader.running?.read() ?: run { Reader.asked = true }
            else startActivity(Look.intent(this@MainActivity))
        }

        /** Papadito por cima dos outros apps, com a arara ou só na notificação. */
        @JavascriptInterface fun turnOn(bird: Boolean) = runOnUiThread {
            Screen.wantBird(this@MainActivity, bird)
            startActivity(Allow.intent(this@MainActivity, false))
        }
        @JavascriptInterface fun turnOff() = runOnUiThread { Screen.stop(this@MainActivity) }

        /** Alguns celulares têm uma permissão própria para a arara abrir a leitura. */
        @JavascriptInterface fun birdHelp() = runOnUiThread {
            val own = Intent("miui.intent.action.APP_PERM_EDITOR").putExtra("extra_pkgname", packageName)
            runCatching { startActivity(own) }.onFailure { appInfo() }
        }

        /** Volta para o app de antes, com o balão que confere o que a pessoa digita ali. */
        @JavascriptInterface fun follow() = runOnUiThread {
            val over = Screen.running
            if (over != null && !Reader.allowed(this@MainActivity)) {
                if (over.write()) moveTaskToBack(true)
            } else {
                moveTaskToBack(true)
                Reader.running?.follow() ?: run { Reader.wanted = true }
            }
        }

        @JavascriptInterface fun leave() = runOnUiThread { moveTaskToBack(true) }

        @JavascriptInterface fun sheet(on: Boolean) = runOnUiThread { this@MainActivity.sheet = on; paintBars() }

        @JavascriptInterface fun hush() { voice?.stop() }

        @JavascriptInterface fun copy(text: String) = runOnUiThread {
            getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newPlainText("Papadito", text))
        }

        @JavascriptInterface fun take(): String = synchronized(this@MainActivity) { arrived?.toString().orEmpty().also { arrived = null } }

        /** Situação dos ajustes, para a página desenhar. */
        @JavascriptInterface fun settings(): String = JSONObject()
            .put("shortcut", Shortcut.on(this@MainActivity))
            .put("reader", Reader.allowed(this@MainActivity))
            .put("canFollow", Reader.included(this@MainActivity))
            .put("over", Screen.running != null)
            .put("bird", Screen.birdWanted(this@MainActivity))
            .put("floats", Settings.canDrawOverlays(this@MainActivity))
            .put("strict", Build.MANUFACTURER.lowercase() in setOf("xiaomi", "poco", "redmi"))
            .put("tile", Build.VERSION.SDK_INT >= 33)
            .put("portuguese", voicesFor("pt", "BR").isNotEmpty())
            .put("voice", saved.getString("voz", ""))
            .put("voices", JSONArray(englishVoices().map { JSONObject().put("id", it.name).put("place", it.locale.country) }))
            .toString()

        @JavascriptInterface fun setVoice(name: String) = saved.edit().putString("voz", name).apply()

        @JavascriptInterface fun setShortcut(on: Boolean) = runOnUiThread {
            val allowed = Build.VERSION.SDK_INT < 33 || checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
            if (on && !allowed) requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1) else Shortcut.set(this@MainActivity, on)
        }

        /** Ligar é sempre a pessoa que liga, na tela do Android. Desligar pode ser por aqui. */
        @JavascriptInterface fun setReader(on: Boolean) = runOnUiThread {
            if (on) startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) else Reader.running?.disableSelf()
        }

        @JavascriptInterface fun appInfo() = runOnUiThread {
            startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null)))
        }

        @JavascriptInterface fun addTile() = runOnUiThread {
            if (Build.VERSION.SDK_INT >= 33) getSystemService(StatusBarManager::class.java).requestAddTileService(
                ComponentName(this@MainActivity, ReadTile::class.java), "Ler com o Papadito",
                Icon.createWithResource(this@MainActivity, R.drawable.glyph), mainExecutor,
            ) {}
        }
    }

    /** Entrega os arquivos de dentro do app. A página não tem acesso à internet. */
    private inner class Files : WebViewClient() {
        private val types = mapOf("html" to "text/html", "css" to "text/css", "js" to "text/javascript", "ttf" to "font/ttf", "txt" to "text/plain")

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

    companion object {
        private var shown: WeakReference<MainActivity>? = null

        /** Pergunta algo à página, mesmo com o app atrás de outro. false: o app não está aberto. */
        fun ask(order: String, answer: (JSONObject?) -> Unit): Boolean {
            val page = shown?.get()?.takeIf { !it.isDestroyed }?.page ?: return false
            page.evaluateJavascript(order) { value -> answer(runCatching { JSONObject(value) }.getOrNull()) }
            return true
        }

        /** Quantas vezes "Escrever" já abriu esta tela; a arara usa para saber se o celular deixou. */
        @Volatile var asked = 0
            private set

        fun writeIntent(context: Context): Intent =
            Intent(context, MainActivity::class.java).setAction(WRITE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

        /** Se o Papadito está na frente; o balão do chat só aparece fora dele. */
        @Volatile var front = false
            private set

        const val WRITE = "io.github.trarkos.dito.ESCREVER"
        const val PASTE = "io.github.trarkos.dito.COPIADO"
        const val SCREEN = "io.github.trarkos.dito.TELA"
        private const val MB = 1024L * 1024
        private const val REST_AFTER = 8_000L
        private const val SHADE = 0x800A1030.toInt()
        private const val HOME = "https://dito.local"
        private const val GOOGLE_VOICE = "com.google.android.tts"
        // Muda junto com a versão do llama.cpp, para não usar uma leitura guardada por outra versão.
        private const val ENGINE = "b13801"
    }
}
