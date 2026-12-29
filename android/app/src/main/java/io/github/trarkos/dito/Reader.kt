package io.github.trarkos.dito

import android.accessibilityservice.AccessibilityService
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.service.quicksettings.TileService
import android.util.Log
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityWindowInfo

/**
 * Lê o texto da tela uma vez, só quando a pessoa toca em "Ler a tela".
 * Só acompanha a digitação em "Escrever no chat", em um único app e com o balão na tela (veja Follow).
 * Não toca em nada e não guarda o que leu.
 */
class Reader : AccessibilityService() {
    private val clock = Handler(Looper.getMainLooper())
    private var following: Follow? = null

    override fun onServiceConnected() {
        running = this
        listenTo(null)
        Shortcut.refresh(this)
        if (asked) read()
        if (wanted) follow()
    }

    override fun onUnbind(intent: Intent?): Boolean {
        running = null
        following?.stop()
        clock.removeCallbacksAndMessages(null)
        Shortcut.refresh(this)
        return false
    }

    /** O Android só manda avisos enquanto o balão está na tela, e só do app escolhido. */
    fun listenTo(app: String?) {
        serviceInfo = serviceInfo?.apply {
            eventTypes = if (app == null) 0 else AccessibilityEvent.TYPE_VIEW_TEXT_CHANGED or AccessibilityEvent.TYPE_VIEW_FOCUSED
            packageNames = app?.let { arrayOf(it) }
        } ?: return
    }

    fun follow() {
        wanted = false
        following?.stop()
        following = Follow(this) { following = null; listenTo(null) }.also { it.start() }
    }

    /** Os apps que estão na tela, do mais à frente ao mais atrás, sem o Papadito, o teclado e as barras do sistema. */
    fun onScreen(): List<AccessibilityNodeInfo> {
        // O Android pode devolver uma lista guardada de antes da troca de app. Assim, ela vem sempre nova.
        if (Build.VERSION.SDK_INT >= 33) clearCache() else serviceInfo?.let { serviceInfo = it }
        val apps = windows.filter { it.type == AccessibilityWindowInfo.TYPE_APPLICATION }.sortedByDescending { it.layer }
        val roots = apps.mapNotNull { it.root }
        // Só nos testes, e só quantidades: nunca o nome do app nem o que está escrito.
        if (Log.isLoggable("Papadito", Log.DEBUG)) Log.d("Papadito", "janelas ${windows.size}, apps ${apps.size}, lidos ${roots.size}")
        return roots.filter { it.packageName != null && it.packageName.toString() != packageName }
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) { event?.let { following?.changed(it) } }
    override fun onInterrupt() = Unit

    fun read() {
        asked = false
        clock.removeCallbacksAndMessages(null)
        clock.postDelayed({ attempt(15) }, 300)
    }

    /** Espera a cortina de notificações fechar e o app de baixo voltar a aparecer. */
    private fun attempt(left: Int) {
        val root = onScreen().firstOrNull()
        if (root == null) {
            if (left > 0) clock.postDelayed({ attempt(left - 1) }, 200) else show(emptyList())
            return
        }
        val lines = mutableListOf<String>()
        collect(root, lines, 0)
        show(lines)
    }

    private fun collect(node: AccessibilityNodeInfo, lines: MutableList<String>, depth: Int) {
        if (lines.size >= MAX_LINES || depth > 60 || !node.isVisibleToUser || node.isPassword) return
        val text = (node.text ?: node.contentDescription)?.toString()?.trim().orEmpty()
        if (text.isNotEmpty()) lines.add(text.take(MAX_LETTERS))
        for (i in 0 until node.childCount) node.getChild(i)?.let { collect(it, lines, depth + 1) }
    }

    private fun show(lines: List<String>) = startActivity(
        Intent(this, MainActivity::class.java).setAction(MainActivity.SCREEN)
            .putExtra(MainActivity.SCREEN, lines.toTypedArray()).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
    )

    companion object {
        private const val MAX_LINES = 150
        private const val MAX_LETTERS = 600

        @Volatile var running: Reader? = null
            private set
        @Volatile var asked = false
        @Volatile var wanted = false

        /** Se esta versão do app tem a leitura da tela. */
        fun included(context: Context): Boolean = runCatching { context.packageManager.getServiceInfo(ComponentName(context, Reader::class.java), 0) }.isSuccess

        /** Se a pessoa ligou a leitura nas configurações do Android. */
        fun allowed(context: Context): Boolean {
            val on = Settings.Secure.getString(context.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES).orEmpty()
            return on.split(':').any { ComponentName.unflattenFromString(it) == ComponentName(context, Reader::class.java) }
        }
    }
}

/** Porta de entrada invisível: fecha a cortina de notificações e pede a leitura. Se ela estiver desligada, pede para ligar. */
class ReadActivity : Activity() {
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        val reader = Reader.running
        when {
            reader != null -> reader.read()
            Reader.allowed(this) -> waitForReader()
            Screen.running != null -> startActivity(Look.intent(this))
            else -> startActivity(Allow.intent(this, true))
        }
        finish()
    }

    /** O Android ainda está religando a leitura; se ela não vier, abre com o texto copiado. */
    private fun waitForReader() {
        Reader.asked = true
        val app = applicationContext
        Handler(Looper.getMainLooper()).postDelayed({
            if (Reader.asked) {
                Reader.asked = false
                runCatching { paste(app) }
            }
        }, 2500)
    }

    private fun paste(context: Context) = context.startActivity(
        Intent(context, MainActivity::class.java).setAction(MainActivity.PASTE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
    )
}

/** Botão nas configurações rápidas. */
class ReadTile : TileService() {
    @Suppress("DEPRECATION")
    @SuppressLint("StartActivityAndCollapseDeprecated")
    override fun onClick() {
        if (Build.VERSION.SDK_INT >= 34) startActivityAndCollapse(Shortcut.readIntent(this))
        else startActivityAndCollapse(Intent(this, ReadActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }
}
