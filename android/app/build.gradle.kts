plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("com.google.gms.google-services")
}
android {
    namespace = "app.novamessage"
    compileSdk = 35
    buildFeatures { buildConfig = true }
    val novaUrl = (project.findProperty("NOVAMESSAGE_URL") as String?) ?: "https://your-novamessage-domain.example"
    defaultConfig {
        applicationId = "app.novamessage"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "0.1.0"
        buildConfigField("String", "NOVA_URL", "\\\"$novaUrl\\\"")
    }
}
dependencies {
    implementation(platform("com.google.firebase:firebase-bom:33.7.0"))
    implementation("com.google.firebase:firebase-messaging")
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
}
