import JSZip from 'jszip';

export async function downloadAndroidStudioProject(): Promise<void> {
  const zip = new JSZip();
  const root = zip.folder('AuraMusicAndroid')!;

  root.file(
    'settings.gradle.kts',
    `pluginManagement {
    repositories {
        google {
            content {
                includeGroupByRegex("com\\\\.android.*")
                includeGroupByRegex("com\\\\.google.*")
                includeGroupByRegex("androidx.*")
            }
        }
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "AuraMusic"
include(":app")
`,
  );

  root.file(
    'build.gradle.kts',
    `plugins {
    id("com.android.application") version "8.7.2" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
    id("org.jetbrains.kotlin.plugin.compose") version "2.0.21" apply false
    id("com.google.devtools.ksp") version "2.0.21-1.0.27" apply false
}
`,
  );

  root.file(
    'gradle.properties',
    `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`,
  );

  const app = root.folder('app')!;
  app.file(
    'build.gradle.kts',
    `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
    id("com.google.devtools.ksp")
}

android {
    namespace = "com.auramusic.player"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.auramusic.player"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "2.0.0"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
    buildFeatures {
        compose = true
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2024.10.01")
    implementation(composeBom)
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.7")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.navigation:navigation-compose:2.8.4")

    // Media3 ExoPlayer & MediaSession
    implementation("androidx.media3:media3-exoplayer:1.4.1")
    implementation("androidx.media3:media3-session:1.4.1")
    implementation("androidx.media3:media3-ui:1.4.1")

    // Room Database
    implementation("androidx.room:room-runtime:2.6.1")
    implementation("androidx.room:room-ktx:2.6.1")
    ksp("androidx.room:room-compiler:2.6.1")

    // DataStore Preferences
    implementation("androidx.datastore:datastore-preferences:1.1.1")

    // Coil Image Loading
    implementation("io.coil-kt:coil-compose:2.7.0")

    // Coroutines
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
}
`,
  );

  app.file('proguard-rules.pro', '# Add project specific ProGuard rules here.\n');

  const main = app.folder('src/main')!;
  main.file(
    'AndroidManifest.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <!-- Local audio scanning -->
    <uses-permission android:name="android.permission.READ_MEDIA_AUDIO" />
    <uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />
    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE"
        android:maxSdkVersion="32" />

    <!-- Background playback & notifications -->
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-permission android:name="android.permission.WAKE_LOCK" />

    <application
        android:name=".AuraApplication"
        android:allowBackup="true"
        android:label="AURA MUSIC"
        android:supportsRtl="true"
        android:theme="@style/Theme.AuraMusic">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:launchMode="singleTop"
            android:theme="@style/Theme.AuraMusic">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

        <service
            android:name=".playback.AuraPlaybackService"
            android:exported="true"
            android:foregroundServiceType="mediaPlayback">
            <intent-filter>
                <action android:name="androidx.media3.session.MediaSessionService" />
            </intent-filter>
        </service>
    </application>
</manifest>
`,
  );

  main.file(
    'res/values/themes.xml',
    `<resources>
    <style name="Theme.AuraMusic" parent="android:Theme.Material.NoActionBar">
        <item name="android:statusBarColor">#050507</item>
        <item name="android:navigationBarColor">#050507</item>
    </style>
</resources>
`,
  );

  const pkg = main.folder('java/com/auramusic/player')!;

  pkg.file(
    'AuraApplication.kt',
    `package com.auramusic.player

import android.app.Application
import com.auramusic.player.data.AuraDatabase
import com.auramusic.player.data.ThemePreferences

class AuraApplication : Application() {
    val database by lazy { AuraDatabase.getInstance(this) }
    val themePreferences by lazy { ThemePreferences(this) }
}
`,
  );

  pkg.file(
    'data/Entities.kt',
    `package com.auramusic.player.data

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "favourites")
data class FavouriteEntity(
    @PrimaryKey val mediaId: String,
    val addedAt: Long = System.currentTimeMillis()
)

@Entity(tableName = "playlists")
data class PlaylistEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val name: String,
    val createdAt: Long = System.currentTimeMillis(),
    val updatedAt: Long = System.currentTimeMillis()
)

@Entity(tableName = "playlist_tracks", primaryKeys = ["playlistId", "mediaId"])
data class PlaylistTrackCrossRef(
    val playlistId: Long,
    val mediaId: String,
    val position: Int
)

@Entity(tableName = "play_history")
data class PlayHistoryEntity(
    @PrimaryKey val mediaId: String,
    val playCount: Int = 1,
    val lastPlayedAt: Long = System.currentTimeMillis()
)
`,
  );

  pkg.file(
    'data/AuraDatabase.kt',
    `package com.auramusic.player.data

import android.content.Context
import androidx.room.*
import kotlinx.coroutines.flow.Flow

@Dao
interface AuraDao {
    @Query("SELECT * FROM favourites ORDER BY addedAt DESC")
    fun observeFavourites(): Flow<List<FavouriteEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun addFavourite(item: FavouriteEntity)

    @Query("DELETE FROM favourites WHERE mediaId = :mediaId")
    suspend fun removeFavourite(mediaId: String)

    @Query("SELECT * FROM playlists ORDER BY updatedAt DESC")
    fun observePlaylists(): Flow<List<PlaylistEntity>>

    @Insert
    suspend fun insertPlaylist(playlist: PlaylistEntity): Long

    @Query("UPDATE playlists SET name = :name, updatedAt = :updatedAt WHERE id = :id")
    suspend fun renamePlaylist(id: Long, name: String, updatedAt: Long = System.currentTimeMillis())

    @Query("DELETE FROM playlists WHERE id = :id")
    suspend fun deletePlaylist(id: Long)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun addTrackToPlaylist(ref: PlaylistTrackCrossRef)

    @Query("DELETE FROM playlist_tracks WHERE playlistId = :playlistId AND mediaId = :mediaId")
    suspend fun removeTrackFromPlaylist(playlistId: Long, mediaId: String)

    @Query("SELECT * FROM play_history ORDER BY lastPlayedAt DESC LIMIT 50")
    fun observeRecent(): Flow<List<PlayHistoryEntity>>

    @Query("SELECT * FROM play_history ORDER BY playCount DESC LIMIT 50")
    fun observeMostPlayed(): Flow<List<PlayHistoryEntity>>

    @Query("INSERT OR REPLACE INTO play_history(mediaId, playCount, lastPlayedAt) VALUES (:mediaId, COALESCE((SELECT playCount FROM play_history WHERE mediaId = :mediaId), 0) + 1, :now)")
    suspend fun recordPlay(mediaId: String, now: Long = System.currentTimeMillis())
}

@Database(
    entities = [
        FavouriteEntity::class,
        PlaylistEntity::class,
        PlaylistTrackCrossRef::class,
        PlayHistoryEntity::class
    ],
    version = 1,
    exportSchema = false
)
abstract class AuraDatabase : RoomDatabase() {
    abstract fun dao(): AuraDao

    companion object {
        @Volatile private var INSTANCE: AuraDatabase? = null

        fun getInstance(context: Context): AuraDatabase =
            INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(
                    context.applicationContext,
                    AuraDatabase::class.java,
                    "aura_music.db"
                ).fallbackToDestructiveMigration().build().also { INSTANCE = it }
            }
    }
}
`,
  );

  pkg.file(
    'data/ThemePreferences.kt',
    `package com.auramusic.player.data

import android.content.Context
import androidx.datastore.preferences.core.*
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.dataStore by preferencesDataStore(name = "aura_settings")

enum class AuraThemeMode { DARK, LIGHT, SYSTEM, GALLERY }

data class ThemeConfig(
    val mode: AuraThemeMode = AuraThemeMode.DARK,
    val accentHex: Long = 0xFF10B981,
    val wallpaperUri: String? = null,
    val wallpaperBlur: Float = 8f,
    val wallpaperOverlay: Float = 0.62f,
    val surfaceOpacity: Float = 0.85f
)

class ThemePreferences(private val context: Context) {
    private object Keys {
        val THEME_MODE = stringPreferencesKey("theme_mode")
        val ACCENT_HEX = longPreferencesKey("accent_hex")
        val WALLPAPER_URI = stringPreferencesKey("wallpaper_uri")
        val WALLPAPER_BLUR = floatPreferencesKey("wallpaper_blur")
        val WALLPAPER_OVERLAY = floatPreferencesKey("wallpaper_overlay")
        val SURFACE_OPACITY = floatPreferencesKey("surface_opacity")
    }

    val themeFlow: Flow<ThemeConfig> = context.dataStore.data.map { prefs ->
        ThemeConfig(
            mode = prefs[Keys.THEME_MODE]?.let { runCatching { AuraThemeMode.valueOf(it) }.getOrNull() } ?: AuraThemeMode.DARK,
            accentHex = prefs[Keys.ACCENT_HEX] ?: 0xFF10B981,
            wallpaperUri = prefs[Keys.WALLPAPER_URI],
            wallpaperBlur = prefs[Keys.WALLPAPER_BLUR] ?: 8f,
            wallpaperOverlay = prefs[Keys.WALLPAPER_OVERLAY] ?: 0.62f,
            surfaceOpacity = prefs[Keys.SURFACE_OPACITY] ?: 0.85f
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

    suspend fun updateVisuals(blur: Float, overlay: Float, opacity: Float) {
        context.dataStore.edit {
            it[Keys.WALLPAPER_BLUR] = blur
            it[Keys.WALLPAPER_OVERLAY] = overlay
            it[Keys.SURFACE_OPACITY] = opacity
        }
    }

    suspend fun updateAccent(hex: Long) {
        context.dataStore.edit { it[Keys.ACCENT_HEX] = hex }
    }
}
`,
  );

  pkg.file(
    'data/LocalMusicScanner.kt',
    `package com.auramusic.player.data

import android.content.ContentUris
import android.content.Context
import android.provider.MediaStore
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

data class AudioTrack(
    val id: String,
    val title: String,
    val artist: String,
    val album: String,
    val durationMs: Long,
    val contentUri: String,
    val artworkUri: String?,
    val fileName: String,
    val fileSize: Long,
    val dateAdded: Long
)

class LocalMusicScanner(private val context: Context) {
    suspend fun scan(): List<AudioTrack> = withContext(Dispatchers.IO) {
        val tracks = mutableListOf<AudioTrack>()
        val collection = MediaStore.Audio.Media.EXTERNAL_CONTENT_URI
        val projection = arrayOf(
            MediaStore.Audio.Media._ID,
            MediaStore.Audio.Media.TITLE,
            MediaStore.Audio.Media.ARTIST,
            MediaStore.Audio.Media.ALBUM,
            MediaStore.Audio.Media.ALBUM_ID,
            MediaStore.Audio.Media.DURATION,
            MediaStore.Audio.Media.DISPLAY_NAME,
            MediaStore.Audio.Media.SIZE,
            MediaStore.Audio.Media.DATE_ADDED
        )
        val selection = "\${MediaStore.Audio.Media.IS_MUSIC} != 0"
        val sortOrder = "\${MediaStore.Audio.Media.DATE_ADDED} DESC"

        context.contentResolver.query(collection, projection, selection, null, sortOrder)?.use { cursor ->
            val idCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media._ID)
            val titleCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.TITLE)
            val artistCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ARTIST)
            val albumCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM)
            val albumIdCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM_ID)
            val durCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DURATION)
            val nameCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DISPLAY_NAME)
            val sizeCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.SIZE)
            val dateCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DATE_ADDED)

            while (cursor.moveToNext()) {
                val id = cursor.getLong(idCol)
                val albumId = cursor.getLong(albumIdCol)
                val contentUri = ContentUris.withAppendedId(collection, id)
                val artworkUri = ContentUris.withAppendedId(
                    android.net.Uri.parse("content://media/external/audio/albumart"),
                    albumId
                )
                tracks.add(
                    AudioTrack(
                        id = id.toString(),
                        title = cursor.getString(titleCol) ?: "Unknown Title",
                        artist = cursor.getString(artistCol) ?: "Unknown Artist",
                        album = cursor.getString(albumCol) ?: "Unknown Album",
                        durationMs = cursor.getLong(durCol),
                        contentUri = contentUri.toString(),
                        artworkUri = artworkUri.toString(),
                        fileName = cursor.getString(nameCol) ?: "",
                        fileSize = cursor.getLong(sizeCol),
                        dateAdded = cursor.getLong(dateCol)
                    )
                )
            }
        }
        tracks
    }
}
`,
  );

  pkg.file(
    'playback/AuraPlaybackService.kt',
    `package com.auramusic.player.playback

import android.app.PendingIntent
import android.content.Intent
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService
import com.auramusic.player.MainActivity

class AuraPlaybackService : MediaSessionService() {
    private var mediaSession: MediaSession? = null

    override fun onCreate() {
        super.onCreate()
        val audioAttributes = AudioAttributes.Builder()
            .setUsage(C.USAGE_MEDIA)
            .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
            .build()

        val player = ExoPlayer.Builder(this)
            .setAudioAttributes(audioAttributes, true)
            .setHandleAudioBecomingNoisy(true)
            .build()

        val launchIntent = Intent(this, MainActivity::class.java)
        val pendingIntent = PendingIntent.getActivity(
            this, 0, launchIntent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )

        mediaSession = MediaSession.Builder(this, player)
            .setSessionActivity(pendingIntent)
            .build()
    }

    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaSession? = mediaSession

    override fun onDestroy() {
        mediaSession?.run {
            player.release()
            release()
            mediaSession = null
        }
        super.onDestroy()
    }
}
`,
  );

  pkg.file(
    'playback/AuraEqualizerManager.kt',
    `package com.auramusic.player.playback

import android.media.audiofx.BassBoost
import android.media.audiofx.Equalizer
import android.media.audiofx.Virtualizer

class AuraEqualizerManager(audioSessionId: Int) {
    private val equalizer: Equalizer? = runCatching { Equalizer(0, audioSessionId) }.getOrNull()
    private val bassBoost: BassBoost? = runCatching { BassBoost(0, audioSessionId) }.getOrNull()
    private val virtualizer: Virtualizer? = runCatching { Virtualizer(0, audioSessionId) }.getOrNull()

    val isSupported: Boolean get() = equalizer != null
    val bandCount: Short get() = equalizer?.numberOfBands ?: 0

    fun setEnabled(enabled: Boolean) {
        equalizer?.enabled = enabled
        bassBoost?.enabled = enabled
        virtualizer?.enabled = enabled
    }

    fun setBandLevel(band: Short, levelMb: Short) {
        equalizer?.setBandLevel(band, levelMb)
    }

    fun setBassStrength(strength: Short) {
        bassBoost?.setStrength(strength.coerceIn(0, 1000))
    }

    fun setVirtualizerStrength(strength: Short) {
        virtualizer?.setStrength(strength.coerceIn(0, 1000))
    }

    fun release() {
        runCatching { equalizer?.release() }
        runCatching { bassBoost?.release() }
        runCatching { virtualizer?.release() }
    }
}
`,
  );

    // Offline-only: direct automatic MediaStore scanning, no download manager needed.

  pkg.file(
    'MainActivity.kt',
    `package com.auramusic.player

import android.Manifest
import android.content.ComponentName
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.auramusic.player.data.*
import com.auramusic.player.playback.AuraPlaybackService
import com.google.common.util.concurrent.MoreExecutors
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val app = application as AuraApplication
        val scanner = LocalMusicScanner(this)

        setContent {
            val themeConfig by app.themePreferences.themeFlow.collectAsState(initial = ThemeConfig())
            val isDark = when (themeConfig.mode) {
                AuraThemeMode.DARK, AuraThemeMode.GALLERY -> true
                AuraThemeMode.LIGHT -> false
                AuraThemeMode.SYSTEM -> isSystemInDarkTheme()
            }
            val colorScheme = if (isDark) {
                darkColorScheme(
                    primary = Color(themeConfig.accentHex),
                    background = Color(0xFF050507),
                    surface = Color(0xFF0F1014)
                )
            } else {
                lightColorScheme(
                    primary = Color(themeConfig.accentHex),
                    background = Color(0xFFF4F5F8),
                    surface = Color.White
                )
            }

            var tracks by remember { mutableStateOf<List<AudioTrack>>(emptyList()) }
            var currentTrack by remember { mutableStateOf<AudioTrack?>(null) }
            var isPlaying by remember { mutableStateOf(false) }
            var controller by remember { mutableStateOf<MediaController?>(null) }
            val scope = rememberCoroutineScope()

            val permissionLauncher = rememberLauncherForActivityResult(
                ActivityResultContracts.RequestMultiplePermissions()
            ) { result ->
                if (result.values.any { it }) {
                    scope.launch { tracks = scanner.scan() }
                }
            }

            LaunchedEffect(Unit) {
                val perms = buildList {
                    if (Build.VERSION.SDK_INT >= 33) {
                        add(Manifest.permission.READ_MEDIA_AUDIO)
                        add(Manifest.permission.POST_NOTIFICATIONS)
                    } else {
                        add(Manifest.permission.READ_EXTERNAL_STORAGE)
                    }
                }.toTypedArray()
                permissionLauncher.launch(perms)

                val token = SessionToken(this@MainActivity, ComponentName(this@MainActivity, AuraPlaybackService::class.java))
                val future = MediaController.Builder(this@MainActivity, token).buildAsync()
                future.addListener({ controller = future.get() }, MoreExecutors.directExecutor())
            }

            MaterialTheme(colorScheme = colorScheme) {
                Surface(modifier = Modifier.fillMaxSize()) {
                    Scaffold(
                        bottomBar = {
                            Column {
                                currentTrack?.let { tr ->
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .background(MaterialTheme.colorScheme.surface)
                                            .padding(horizontal = 16.dp, vertical = 10.dp),
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(tr.title, maxLines = 1, overflow = TextOverflow.Ellipsis, fontWeight = FontWeight.SemiBold)
                                            Text(tr.artist, maxLines = 1, style = MaterialTheme.typography.bodySmall)
                                        }
                                        IconButton(onClick = {
                                            controller?.let {
                                                if (it.isPlaying) { it.pause(); isPlaying = false }
                                                else { it.play(); isPlaying = true }
                                            }
                                        }) {
                                            Icon(if (isPlaying) Icons.Default.Pause else Icons.Default.PlayArrow, contentDescription = "Play/Pause")
                                        }
                                    }
                                }
                            }
                        }
                    ) { padding ->
                        Column(modifier = Modifier.fillMaxSize().padding(padding).padding(16.dp)) {
                            Text("AURA MUSIC", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
                            Spacer(modifier = Modifier.height(12.dp))
                            if (tracks.isEmpty()) {
                                Text("No local audio files found yet. Grant audio permission and tap Rescan.")
                            } else {
                                LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                    items(tracks, key = { it.id }) { track ->
                                        Row(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .clip(RoundedCornerShape(12.dp))
                                                .background(MaterialTheme.colorScheme.surface)
                                                .clickable {
                                                    currentTrack = track
                                                    val item = MediaItem.Builder()
                                                        .setUri(track.contentUri)
                                                        .setMediaId(track.id)
                                                        .setMediaMetadata(
                                                            MediaMetadata.Builder()
                                                                .setTitle(track.title)
                                                                .setArtist(track.artist)
                                                                .setAlbumTitle(track.album)
                                                                .build()
                                                        ).build()
                                                    controller?.apply {
                                                        setMediaItem(item)
                                                        prepare()
                                                        play()
                                                        isPlaying = true
                                                    }
                                                }
                                                .padding(14.dp),
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Column(modifier = Modifier.weight(1f)) {
                                                Text(track.title, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                                Text("\${track.artist} · \${track.album}", style = MaterialTheme.typography.bodySmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
`,
  );

  root.file(
    '.github/workflows/build-apk.yml',
    `name: Build & Release Android APK

on:
  push:
    branches: [ main, master ]
  workflow_dispatch:

permissions:
  contents: write

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '17'

      - name: Configure Android SDK (API 35)
        run: |
          SDK_DIR="\${ANDROID_HOME:-\${ANDROID_SDK_ROOT:-/usr/local/lib/android/sdk}}"
          echo "ANDROID_HOME=\$SDK_DIR" >> "\$GITHUB_ENV"
          echo "ANDROID_SDK_ROOT=\$SDK_DIR" >> "\$GITHUB_ENV"
          echo "sdk.dir=\$SDK_DIR" > local.properties
          SDKMANAGER="\$(command -v sdkmanager || find "\$SDK_DIR/cmdline-tools" -name sdkmanager -type f 2>/dev/null | sort | tail -n 1 || true)"
          if [ -n "\$SDKMANAGER" ]; then
            yes | "\$SDKMANAGER" --sdk_root="\$SDK_DIR" --licenses > /dev/null || true
            "\$SDKMANAGER" --sdk_root="\$SDK_DIR" "platform-tools" "platforms;android-35" "build-tools;35.0.0"
          fi

      - name: Set up Gradle
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: '8.9'

      - name: Build Debug APK
        run: gradle assembleDebug --no-daemon

      - name: Copy APK with versioned name
        run: cp app/build/outputs/apk/debug/app-debug.apk AuraMusic-v2.0.0-debug.apk

      - name: Upload APK artifact
        uses: actions/upload-artifact@v4
        with:
          name: AuraMusic-debug-apk
          path: AuraMusic-v2.0.0-debug.apk

      - name: Publish GitHub Release
        uses: softprops/action-gh-release@v2
        with:
          tag_name: v2.0.0
          name: AURA MUSIC v2.0.0
          body: Automated debug APK build for com.auramusic.player (offline MediaStore auto-scanner).
          files: AuraMusic-v2.0.0-debug.apk
`,
  );

  root.file(
    'README.md',
    `# AURA MUSIC — Android Studio Project (com.auramusic.player)

Offline Kotlin + Jetpack Compose + Material 3 + Media3 ExoPlayer + Room + DataStore music player that automatically scans local device storage via MediaStore.

## Requirements
- Android Studio Ladybug (2024.2+) or newer
- JDK 17
- Minimum SDK: Android 8.0 (API 26)
- Target SDK: Android 15 (API 35)

## Build Locally
1. Open the \`AuraMusicAndroid/\` folder in Android Studio.
2. Allow Gradle sync to download AndroidX Media3, Room, DataStore, Compose, and Coil dependencies.
3. Build a debug APK:
   \`\`\`bash
   gradle assembleDebug
   \`\`\`
   Output: \`app/build/outputs/apk/debug/app-debug.apk\`

## Automated GitHub Releases Build
Push these files to the root of a GitHub repository. The included \`.github/workflows/build-apk.yml\` workflow automatically builds \`AuraMusic-v2.0.0-debug.apk\` on GitHub Actions and publishes it to **Releases**.

## Permissions Used
- \`READ_MEDIA_AUDIO\` / \`READ_EXTERNAL_STORAGE\` (maxSdkVersion 32): scan local device music via MediaStore.
- \`READ_MEDIA_IMAGES\`: custom gallery wallpaper picker fallback.
- \`FOREGROUND_SERVICE\` + \`FOREGROUND_SERVICE_MEDIA_PLAYBACK\`: keep audio playing in the background with MediaSession notification & lock-screen controls.
- \`POST_NOTIFICATIONS\`: Android 13+ playback notification permission.

No internet permission, downloads manager, Spotify integrations, telemetry SDKs, or cloud uploads are included.
`,
  );

  const blob = await zip.generateAsync({type: 'blob'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'AuraMusic-AndroidStudio-Project.zip';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
