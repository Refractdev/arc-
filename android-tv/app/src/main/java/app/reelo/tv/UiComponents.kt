package app.reelo.tv

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.Image
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.focusable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage

val ReeloRed = Color(0xFFE50914)
val ReeloWhite = Color.White
val ReeloMuted = Color(0xFFB3B3B3)
val ReeloSurface = Color(0xFF202023)

@Composable
fun ReeloMark(size: Dp = 36.dp) {
    Image(painterResource(R.drawable.reelo_icon), contentDescription = "Reelo", modifier = Modifier.size(size).clip(RoundedCornerShape(6.dp)))
}

@Composable
fun TvAction(
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    primary: Boolean = false,
    selected: Boolean = false,
    icon: (@Composable () -> Unit)? = null,
) {
    var focused by remember { mutableStateOf(false) }
    val scale by animateFloatAsState(if (focused) 1.045f else 1f, label = "buttonFocus")
    val bg = when {
        focused || primary -> Color.White
        selected -> Color(0xFF3A292C)
        else -> Color(0xFF303033)
    }
    val fg = if (focused || primary) Color.Black else Color.White
    Row(
        modifier
            .scale(scale)
            .clip(RoundedCornerShape(50))
            .background(bg)
            .then(if (focused) Modifier.border(2.dp, Color.White, RoundedCornerShape(50)) else Modifier)
            .onFocusChanged { focused = it.isFocused }
            .clickable(onClick = onClick)
            .height(48.dp)
            .padding(horizontal = 19.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(7.dp),
    ) {
        if (icon != null) icon()
        Text(label, color = fg, fontSize = 16.sp, fontWeight = FontWeight.Bold, maxLines = 1)
    }
}

@Composable
fun NavPill(label: String, active: Boolean, onClick: () -> Unit) {
    var focused by remember { mutableStateOf(false) }
    Box(
        Modifier
            .clip(RoundedCornerShape(50))
            .background(if (focused) Color.White else if (active) Color(0xFF303033) else Color.Transparent)
            .onFocusChanged { focused = it.isFocused }
            .clickable(onClick = onClick)
            .height(39.dp)
            .padding(horizontal = 13.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(label, color = if (focused) Color.Black else Color.White, fontSize = 15.sp, fontWeight = if (active || focused) FontWeight.Bold else FontWeight.Medium)
    }
}

@Composable
fun Backdrop(url: String, modifier: Modifier = Modifier, fade: Boolean = true) {
    Box(modifier.background(Color(0xFF17171B))) {
        AsyncImage(model = url, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
        if (fade) Box(Modifier.fillMaxSize().background(Brush.horizontalGradient(listOf(Color.Black.copy(alpha = .94f), Color.Black.copy(alpha = .62f), Color.Transparent), startX = 0f)))
        if (fade) Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color.Transparent, Color.Black.copy(alpha = .28f)), startY = 0f)))
    }
}

@Composable
fun PosterCard(title: Title, onClick: () -> Unit, wide: Boolean = false, progress: Float = 0f) {
    var focused by remember { mutableStateOf(false) }
    val scale by animateFloatAsState(if (focused) 1.075f else 1f, label = "posterFocus")
    val width = if (wide) 222.dp else 132.dp
    val height = if (wide) 126.dp else 192.dp
    Column(Modifier.width(width).scale(scale).onFocusChanged { focused = it.isFocused }.clickable(onClick = onClick)) {
        Box(
            Modifier.fillMaxWidth().height(height)
                .clip(RoundedCornerShape(8.dp))
                .background(ReeloSurface)
                .then(if (focused) Modifier.border(2.dp, Color.White, RoundedCornerShape(8.dp)) else Modifier)
        ) {
            AsyncImage(model = if (wide) title.backdrop.ifBlank { title.poster } else title.poster.ifBlank { title.backdrop }, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
            Box(Modifier.align(Alignment.BottomCenter).fillMaxWidth().height(56.dp).background(Brush.verticalGradient(listOf(Color.Transparent, Color.Black.copy(alpha = .85f)))))
            if (progress > 0f) {
                Box(Modifier.align(Alignment.BottomStart).fillMaxWidth().height(4.dp).background(Color.DarkGray))
                Box(Modifier.align(Alignment.BottomStart).fillMaxWidth(progress.coerceIn(0f, 1f)).height(4.dp).background(ReeloRed))
            }
        }
        Spacer(Modifier.height(7.dp))
        Text(title.name, color = Color.White, fontSize = 14.sp, fontWeight = if (focused) FontWeight.Bold else FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
fun SectionTitle(title: String, subtitle: String = "") {
    Row(verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        Text(title, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 23.sp)
        if (subtitle.isNotBlank()) Text(subtitle, color = ReeloMuted, fontSize = 13.sp, modifier = Modifier.padding(bottom = 3.dp))
    }
}

@Composable
fun EmptyMessage(title: String, detail: String, action: String, onAction: () -> Unit) {
    Column(Modifier.fillMaxWidth().padding(48.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(14.dp)) {
        ReeloMark(62.dp)
        Text(title, color = Color.White, fontSize = 26.sp, fontWeight = FontWeight.Bold)
        Text(detail, color = ReeloMuted, fontSize = 16.sp)
        TvAction(action, onAction, primary = true)
    }
}
