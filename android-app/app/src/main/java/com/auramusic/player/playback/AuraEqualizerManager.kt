package com.auramusic.player.playback

import android.media.audiofx.BassBoost
import android.media.audiofx.Equalizer
import android.media.audiofx.Virtualizer

class AuraEqualizerManager(audioSessionId: Int) {
    private val equalizer: Equalizer? = runCatching { Equalizer(0, audioSessionId) }.getOrNull()
    private val bassBoost: BassBoost? = runCatching { BassBoost(0, audioSessionId) }.getOrNull()
    private val virtualizer: Virtualizer? = runCatching { Virtualizer(0, audioSessionId) }.getOrNull()

    val isSupported: Boolean get() = equalizer != null

    fun setEnabled(enabled: Boolean) {
        runCatching { equalizer?.enabled = enabled }
        runCatching { bassBoost?.enabled = enabled }
        runCatching { virtualizer?.enabled = enabled }
    }

    fun setBassStrength(strength: Short) {
        runCatching { bassBoost?.setStrength(strength.coerceIn(0, 1000)) }
    }

    fun setVirtualizerStrength(strength: Short) {
        runCatching { virtualizer?.setStrength(strength.coerceIn(0, 1000)) }
    }

    fun release() {
        runCatching { equalizer?.release() }
        runCatching { bassBoost?.release() }
        runCatching { virtualizer?.release() }
    }
}
