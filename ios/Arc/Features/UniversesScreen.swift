import SwiftUI

struct Universe: Codable, Identifiable {
    var id: String
    var name: String
    var backdrop: String
    var items: [MetaPreview]
    static let all: [Universe] = {
        guard let url = Bundle.main.url(forResource: "universes", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let values = try? JSONDecoder().decode([Universe].self, from: data) else { return [] }
        return values
    }()
}

struct UniversesScreen: View {
    @State private var type = "all"

    private var universes: [Universe] { Universe.all }

    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 20) {
                if universes.isEmpty {
                    ContentUnavailableView("Sem universos", systemImage: "globe.europe.africa")
                } else {
                    LazyVGrid(columns: [GridItem(.adaptive(minimum: 160), spacing: 14)], spacing: 14) {
                        ForEach(universes) { universe in
                            NavigationLink {
                                UniverseDetail(universe: universe, initialType: type)
                            } label: {
                                UniverseCard(
                                    name: universe.name,
                                    count: universe.items.count,
                                    imageURL: URL(string: universe.backdrop),
                                    width: 170
                                )
                            }
                            .buttonStyle(.pressableCard)
                        }
                    }
                    .padding(.horizontal, 20)
                }
            }
            .padding(.vertical, 16)
        }
        .floatingTabClearance()
        .navigationTitle("Universos")
        .navigationBarTitleDisplayMode(.inline)
        .background(Theme.background)
    }
}

struct UniverseDetail: View {
    let universe: Universe
    var initialType = "all"
    @State private var type = "all"

    private var items: [MetaPreview] {
        universe.items.filter { type == "all" || $0.type == type }
    }

    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 18) {
                ZStack(alignment: .bottomLeading) {
                    AsyncPoster(url: URL(string: universe.backdrop), width: 1800)
                        .frame(height: 230)
                    LinearGradient(colors: [.clear, .black.opacity(0.9)], startPoint: .top, endPoint: .bottom)
                    VStack(alignment: .leading, spacing: 4) {
                        Text(universe.name).font(.largeTitle.bold())
                        Text("\(universe.items.count) títulos").font(.subheadline).foregroundStyle(.secondary)
                    }
                    .padding(20)
                }
                .frame(height: 230)
                .clipped()

                MediaTypePicker(selection: $type).padding(.horizontal, 20)

                if items.isEmpty {
                    ContentUnavailableView("Sem títulos", systemImage: "film")
                } else {
                    MediaGrid(items: items)
                }
            }
            .padding(.bottom, 24)
        }
        .floatingTabClearance()
        .navigationTitle(universe.name)
        .navigationBarTitleDisplayMode(.inline)
        .background(Theme.background)
        .onAppear { type = initialType }
    }
}
