package app.reelo.tv

import app.cash.paparazzi.DeviceConfig
import app.cash.paparazzi.Paparazzi
import com.android.resources.Density
import com.android.resources.ScreenOrientation
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import org.junit.Rule
import org.junit.Test
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material3.Text
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

class ScreenSnapshots {
    // Dados devolvidos por Cinemeta para tt1160419 na revisão desta tela.
    private val dune get() = Seed.titles[5].copy(runtime = "155 min", cast = listOf("Timothée Chalamet", "Rebecca Ferguson", "Zendaya"), directors = listOf("Denis Villeneuve"), country = "Canada, United States", awards = "Won 6 Oscars. 177 wins & 299 nominations total", trailerId = "w0HgHet0sxg")
    @get:Rule val paparazzi = Paparazzi(
        deviceConfig = DeviceConfig.PIXEL_5.copy(
            screenWidth = 1920, screenHeight = 1080,
            density = Density.XHIGH, orientation = ScreenOrientation.LANDSCAPE,
            softButtons = false,
        ),
        theme = "android:style/Theme.Material.NoActionBar.Fullscreen",
        showSystemUi = false,
    )

    @Test fun home() = paparazzi.snapshot {
        AppShell(Page.HOME, Profile("p", "Principal", 0xFFB22B36), {}, {}) {
            BrowsePage("Início", Seed.titles[5], listOf("Populares no catálogo" to Seed.titles), {}, {}, {}, emptySet(), { 0L })
        }
    }
    @Test fun search() = paparazzi.snapshot {
        AppShell(Page.SEARCH, Profile("p", "Principal", 0xFFB22B36), {}, {}) { SearchPage(Seed.titles, {}) }
    }
    @Test fun information() = paparazzi.snapshot {
        DetailPage(dune, false, emptyList(), false, {}, {}, {}, {}, {}, Seed.titles.take(5))
    }
    @Test fun universes() = paparazzi.snapshot {
        AppShell(Page.UNIVERSES, Profile("p", "Principal", 0xFFB22B36), {}, {}) { UniversesPage(UniverseCatalog.universes, UniverseCatalog.titles, {}) }
    }
    @Test fun settings() = paparazzi.snapshot {
        AppShell(Page.SETTINGS, Profile("p", "Principal", 0xFFB22B36), {}, {}) { SettingsPage("Principal", "", {}, {}) }
    }
    @Test fun profiles() = paparazzi.snapshot {
        ProfilesScreen(listOf(Profile("p", "Principal", 0xFFB22B36), Profile("b", "Cinema", 0xFF435FA7)), "p", {}, {}, {})
    }
    @Test fun castAndCredits() = paparazzi.snapshot {
        DetailPage(dune, false, emptyList(), false, {}, {}, {}, {}, {}, Seed.titles.take(5), listState = rememberLazyListState(initialFirstVisibleItemIndex = 2))
    }
    @Test fun playerControls() = paparazzi.snapshot {
        Box(Modifier.fillMaxSize().background(Color.Black)) {
            Backdrop(dune.backdrop, Modifier.fillMaxSize(), fade = false)
            Text("PRÉVIA DOS CONTROLOS · FUNDO DE DEMONSTRAÇÃO", color = Color.White, fontSize = 12.sp, modifier = Modifier.padding(48.dp))
            PlayerChrome("Dune", "", 1_200_000, 9_300_000, false, 1.25f, {}, {}, {}, {}, {})
        }
    }
    @Test fun playbackSpeed() = paparazzi.snapshot {
        Box(Modifier.fillMaxSize().background(Color.Black), contentAlignment = androidx.compose.ui.Alignment.Center) {
            PlaybackSpeedPicker(1.25f, {}, {})
        }
    }
}
