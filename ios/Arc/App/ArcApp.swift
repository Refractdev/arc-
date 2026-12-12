import SwiftUI
import SwiftData

@main
struct ArcApp: App {
    @StateObject private var app = AppStore()
    @StateObject private var addons = AddonStore()
    @StateObject private var room = CinemaSession()
    private let storage: Result<ModelContainer, Error> = Result {
        try ModelContainer(for: LibraryItem.self, ProgressEntry.self, HistoryEntry.self, AddonRecord.self, configurations: ModelConfiguration(isStoredInMemoryOnly: ProcessInfo.processInfo.arguments.contains("--ui-testing")))
    }
    var body: some Scene {
        WindowGroup {
            switch storage {
            case .success(let container):
                RootTabView()
                    .environmentObject(app).environmentObject(addons).environmentObject(room)
                    .modelContainer(container)
                    .preferredColorScheme(.dark)
                    .task {
                        app.configure(container.mainContext); addons.configure(container.mainContext)
                        if ProcessInfo.processInfo.arguments.contains("--ui-testing") {
                            addons.seedPreviewCatalog()
                        } else { await addons.loadIfNeeded() }
                    }
            case .failure:
                ContentUnavailableView("Não foi possível abrir os dados", systemImage: "externaldrive.badge.exclamationmark", description: Text("Fecha e volta a abrir a app. Os teus dados não foram apagados."))
            }
        }
    }
}
