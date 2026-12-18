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

class ScreenSnapshots {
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
        DetailPage(Seed.titles[5], false, emptyList(), false, {}, {}, {}, {}, {}, Seed.titles.take(5))
    }
    @Test fun universes() = paparazzi.snapshot {
        AppShell(Page.UNIVERSES, Profile("p", "Principal", 0xFFB22B36), {}, {}) { UniversesPage(Seed.universes, Seed.titles, {}) }
    }
    @Test fun settings() = paparazzi.snapshot {
        AppShell(Page.SETTINGS, Profile("p", "Principal", 0xFFB22B36), {}, {}) { SettingsPage("Principal", "", {}, {}) }
    }
    @Test fun profiles() = paparazzi.snapshot {
        ProfilesScreen(listOf(Profile("p", "Principal", 0xFFB22B36), Profile("b", "Cinema", 0xFF435FA7)), "p", {}, {}, {})
    }
}
