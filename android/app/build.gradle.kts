plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "io.github.trarkos.dito"
    compileSdk = 36
    ndkVersion = "29.0.14206865"

    defaultConfig {
        // ".teste": esta fase usa uma chave de assinatura pública. A versão final terá outro nome e chave própria.
        applicationId = "io.github.trarkos.dito.teste"
        minSdk = 29
        targetSdk = 36
        versionCode = 1
        versionName = "0.1.0"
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
    }
    buildTypes { release { signingConfig = signingConfigs.getByName("teste") } }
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
