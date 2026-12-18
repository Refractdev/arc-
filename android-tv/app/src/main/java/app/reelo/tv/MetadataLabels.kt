package app.reelo.tv

internal fun localizedCountries(value: String): String {
    val names = mapOf("Canada" to "Canadá", "United States" to "Estados Unidos", "United Kingdom" to "Reino Unido", "France" to "França", "Germany" to "Alemanha", "Japan" to "Japão", "Spain" to "Espanha", "Italy" to "Itália")
    return value.split(",").joinToString(", ") { names[it.trim()] ?: it.trim() }
}

internal fun localizedAwards(value: String): String {
    val match = Regex("Won (\\d+) Oscars?\\. (\\d+) wins? & (\\d+) nominations? total").matchEntire(value)
    return match?.let { "${it.groupValues[1]} Óscares · ${it.groupValues[2]} prémios · ${it.groupValues[3]} nomeações" } ?: value
}
