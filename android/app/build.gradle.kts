import java.net.URI
import java.security.MessageDigest

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// A chave oficial só existe nos segredos do GitHub. Sem ela, sai uma versão de teste, com outro nome interno.
val officialKey: String? = System.getenv("PAPADITO_ARQUIVO")

android {
    namespace = "io.github.trarkos.dito"
    compileSdk = 36
    ndkVersion = "29.0.14206865"

    defaultConfig {
        applicationId = if (officialKey != null) "io.github.trarkos.papadito" else "io.github.trarkos.dito.teste"
        minSdk = 29
        targetSdk = 36
        versionCode = 10
        versionName = "0.8.0"
        ndk { abiFilters += (findProperty("abi") as String? ?: "arm64-v8a") }
        externalNativeBuild { cmake { arguments += listOf("-DCMAKE_BUILD_TYPE=Release", "-DANDROID_STL=c++_shared") } }
    }
    signingConfigs {
        create("teste") {
            storeFile = file("teste.p12")
            storeType = "pkcs12"
            storePassword = "dito-teste"
            keyAlias = "teste"
            keyPassword = "dito-teste"
        }
        if (officialKey != null) create("oficial") {
            storeFile = file(officialKey)
            storeType = "pkcs12"
            storePassword = System.getenv("PAPADITO_SENHA")
            keyAlias = "papadito"
            keyPassword = System.getenv("PAPADITO_SENHA")
        }
    }
    // simples: é a que as pessoas baixam. completo: também lê a tela e acompanha a digitação, com a Acessibilidade.
    flavorDimensions += "alcance"
    productFlavors {
        create("simples") { dimension = "alcance" }
        create("completo") { dimension = "alcance" }
    }
    buildTypes { release { signingConfig = signingConfigs.getByName(if (officialKey != null) "oficial" else "teste") } }
    externalNativeBuild { cmake { path = file("src/main/cpp/CMakeLists.txt"); version = "3.31.5" } }
    // As telas são as mesmas da página.
    sourceSets["main"].assets.srcDirs("src/main/assets", "../../web", layout.buildDirectory.dir("modelo-de-leitura"))
    // As versões do cálculo para cada processador são abertas como arquivos.
    packaging { jniLibs { useLegacyPackaging = true } }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlin { jvmToolchain(17) }
}

// Não passar da 1.28 sem conferir: a 1.29 envia dados de uso para a Microsoft. A montagem no GitHub reprova se isso voltar.
dependencies { implementation("com.microsoft.onnxruntime:onnxruntime-android:1.28.0") }

// O modelo que lê imagens (PP-OCRv6, Apache 2.0) é o mesmo do app de Windows. Vem do npm e é conferido antes de entrar no app.
val leitor by tasks.registering {
    val address = "https://registry.npmjs.org/@arcships/light-ocr-model-ppocrv6-small/-/light-ocr-model-ppocrv6-small-0.3.4.tgz"
    val wanted = mapOf(
        "package/bundle/det/inference.onnx" to ("achar.onnx" to "d73e0058b7a8086bbd57f3d10b8bcd4ff95363f67e06e2762b5e814fe9c9410e"),
        "package/bundle/rec/inference.onnx" to ("ler.onnx" to "5435fd747c9e0efe15a96d0b378d5bd157e9492ed8fd80edf08f30d02fa24634"),
        "package/bundle/rec/dictionary.json" to ("letras.json" to "6e93cc028ff774c8bef0801ad08391f8284f7ef897013a9aeb9cbd515db3276d"),
    )
    val folder = layout.buildDirectory.dir("modelo-de-leitura/leitor")
    val packed = layout.buildDirectory.file("modelo-de-leitura.tgz")
    outputs.dir(folder)
    doLast {
        val file = packed.get().asFile.apply { parentFile.mkdirs() }
        URI(address).toURL().openStream().use { from -> file.outputStream().use { from.copyTo(it) } }
        val target = folder.get().asFile.apply { mkdirs() }
        for ((inside, goal) in wanted) {
            val (name, hash) = goal
            val out = target.resolve(name)
            // O tar existe no Linux, no macOS e no Windows 10 ou mais novo.
            val tar = ProcessBuilder("tar", "-xzOf", file.path, inside).redirectOutput(out).redirectError(ProcessBuilder.Redirect.INHERIT).start()
            check(tar.waitFor() == 0) { "Não consegui abrir $inside" }
            val found = MessageDigest.getInstance("SHA-256").digest(out.readBytes()).joinToString("") { "%02x".format(it) }
            check(found == hash) { "$name não confere: $found" }
        }
        file.delete()
    }
}
tasks.named("preBuild") { dependsOn(leitor) }
