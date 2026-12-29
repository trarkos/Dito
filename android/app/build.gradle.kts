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
        versionCode = 7
        versionName = "0.6.1"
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
    sourceSets["main"].assets.srcDirs("src/main/assets", "../../web")
    // As versões do cálculo para cada processador são abertas como arquivos.
    packaging { jniLibs { useLegacyPackaging = true } }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlin { jvmToolchain(17) }
}
