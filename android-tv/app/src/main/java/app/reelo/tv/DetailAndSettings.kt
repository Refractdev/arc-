package app.reelo.tv

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import androidx.compose.ui.platform.LocalContext
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.rememberLazyListState

@Composable
fun DetailPage(
    title: Title,
    saved: Boolean,
    sources: List<Source>,
    loadingSources: Boolean,
    onBack: () -> Unit,
    onSave: () -> Unit,
    onEpisode: (Episode) -> Unit,
    onPlay: (Source) -> Unit,
    onRelated: (Title) -> Unit,
    related: List<Title>,
    listState: LazyListState = rememberLazyListState(),
) {
    val context = LocalContext.current
    var showSources by remember(title.id) { mutableStateOf(false) }
    var expanded by remember(title.id) { mutableStateOf(false) }
    var season by remember(title.id) { mutableIntStateOf(1) }
    val seasons = title.videos.map { it.season }.distinct().sorted()
    LazyColumn(Modifier.fillMaxSize().background(Color.Black), state = listState, contentPadding = PaddingValues(bottom = 48.dp)) {
        item {
            Box(Modifier.fillMaxWidth().height(310.dp)) {
                Backdrop(title.backdrop, Modifier.fillMaxSize())
                Column(Modifier.align(Alignment.TopStart).padding(start = 48.dp, top = 32.dp)) {
                    TvAction("Voltar", onClick = onBack)
                }
                Column(Modifier.align(Alignment.BottomStart).width(575.dp).padding(start = 48.dp, bottom = 17.dp)) {
                    Text(title.name, color = Color.White, fontSize = 42.sp, fontWeight = FontWeight.Black, lineHeight = 45.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    Spacer(Modifier.height(8.dp))
                    Text(title.metaLine, color = ReeloMuted, fontSize = 17.sp, maxLines = 2)
                }
            }
        }
        item {
            Column(Modifier.padding(horizontal = 48.dp)) {
                if (title.description.isNotBlank()) {
                    Text(title.description, color = Color.White.copy(alpha = .88f), fontSize = 18.sp, lineHeight = 25.sp, maxLines = if (expanded) 10 else 3, overflow = TextOverflow.Ellipsis, modifier = Modifier.width(680.dp))
                    if (title.description.length > 170) { Spacer(Modifier.height(5.dp)); TvAction(if (expanded) "Menos" else "Ler mais", onClick = { expanded = !expanded }) }
                }
                if (title.cast.isNotEmpty()) {
                    Spacer(Modifier.height(10.dp))
                    Text("Com ${title.cast.take(3).joinToString()}", color = ReeloMuted, fontSize = 16.sp, maxLines = 2)
                }
                Spacer(Modifier.height(16.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    TvAction("Reproduzir", onClick = { sources.firstOrNull()?.let(onPlay) ?: run { showSources = true } }, primary = true, icon = { Icon(Icons.Default.PlayArrow, null, tint = Color.Black, modifier = Modifier.size(21.dp)) })
                    TvAction(if (saved) "Na minha lista ✓" else "A minha lista +", onClick = onSave)
                    TvAction("Fontes ${if (sources.isNotEmpty()) "(${sources.size})" else ""}", onClick = { showSources = !showSources })
                }
                Spacer(Modifier.height(24.dp))
                if (title.trailerId.matches(Regex("[A-Za-z0-9_-]{11}"))) {
                    TvAction("Ver trailer · YouTube", onClick = {
                        val intent = android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse("https://www.youtube.com/watch?v=${title.trailerId}"))
                        try { context.startActivity(intent) } catch (_: android.content.ActivityNotFoundException) {
                            android.widget.Toast.makeText(context, "Instala uma aplicação que permita abrir o YouTube.", android.widget.Toast.LENGTH_LONG).show()
                        }
                    })
                    Spacer(Modifier.height(20.dp))
                }
                if (showSources) {
                    SectionTitle("Fontes de reprodução")
                    Spacer(Modifier.height(9.dp))
                    if (loadingSources) Text("A procurar fontes…", color = ReeloMuted, fontSize = 17.sp)
                    else if (sources.isEmpty()) Text("Não há fontes diretas disponíveis. Adiciona um addon em Definições.", color = ReeloMuted, fontSize = 17.sp)
                    else sources.forEach { source ->
                        var focused by remember { mutableStateOf(false) }
                        Row(Modifier.fillMaxWidth(.7f).padding(bottom = 7.dp).clip(RoundedCornerShape(9.dp)).background(if (focused) Color(0xFF353538) else ReeloSurface).onFocusChanged { focused = it.isFocused }.clickable { onPlay(source) }.padding(13.dp), verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.PlayArrow, null, tint = ReeloRed)
                            Spacer(Modifier.width(9.dp))
                            Column { Text(source.name, color = Color.White, fontSize = 16.sp, maxLines = 1, overflow = TextOverflow.Ellipsis); Text("${source.addon} · ${source.quality}", color = ReeloMuted, fontSize = 13.sp) }
                        }
                    }
                    Spacer(Modifier.height(18.dp))
                }
            }
        }
        item {
            Column(Modifier.padding(horizontal = 48.dp, vertical = 18.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
                if (title.cast.isNotEmpty()) {
                    SectionTitle("Elenco principal")
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        items(title.cast.take(12)) { person ->
                            Column(Modifier.width(150.dp).height(112.dp).clip(RoundedCornerShape(10.dp)).background(ReeloSurface).padding(16.dp)) {
                                Icon(Icons.Default.Person, null, tint = ReeloMuted, modifier = Modifier.size(28.dp))
                                Spacer(Modifier.height(10.dp))
                                Text(person, color = Color.White, fontSize = 16.sp, maxLines = 2)
                            }
                        }
                    }
                }
                if (title.directors.isNotEmpty()) Text("Realização · ${title.directors.joinToString()}", color = Color.White, fontSize = 18.sp)
                if (title.country.isNotBlank()) Text("Produção · ${localizedCountries(title.country)}", color = ReeloMuted, fontSize = 16.sp)
                if (title.awards.isNotBlank()) Text("Prémios · ${localizedAwards(title.awards)}", color = ReeloMuted, fontSize = 16.sp)
            }
        }
        if (title.isSeries) {
            item {
                Column(Modifier.padding(horizontal = 48.dp)) {
                    SectionTitle("Episódios")
                    Spacer(Modifier.height(12.dp))
                    if (seasons.isNotEmpty()) {
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            items(seasons) { number -> TvAction(if (number == 0) "Especiais" else "Temporada $number", onClick = { season = number }, selected = season == number) }
                        }
                    } else Text("Episódios ainda indisponíveis.", color = ReeloMuted, fontSize = 16.sp)
                    Spacer(Modifier.height(12.dp))
                }
            }
            items(title.videos.filter { it.season == season }.take(25)) { ep ->
                var focused by remember { mutableStateOf(false) }
                Row(Modifier.fillMaxWidth().padding(horizontal = 48.dp, vertical = 4.dp).height(88.dp).clip(RoundedCornerShape(9.dp)).background(if (focused) Color(0xFF303033) else Color(0xFF18181A)).onFocusChanged { focused = it.isFocused }.clickable { onEpisode(ep); showSources = true }.padding(9.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.width(116.dp).fillMaxHeight().clip(RoundedCornerShape(6.dp)).background(ReeloSurface)) { AsyncImage(model = ep.thumbnail, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize()) }
                    Spacer(Modifier.width(17.dp))
                    Column { Text("${ep.number}. ${ep.name}", color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold, maxLines = 1); Text(ep.description, color = ReeloMuted, fontSize = 14.sp, maxLines = 2, overflow = TextOverflow.Ellipsis) }
                }
            }
        }
        if (related.isNotEmpty()) item {
            Column(Modifier.padding(top = 22.dp)) { Box(Modifier.padding(horizontal = 48.dp)) { SectionTitle("Mais como este") }; Spacer(Modifier.height(12.dp)); LazyRow(contentPadding = PaddingValues(horizontal = 48.dp), horizontalArrangement = Arrangement.spacedBy(16.dp)) { items(related) { PosterCard(it, { onRelated(it) }) } } }
        }
    }
}

@Composable
fun SettingsPage(profileName: String, addonUrl: String, onUrlChange: (String) -> Unit, onProfiles: () -> Unit) {
    var category by remember { mutableStateOf("Perfil") }
    var urlDraft by remember(addonUrl) { mutableStateOf(addonUrl) }
    var urlMessage by remember { mutableStateOf("") }
    val categories = listOf("Perfil", "Reprodução", "Idioma e legendas", "Fontes e addons", "Dados", "Sobre")
    Row(Modifier.fillMaxSize().padding(start = 48.dp, end = 48.dp, top = 20.dp)) {
        Column(Modifier.width(245.dp)) {
            Text("Definições", color = Color.White, fontSize = 32.sp, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(25.dp))
            categories.forEach { item ->
                NavPill(item, active = category == item, onClick = { category = item })
                Spacer(Modifier.height(8.dp))
            }
        }
        Spacer(Modifier.width(35.dp))
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState())) {
            Text(category, color = Color.White, fontSize = 27.sp, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(17.dp))
            when (category) {
                "Perfil" -> {
                    SettingRow("Perfil atual", profileName, onClick = onProfiles)
                    SettingRow("Gerir perfis", "Criar ou trocar de perfil", onClick = onProfiles)
                }
                "Reprodução" -> {
                    Text("Mais opções de reprodução estarão disponíveis numa próxima versão.", color = ReeloMuted, fontSize = 17.sp)
                }
                "Idioma e legendas" -> {
                    Text("Idioma da interface: português. As opções de legendas estão em preparação.", color = ReeloMuted, fontSize = 17.sp)
                }
                "Fontes e addons" -> {
                    Text("URL do addon Stremio", color = ReeloMuted, fontSize = 17.sp)
                    Spacer(Modifier.height(7.dp))
                    OutlinedTextField(value = urlDraft, onValueChange = { urlDraft = it; urlMessage = "" }, label = { Text("https://…/manifest.json") }, singleLine = true, modifier = Modifier.fillMaxWidth(), colors = androidx.compose.material3.OutlinedTextFieldDefaults.colors(focusedTextColor = Color.White, unfocusedTextColor = Color.White, focusedBorderColor = Color.White, unfocusedBorderColor = Color.DarkGray, focusedLabelColor = ReeloMuted, unfocusedLabelColor = ReeloMuted, cursorColor = ReeloRed))
                    Spacer(Modifier.height(12.dp))
                    TvAction("Guardar fonte", onClick = {
                        val value = urlDraft.trim()
                        val uri = android.net.Uri.parse(value)
                        if (value.isEmpty() || (uri.scheme == "https" && !uri.host.isNullOrBlank() && uri.path?.endsWith("/manifest.json") == true)) {
                            onUrlChange(value); urlMessage = "Guardado"
                        } else urlMessage = "Usa um URL HTTPS terminado em /manifest.json."
                    }, primary = true)
                    if (urlMessage.isNotBlank()) Text(urlMessage, color = ReeloMuted, fontSize = 14.sp)
                    Spacer(Modifier.height(11.dp))
                    Text("A Reelo procura fontes diretas neste addon. Algumas fontes exigem serviços externos e podem não ser reproduzíveis nesta TV.", color = ReeloMuted, fontSize = 15.sp, lineHeight = 20.sp)
                }
                "Dados" -> { SettingRow("Histórico", "Guardado por perfil"); SettingRow("A minha lista", "Guardada por perfil") }
                "Sobre" -> { SettingRow("Reelo TV", "Versão 0.1.0"); SettingRow("Metadados", "Cinemeta") }
            }
        }
    }
}

@Composable
private fun SettingRow(label: String, value: String, onClick: (() -> Unit)? = null) {
    var focused by remember { mutableStateOf(false) }
    Row(Modifier.fillMaxWidth().padding(bottom = 7.dp).height(64.dp).clip(RoundedCornerShape(9.dp)).background(if (focused) Color(0xFF303033) else Color(0xFF1A1A1C)).onFocusChanged { focused = it.isFocused }.then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier).padding(horizontal = 18.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(label, color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.Medium)
        Spacer(Modifier.weight(1f))
        Text(value, color = ReeloMuted, fontSize = 15.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
        if (onClick != null) { Spacer(Modifier.width(6.dp)); Icon(Icons.Default.KeyboardArrowRight, null, tint = ReeloMuted, modifier = Modifier.size(18.dp)) }
    }
}
