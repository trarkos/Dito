package io.github.trarkos.dito

import android.Manifest
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageInstaller
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.URL
import java.util.concurrent.Executors
import javax.net.ssl.HttpsURLConnection

/**
 * Procura uma versão nova no GitHub, só quando a pessoa toca no botão. Nenhum dado dela é enviado.
 * O arquivo só é aceito se for do mesmo app, com a mesma assinatura e mais novo. Quem confirma a instalação é a pessoa.
 */
class Update(private val app: Context) {
    private val work = Executors.newSingleThreadExecutor()
    private val file = File(app.cacheDir, "atualizacao.apk")
    private var link = ""

    init {
        work.execute { file.delete() } // sobra de uma atualização anterior
    }

    /** A versão simples não pede permissão para instalar: o navegador baixa, e a pessoa abre o arquivo. */
    private val installs = app.packageManager.getPackageInfo(app.packageName, PackageManager.GET_PERMISSIONS)
        .requestedPermissions.orEmpty().contains(Manifest.permission.REQUEST_INSTALL_PACKAGES)

    fun close() = work.shutdownNow()

    private fun installed(): PackageInfo = app.packageManager.getPackageInfo(app.packageName, PackageManager.GET_SIGNING_CERTIFICATES)

    fun status(): String = JSONObject(now.toString()).put("installed", installed().versionName).put("browser", !installs).toString()

    fun check() {
        if (busy()) return
        tell("checking")
        run("Não consegui consultar o GitHub. Confira a internet e tente mais tarde.") {
            val list = JSONArray(open(RELEASES).inputStream.use { it.readBytes().decodeToString() })
            val found = (0 until list.length()).map { list.getJSONObject(it) }
                .filter { VERSION.matches(it.getString("tag_name")) }
                .firstNotNullOfOrNull { release ->
                    val files = release.getJSONArray("assets")
                    (0 until files.length()).map { files.getJSONObject(it) }.find { it.getString("name") == "papadito.apk" }
                        ?.let { release.getString("tag_name").drop(1) to it.getString("browser_download_url") }
                }
            if (found == null || !newer(found.first, installed().versionName.orEmpty())) return@run tell("latest")
            link = found.second
            tell("found", found.first)
        }
    }

    fun install() {
        if (busy() || link.isEmpty()) return
        if (!installs) {
            app.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(link)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            return
        }
        // O Android pede uma vez a permissão para o Papadito instalar a própria atualização.
        if (!app.packageManager.canRequestPackageInstalls()) {
            app.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.fromParts("package", app.packageName, null)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            return
        }
        val version = now.optString("version")
        tell("downloading", version)
        run("A atualização não foi baixada. Tente de novo.") {
            val from = open(link)
            val total = from.contentLengthLong
            check(total in 1..MAX_BYTES)
            from.inputStream.use { input ->
                file.outputStream().use { output ->
                    val piece = ByteArray(64 * 1024)
                    var done = 0L
                    while (true) {
                        val size = input.read(piece)
                        if (size < 0) break
                        output.write(piece, 0, size)
                        done += size
                        check(done <= MAX_BYTES)
                        tell("downloading", version, (done * 100 / total).toInt())
                    }
                }
            }
            if (!genuine()) {
                file.delete()
                return@run tell("problem", problem = "O arquivo não tem a assinatura do Papadito instalado. Nada foi mudado.")
            }
            tell("installing", version)
            hand()
        }
    }

    /** Mesmo app, mesma assinatura e versão mais nova. */
    private fun genuine(): Boolean {
        val mine = installed()
        val other = app.packageManager.getPackageArchiveInfo(file.path, PackageManager.GET_SIGNING_CERTIFICATES) ?: return false
        val own = mine.signingInfo?.apkContentsSigners.orEmpty().map { it.toCharsString() }
        val signed = other.signingInfo?.apkContentsSigners.orEmpty().map { it.toCharsString() }
        return other.packageName == mine.packageName && other.longVersionCode > mine.longVersionCode && own.isNotEmpty() && own == signed
    }

    /** Entrega o arquivo ao instalador do Android, que mostra a confirmação. */
    private fun hand() {
        val installer = app.packageManager.packageInstaller
        val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL)
        params.setAppPackageName(app.packageName)
        params.setSize(file.length())
        installer.openSession(installer.createSession(params)).use { session ->
            session.openWrite("papadito", 0, file.length()).use { output ->
                file.inputStream().use { it.copyTo(output) }
                session.fsync(output)
            }
            // O instalador escreve a resposta neste aviso, por isso ele precisa poder ser alterado.
            val flags = PendingIntent.FLAG_UPDATE_CURRENT or if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0
            session.commit(PendingIntent.getBroadcast(app, 4, Intent(app, UpdateAnswer::class.java), flags).intentSender)
        }
        file.delete()
    }

    private fun run(problem: String, action: () -> Unit) = work.execute {
        try { action() } catch (_: Exception) { file.delete(); tell("problem", problem = problem) }
    }

    private fun open(address: String) = (URL(address).openConnection() as HttpsURLConnection).apply {
        connectTimeout = 15_000
        readTimeout = 30_000
        setRequestProperty("User-Agent", "app")
        check(responseCode == 200)
    }

    companion object {
        private const val RELEASES = "https://api.github.com/repos/trarkos/Papadito/releases?per_page=20"
        private const val MAX_BYTES = 200L * 1024 * 1024
        private val VERSION = Regex("""v\d+\.\d+\.\d+""")

        @Volatile private var now = JSONObject().put("state", "idle")

        private fun busy() = now.optString("state") in setOf("checking", "downloading")

        fun tell(state: String, version: String = "", percent: Int = 0, problem: String = "") {
            now = JSONObject().put("state", state).put("version", version).put("percent", percent).put("problem", problem)
        }

        /** "0.10.0" é mais nova que "0.9.2". */
        private fun newer(one: String, other: String): Boolean {
            val (a, b) = listOf(one, other).map { text -> text.split('.').map { it.toIntOrNull() ?: 0 } }
            for (i in 0 until maxOf(a.size, b.size)) {
                val difference = (a.getOrNull(i) ?: 0) - (b.getOrNull(i) ?: 0)
                if (difference != 0) return difference > 0
            }
            return false
        }
    }
}

/** Resposta do instalador do Android. */
class UpdateAnswer : BroadcastReceiver() {
    @Suppress("DEPRECATION")
    override fun onReceive(context: Context, intent: Intent) {
        when (intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)) {
            PackageInstaller.STATUS_PENDING_USER_ACTION -> {
                val confirm = intent.getParcelableExtra<Intent>(Intent.EXTRA_INTENT) ?: return
                context.startActivity(confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            }
            PackageInstaller.STATUS_SUCCESS -> Update.tell("latest")
            PackageInstaller.STATUS_FAILURE_ABORTED -> Update.tell("idle")
            else -> Update.tell("problem", problem = "O Android não conseguiu instalar. Tente de novo.")
        }
    }
}
