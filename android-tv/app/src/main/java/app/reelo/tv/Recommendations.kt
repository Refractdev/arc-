package app.reelo.tv

import java.text.Normalizer
import java.util.Locale

object Recommendations {
    private val aliases = mapOf("action" to "acao", "acao" to "acao", "adventure" to "aventura", "aventura" to "aventura", "science fiction" to "scifi", "sci fi" to "scifi", "ficcao cientifica" to "scifi", "animation" to "animacao", "animacao" to "animacao", "comedy" to "comedia", "comedia" to "comedia", "crime" to "crime", "drama" to "drama", "fantasy" to "fantasia", "fantasia" to "fantasia", "mystery" to "misterio", "misterio" to "misterio", "thriller" to "thriller", "documentary" to "documentario", "documentario" to "documentario")
    fun genre(value: String): String {
        val normalized = Normalizer.normalize(value.lowercase(Locale.ROOT), Normalizer.Form.NFD).replace(Regex("\\p{M}+"), "").replace(Regex("[^a-z0-9]+"), " ").trim()
        return aliases[normalized] ?: normalized
    }
    fun forHistory(history: List<WatchEntry>, candidates: List<Title>, limit: Int = 16): List<Title> {
        val watched = history.map { it.title.id }.toSet()
        val weights = mutableMapOf<String, Int>()
        history.take(10).forEachIndexed { index, entry -> entry.title.genres.map(::genre).filter { it.isNotBlank() }.distinct().forEach { weights[it] = (weights[it] ?: 0) + (10 - index) } }
        if (weights.isEmpty()) return emptyList()
        return candidates.distinctBy { it.id }.filterNot { it.id in watched }.mapIndexed { index, title ->
            Triple(title, title.genres.map(::genre).distinct().sumOf { weights[it] ?: 0 }, index)
        }.filter { it.second > 0 }.sortedWith(compareByDescending<Triple<Title, Int, Int>> { it.second }.thenBy { it.third }).take(limit).map { it.first }
    }
}
