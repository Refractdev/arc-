package app.reelo.tv

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

data class Title(
    val id: String,
    val name: String,
    val type: String,
    val year: String = "",
    val description: String = "",
    val genres: List<String> = emptyList(),
    val rating: String = "",
    val poster: String = "",
    val backdrop: String = "",
    val logo: String = "",
    val runtime: String = "",
    val videos: List<Episode> = emptyList(),
    val cast: List<String> = emptyList(),
    val directors: List<String> = emptyList(),
    val country: String = "",
    val awards: String = "",
    val trailerId: String = "",
) {
    val isSeries get() = type == "series"
    val typeLabel get() = if (isSeries) "Série" else "Filme"
    val metaLine get() = listOf(year, typeLabel, runtime, genres.take(2).joinToString(" · "), rating.takeIf { it.isNotBlank() }?.let { "★ $it" } ?: "").filter { it.isNotBlank() }.joinToString("  ·  ")
}

data class Episode(val season: Int, val number: Int, val name: String, val description: String = "", val thumbnail: String = "", val duration: String = "")
data class Source(val name: String, val addon: String, val url: String, val quality: String, val language: String = "") {
    val playable get() = url.startsWith("https://")
}
data class Profile(val id: String, val name: String, val color: Long)
data class Universe(val name: String, val ids: List<String>, val heroId: String)
data class WatchEntry(val title: Title, val episode: Episode?, val position: Long, val updatedAt: Long)

object Seed {
    private fun title(id: String, name: String, type: String, year: String, description: String, genres: String, rating: String) = Title(
        id, name, type, year, description, genres.split("|"), rating,
        "https://images.metahub.space/poster/medium/$id/img",
        "https://images.metahub.space/background/large/$id/img",
        "https://images.metahub.space/logo/medium/$id/img",
    )
    val titles = listOf(
        title("tt15398776", "Oppenheimer", "movie", "2023", "A história do físico J. Robert Oppenheimer e do projeto que mudou o mundo.", "Drama|História", "8,6"),
        title("tt0903747", "Breaking Bad", "series", "2008", "Um professor de química enfrenta um diagnóstico devastador e entra no mundo do crime.", "Crime|Drama", "9,5"),
        title("tt0816692", "Interstellar", "movie", "2014", "Uma equipa viaja para além da galáxia à procura de um novo lar para a humanidade.", "Ficção científica|Drama", "8,7"),
        title("tt1877830", "The Batman", "movie", "2022", "Batman investiga uma série de crimes que revela segredos de Gotham.", "Ação|Crime", "7,8"),
        title("tt9362722", "Spider-Man: Across the Spider-Verse", "movie", "2023", "Miles Morales atravessa o multiverso e encontra uma nova equipa de heróis.", "Animação|Aventura", "8,6"),
        title("tt1160419", "Dune", "movie", "2021", "Paul Atreides chega a Arrakis, o planeta mais perigoso do universo.", "Ficção científica|Aventura", "8,0"),
        title("tt15239678", "Dune: Parte Dois", "movie", "2024", "Paul une-se aos Fremen numa luta pelo futuro de Arrakis.", "Ficção científica|Aventura", "8,5"),
        title("tt4574334", "Stranger Things", "series", "2016", "O desaparecimento de um rapaz revela uma experiência secreta e um mundo sombrio.", "Drama|Fantasia", "8,6"),
        title("tt13443470", "Wednesday", "series", "2022", "Wednesday Addams investiga mistérios na Academia Nevermore.", "Fantasia|Mistério", "8,0"),
        title("tt11198330", "House of the Dragon", "series", "2022", "A casa Targaryen aproxima-se de uma guerra pelo Trono de Ferro.", "Drama|Fantasia", "8,3"),
        title("tt1475582", "Sherlock", "series", "2010", "Sherlock Holmes resolve crimes em Londres com John Watson.", "Crime|Mistério", "9,1"),
        title("tt3322312", "Daredevil", "series", "2015", "Um advogado cego combate o crime nas ruas de Hell’s Kitchen.", "Ação|Crime", "8,6"),
        title("tt0468569", "O Cavaleiro das Trevas", "movie", "2008", "Batman enfrenta o Joker, que lança Gotham no caos.", "Ação|Crime", "9,0"),
        title("tt4154796", "Avengers: Endgame", "movie", "2019", "Os Vingadores unem-se para desfazer as consequências da catástrofe.", "Ação|Aventura", "8,4"),
        title("tt8111088", "The Mandalorian", "series", "2019", "Um caçador de recompensas solitário atravessa os limites da galáxia.", "Aventura|Ficção científica", "8,6"),
        title("tt9140554", "Loki", "series", "2021", "Loki descobre uma organização que controla as linhas temporais.", "Fantasia|Aventura", "8,2"),
    )
    val universes = listOf(
        Universe("Marvel", listOf("tt4154796", "tt9140554", "tt3322312", "tt9362722"), "tt4154796"),
        Universe("DC", listOf("tt0468569", "tt1877830"), "tt0468569"),
        Universe("Dune", listOf("tt1160419", "tt15239678"), "tt1160419"),
        Universe("Star Wars", listOf("tt8111088"), "tt8111088"),
        Universe("Spider-Verse", listOf("tt9362722"), "tt9362722"),
    )
}

class CatalogRepository {
    private val base = "https://v3-cinemeta.strem.io"

    private fun fetch(url: String): JSONObject {
        val connection = URL(url).openConnection() as HttpURLConnection
        connection.connectTimeout = 6000
        connection.readTimeout = 6000
        connection.setRequestProperty("Accept", "application/json")
        try {
            if (connection.responseCode !in 200..299) error("HTTP ${connection.responseCode}")
            return JSONObject(connection.inputStream.bufferedReader().use { it.readText() })
        } finally { connection.disconnect() }
    }

    suspend fun catalog(type: String, catalogId: String = "top"): List<Title> = withContext(Dispatchers.IO) {
        runCatching {
            val metas = fetch("$base/catalog/$type/$catalogId.json").getJSONArray("metas")
            (0 until minOf(metas.length(), 36)).mapNotNull { index -> parse(metas.getJSONObject(index), type) }
        }.getOrDefault(emptyList())
    }

    suspend fun detail(title: Title): Title = withContext(Dispatchers.IO) {
        runCatching {
            val meta = fetch("$base/meta/${title.type}/${title.id}.json").getJSONObject("meta")
            parse(meta, title.type)?.let { parsed ->
                parsed.copy(
                    name = title.name.takeIf { it.isNotBlank() } ?: parsed.name,
                    description = title.description.takeIf { it.length >= parsed.description.length } ?: parsed.description,
                    videos = (meta.optJSONArray("videos")?.let { array ->
                        (0 until array.length()).mapNotNull { i ->
                            val v = array.optJSONObject(i) ?: return@mapNotNull null
                            Episode(v.optInt("season", 1), v.optInt("episode", i + 1), v.optString("name", "Episódio ${i + 1}"), v.optString("overview"), v.optString("thumbnail"), v.optString("runtime"))
                        }
                    } ?: emptyList())
                )
            } ?: title
        }.getOrDefault(title)
    }

    suspend fun streams(title: Title, addonBase: String, episode: Episode? = null): List<Source> = withContext(Dispatchers.IO) {
        runCatching {
            if (!addonBase.startsWith("https://")) return@runCatching emptyList()
            val baseUrl = addonBase.removeSuffix("/manifest.json").trimEnd('/')
            val streamId = if (episode == null) title.id else "${title.id}:${episode.season}:${episode.number}"
            val array = fetch("$baseUrl/stream/${title.type}/$streamId.json").optJSONArray("streams") ?: return@runCatching emptyList()
            (0 until array.length()).mapNotNull { i ->
                val item = array.optJSONObject(i) ?: return@mapNotNull null
                val url = item.optString("url")
                if (!url.startsWith("https://")) return@mapNotNull null
                val name = item.optString("name", "Fonte ${i + 1}")
                Source(item.optString("title", name).lineSequence().firstOrNull()?.take(65) ?: name, name, url, Regex("(?i)(4k|2160p|1080p|720p|480p)").find(name)?.value ?: "Auto")
            }
        }.getOrDefault(emptyList())
    }

    private fun parse(meta: JSONObject, type: String): Title? {
        val id = meta.optString("imdb_id", meta.optString("id"))
        val name = meta.optString("name")
        if (id.isBlank() || name.isBlank()) return null
        val genres = meta.optJSONArray("genre")?.let { a -> (0 until a.length()).map { a.optString(it) } } ?: emptyList()
        val year = Regex("\\d{4}").find(meta.optString("released", meta.optString("year")))?.value ?: ""
        return Title(id, name, type, year, meta.optString("description"), genres,
            meta.optString("imdbRating"), meta.optString("poster", "https://images.metahub.space/poster/medium/$id/img"),
            meta.optString("background", "https://images.metahub.space/background/large/$id/img"),
            meta.optString("logo", "https://images.metahub.space/logo/medium/$id/img"), meta.optString("runtime"),
            cast = meta.optJSONArray("cast")?.let { a -> (0 until a.length()).map { a.optString(it) } } ?: emptyList(),
            directors = meta.optJSONArray("director")?.let { a -> (0 until a.length()).map { a.optString(it) } } ?: emptyList(),
            country = meta.optString("country"), awards = meta.optString("awards"),
            trailerId = meta.optJSONArray("trailerStreams")?.optJSONObject(0)?.optString("ytId") ?: meta.optJSONArray("trailers")?.optJSONObject(0)?.optString("source").orEmpty())
    }
}

class ReeloStore(context: Context) {
    private val prefs = context.getSharedPreferences("reelo_tv", Context.MODE_PRIVATE)
    var addonUrl: String
        get() = prefs.getString("addon_url", "") ?: ""
        set(value) { prefs.edit().putString("addon_url", value.trim()).apply() }
    var activeProfile: String
        get() = prefs.getString("active_profile", "") ?: ""
        set(value) { prefs.edit().putString("active_profile", value).apply() }

    fun profiles(): List<Profile> {
        val raw = prefs.getString("profiles", null) ?: return listOf(Profile("default", "Principal", 0xFFB22B36))
        return runCatching {
            val a = org.json.JSONArray(raw)
            (0 until a.length()).map { i -> val p = a.getJSONObject(i); Profile(p.getString("id"), p.getString("name"), p.getLong("color")) }
        }.getOrDefault(emptyList())
    }
    fun saveProfiles(profiles: List<Profile>) {
        val removed = profiles().map { it.id }.toSet() - profiles.map { it.id }.toSet()
        val editor = prefs.edit()
        removed.forEach { id ->
            prefs.all.keys.filter { it == "saved_$id" || it == "history_$id" || it.startsWith("progress_${id}_") }.forEach(editor::remove)
        }
        val a = org.json.JSONArray()
        profiles.forEach { p -> a.put(JSONObject().put("id", p.id).put("name", p.name).put("color", p.color)) }
        editor.putString("profiles", a.toString()).apply()
    }
    fun saved(profileId: String): Set<String> = prefs.getStringSet("saved_$profileId", emptySet()) ?: emptySet()
    fun toggleSaved(profileId: String, id: String): Set<String> {
        val result = saved(profileId).toMutableSet()
        if (!result.add(id)) result.remove(id)
        prefs.edit().putStringSet("saved_$profileId", result).apply()
        return result
    }
    fun progress(profileId: String, id: String): Long = prefs.getLong("progress_${profileId}_$id", 0)
    fun saveProgress(profileId: String, id: String, position: Long) { prefs.edit().putLong("progress_${profileId}_$id", position).apply() }
    fun history(profileId: String): List<WatchEntry> = runCatching {
        val a = org.json.JSONArray(prefs.getString("history_$profileId", "[]"))
        (0 until a.length()).mapNotNull { i ->
            val o = a.getJSONObject(i); val id = o.optString("id"); val name = o.optString("name")
            if (id.isBlank() || name.isBlank()) return@mapNotNull null
            val genres = o.optJSONArray("genres")?.let { g -> (0 until g.length()).map { g.optString(it) } } ?: emptyList()
            val t = Title(id, name, o.optString("type", "movie"), o.optString("year"), genres = genres, poster = o.optString("poster"), backdrop = o.optString("backdrop"), logo = o.optString("logo"))
            val ep = if (o.has("season") && o.has("episode")) Episode(o.optInt("season"), o.optInt("episode"), o.optString("episodeName")) else null
            WatchEntry(t, ep, o.optLong("position"), o.optLong("updatedAt"))
        }.sortedByDescending { it.updatedAt }
    }.getOrDefault(emptyList())
    fun saveWatch(profileId: String, title: Title, episode: Episode?, position: Long) {
        if (position <= 0) return
        val key = episode?.let { "${title.id}:${it.season}:${it.number}" } ?: title.id
        val item = JSONObject().put("id", title.id).put("name", title.name).put("type", title.type).put("year", title.year)
            .put("poster", title.poster).put("backdrop", title.backdrop).put("logo", title.logo)
            .put("genres", org.json.JSONArray(title.genres)).put("position", position).put("updatedAt", System.currentTimeMillis())
        episode?.let { item.put("season", it.season).put("episode", it.number).put("episodeName", it.name) }
        val all = org.json.JSONArray().put(item)
        history(profileId).filter { it.title.id != title.id }.take(49).forEach { entry ->
            val t = entry.title
            val o = JSONObject().put("id", t.id).put("name", t.name).put("type", t.type).put("year", t.year).put("poster", t.poster).put("backdrop", t.backdrop).put("logo", t.logo).put("genres", org.json.JSONArray(t.genres)).put("position", entry.position).put("updatedAt", entry.updatedAt)
            entry.episode?.let { o.put("season", it.season).put("episode", it.number).put("episodeName", it.name) }
            all.put(o)
        }
        prefs.edit().putLong("progress_${profileId}_$key", position).putString("history_$profileId", all.toString()).apply()
    }
}
