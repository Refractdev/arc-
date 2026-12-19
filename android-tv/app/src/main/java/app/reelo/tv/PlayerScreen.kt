package app.reelo.tv

import android.view.ViewGroup
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.focusable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.viewinterop.AndroidView
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.PlayerView
import kotlinx.coroutines.delay

@Composable
fun PlayerScreen(title: Title, episode: Episode?, source: Source?, initialProgress: Long, onProgress: (Long) -> Unit, onBack: () -> Unit, sources: List<Source>, onSource: (Source) -> Unit) {
    val context = LocalContext.current
    val player = remember { ExoPlayer.Builder(context).build() }
    var controls by remember { mutableStateOf(true) }
    var sourcePanel by remember { mutableStateOf(false) }
    var playbackError by remember { mutableStateOf<String?>(null) }
    var isPlaying by remember { mutableStateOf(false) }
    var position by remember { mutableLongStateOf(0L) }
    var duration by remember { mutableLongStateOf(0L) }
    var speed by remember { mutableFloatStateOf(1f) }
    var speedPanel by remember { mutableStateOf(false) }
    var loadedSource by remember { mutableStateOf(false) }
    var prepareStartedAt by remember { mutableLongStateOf(0L) }
    var interaction by remember { mutableIntStateOf(0) }
    val videoFocus = remember { FocusRequester() }
    LaunchedEffect(controls) { if (!controls) videoFocus.requestFocus() }

    DisposableEffect(player) {
        val listener = object : Player.Listener {
            override fun onRenderedFirstFrame() {
                if (prepareStartedAt > 0) {
                    android.util.Log.d("ReeloPlayback", "prepareToFirstFrameMs=${android.os.SystemClock.elapsedRealtime() - prepareStartedAt}")
                    prepareStartedAt = 0
                }
            }
            override fun onIsPlayingChanged(playing: Boolean) { isPlaying = playing }
            override fun onPlayerError(error: PlaybackException) { playbackError = error.message ?: "Esta fonte não pode ser reproduzida."; controls = true }
        }
        player.addListener(listener)
        onDispose {
            if (player.currentPosition > 0) onProgress(player.currentPosition)
            player.removeListener(listener); player.release()
        }
    }
    LaunchedEffect(source?.url) {
        if (source != null) {
            playbackError = null
            prepareStartedAt = android.os.SystemClock.elapsedRealtime()
            val resumePosition = if (loadedSource) player.currentPosition.coerceAtLeast(0) else initialProgress
            player.setMediaItem(MediaItem.fromUri(source.url))
            player.prepare()
            if (resumePosition > 0) player.seekTo(resumePosition)
            player.playWhenReady = true
            loadedSource = true
        }
    }
    LaunchedEffect(player) {
        while (true) {
            position = player.currentPosition.coerceAtLeast(0)
            duration = player.duration.coerceAtLeast(0)
            if (position > 0) onProgress(position)
            delay(5000)
        }
    }
    LaunchedEffect(controls, sourcePanel, speedPanel, isPlaying, interaction) {
        if (controls && !sourcePanel && !speedPanel && isPlaying) { delay(5500); controls = false }
    }
    BackHandler {
        when {
            speedPanel -> speedPanel = false
            sourcePanel -> sourcePanel = false
            playbackError != null || source == null -> onBack()
            controls -> controls = false
            else -> onBack()
        }
    }

    Box(Modifier.fillMaxSize().background(Color.Black).onPreviewKeyEvent { event ->
        if (event.type == KeyEventType.KeyDown) interaction++
        if (event.type == KeyEventType.KeyDown && event.key == Key.MediaPlayPause) {
            if (player.isPlaying) player.pause() else player.play()
            controls = true
            true
        } else if (!controls && event.type == KeyEventType.KeyDown && event.key in listOf(Key.DirectionCenter, Key.Enter, Key.DirectionUp, Key.DirectionDown, Key.DirectionLeft, Key.DirectionRight)) {
            controls = true
            true
        } else false
    }) {
        AndroidView(factory = { PlayerView(it).apply { this.player = player; useController = false; layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT) } }, modifier = Modifier.fillMaxSize())
        if (!controls) Box(Modifier.fillMaxSize().focusRequester(videoFocus).focusable())
        if (playbackError != null || source == null) {
            Column(Modifier.align(Alignment.Center), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
                ReeloMark(58.dp)
                Text(if (source == null) "Sem fonte selecionada" else "Não foi possível reproduzir", color = Color.White, fontSize = 25.sp, fontWeight = FontWeight.Bold)
                Text(playbackError ?: "Escolhe uma fonte para começar.", color = ReeloMuted, fontSize = 16.sp)
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) { TvAction("Tentar outra fonte", onClick = { sourcePanel = true }, primary = true); TvAction("Voltar ao título", onClick = onBack) }
            }
        }
        if (controls && playbackError == null && source != null) {
            PlayerChrome(title.name, episode?.let { "T${it.season}:E${it.number}" }.orEmpty(), position, duration, isPlaying, speed,
                onToggle = { if (player.isPlaying) player.pause() else player.play() },
                onSeek = { delta -> player.seekTo((player.currentPosition + delta).coerceIn(0, if (duration > 0) duration else Long.MAX_VALUE)) },
                onSources = { sourcePanel = true }, onSpeed = { speedPanel = true }, onExit = onBack)
        }
        if (speedPanel) {
            androidx.compose.ui.window.Dialog(onDismissRequest = { speedPanel = false }, properties = androidx.compose.ui.window.DialogProperties(usePlatformDefaultWidth = false)) {
                PlaybackSpeedPicker(speed, onSelect = { value -> speed = value; player.setPlaybackSpeed(value); speedPanel = false }, onBack = { speedPanel = false })
            }
        }

        if (sourcePanel) {
            androidx.compose.ui.window.Dialog(onDismissRequest = { sourcePanel = false }, properties = androidx.compose.ui.window.DialogProperties(usePlatformDefaultWidth = false)) {
            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.CenterEnd) {
            Column(Modifier.padding(end = 48.dp, top = 27.dp, bottom = 27.dp).width(402.dp).fillMaxHeight().clip(RoundedCornerShape(13.dp)).background(Color(0xFF1A1A1D)).padding(20.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) { Text("Fontes", color = Color.White, fontSize = 25.sp, fontWeight = FontWeight.Bold); Spacer(Modifier.weight(1f)); TvAction("Fechar", onClick = { sourcePanel = false }) }
                Spacer(Modifier.height(6.dp))
                Text("A reprodução continua na Reelo.", color = ReeloMuted, fontSize = 14.sp)
                Spacer(Modifier.height(15.dp))
                if (sources.isEmpty()) Text("Não há outras fontes disponíveis.", color = ReeloMuted, fontSize = 16.sp)
                else LazyColumn(verticalArrangement = Arrangement.spacedBy(7.dp)) {
                    items(sources) { candidate ->
                        TvAction("${candidate.quality} · ${candidate.name.take(30)}${if (candidate.url == source?.url) " ✓" else ""}", onClick = { onSource(candidate); sourcePanel = false }, modifier = Modifier.fillMaxWidth(), selected = candidate.url == source?.url)
                    }
                }
            }
            }
            }
        }
    }
}

private fun timeLabel(ms: Long): String {
    val seconds = (ms.coerceAtLeast(0) / 1000).toInt()
    return "%02d:%02d".format(seconds / 60, seconds % 60)
}
