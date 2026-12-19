package app.reelo.tv

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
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
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage

@Composable
fun AppShell(page: Page, profile: Profile, onProfile: () -> Unit, onTab: (Page) -> Unit, content: @Composable () -> Unit) {
    Column(Modifier.fillMaxSize().background(Color.Black)) {
        if (page != Page.DETAIL) {
            Row(Modifier.fillMaxWidth().height(84.dp).padding(start = 48.dp, end = 48.dp, top = 24.dp), verticalAlignment = Alignment.CenterVertically) {
                var profileFocused by remember { mutableStateOf(false) }
                Box(Modifier.size(36.dp).clip(RoundedCornerShape(8.dp)).background(Color(profile.color.toInt())).onFocusChanged { profileFocused = it.isFocused }.clickable(onClick = onProfile).then(if (profileFocused) Modifier.border(2.dp, Color.White, RoundedCornerShape(8.dp)) else Modifier), contentAlignment = Alignment.Center) {
                    ProfileAvatar(profile.color, 36.dp)
                }
                Spacer(Modifier.width(20.dp))
                IconButtonTv("Pesquisar", onClick = { onTab(Page.SEARCH) }) { Icon(Icons.Default.Search, null, tint = Color.White, modifier = Modifier.size(22.dp)) }
                Spacer(Modifier.width(8.dp))
                LazyRow(Modifier.weight(1f), horizontalArrangement = Arrangement.spacedBy(3.dp), contentPadding = PaddingValues(horizontal = 4.dp)) {
                    items(listOf(Page.HOME to "Início", Page.SERIES to "Séries", Page.FILMS to "Filmes", Page.CATALOGS to "Catálogos", Page.UNIVERSES to "Universos", Page.LIST to "A minha lista")) { (target, label) ->
                        NavPill(label, page == target || (page == Page.UNIVERSE && target == Page.UNIVERSES), onClick = { onTab(target) })
                    }
                }
                Spacer(Modifier.width(12.dp))
                ReeloMark(34.dp)
                Spacer(Modifier.width(12.dp))
                IconButtonTv("Definições", onClick = { onTab(Page.SETTINGS) }) { Icon(Icons.Default.Settings, null, tint = Color.White, modifier = Modifier.size(22.dp)) }
            }
        }
        Box(Modifier.fillMaxSize()) { content() }
    }
}

@Composable
fun IconButtonTv(label: String, onClick: () -> Unit, icon: @Composable () -> Unit) {
    var focused by remember { mutableStateOf(false) }
    Box(Modifier.size(44.dp).semantics { contentDescription = label }.clip(RoundedCornerShape(50)).background(if (focused) Color(0xFF454548) else Color.Transparent).onFocusChanged { focused = it.isFocused }.clickable(onClick = onClick), contentAlignment = Alignment.Center) { icon() }
}

@Composable
fun ProfilesScreen(profiles: List<Profile>, activeId: String, onSelect: (Profile) -> Unit, onAdd: (String) -> Unit, onDelete: (Profile) -> Unit) {
    var adding by remember { mutableStateOf(false) }
    var managing by remember { mutableStateOf(false) }
    var name by remember { mutableStateOf("") }
    var pendingDelete by remember { mutableStateOf<Profile?>(null) }
    val initialFocus = remember { FocusRequester() }
    LaunchedEffect(activeId) { initialFocus.requestFocus() }
    Box(Modifier.fillMaxSize().background(Color.Black)) {
        Backdrop(Seed.titles[5].backdrop, Modifier.fillMaxSize())
        Column(Modifier.fillMaxHeight().width(420.dp).padding(start = 55.dp, top = 36.dp, bottom = 30.dp).verticalScroll(rememberScrollState())) {
            Row(verticalAlignment = Alignment.CenterVertically) { ReeloMark(46.dp); Spacer(Modifier.width(12.dp)); Image(painterResource(R.drawable.reelo_wordmark), "Reelo", modifier = Modifier.width(132.dp).height(42.dp)) }
            Spacer(Modifier.height(30.dp))
            Text(if (managing) "Gerir perfis" else "Quem está a ver?", color = Color.White, fontSize = 31.sp, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(14.dp))
            profiles.forEach { profile ->
                var focused by remember { mutableStateOf(false) }
                Row(Modifier.fillMaxWidth().height(72.dp).then(if (profile.id == activeId) Modifier.focusRequester(initialFocus) else Modifier).onFocusChanged { focused = it.isFocused }.clickable { if (managing && profiles.size > 1) pendingDelete = profile else if (!managing) onSelect(profile) }.padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(58.dp).clip(RoundedCornerShape(8.dp)).background(Color(profile.color.toInt())).then(if (focused) Modifier.border(3.dp, Color.White, RoundedCornerShape(8.dp)) else Modifier), contentAlignment = Alignment.Center) { ProfileAvatar(profile.color) }
                    Spacer(Modifier.width(18.dp))
                    Text(profile.name, color = if (focused) Color.White else ReeloMuted, fontSize = if (focused) 23.sp else 19.sp, fontWeight = if (focused) FontWeight.Bold else FontWeight.Medium)
                    if (managing) { Spacer(Modifier.width(10.dp)); Icon(Icons.Default.Delete, "Eliminar", tint = ReeloMuted, modifier = Modifier.size(18.dp)) }
                }
            }
            if (profiles.size < 5) {
                Row(Modifier.height(66.dp).clickable { name = ""; adding = true }, verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(58.dp).border(1.dp, ReeloMuted, RoundedCornerShape(8.dp)), contentAlignment = Alignment.Center) { Icon(Icons.Default.Add, null, tint = Color.White) }
                    Spacer(Modifier.width(18.dp)); Text("Adicionar perfil", color = ReeloMuted, fontSize = 19.sp)
                }
            }
            Spacer(Modifier.height(8.dp))
            TvAction(if (managing) "Concluir" else "Gerir perfis", onClick = { managing = !managing })
        }
    }
    pendingDelete?.let { profile ->
        androidx.compose.material3.AlertDialog(
            onDismissRequest = { pendingDelete = null },
            title = { Text("Eliminar ${profile.name}?") },
            text = { Text("A lista e o histórico deste perfil deixam de estar acessíveis.") },
            confirmButton = { TvAction("Eliminar", onClick = { onDelete(profile); pendingDelete = null }) },
            dismissButton = { TvAction("Cancelar", onClick = { pendingDelete = null }, primary = true) },
            containerColor = ReeloSurface, titleContentColor = Color.White, textContentColor = Color.White,
        )
    }
    if (adding) {
        androidx.compose.material3.AlertDialog(
            onDismissRequest = { adding = false },
            title = { Text("Criar perfil") },
            text = { OutlinedTextField(value = name, onValueChange = { name = it.take(20) }, label = { Text("Nome") }, singleLine = true) },
            confirmButton = { TvAction("Guardar", onClick = { if (name.trim().isNotEmpty()) { onAdd(name.trim()); adding = false } }, primary = true) },
            dismissButton = { TvAction("Cancelar", onClick = { adding = false }) },
            containerColor = ReeloSurface,
            titleContentColor = Color.White,
            textContentColor = Color.White,
        )
    }
}

@Composable
fun BrowsePage(heading: String, hero: Title, rails: List<Pair<String, List<Title>>>, onDetail: (Title) -> Unit, onPlay: (Title) -> Unit, onSave: (Title) -> Unit, saved: Set<String>, progress: (Title) -> Long, onResume: (Title) -> Unit = onDetail) {
    val heroFocus = remember(heading) { FocusRequester() }
    LaunchedEffect(heading) { heroFocus.requestFocus() }
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 48.dp)) {
        item {
            Box(Modifier.fillMaxWidth().padding(horizontal = 48.dp, vertical = 10.dp).height(284.dp).clip(RoundedCornerShape(12.dp))) {
                Backdrop(hero.backdrop, Modifier.fillMaxSize())
                Column(Modifier.fillMaxHeight().width(445.dp).padding(start = 30.dp, top = 36.dp, bottom = 26.dp), verticalArrangement = Arrangement.Bottom) {
                    TitleLogo(hero)
                    Spacer(Modifier.height(9.dp))
                    Text(hero.metaLine, color = Color.White, fontSize = 15.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Spacer(Modifier.height(9.dp))
                    Text(hero.description, color = Color.White.copy(alpha = .9f), fontSize = 15.sp, lineHeight = 20.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    Spacer(Modifier.height(18.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                        TvAction(if (progress(hero) > 0) "Continuar" else "Reproduzir", onClick = { onPlay(hero) }, primary = true, icon = { Icon(Icons.Default.PlayArrow, null, tint = Color.Black, modifier = Modifier.size(21.dp)) }, focusRequester = heroFocus)
                        TvAction("Informações", onClick = { onDetail(hero) })
                        ListIconButton(saved.contains(hero.id), onClick = { onSave(hero) })
                    }
                }
            }
        }
        rails.filter { it.second.isNotEmpty() }.forEach { (label, titles) ->
            item {
                Column(Modifier.fillMaxWidth().padding(top = 12.dp, bottom = 12.dp)) {
                    Box(Modifier.padding(horizontal = 48.dp)) { SectionTitle(label) }
                    Spacer(Modifier.height(12.dp))
                    LazyRow(contentPadding = PaddingValues(horizontal = 48.dp, vertical = 3.dp), horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                        items(titles, key = { it.id }) { item -> PosterCard(item, onClick = { if (label == "Continuar a ver") onResume(item) else onDetail(item) }, wide = label == "Continuar a ver") }
                    }
                }
            }
        }
    }
}

@Composable
fun CatalogsPage(movies: List<Title>, series: List<Title>, onDetail: (Title) -> Unit) {
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(top = 18.dp, bottom = 48.dp)) {
        item { Column(Modifier.padding(horizontal = 48.dp)) { Text("Catálogos", color = Color.White, fontSize = 33.sp, fontWeight = FontWeight.Bold); Text("Explora títulos de filmes e séries", color = ReeloMuted, fontSize = 17.sp) }; Spacer(Modifier.height(18.dp)) }
        listOf("Filmes populares" to movies, "Séries populares" to series, "Ação e aventura" to movies.filter { it.genres.any { g -> g.contains("Action") || g.contains("Ação") } }).filter { it.second.isNotEmpty() }.forEach { (heading, list) ->
            item { Column(Modifier.padding(vertical = 13.dp)) { Box(Modifier.padding(horizontal = 48.dp)) { SectionTitle(heading, "Cinemeta") }; Spacer(Modifier.height(12.dp)); LazyRow(contentPadding = PaddingValues(horizontal = 48.dp), horizontalArrangement = Arrangement.spacedBy(16.dp)) { items(list, key = { it.id }) { PosterCard(it, { onDetail(it) }) } } } }
        }
    }
}

@Composable
fun UniversesPage(universes: List<Universe>, titles: List<Title>, onOpen: (Universe) -> Unit) {
    Column(Modifier.fillMaxSize().padding(horizontal = 48.dp, vertical = 20.dp)) {
        Text("Universos", color = Color.White, fontSize = 33.sp, fontWeight = FontWeight.Bold)
        Text("${universes.size} universos · Histórias que continuam para lá de um só título", color = ReeloMuted, fontSize = 17.sp)
        Spacer(Modifier.height(20.dp))
        LazyVerticalGrid(columns = GridCells.Fixed(3), horizontalArrangement = Arrangement.spacedBy(14.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            items(universes) { u ->
                val hero = titles.firstOrNull { it.id == u.heroId }
                var focused by remember { mutableStateOf(false) }
                Box(Modifier.height(155.dp).clip(RoundedCornerShape(10.dp)).onFocusChanged { focused = it.isFocused }.clickable { onOpen(u) }.then(if (focused) Modifier.border(2.dp, Color.White, RoundedCornerShape(10.dp)) else Modifier)) {
                    Backdrop(hero?.backdrop.orEmpty(), Modifier.fillMaxSize())
                    Column(Modifier.align(Alignment.BottomStart).padding(16.dp)) { Text(u.name, color = Color.White, fontSize = 23.sp, fontWeight = FontWeight.Bold); Text("${u.ids.size} títulos", color = ReeloMuted, fontSize = 13.sp) }
                }
            }
        }
    }
}

@Composable
fun UniversePage(universe: Universe, titles: List<Title>, onDetail: (Title) -> Unit, onBack: () -> Unit) {
    val filtered = titles.filter { universe.ids.contains(it.id) }
    LazyColumn(Modifier.fillMaxSize()) {
        item { Box(Modifier.fillMaxWidth().height(225.dp)) { Backdrop(titles.firstOrNull { it.id == universe.heroId }?.backdrop.orEmpty(), Modifier.fillMaxSize()); Column(Modifier.align(Alignment.BottomStart).padding(48.dp)) { Text(universe.name, color = Color.White, fontSize = 40.sp, fontWeight = FontWeight.Black); Text("${filtered.size} títulos", color = ReeloMuted, fontSize = 17.sp) } } }
        item { Column(Modifier.padding(top = 20.dp)) { Box(Modifier.padding(horizontal = 48.dp)) { SectionTitle("Títulos deste universo") }; Spacer(Modifier.height(12.dp)); LazyRow(contentPadding = PaddingValues(horizontal = 48.dp), horizontalArrangement = Arrangement.spacedBy(16.dp)) { items(filtered) { PosterCard(it, { onDetail(it) }) } } } }
    }
}

@Composable
fun SearchPage(titles: List<Title>, onDetail: (Title) -> Unit) {
    var query by remember { mutableStateOf("") }
    val results = titles.filter { it.name.contains(query, ignoreCase = true) || it.genres.any { g -> g.contains(query, ignoreCase = true) } }
    Column(Modifier.fillMaxSize().padding(horizontal = 48.dp, vertical = 17.dp)) {
        Text("Pesquisar", color = Color.White, fontSize = 33.sp, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(14.dp))
        OutlinedTextField(value = query, onValueChange = { query = it }, label = { Text("Filme, série ou anime") }, leadingIcon = { Icon(Icons.Default.Search, null) }, singleLine = true, modifier = Modifier.width(620.dp), colors = androidx.compose.material3.OutlinedTextFieldDefaults.colors(focusedTextColor = Color.White, unfocusedTextColor = Color.White, focusedBorderColor = Color.White, unfocusedBorderColor = Color.DarkGray, focusedLabelColor = ReeloMuted, unfocusedLabelColor = ReeloMuted, cursorColor = ReeloRed))
        Spacer(Modifier.height(25.dp))
        SectionTitle(if (query.isBlank()) "Populares" else "Resultados para “$query”")
        Spacer(Modifier.height(15.dp))
        if (results.isEmpty()) EmptyMessage("Sem resultados", "Experimenta outro título ou género.", "Limpar pesquisa", { query = "" })
        else LazyVerticalGrid(columns = GridCells.Fixed(5), horizontalArrangement = Arrangement.spacedBy(16.dp), verticalArrangement = Arrangement.spacedBy(18.dp)) { items(results, key = { it.id }) { PosterCard(it, { onDetail(it) }) } }
    }
}

@Composable
fun ListPage(titles: List<Title>, onDetail: (Title) -> Unit, onExplore: () -> Unit) {
    if (titles.isEmpty()) { EmptyMessage("A tua lista está vazia", "Guarda títulos para os encontrares aqui.", "Explorar catálogos", onExplore); return }
    Column(Modifier.fillMaxSize().padding(top = 17.dp)) {
        Box(Modifier.padding(horizontal = 48.dp)) { SectionTitle("A minha lista", "${titles.size} títulos") }
        Spacer(Modifier.height(17.dp))
        LazyRow(contentPadding = PaddingValues(horizontal = 48.dp, vertical = 8.dp), horizontalArrangement = Arrangement.spacedBy(17.dp)) {
            items(titles, key = { it.id }) { PosterCard(it, { onDetail(it) }) }
        }
    }
}
