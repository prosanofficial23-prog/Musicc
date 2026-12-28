package com.auramusic.player

import android.app.Application
import com.auramusic.player.data.AuraDatabase
import com.auramusic.player.data.ThemePreferences

class AuraApplication : Application() {
    val database: AuraDatabase by lazy { AuraDatabase.getInstance(this) }
    val themePreferences: ThemePreferences by lazy { ThemePreferences(this) }
}
