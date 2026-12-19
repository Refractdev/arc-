package app.reelo.tv

import org.junit.Assert.*
import org.junit.Test

class RecommendationsTest {
    private fun title(id: String, genre: String) = Title(id, id, "movie", genres = listOf(genre))
    @Test fun ranksMatchingGenresAndExcludesWatched() {
        val watched = title("watched", "Ação")
        val result = Recommendations.forHistory(listOf(WatchEntry(watched, null, 5000, 1)), listOf(title("drama", "Drama"), title("action", "Action"), watched))
        assertEquals(listOf("action"), result.map { it.id })
    }
    @Test fun noHistoryDoesNotInventPersonalization() {
        assertTrue(Recommendations.forHistory(emptyList(), listOf(title("x", "Drama"))).isEmpty())
    }
    @Test fun deduplicatesCandidatesAndNormalizesAccents() {
        val h = WatchEntry(title("watched", "Animação"), null, 1000, 1)
        assertEquals(listOf("x"), Recommendations.forHistory(listOf(h), listOf(title("x", "Animation"), title("x", "Animation"))).map { it.id })
    }
}
