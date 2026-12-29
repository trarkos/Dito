package io.github.trarkos.dito

import android.app.DownloadManager
import android.content.Context
import android.net.Uri
import org.json.JSONObject
import java.io.File
import java.security.MessageDigest
import kotlin.concurrent.thread

/** Baixa o modelo aberto uma única vez e confere se o arquivo chegou íntegro. */
class Model(private val context: Context) {
    val file = File(context.getExternalFilesDir(null), "professor.gguf")
    private val part = File(context.getExternalFilesDir(null), "professor.part")
    private val downloads = context.getSystemService(DownloadManager::class.java)
    private val saved = context.getSharedPreferences("modelo", Context.MODE_PRIVATE)
    @Volatile private var checking = false
    @Volatile private var problem = ""

    fun ready() = file.length() == SIZE

    @Synchronized fun start() {
        if (ready() || checking || saved.contains(ID)) return
        problem = ""
        if ((context.getExternalFilesDir(null)?.usableSpace ?: 0) < SIZE * 11 / 10) {
            problem = "Faltou espaço. Libere cerca de 3 GB no celular e tente de novo."
            return
        }
        part.delete()
        val request = DownloadManager.Request(Uri.parse(URL))
            .setTitle("Papadito: baixando o professor")
            .setAllowedOverMetered(false)
            .setDestinationUri(Uri.fromFile(part))
        saved.edit().putLong(ID, downloads.enqueue(request)).apply()
    }

    @Synchronized fun stop() {
        if (saved.contains(ID)) downloads.remove(saved.getLong(ID, 0))
        saved.edit().remove(ID).apply()
    }

    @Synchronized fun status(): String {
        val state = JSONObject()
        if (ready()) return state.put("state", "ready").toString()
        if (checking) return state.put("state", "checking").toString()
        if (!saved.contains(ID)) return state.put("state", "missing").put("problem", problem).toString()
        downloads.query(DownloadManager.Query().setFilterById(saved.getLong(ID, 0)))?.use { row ->
            if (row.moveToFirst()) {
                val done = row.getLong(row.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR))
                return when (row.getInt(row.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS))) {
                    DownloadManager.STATUS_SUCCESSFUL -> { check(); state.put("state", "checking") }
                    DownloadManager.STATUS_FAILED -> { stop(); problem = BROKEN; state.put("state", "missing").put("problem", problem) }
                    DownloadManager.STATUS_PAUSED -> state.put("state", "waiting").put("percent", done * 100 / SIZE)
                    else -> state.put("state", "downloading").put("percent", done * 100 / SIZE)
                }.toString()
            }
        }
        saved.edit().remove(ID).apply()
        return state.put("state", "missing").put("problem", problem).toString()
    }

    private fun check() {
        checking = true
        thread {
            val good = runCatching {
                val digest = MessageDigest.getInstance("SHA-256")
                part.inputStream().use { input ->
                    val buffer = ByteArray(1 shl 20)
                    while (true) { val n = input.read(buffer); if (n < 0) break; digest.update(buffer, 0, n) }
                }
                digest.digest().joinToString("") { "%02x".format(it) } == SHA256 && part.renameTo(file)
            }.getOrDefault(false)
            synchronized(this) {
                // Apagar o registro do download também apagaria o arquivo, se ele ainda tivesse o nome antigo.
                stop()
                if (!good) { part.delete(); problem = BROKEN }
                checking = false
            }
        }
    }

    companion object {
        private const val ID = "download"
        private const val BROKEN = "O download não deu certo. Confira o Wi-Fi e tente de novo."
        private const val SIZE = 2583221408L
        const val SHA256 = "298fcb5fe7a77ccc79745ae24751560c5ac56874caff4bb39b1f2055bd72b8bb"
        private const val URL = "https://huggingface.co/unsloth/Qwen3.5-4B-GGUF/resolve/e87f176479d0855a907a41277aca2f8ee7a09523/Qwen3.5-4B-Q4_0.gguf"
    }
}
