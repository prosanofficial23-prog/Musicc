package com.auramusic.player.data

import android.content.Context
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.floatPreferencesKey
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.dataStore by preferencesDataStore(name = "aura_settings")

enum class AuraThemeMode { DARK, LIGHT, SYSTEM, GALLERY }

data class ThemeConfig(
    val mode: AuraThemeMode = AuraThemeMode.DARK,
    val accentHex: Long = 0xFF10B981L,
    val wallpaperUri: String? = null,
    val wallpaperBlur: Float = 8f,
    val wallpaperOverlay: Float = 0.62f
)

class ThemePreferences(private val context: Context) {
    private object Keys {
        val THEME_MODE = stringPreferencesKey("theme_mode")
        val ACCENT_HEX = longPreferencesKey("accent_hex")
        val WALLPAPER_URI = stringPreferencesKey("wallpaper_uri")
        val WALLPAPER_BLUR = floatPreferencesKey("wallpaper_blur")
        val WALLPAPER_OVERLAY = floatPreferencesKey("wallpaper_overlay")
    }

    val themeFlow: Flow<ThemeConfig> = context.dataStore.data.map { prefs ->
        ThemeConfig(
            mode = prefs[Keys.THEME_MODE]
                ?.let { runCatching { AuraThemeMode.valueOf(it) }.getOrNull() }
                ?: AuraThemeMode.DARK,
            accentHex = prefs[Keys.ACCENT_HEX] ?: 0xFF10B981L,
            wallpaperUri = prefs[Keys.WALLPAPER_URI],
            wallpaperBlur = prefs[Keys.WALLPAPER_BLUR] ?: 8f,
            wallpaperOverlay = prefs[Keys.WALLPAPER_OVERLAY] ?: 0.62f
        )
    }

    suspend fun updateMode(mode: AuraThemeMode) {
        context.dataStore.edit { it[Keys.THEME_MODE] = mode.name }
    }

    suspend fun updateWallpaper(uri: String?) {
        context.dataStore.edit {
            if (uri == null) it.remove(Keys.WALLPAPER_URI) else it[Keys.WALLPAPER_URI] = uri
        }
    }

    suspend fun updateOverlay(overlay: Float) {
        context.dataStore.edit { it[Keys.WALLPAPER_OVERLAY] = overlay }
    }

    suspend fun updateAccent(hex: Long) {
        context.dataStore.edit { it[Keys.ACCENT_HEX] = hex }
    }
}
