package io.github.trarkos.dito

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.graphics.drawable.Icon

/** Notificação fixa: deixa o Papadito a um toque, sem nada rodando por trás. */
object Shortcut {
    private const val ID = 1
    private const val CHANNEL = "atalho"

    private fun saved(context: Context) = context.getSharedPreferences("atalho", Context.MODE_PRIVATE)
    private fun manager(context: Context) = context.getSystemService(NotificationManager::class.java)

    fun on(context: Context) = saved(context).getBoolean("ligado", false) && manager(context).areNotificationsEnabled()

    fun set(context: Context, on: Boolean) {
        saved(context).edit().putBoolean("ligado", on).apply()
        if (on) refresh(context) else manager(context).cancel(ID)
    }

    fun refresh(context: Context) {
        // Ligado por cima dos apps, o Papadito já tem a própria notificação.
        if (Screen.running != null) return manager(context).cancel(ID)
        if (!on(context)) return
        val channel = NotificationChannel(CHANNEL, "Atalho do Papadito", NotificationManager.IMPORTANCE_LOW)
        channel.setShowBadge(false)
        manager(context).createNotificationChannel(channel)
        val reads = Reader.allowed(context)
        val icon = Icon.createWithResource(context, R.drawable.glyph)
        val note = Notification.Builder(context, CHANNEL)
            .setSmallIcon(icon)
            .setColor(context.getColor(R.color.blue))
            .setContentTitle(if (reads) "Toque para ler esta tela" else "Copie um texto em inglês e toque aqui")
            .setContentText(if (reads) "O Papadito só lê quando você toca." else "O Papadito explica na hora.")
            .setContentIntent(if (reads) readIntent(context) else pasteIntent(context))
            .setOngoing(true)
            .setShowWhen(false)
        if (reads) {
            note.addAction(Notification.Action.Builder(icon, "Ler a tela", readIntent(context)).build())
            note.addAction(Notification.Action.Builder(icon, "Usar o que copiei", pasteIntent(context)).build())
        }
        val off = PendingIntent.getBroadcast(context, 3, Intent(context, ShortcutOff::class.java), PendingIntent.FLAG_IMMUTABLE)
        note.addAction(Notification.Action.Builder(icon, "Desligar", off).build())
        manager(context).notify(ID, note.build())
    }

    private fun pasteIntent(context: Context): PendingIntent = PendingIntent.getActivity(
        context, 2, Intent(context, MainActivity::class.java).setAction(MainActivity.PASTE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE,
    )

    fun readIntent(context: Context): PendingIntent = PendingIntent.getActivity(
        context, 1, Intent(context, ReadActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE,
    )
}

class ShortcutOff : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) = Shortcut.set(context, false)
}
