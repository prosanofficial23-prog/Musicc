package com.auramusic.player

import android.Manifest
import android.content.ComponentName
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.FavoriteBorder
import androidx.compose.material.icons.filled.Image
import androidx.compose.material.icons.filled.LibraryMusic
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Repeat
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Shuffle
import androidx.compose.material.icons.filled.SkipNext
import androidx.compose.material.icons.filled.SkipPrevious
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Slider
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.Player
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import coil.compose.AsyncImage
import com.auramusic.player.data.AudioTrack
import com.auramusic.player.data.AuraThemeMode
import com.auramusic.player.data.FavouriteEntity
import com.auramusic.player.data.LocalMusicScanner
import com.auramusic.player.data.ThemeConfig
import com.auramusic.player.playback.AuraPlaybackService
import com.google.common.util.concurrent.MoreExecutors
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private enum class AuraTab(val label: String) {
    MUSIC("Music"),
    SEARCH("Search"),
    SETTINGS("Settings")
}

private fun formatDuration(ms: Long): String {
    val totalSec = (ms / 1000).coerceAtLeast(0)
    val min = totalSec / 60
    val sec = totalSec % 60
    return "%d:%02d".format(min, sec)
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val app = application as AuraApplication
        val scanner = LocalMusicScanner(this)
        val dao = app.database.dao()

        setContent {
            val themeConfig by app.themePreferences.themeFlow.collectAsState(initial = ThemeConfig())
            val favouritesList by dao.observeFavourites().collectAsState(initial = emptyList())
            val favouriteIds = remember(favouritesList) { favouritesList.map { it.mediaId }.toSet() }

            val isDark = when (themeConfig.mode) {
                AuraThemeMode.DARK, AuraThemeMode.GALLERY -> true
                AuraThemeMode.LIGHT -> false
                AuraThemeMode.SYSTEM -> isSystemInDarkTheme()
            }
            val accent = Color(themeConfig.accentHex)
            val colorScheme = if (isDark) {
                darkColorScheme(
                    primary = accent,
                    background = Color(0xFF050507),
                    surface = Color(0xFF0F1014),
                    surfaceVariant = Color(0xFF181A20)
                )
            } else {
                lightColorScheme(
                    primary = accent,
                    background = Color(0xFFF4F5F8),
                    surface = Color.White,
                    surfaceVariant = Color(0xFFEBEDF2)
                )
            }

            var activeTab by remember { mutableStateOf(AuraTab.MUSIC) }
            var tracks by remember { mutableStateOf<List<AudioTrack>>(emptyList()) }
            var hasPermission by remember { mutableStateOf(false) }
            var currentTrack by remember { mutableStateOf<AudioTrack?>(null) }
            var isPlaying by remember { mutableStateOf(false) }
            var shuffleOn by remember { mutableStateOf(false) }
            var repeatAll by remember { mutableStateOf(false) }
            var positionMs by remember { mutableLongStateOf(0L) }
            var durationMs by remember { mutableLongStateOf(0L) }
            var showFullPlayer by remember { mutableStateOf(false) }
            var searchQuery by remember { mutableStateOf("") }
            var controller by remember { mutableStateOf<MediaController?>(null) }
            val scope = rememberCoroutineScope()

            val permissionLauncher = rememberLauncherForActivityResult(
                ActivityResultContracts.RequestMultiplePermissions()
            ) { result ->
                val audioGranted = result.values.any { it }
                hasPermission = audioGranted
                if (audioGranted) {
                    scope.launch { tracks = scanner.scan() }
                }
            }

            val wallpaperPicker = rememberLauncherForActivityResult(
                ActivityResultContracts.PickVisualMedia()
            ) { uri: Uri? ->
                if (uri != null) {
                    runCatching {
                        contentResolver.takePersistableUriPermission(
                            uri,
                            Intent.FLAG_GRANT_READ_URI_PERMISSION
                        )
                    }
                    scope.launch {
                        app.themePreferences.updateWallpaper(uri.toString())
                        app.themePreferences.updateMode(AuraThemeMode.GALLERY)
                    }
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

                val token = SessionToken(
                    this@MainActivity,
                    ComponentName(this@MainActivity, AuraPlaybackService::class.java)
                )
                val future = MediaController.Builder(this@MainActivity, token).buildAsync()
                future.addListener({ controller = future.get() }, MoreExecutors.directExecutor())
            }

            DisposableEffect(controller, tracks) {
                val mc = controller ?: return@DisposableEffect onDispose {}
                val listener = object : Player.Listener {
                    override fun onIsPlayingChanged(playing: Boolean) {
                        isPlaying = playing
                    }

                    override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
                        val id = mediaItem?.mediaId
                        currentTrack = tracks.firstOrNull { it.id == id }
                        if (id != null) {
                            scope.launch { dao.recordPlay(id) }
                        }
                    }
                }
                mc.addListener(listener)
                onDispose { mc.removeListener(listener) }
            }

            LaunchedEffect(isPlaying, controller) {
                while (isPlaying && controller != null) {
                    positionMs = controller!!.currentPosition.coerceAtLeast(0L)
                    durationMs = controller!!.duration.coerceAtLeast(0L)
                    delay(400)
                }
            }

            fun playFromList(list: List<AudioTrack>, startIndex: Int) {
                val mc = controller ?: return
                val items = list.map { t ->
                    MediaItem.Builder()
                        .setMediaId(t.id)
                        .setUri(t.contentUri)
                        .setMediaMetadata(
                            MediaMetadata.Builder()
                                .setTitle(t.title)
                                .setArtist(t.artist)
                                .setAlbumTitle(t.album)
                                .setArtworkUri(t.artworkUri?.let(Uri::parse))
                                .build()
                        ).build()
                }
                mc.setMediaItems(items, startIndex, 0L)
                mc.shuffleModeEnabled = shuffleOn
                mc.repeatMode = if (repeatAll) Player.REPEAT_MODE_ALL else Player.REPEAT_MODE_OFF
                mc.prepare()
                mc.play()
                currentTrack = list[startIndex]
                scope.launch { dao.recordPlay(list[startIndex].id) }
            }

            MaterialTheme(colorScheme = colorScheme) {
                Box(modifier = Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
                    if (themeConfig.mode == AuraThemeMode.GALLERY && themeConfig.wallpaperUri != null) {
                        AsyncImage(
                            model = themeConfig.wallpaperUri,
                            contentDescription = null,
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.fillMaxSize()
                        )
                        Box(
                            modifier = Modifier
                                .fillMaxSize()
                                .background(Color.Black.copy(alpha = themeConfig.wallpaperOverlay))
                        )
                    }

                    Scaffold(
                        containerColor = Color.Transparent,
                        bottomBar = {
                            Column {
                                currentTrack?.let { tr ->
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .background(MaterialTheme.colorScheme.surface.copy(alpha = 0.94f))
                                            .clickable { showFullPlayer = true }
                                            .padding(horizontal = 14.dp, vertical = 10.dp),
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        AsyncImage(
                                            model = tr.artworkUri,
                                            contentDescription = tr.title,
                                            contentScale = ContentScale.Crop,
                                            modifier = Modifier
                                                .size(44.dp)
                                                .clip(RoundedCornerShape(10.dp))
                                                .background(MaterialTheme.colorScheme.surfaceVariant)
                                        )
                                        Spacer(modifier = Modifier.width(12.dp))
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(
                                                tr.title,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis,
                                                fontWeight = FontWeight.SemiBold,
                                                style = MaterialTheme.typography.bodyMedium
                                            )
                                            Text(
                                                tr.artist,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis,
                                                style = MaterialTheme.typography.bodySmall,
                                                color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.7f)
                                            )
                                        }
                                        IconButton(onClick = {
                                            controller?.let { if (it.isPlaying) it.pause() else it.play() }
                                        }) {
                                            Icon(
                                                if (isPlaying) Icons.Default.Pause else Icons.Default.PlayArrow,
                                                contentDescription = "Play or Pause"
                                            )
                                        }
                                        IconButton(onClick = { controller?.seekToNextMediaItem() }) {
                                            Icon(Icons.Default.SkipNext, contentDescription = "Next")
                                        }
                                    }
                                }

                                NavigationBar(
                                    containerColor = MaterialTheme.colorScheme.surface.copy(alpha = 0.96f)
                                ) {
                                    AuraTab.entries.forEach { tab ->
                                        val icon = when (tab) {
                                            AuraTab.MUSIC -> Icons.Default.LibraryMusic
                                            AuraTab.SEARCH -> Icons.Default.Search
                                            AuraTab.SETTINGS -> Icons.Default.Settings
                                        }
                                        NavigationBarItem(
                                            selected = activeTab == tab,
                                            onClick = { activeTab = tab },
                                            icon = { Icon(icon, contentDescription = tab.label) },
                                            label = { Text(tab.label) }
                                        )
                                    }
                                }
                            }
                        }
                    ) { padding ->
                        when (activeTab) {
                            AuraTab.MUSIC -> {
                                Column(
                                    modifier = Modifier
                                        .fillMaxSize()
                                        .padding(padding)
                                        .padding(horizontal = 16.dp, vertical = 14.dp)
                                ) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.SpaceBetween
                                    ) {
                                        Column {
                                            Text(
                                                "AURA MUSIC",
                                                style = MaterialTheme.typography.headlineSmall,
                                                fontWeight = FontWeight.Bold
                                            )
                                            Text(
                                                "${tracks.size} audio files on device",
                                                style = MaterialTheme.typography.bodySmall,
                                                color = MaterialTheme.colorScheme.onBackground.copy(alpha = 0.65f)
                                            )
                                        }
                                        IconButton(onClick = {
                                            scope.launch { tracks = scanner.scan() }
                                        }) {
                                            Icon(Icons.Default.Refresh, contentDescription = "Rescan storage")
                                        }
                                    }

                                    Spacer(modifier = Modifier.height(12.dp))

                                    if (tracks.isEmpty()) {
                                        Column(
                                            modifier = Modifier.fillMaxSize(),
                                            verticalArrangement = Arrangement.Center,
                                            horizontalAlignment = Alignment.CenterHorizontally
                                        ) {
                                            Text(
                                                if (hasPermission) "No audio files found on storage."
                                                else "Allow audio storage permission to scan music automatically.",
                                                style = MaterialTheme.typography.bodyMedium
                                            )
                                            Spacer(modifier = Modifier.height(12.dp))
                                            Button(onClick = {
                                                scope.launch { tracks = scanner.scan() }
                                            }) {
                                                Text("Scan Storage")
                                            }
                                        }
                                    } else {
                                        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                            itemsIndexed(tracks, key = { _, item -> item.id }) { idx, track ->
                                                val isCur = track.id == currentTrack?.id
                                                val isFav = favouriteIds.contains(track.id)
                                                TrackItemRow(
                                                    track = track,
                                                    isCurrent = isCur,
                                                    isFav = isFav,
                                                    accent = accent,
                                                    onClick = { playFromList(tracks, idx) },
                                                    onToggleFav = {
                                                        scope.launch {
                                                            if (isFav) dao.removeFavourite(track.id)
                                                            else dao.addFavourite(FavouriteEntity(track.id))
                                                        }
                                                    }
                                                )
                                            }
                                        }
                                    }
                                }
                            }

                            AuraTab.SEARCH -> {
                                val filtered = remember(searchQuery, tracks) {
                                    val q = searchQuery.trim().lowercase()
                                    if (q.isEmpty()) tracks
                                    else tracks.filter {
                                        it.title.lowercase().contains(q) ||
                                            it.artist.lowercase().contains(q) ||
                                            it.album.lowercase().contains(q)
                                    }
                                }
                                Column(
                                    modifier = Modifier
                                        .fillMaxSize()
                                        .padding(padding)
                                        .padding(16.dp)
                                ) {
                                    Text(
                                        "Search",
                                        style = MaterialTheme.typography.headlineSmall,
                                        fontWeight = FontWeight.Bold
                                    )
                                    Spacer(modifier = Modifier.height(10.dp))
                                    OutlinedTextField(
                                        value = searchQuery,
                                        onValueChange = { searchQuery = it },
                                        placeholder = { Text("Search songs, artists, albums") },
                                        singleLine = true,
                                        modifier = Modifier.fillMaxWidth()
                                    )
                                    Spacer(modifier = Modifier.height(12.dp))
                                    LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                        itemsIndexed(filtered, key = { _, t -> t.id }) { idx, track ->
                                            val isFav = favouriteIds.contains(track.id)
                                            TrackItemRow(
                                                track = track,
                                                isCurrent = track.id == currentTrack?.id,
                                                isFav = isFav,
                                                accent = accent,
                                                onClick = { playFromList(filtered, idx) },
                                                onToggleFav = {
                                                    scope.launch {
                                                        if (isFav) dao.removeFavourite(track.id)
                                                        else dao.addFavourite(FavouriteEntity(track.id))
                                                    }
                                                }
                                            )
                                        }
                                    }
                                }
                            }

                            AuraTab.SETTINGS -> {
                                Column(
                                    modifier = Modifier
                                        .fillMaxSize()
                                        .padding(padding)
                                        .padding(16.dp),
                                    verticalArrangement = Arrangement.spacedBy(12.dp)
                                ) {
                                    Text(
                                        "Settings",
                                        style = MaterialTheme.typography.headlineSmall,
                                        fontWeight = FontWeight.Bold
                                    )
                                    Text("Theme", fontWeight = FontWeight.SemiBold)
                                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                        listOf(
                                            AuraThemeMode.DARK to "Dark",
                                            AuraThemeMode.LIGHT to "Light",
                                            AuraThemeMode.SYSTEM to "System"
                                        ).forEach { (mode, label) ->
                                            Button(
                                                onClick = { scope.launch { app.themePreferences.updateMode(mode) } },
                                                colors = if (themeConfig.mode == mode) {
                                                    ButtonDefaults.buttonColors(containerColor = accent)
                                                } else {
                                                    ButtonDefaults.buttonColors(
                                                        containerColor = MaterialTheme.colorScheme.surfaceVariant,
                                                        contentColor = MaterialTheme.colorScheme.onSurface
                                                    )
                                                }
                                            ) {
                                                Text(label)
                                            }
                                        }
                                    }
                                    Button(
                                        onClick = {
                                            wallpaperPicker.launch(
                                                PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                                            )
                                        }
                                    ) {
                                        Icon(Icons.Default.Image, contentDescription = null)
                                        Spacer(modifier = Modifier.width(8.dp))
                                        Text("Pick Custom Gallery Wallpaper")
                                    }
                                    if (themeConfig.wallpaperUri != null) {
                                        TextButton(onClick = {
                                            scope.launch {
                                                app.themePreferences.updateWallpaper(null)
                                                app.themePreferences.updateMode(AuraThemeMode.DARK)
                                            }
                                        }) {
                                            Text("Remove Wallpaper")
                                        }
                                    }
                                    Spacer(modifier = Modifier.height(8.dp))
                                    Text(
                                        "AURA MUSIC v2.0.0 · com.auramusic.player",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onBackground.copy(alpha = 0.6f)
                                    )
                                }
                            }
                        }
                    }

                    // Full-screen Now Playing overlay
                    if (showFullPlayer && currentTrack != null) {
                        val tr = currentTrack!!
                        val isFav = favouriteIds.contains(tr.id)
                        Surface(
                            modifier = Modifier.fillMaxSize(),
                            color = MaterialTheme.colorScheme.background
                        ) {
                            Column(
                                modifier = Modifier.fillMaxSize().padding(24.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.SpaceBetween
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    TextButton(onClick = { showFullPlayer = false }) {
                                        Text("Close")
                                    }
                                    Text("Now Playing", fontWeight = FontWeight.SemiBold)
                                    IconButton(onClick = {
                                        scope.launch {
                                            if (isFav) dao.removeFavourite(tr.id)
                                            else dao.addFavourite(FavouriteEntity(tr.id))
                                        }
                                    }) {
                                        Icon(
                                            if (isFav) Icons.Default.Favorite else Icons.Default.FavoriteBorder,
                                            contentDescription = "Favourite",
                                            tint = if (isFav) accent else MaterialTheme.colorScheme.onBackground
                                        )
                                    }
                                }

                                AsyncImage(
                                    model = tr.artworkUri,
                                    contentDescription = tr.title,
                                    contentScale = ContentScale.Crop,
                                    modifier = Modifier
                                        .size(280.dp)
                                        .clip(RoundedCornerShape(24.dp))
                                        .background(MaterialTheme.colorScheme.surfaceVariant)
                                )

                                Column(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalAlignment = Alignment.CenterHorizontally
                                ) {
                                    Text(
                                        tr.title,
                                        style = MaterialTheme.typography.headlineSmall,
                                        fontWeight = FontWeight.Bold,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        "${tr.artist} · ${tr.album}",
                                        style = MaterialTheme.typography.bodyMedium,
                                        color = MaterialTheme.colorScheme.onBackground.copy(alpha = 0.7f),
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Spacer(modifier = Modifier.height(16.dp))
                                    val maxDur = durationMs.coerceAtLeast(1L).toFloat()
                                    Slider(
                                        value = positionMs.coerceIn(0L, durationMs.coerceAtLeast(1L)).toFloat(),
                                        onValueChange = { controller?.seekTo(it.toLong()) },
                                        valueRange = 0f..maxDur
                                    )
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween
                                    ) {
                                        Text(formatDuration(positionMs), style = MaterialTheme.typography.bodySmall)
                                        Text(formatDuration(durationMs), style = MaterialTheme.typography.bodySmall)
                                    }
                                    Spacer(modifier = Modifier.height(12.dp))
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceEvenly,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        IconButton(onClick = {
                                            shuffleOn = !shuffleOn
                                            controller?.shuffleModeEnabled = shuffleOn
                                        }) {
                                            Icon(
                                                Icons.Default.Shuffle,
                                                contentDescription = "Shuffle",
                                                tint = if (shuffleOn) accent else MaterialTheme.colorScheme.onBackground
                                            )
                                        }
                                        IconButton(onClick = { controller?.seekToPreviousMediaItem() }) {
                                            Icon(Icons.Default.SkipPrevious, contentDescription = "Previous", modifier = Modifier.size(34.dp))
                                        }
                                        Box(
                                            modifier = Modifier
                                                .size(64.dp)
                                                .clip(CircleShape)
                                                .background(accent)
                                                .clickable {
                                                    controller?.let { if (it.isPlaying) it.pause() else it.play() }
                                                },
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Icon(
                                                if (isPlaying) Icons.Default.Pause else Icons.Default.PlayArrow,
                                                contentDescription = "Play/Pause",
                                                tint = Color.Black,
                                                modifier = Modifier.size(34.dp)
                                            )
                                        }
                                        IconButton(onClick = { controller?.seekToNextMediaItem() }) {
                                            Icon(Icons.Default.SkipNext, contentDescription = "Next", modifier = Modifier.size(34.dp))
                                        }
                                        IconButton(onClick = {
                                            repeatAll = !repeatAll
                                            controller?.repeatMode = if (repeatAll) Player.REPEAT_MODE_ALL else Player.REPEAT_MODE_OFF
                                        }) {
                                            Icon(
                                                Icons.Default.Repeat,
                                                contentDescription = "Repeat",
                                                tint = if (repeatAll) accent else MaterialTheme.colorScheme.onBackground
                                            )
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

@Composable
private fun TrackItemRow(
    track: AudioTrack,
    isCurrent: Boolean,
    isFav: Boolean,
    accent: Color,
    onClick: () -> Unit,
    onToggleFav: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(
                if (isCurrent) accent.copy(alpha = 0.16f)
                else MaterialTheme.colorScheme.surface.copy(alpha = 0.88f)
            )
            .clickable(onClick = onClick)
            .padding(10.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        AsyncImage(
            model = track.artworkUri,
            contentDescription = track.title,
            contentScale = ContentScale.Crop,
            modifier = Modifier
                .size(48.dp)
                .clip(RoundedCornerShape(10.dp))
                .background(MaterialTheme.colorScheme.surfaceVariant)
        )
        Spacer(modifier = Modifier.width(12.dp))
        Column(modifier = Modifier.weight(1f)) {
            Text(
                track.title,
                fontWeight = FontWeight.SemiBold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                color = if (isCurrent) accent else MaterialTheme.colorScheme.onSurface
            )
            Text(
                "${track.artist} · ${formatDuration(track.durationMs)}",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.68f),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
        IconButton(onClick = onToggleFav) {
            Icon(
                if (isFav) Icons.Default.Favorite else Icons.Default.FavoriteBorder,
                contentDescription = "Favourite",
                tint = if (isFav) accent else MaterialTheme.colorScheme.onSurface.copy(alpha = 0.5f)
            )
        }
    }
}
