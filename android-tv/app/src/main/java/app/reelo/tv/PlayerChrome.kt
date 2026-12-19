package app.reelo.tv

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/** Controlos partilhados entre a reprodução Media3 e os testes de layout. */
@Composable
fun PlayerChrome(title: String, episodeLabel: String, position: Long, duration: Long, playing: Boolean, speed: Float,
    onToggle: () -> Unit, onSeek: (Long) -> Unit, onSources: () -> Unit, onSpeed: () -> Unit, onExit: () -> Unit) {
    val playFocus = remember { FocusRequester() }
    LaunchedEffect(Unit) { playFocus.requestFocus() }
    Box(Modifier.fillMaxSize()) {
        Box(Modifier.align(Alignment.BottomCenter).fillMaxWidth().height(300.dp).background(Brush.verticalGradient(0f to Color.Transparent, .35f to Color.Black.copy(alpha = .5f), 1f to Color.Black.copy(alpha = .96f))))
        Column(Modifier.align(Alignment.BottomStart).fillMaxWidth().padding(start = 48.dp, end = 48.dp, bottom = 30.dp)) {
            Text(title, color = Color.White, fontSize = 28.sp, fontWeight = FontWeight.Bold)
            Text(if (episodeLabel.isBlank()) "${if (playing) "A reproduzir" else "Em pausa"} · ${speed}×" else "$episodeLabel · ${speed}×", color = ReeloMuted, fontSize = 15.sp)
            Spacer(Modifier.height(18.dp))
            Box(Modifier.fillMaxWidth().height(5.dp).clip(RoundedCornerShape(3.dp)).background(Color(0xFF666666))) {
                if (duration > 0) Box(Modifier.fillMaxWidth((position.toFloat()/duration).coerceIn(0f,1f)).fillMaxHeight().background(ReeloRed))
            }
            Spacer(Modifier.height(9.dp))
            Row(Modifier.fillMaxWidth()) { Text(playerTime(position), color = Color.White, fontSize = 14.sp); Spacer(Modifier.weight(1f)); Text(if (duration > 0) "−${playerTime((duration-position).coerceAtLeast(0))}" else "Duração indisponível", color = ReeloMuted, fontSize = 14.sp) }
            Spacer(Modifier.height(18.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                TvAction("−10 s", { onSeek(-10_000) })
                TvAction(if (playing) "Pausar" else "Reproduzir", onToggle, primary = true, focusRequester = playFocus)
                TvAction("+10 s", { onSeek(10_000) })
                TvAction("${speed}×", onSpeed)
                TvAction("Fontes", onSources)
                TvAction("Sair", onExit)
            }
        }
    }
}

internal fun playerTime(ms: Long): String {
    val seconds = ms.coerceAtLeast(0)/1000
    return if (seconds >= 3600) "%d:%02d:%02d".format(seconds/3600,seconds/60%60,seconds%60) else "%02d:%02d".format(seconds/60,seconds%60)
}

@Composable
fun PlaybackSpeedPicker(speed: Float, onSelect: (Float) -> Unit, onBack: () -> Unit) {
    Column(Modifier.clip(RoundedCornerShape(16.dp)).background(ReeloSurface).padding(26.dp), verticalArrangement = Arrangement.spacedBy(18.dp)) {
        Text("Velocidade de reprodução", color = Color.White, fontSize = 24.sp, fontWeight = FontWeight.Bold)
        Row(horizontalArrangement = Arrangement.spacedBy(9.dp)) {
            listOf(.5f, .75f, 1f, 1.25f, 1.5f, 2f).forEach { value ->
                TvAction("${value}×", onClick = { onSelect(value) }, selected = value == speed)
            }
        }
        TvAction("Voltar", onClick = onBack)
    }
}
