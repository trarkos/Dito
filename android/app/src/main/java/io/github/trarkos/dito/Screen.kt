package io.github.trarkos.dito

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.PixelFormat
import android.graphics.Point
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.Icon
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionConfig
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.provider.Settings
import android.util.Log
import android.view.Display
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.WindowManager
import android.widget.Button
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.Toast
import kotlin.math.abs
import kotlin.math.hypot

/**
 * Papadito por cima dos outros apps. A pessoa autoriza a captura uma vez, ao ligar.
 * Entre um toque e outro, nenhuma imagem é recebida; quando ela toca em "Ler", vem uma só, que fica apenas na memória.
 */
class Screen : Service() {
    private val clock = Handler(Looper.getMainLooper())
    private var projection: MediaProjection? = null
    private var display: VirtualDisplay? = null
    private var bird: Bird? = null
    private var writer: Writer? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, id: Int): Int {
        @Suppress("DEPRECATION") val answer = intent?.getParcelableExtra<Intent>(ANSWER)
        if (intent?.action == OFF || (answer == null && projection == null)) { stopSelf(); return START_NOT_STICKY }
        if (answer == null || projection != null) return START_NOT_STICKY
        val ready = runCatching {
            startForeground(ID, note(), ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION)
            val allowed = getSystemService(MediaProjectionManager::class.java).getMediaProjection(Activity.RESULT_OK, answer)!!
            // O Android encerra a captura ao bloquear a tela, ou quando a pessoa a interrompe na barra de cima.
            allowed.registerCallback(object : MediaProjection.Callback() { override fun onStop() = stopSelf() }, clock)
            projection = allowed
            val size = size()
            display = allowed.createVirtualDisplay("Papadito", size.x, size.y, resources.displayMetrics.densityDpi, DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, null, null, clock)
        }.isSuccess
        if (!ready || display == null) {
            Toast.makeText(this, "Não consegui ligar a leitura da tela.", Toast.LENGTH_LONG).show()
            stopSelf()
            return START_NOT_STICKY
        }
        running = this
        Shortcut.refresh(this)
        showBird()
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        if (running === this) running = null
        writer?.stop()
        bird?.hide()
        display?.release()
        projection?.stop()
        clock.removeCallbacksAndMessages(null)
        Shortcut.refresh(this)
        super.onDestroy()
    }

    fun showBird() {
        if (bird == null && birdWanted(this) && Settings.canDrawOverlays(this)) bird = Bird(this).also { it.show() }
    }

    /** Tira a arara e o balão da frente enquanto a pessoa escolhe um texto. */
    fun birdVisible(on: Boolean) { writer?.visible(on && !MainActivity.front) ?: bird?.visible(on) }

    fun balloonVisible() { writer?.visible(!MainActivity.front) }

    /** Mostra o balão que dita e confere o que a pessoa escreve no chat. A arara dá lugar a ele. */
    fun write(): Boolean {
        writer?.stop()
        val now = Writer(this) { writer = null; bird?.visible(true) }
        if (!now.start()) {
            Toast.makeText(this, "Não consegui mostrar o balão. Permita que o Papadito apareça sobre outros apps.", Toast.LENGTH_LONG).show()
            return false
        }
        writer = now
        bird?.visible(false)
        return true
    }

    @Suppress("DEPRECATION")
    private fun size() = Point().also { getSystemService(DisplayManager::class.java).getDisplay(Display.DEFAULT_DISPLAY).getRealSize(it) }

    /** Uma única imagem da tela, ou null se o Android não entregar. */
    @SuppressLint("WrongConstant")
    fun take(done: (Bitmap?) -> Unit) {
        val screen = display ?: return done(null)
        val size = size()
        val images = ImageReader.newInstance(size.x, size.y, PixelFormat.RGBA_8888, 2)
        var finished = false
        fun finish(image: Bitmap?) {
            if (finished) return
            finished = true
            // Sem superfície, o Android para de mandar imagens.
            screen.surface = null
            images.setOnImageAvailableListener(null, null)
            images.close()
            done(image)
        }
        images.setOnImageAvailableListener({ from ->
            val bitmap = runCatching {
                from.acquireLatestImage()?.use { image ->
                    val plane = image.planes[0]
                    val wide = Bitmap.createBitmap(plane.rowStride / plane.pixelStride, image.height, Bitmap.Config.ARGB_8888)
                    wide.copyPixelsFromBuffer(plane.buffer)
                    if (wide.width == image.width) wide else Bitmap.createBitmap(wide, 0, 0, image.width, image.height).also { wide.recycle() }
                }
            }.getOrNull()
            if (bitmap != null) finish(bitmap)
        }, clock)
        screen.resize(size.x, size.y, resources.displayMetrics.densityDpi)
        screen.surface = images.surface
        clock.postDelayed({ finish(null) }, 2500)
    }

    private fun note(): Notification {
        val channel = NotificationChannel(CHANNEL, "Papadito por cima dos apps", NotificationManager.IMPORTANCE_LOW)
        channel.setShowBadge(false)
        getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
        val icon = Icon.createWithResource(this, R.drawable.glyph)
        val read = PendingIntent.getActivity(this, 11, Look.intent(this), PendingIntent.FLAG_IMMUTABLE)
        val write = PendingIntent.getActivity(this, 13, MainActivity.writeIntent(this), PendingIntent.FLAG_IMMUTABLE)
        val off = PendingIntent.getService(this, 12, Intent(this, Screen::class.java).setAction(OFF), PendingIntent.FLAG_IMMUTABLE)
        return Notification.Builder(this, CHANNEL)
            .setSmallIcon(icon)
            .setColor(getColor(R.color.blue))
            .setContentTitle("Papadito ligado")
            .setContentText("Toque para ler esta tela. Só leio quando você toca.")
            .setContentIntent(read)
            .setOngoing(true)
            .setShowWhen(false)
            .addAction(Notification.Action.Builder(icon, "Ler", read).build())
            .addAction(Notification.Action.Builder(icon, "Escrever", write).build())
            .addAction(Notification.Action.Builder(icon, "Desligar", off).build())
            .apply { if (Build.VERSION.SDK_INT >= 31) setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE) }
            .build()
    }

    companion object {
        const val OFF = "io.github.trarkos.dito.DESLIGAR"
        const val ANSWER = "io.github.trarkos.dito.RESPOSTA"
        private const val ID = 4
        private const val CHANNEL = "por-cima"

        @Volatile var running: Screen? = null
            private set

        private fun saved(context: Context) = context.getSharedPreferences("por-cima", Context.MODE_PRIVATE)
        fun birdWanted(context: Context) = saved(context).getBoolean("arara", true)
        fun wantBird(context: Context, on: Boolean) = saved(context).edit().putBoolean("arara", on).apply()
        fun stop(context: Context) { context.stopService(Intent(context, Screen::class.java)) }
    }
}

/** Pede o que o Android exige para ligar: sobrepor (só para a arara), notificação e captura. */
class Allow : Activity() {
    private var step = 0
    private var waitingSettings = false

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        step = state?.getInt("passo") ?: 0
        if (Screen.running != null && (!Screen.birdWanted(this) || Settings.canDrawOverlays(this))) { Screen.running?.showBird(); return finish() }
        if (state == null) next()
    }

    override fun onSaveInstanceState(state: Bundle) {
        super.onSaveInstanceState(state)
        state.putInt("passo", step)
    }

    private fun next() {
        // Já estava ligado e só faltava a permissão da arara.
        if (step > 0) Screen.running?.let { it.showBird(); return finish() }
        when (step++) {
            0 -> if (Screen.birdWanted(this) && !Settings.canDrawOverlays(this)) {
                Toast.makeText(this, "Permita que o Papadito apareça sobre outros apps e volte.", Toast.LENGTH_LONG).show()
                waitingSettings = true
                runCatching { startActivityForResult(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.fromParts("package", packageName, null)), 1) }
                    .onFailure { next() }
            } else next()
            1 -> if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
                requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 2) else next()
            2 -> {
                val manager = getSystemService(MediaProjectionManager::class.java)
                // A tela inteira: a pessoa troca de app, e a leitura precisa acompanhar.
                val ask = if (Build.VERSION.SDK_INT >= 34) manager.createScreenCaptureIntent(MediaProjectionConfig.createConfigForDefaultDisplay()) else manager.createScreenCaptureIntent()
                runCatching { startActivityForResult(ask, 3) }.onFailure { finish() }
            }
            else -> finish()
        }
    }

    override fun onRequestPermissionsResult(code: Int, names: Array<out String>, results: IntArray) {
        super.onRequestPermissionsResult(code, names, results)
        next()
    }

    @Deprecated("Classe simples, sem AndroidX")
    override fun onActivityResult(code: Int, result: Int, data: Intent?) {
        if (code == 1) return next()
        if (code == 3 && result == RESULT_OK && data != null) {
            startForegroundService(Intent(this, Screen::class.java).putExtra(Screen.ANSWER, data))
            if (intent.getBooleanExtra(THEN_READ, false)) startActivity(Look.intent(this))
            else {
                val bird = Screen.birdWanted(this) && Settings.canDrawOverlays(this)
                Toast.makeText(this, if (bird) "Pronto! Abra qualquer app e toque na arara." else "Pronto! Em qualquer app, puxe a cortina e toque em Ler.", Toast.LENGTH_LONG).show()
            }
        }
        finish()
    }

    companion object {
        private const val THEN_READ = "ler"
        fun intent(context: Context, thenRead: Boolean): Intent =
            Intent(context, Allow::class.java).putExtra(THEN_READ, thenRead).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }
}

/** A arara flutuante e o menu dela. */
@SuppressLint("ClickableViewAccessibility", "RtlHardcoded")
private class Bird(private val home: Screen) {
    private val windows = home.getSystemService(WindowManager::class.java)
    private val dp = home.resources.displayMetrics.density
    private val spot = window((62 * dp).toInt()).apply { gravity = Gravity.TOP or Gravity.LEFT }
    private var menu: View? = null
    private val view = FrameLayout(home).apply {
        background = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(home.getColor(R.color.icon)); setStroke((3 * dp).toInt(), 0xFFFFFFFF.toInt()) }
        elevation = 6 * dp
        clipToOutline = true
        contentDescription = "Papadito"
        isClickable = true
        isFocusable = true
        addView(ImageView(home).apply { setImageResource(R.drawable.bird); scaleX = 1.35f; scaleY = 1.35f; importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO })
        setOnClickListener { if (menu == null) open() else close() }
    }

    private fun window(size: Int) = WindowManager.LayoutParams(
        size, size, WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL, PixelFormat.TRANSLUCENT,
    )

    private fun edge() = home.resources.displayMetrics

    fun show() {
        val place = home.getSharedPreferences("por-cima", Context.MODE_PRIVATE)
        val left = place.getBoolean("esquerda", false)
        spot.x = if (left) (8 * dp).toInt() else edge().widthPixels - (70 * dp).toInt()
        spot.y = (edge().heightPixels * place.getFloat("altura", 0.38f)).toInt()
        view.setOnTouchListener(Drag())
        runCatching { windows.addView(view, spot) }
            .onFailure { Toast.makeText(home, "A arara não pôde aparecer. Use o botão Ler da notificação.", Toast.LENGTH_LONG).show() }
    }

    fun hide() {
        close()
        runCatching { windows.removeView(view) }
    }

    fun visible(on: Boolean) {
        close()
        view.visibility = if (on) View.VISIBLE else View.GONE
    }

    private fun close() {
        menu?.let { runCatching { windows.removeView(it) } }
        menu = null
    }

    private fun open() {
        val left = spot.x < edge().widthPixels / 2
        val box = LinearLayout(home).apply { orientation = LinearLayout.VERTICAL; gravity = if (left) Gravity.LEFT else Gravity.RIGHT }
        fun add(text: String, main: Boolean, act: () -> Unit) = box.addView(
            pill(home, text, main).apply { setOnClickListener { close(); act() } },
            LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { bottomMargin = (8 * dp).toInt() },
        )
        add("Ler esta tela", true) { launch(Look.intent(home)) { Look.opened } }
        add("Escrever", false) { launch(MainActivity.writeIntent(home)) { MainActivity.asked } }
        add("Desligar", false) { Screen.stop(home) }
        val place = window(WindowManager.LayoutParams.WRAP_CONTENT).apply {
            flags = flags or WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH
            gravity = Gravity.TOP or if (left) Gravity.LEFT else Gravity.RIGHT
            x = (78 * dp).toInt()
            y = (spot.y - 24 * dp).toInt().coerceAtLeast(0)
        }
        box.setOnTouchListener { _, event -> if (event.action == MotionEvent.ACTION_OUTSIDE) box.post { close() }; false }
        if (runCatching { windows.addView(box, place) }.isSuccess) menu = box
    }

    private fun launch(what: Intent, count: () -> Int) {
        val before = count()
        runCatching { home.startActivity(what) }
        // Alguns celulares só deixam abrir telas pela arara com uma permissão própria deles.
        view.postDelayed({
            if (count() == before) Toast.makeText(home, "Seu celular não deixou a arara abrir o Papadito. Use os botões da notificação ou veja \"A arara não abre?\" em Ajustes.", Toast.LENGTH_LONG).show()
        }, 2000)
    }

    /** Arrastar muda a arara de lugar; ela gruda no lado mais perto. */
    private inner class Drag : View.OnTouchListener {
        private val slop = ViewConfiguration.get(home).scaledTouchSlop
        private var downX = 0f
        private var downY = 0f
        private var startX = 0
        private var startY = 0
        private var moving = false

        override fun onTouch(on: View, event: MotionEvent): Boolean {
            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN -> { downX = event.rawX; downY = event.rawY; startX = spot.x; startY = spot.y; moving = false }
                MotionEvent.ACTION_MOVE -> {
                    val x = event.rawX - downX
                    val y = event.rawY - downY
                    if (!moving && hypot(abs(x), abs(y)) < slop) return true
                    if (!moving) close()
                    moving = true
                    spot.x = startX + x.toInt()
                    spot.y = (startY + y.toInt()).coerceIn(0, edge().heightPixels - view.height)
                    windows.updateViewLayout(view, spot)
                }
                MotionEvent.ACTION_UP -> if (!moving) on.performClick() else {
                    val left = spot.x + view.width / 2 < edge().widthPixels / 2
                    spot.x = if (left) (8 * dp).toInt() else edge().widthPixels - (70 * dp).toInt()
                    windows.updateViewLayout(view, spot)
                    home.getSharedPreferences("por-cima", Context.MODE_PRIVATE).edit()
                        .putBoolean("esquerda", left).putFloat("altura", spot.y / edge().heightPixels.toFloat()).apply()
                }
            }
            return true
        }
    }
}

/** Botão arredondado, igual aos das telas. */
fun pill(context: Context, text: String, main: Boolean) = Button(context).apply {
    val dp = resources.displayMetrics.density
    this.text = text
    isAllCaps = false
    textSize = 16f
    minHeight = (46 * dp).toInt()
    minimumHeight = minHeight
    setPadding((18 * dp).toInt(), 0, (18 * dp).toInt(), 0)
    stateListAnimator = null
    elevation = 4 * dp
    setTextColor(if (main) 0xFFFFFFFF.toInt() else 0xFF14204A.toInt())
    background = GradientDrawable().apply { cornerRadius = 24 * dp; setColor(if (main) 0xFF2F49D1.toInt() else 0xFFFFFFFF.toInt()) }
}
