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
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import coil.compose.SubcomposeAsyncImage
import coil.compose.SubcomposeAsyncImageContent
import coil.compose.AsyncImagePainter

val ReeloRed = Color(0xFFE50914)
val ReeloWhite = Color.White
val ReeloMuted = Color(0xFFB3B3B3)
val ReeloSurface = Color(0xFF202023)

@Composable
fun MediaArtwork(url: String, modifier: Modifier = Modifier) {
    val match = Regex("/(poster|background)/[^/]+/(tt[0-9]+)/").find(url)
    val resource = when (match?.let { "${it.groupValues[1]}_${it.groupValues[2]}" }) {
        "background_tt0080684" -> R.drawable.background_tt0080684
        "background_tt0107290" -> R.drawable.background_tt0107290
        "background_tt0133093" -> R.drawable.background_tt0133093
        "background_tt0167260" -> R.drawable.background_tt0167260
        "background_tt0241527" -> R.drawable.background_tt0241527
        "background_tt0245429" -> R.drawable.background_tt0245429
        "background_tt0381061" -> R.drawable.background_tt0381061
        "background_tt0418279" -> R.drawable.background_tt0418279
        "background_tt0468569" -> R.drawable.background_tt0468569
        "background_tt0816692" -> R.drawable.background_tt0816692
        "background_tt0903747" -> R.drawable.background_tt0903747
        "background_tt0910970" -> R.drawable.background_tt0910970
        "background_tt10366206" -> R.drawable.background_tt10366206
        "background_tt11198330" -> R.drawable.background_tt11198330
        "background_tt1160419" -> R.drawable.background_tt1160419
        "background_tt13443470" -> R.drawable.background_tt13443470
        "background_tt1475582" -> R.drawable.background_tt1475582
        "background_tt15239678" -> R.drawable.background_tt15239678
        "background_tt15398776" -> R.drawable.background_tt15398776
        "background_tt1596343" -> R.drawable.background_tt1596343
        "background_tt1877830" -> R.drawable.background_tt1877830
        "background_tt2103281" -> R.drawable.background_tt2103281
        "background_tt3315342" -> R.drawable.background_tt3315342
        "background_tt3322312" -> R.drawable.background_tt3322312
        "background_tt3731562" -> R.drawable.background_tt3731562
        "background_tt4154796" -> R.drawable.background_tt4154796
        "background_tt4574334" -> R.drawable.background_tt4574334
        "background_tt4912910" -> R.drawable.background_tt4912910
        "background_tt8111088" -> R.drawable.background_tt8111088
        "background_tt9140554" -> R.drawable.background_tt9140554
        "background_tt9362722" -> R.drawable.background_tt9362722
        "poster_tt0468569" -> R.drawable.poster_tt0468569
        "poster_tt0816692" -> R.drawable.poster_tt0816692
        "poster_tt0903747" -> R.drawable.poster_tt0903747
        "poster_tt11198330" -> R.drawable.poster_tt11198330
        "poster_tt1160419" -> R.drawable.poster_tt1160419
        "poster_tt13443470" -> R.drawable.poster_tt13443470
        "poster_tt1475582" -> R.drawable.poster_tt1475582
        "poster_tt15239678" -> R.drawable.poster_tt15239678
        "poster_tt15398776" -> R.drawable.poster_tt15398776
        "poster_tt1877830" -> R.drawable.poster_tt1877830
        "poster_tt3322312" -> R.drawable.poster_tt3322312
        "poster_tt4154796" -> R.drawable.poster_tt4154796
        "poster_tt4574334" -> R.drawable.poster_tt4574334
        "poster_tt8111088" -> R.drawable.poster_tt8111088
        "poster_tt9140554" -> R.drawable.poster_tt9140554
        "poster_tt9362722" -> R.drawable.poster_tt9362722
        else -> 0
    }
    if (resource != 0) Image(painterResource(resource), contentDescription = null, contentScale = ContentScale.Crop, modifier = modifier)
    else AsyncImage(model = url, contentDescription = null, contentScale = ContentScale.Crop, modifier = modifier)
}

@Composable
fun ReeloMark(size: Dp = 36.dp) {
    Image(painterResource(R.drawable.reelo_icon), contentDescription = "Reelo", modifier = Modifier.size(size).clip(RoundedCornerShape(6.dp)))
}

@Composable
fun ListIconButton(saved: Boolean, onClick: () -> Unit) {
    var focused by remember { mutableStateOf(false) }
    Box(Modifier.size(48.dp).clip(RoundedCornerShape(50)).background(if (focused) Color.White else Color(0xFF303033))
        .semantics { contentDescription = if (saved) "Remover da minha lista" else "Adicionar à minha lista" }
        .onFocusChanged { focused = it.isFocused }.clickable(onClick = onClick), contentAlignment = Alignment.Center) {
        Text(if (saved) "✓" else "+", color = if (focused) Color.Black else Color.White, fontSize = 26.sp, fontWeight = FontWeight.Medium)
    }
}

@Composable
fun TitleLogo(title: Title, modifier: Modifier = Modifier) {
    val fallback: @Composable () -> Unit = { Text(title.name, color = Color.White, fontSize = 42.sp, fontWeight = FontWeight.Black, lineHeight = 45.sp, maxLines = 2, overflow = TextOverflow.Ellipsis) }
    if (title.logo.isBlank()) fallback() else SubcomposeAsyncImage(model = title.logo, contentDescription = title.name, modifier = modifier.widthIn(max = 340.dp).heightIn(max = 90.dp), contentScale = ContentScale.Fit, alignment = Alignment.CenterStart) {
        when (painter.state) {
            is AsyncImagePainter.State.Success -> SubcomposeAsyncImageContent()
            else -> fallback()
        }
    }
}

@Composable
fun TvAction(
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    primary: Boolean = false,
    selected: Boolean = false,
    icon: (@Composable () -> Unit)? = null,
    focusRequester: FocusRequester? = null,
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
            .then(if (focusRequester != null) Modifier.focusRequester(focusRequester) else Modifier)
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
        MediaArtwork(url, Modifier.fillMaxSize())
        if (fade) Box(Modifier.fillMaxSize().background(Brush.horizontalGradient(listOf(Color.Black.copy(alpha = .94f), Color.Black.copy(alpha = .62f), Color.Transparent), startX = 0f)))
        if (fade) Box(Modifier.fillMaxSize().background(Brush.verticalGradient(0f to Color.Transparent, .55f to Color.Transparent, 1f to Color.Black)))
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
            MediaArtwork(if (wide) title.backdrop.ifBlank { title.poster } else title.poster.ifBlank { title.backdrop }, Modifier.fillMaxSize())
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
