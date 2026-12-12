import SwiftUI

struct Universe: Codable, Identifiable {
    var id: String
    var name: String
    var backdrop: String
    var items: [MetaPreview]
    static let all: [Universe] = {
        guard let url = Bundle.main.url(forResource: "universes", withExtension: "json"), let data = try? Data(contentsOf: url), let values = try? JSONDecoder().decode([Universe].self, from: data) else { return [] }
        return values
    }()
}
struct UniversesScreen: View {
    @State private var selected = Universe.all.first?.id ?? ""
    @State private var type = "all"
    private var universe: Universe? { Universe.all.first { $0.id == selected } }
    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 20) {
                if let universe {
                    AsyncPoster(url: URL(string: universe.backdrop)).aspectRatio(16 / 9, contentMode: .fit).clipped()
                    VStack(alignment: .leading, spacing: 6) { Text(universe.name).font(.largeTitle.bold()); Text("\(universe.items.count) títulos").foregroundStyle(.secondary) }.padding(.horizontal, 20)
                }
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack { ForEach(Universe.all) { u in Button(u.name) { selected = u.id }.buttonStyle(.bordered).tint(selected == u.id ? Theme.accent : .gray) } }.padding(.horizontal, 20)
                }
                MediaTypePicker(selection: $type).padding(.horizontal, 20)
                if let universe { MediaGrid(items: universe.items.filter { type == "all" || $0.type == type }, minimum: 104) }
            }.padding(.bottom, 20)
        }.navigationTitle("Universos").navigationBarTitleDisplayMode(.inline)
    }
}
