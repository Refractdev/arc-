package app.reelo.tv

import org.junit.Assert.assertEquals
import org.junit.Test

class PlayerTimeTest {
    @Test fun formatsLongFilmsWithoutLosingHours() { assertEquals("2:35:00", playerTime(9_300_000)) }
    @Test fun clampsUnknownPosition() { assertEquals("00:00", playerTime(-1)) }
    @Test fun displaysSecondsBelowAnHour() { assertEquals("20:05", playerTime(1_205_000)) }
}
