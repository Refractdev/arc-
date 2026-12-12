import Foundation

enum SeriesCredits {
    struct Credit: Decodable, Identifiable {
        struct Person: Decodable {
            struct Image: Decodable { let medium: URL? }
            let id: Int
            let name: String
            let image: Image?
        }

        let person: Person
        let character: Person
        var id: String { "\(person.id):\(character.id)" }
    }

    private struct Show: Decodable { let id: Int }

    static func fetch(imdbID: String) async -> [Credit] {
        guard imdbID.range(of: #"^tt[0-9]+$"#, options: .regularExpression) != nil,
              let lookup = URL(string: "https://api.tvmaze.com/lookup/shows?imdb=\(imdbID)") else { return [] }
        do {
            let (data, response) = try await URLSession.shared.data(for: URLRequest(url: lookup, timeoutInterval: 5))
            guard (response as? HTTPURLResponse)?.statusCode == 200 else { return [] }
            let show = try JSONDecoder().decode(Show.self, from: data)
            guard let castURL = URL(string: "https://api.tvmaze.com/shows/\(show.id)/cast") else { return [] }
            let (cast, castResponse) = try await URLSession.shared.data(for: URLRequest(url: castURL, timeoutInterval: 5))
            guard (castResponse as? HTTPURLResponse)?.statusCode == 200 else { return [] }
            return try JSONDecoder().decode([Credit].self, from: cast)
        } catch {
            return []
        }
    }
}
