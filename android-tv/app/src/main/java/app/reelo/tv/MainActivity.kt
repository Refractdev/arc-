package app.reelo.tv

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import java.util.UUID
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility = 5894 or 1024 or 512
        setContent { ReeloApp() }
    }
}

enum class Page { PROFILES, HOME, SERIES, FILMS, CATALOGS, UNIVERSES, UNIVERSE, SEARCH, LIST, SETTINGS, DETAIL, PLAYER }

@Composable
fun ReeloApp() {
    val context = LocalContext.current
    val store = remember { ReeloStore(context) }
    val repository = remember { CatalogRepository() }
    var profiles by remember { mutableStateOf(store.profiles()) }
    var profileId by remember { mutableStateOf(store.activeProfile.ifBlank { profiles.firstOrNull()?.id ?: "default" }) }
    var saved by remember(profileId) { mutableStateOf(store.saved(profileId)) }
    var page by remember { mutableStateOf(Page.PROFILES) }
    var origin by remember { mutableStateOf(Page.HOME) }
    var title by remember { mutableStateOf<Title?>(null) }
    var episode by remember { mutableStateOf<Episode?>(null) }
    var universe by remember { mutableStateOf<Universe?>(null) }
    var movies by remember { mutableStateOf<List<Title>>(emptyList()) }
    var series by remember { mutableStateOf<List<Title>>(emptyList()) }
    var newMovies by remember { mutableStateOf<List<Title>>(emptyList()) }
    var newSeries by remember { mutableStateOf<List<Title>>(emptyList()) }
    var history by remember(profileId) { mutableStateOf(store.history(profileId)) }
    var sources by remember { mutableStateOf<List<Source>>(emptyList()) }
    var loadingSources by remember { mutableStateOf(false) }
    var playingSource by remember { mutableStateOf<Source?>(null) }
    var addonUrl by remember { mutableStateOf(store.addonUrl) }
    var autoPlay by remember { mutableStateOf(false) }
    val detailStack = remember { mutableStateListOf<Title>() }

    LaunchedEffect(Unit) {
        coroutineScope {
            val a = async { repository.catalog("movie") }; val b = async { repository.catalog("series") }
            val c = async { repository.catalog("movie", "year") }; val d = async { repository.catalog("series", "year") }
            movies = a.await(); series = b.await(); newMovies = c.await(); newSeries = d.await()
        }
    }
    LaunchedEffect(title?.id) {
        title?.let {
            val detailed = repository.detail(it)
            title = detailed
            if (detailed.isSeries && episode == null) episode = detailed.videos.firstOrNull { video -> video.season > 0 }
        }
    }
    LaunchedEffect(title?.id, episode, addonUrl, autoPlay) {
        val current = title ?: return@LaunchedEffect
        if (addonUrl.isBlank()) { sources = emptyList(); autoPlay = false; return@LaunchedEffect }
        if (current.isSeries && episode == null) { sources = emptyList(); return@LaunchedEffect }
        loadingSources = true
        sources = repository.streams(current, addonUrl, episode)
        loadingSources = false
        if (autoPlay) {
            sources.firstOrNull()?.let { playingSource = it; page = Page.PLAYER }
            autoPlay = false
        }
    }

    fun openDetail(item: Title) {
        if (page != Page.DETAIL) { origin = page; detailStack.clear() }
        else title?.let { detailStack.add(it) }
        title = item; episode = null; autoPlay = false; sources = emptyList(); page = Page.DETAIL
    }
    fun resume(entry: WatchEntry) {
        origin = Page.HOME; detailStack.clear(); title = entry.title; episode = entry.episode
        sources = emptyList(); autoPlay = true; page = Page.DETAIL
    }
    fun selectTab(next: Page) { page = next }
    fun back() {
        if (page == Page.DETAIL && detailStack.isNotEmpty()) {
            title = detailStack.removeAt(detailStack.lastIndex); episode = null; sources = emptyList(); return
        }
        page = when (page) {
            Page.PLAYER -> { history = store.history(profileId); Page.DETAIL }
            Page.DETAIL -> origin
            Page.UNIVERSE -> Page.UNIVERSES
            Page.PROFILES -> Page.HOME
            Page.HOME -> Page.PROFILES
            else -> Page.HOME
        }
    }
    BackHandler(enabled = page != Page.PROFILES) { back() }

    Box(Modifier.fillMaxSize().background(Color.Black)) {
        when (page) {
            Page.PROFILES -> ProfilesScreen(
                profiles = profiles,
                activeId = profileId,
                onSelect = { p -> profileId = p.id; store.activeProfile = p.id; page = Page.HOME },
                onAdd = { name ->
                    val colors = listOf(0xFF9E2834, 0xFF435FA7, 0xFF7754A7, 0xFF2F806B, 0xFFBD7232)
                    val next = Profile(UUID.randomUUID().toString(), name, colors[profiles.size % colors.size])
                    profiles = profiles + next; store.saveProfiles(profiles)
                },
                onDelete = { p -> if (profiles.size > 1) { profiles = profiles.filterNot { it.id == p.id }; store.saveProfiles(profiles); if (profileId == p.id) { profileId = profiles.first().id; store.activeProfile = profileId } } }
            )
            Page.PLAYER -> title?.let { current ->
                val progressId = episode?.let { "${current.id}:${it.season}:${it.number}" } ?: current.id
                PlayerScreen(current, episode, playingSource, store.progress(profileId, progressId), onProgress = { store.saveWatch(profileId, current, episode, it) }, onBack = ::back, sources = sources, onSource = { playingSource = it })
            }
            else -> {
                AppShell(
                    page = page,
                    profile = profiles.firstOrNull { it.id == profileId } ?: profiles.first(),
                    onProfile = { page = Page.PROFILES },
                    onTab = ::selectTab,
                ) {
                    val currentYear = java.util.Calendar.getInstance(java.util.TimeZone.getTimeZone("UTC")).get(java.util.Calendar.YEAR)
                    val recent = (newMovies + newSeries).filter { it.year.toIntOrNull()?.let { year -> year in (currentYear - 2)..currentYear } == true }.distinctBy { it.id }
                    val all = (newMovies + newSeries + movies + series + Seed.titles + UniverseCatalog.titles).distinctBy { it.id }
                    when (page) {
                        Page.HOME -> BrowsePage(
                            heading = "Início", hero = (recent + movies + series).firstOrNull { it.backdrop.isNotBlank() } ?: Seed.titles[5],
                            rails = listOf("Continuar a ver" to history.map { it.title }, "Novidades" to recent.take(18), "Escolhidos para ti" to Recommendations.forHistory(history, all), "Populares no catálogo" to (movies.take(9) + series.take(9)).distinctBy { it.id }, "Séries para descobrir" to (series.ifEmpty { Seed.titles.filter { it.isSeries } }).take(14), "Filmes para esta noite" to (movies.ifEmpty { Seed.titles.filterNot { it.isSeries } }).take(14)),
                            onDetail = ::openDetail, onPlay = { item -> openDetail(item); autoPlay = true }, onSave = { item -> saved = store.toggleSaved(profileId, item.id) }, saved = saved,
                            progress = { item -> history.firstOrNull { it.title.id == item.id }?.position ?: store.progress(profileId, item.id) },
                            onResume = { item -> history.firstOrNull { it.title.id == item.id }?.let(::resume) ?: openDetail(item) },
                        )
                        Page.SERIES -> BrowsePage("Séries", Seed.titles[8], listOf("Séries populares" to series.ifEmpty { all.filter { it.isSeries } }.take(18), "Drama e mistério" to all.filter { it.isSeries && it.genres.any { g -> g.contains("Drama") || g.contains("Mistério") } }, "Universos de séries" to all.filter { it.isSeries }), ::openDetail, { openDetail(it) }, { saved = store.toggleSaved(profileId, it.id) }, saved, { store.progress(profileId, it.id) })
                        Page.FILMS -> BrowsePage("Filmes", Seed.titles[0], listOf("Filmes populares" to movies.ifEmpty { all.filterNot { it.isSeries } }.take(18), "Grandes histórias" to all.filterNot { it.isSeries }, "Ação e aventura" to all.filter { !it.isSeries && it.genres.any { g -> g.contains("Ação") || g.contains("Aventura") } }), ::openDetail, { openDetail(it) }, { saved = store.toggleSaved(profileId, it.id) }, saved, { store.progress(profileId, it.id) })
                        Page.CATALOGS -> CatalogsPage(movies.ifEmpty { all.filterNot { it.isSeries } }, series.ifEmpty { all.filter { it.isSeries } }, ::openDetail)
                        Page.UNIVERSES -> UniversesPage(UniverseCatalog.universes, all, onOpen = { universe = it; page = Page.UNIVERSE })
                        Page.UNIVERSE -> universe?.let { u -> UniversePage(u, all, ::openDetail, ::back) }
                        Page.SEARCH -> SearchPage(all, ::openDetail)
                        Page.LIST -> ListPage(all.filter { saved.contains(it.id) }, onDetail = ::openDetail, onExplore = { page = Page.CATALOGS })
                        Page.SETTINGS -> SettingsPage(profiles.firstOrNull { it.id == profileId }?.name ?: "Principal", addonUrl, onUrlChange = { addonUrl = it; store.addonUrl = it }, onProfiles = { page = Page.PROFILES })
                        Page.DETAIL -> title?.let { current -> DetailPage(
                            current, saved.contains(current.id), sources, loadingSources,
                            onBack = ::back,
                            onSave = { saved = store.toggleSaved(profileId, current.id) },
                            onEpisode = { episode = it; sources = emptyList(); autoPlay = true },
                            onPlay = { source -> playingSource = source; page = Page.PLAYER },
                            onRelated = ::openDetail,
                            related = all.filter { it.id != current.id && it.genres.any { g -> current.genres.contains(g) } }.take(8),
                        ) }
                        else -> Unit
                    }
                }
            }
        }
    }
}
