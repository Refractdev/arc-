import XCTest

final class ArcUITests: XCTestCase {
    @MainActor func testSearchHidesNavigationWhileKeyboardIsVisible() {
        let app = XCUIApplication()
        app.launchArguments = ["--ui-testing"]
        app.launch()
        XCTAssertTrue(app.buttons["tab-search"].waitForExistence(timeout: 15))
        app.buttons["tab-search"].tap()
        let field = app.textFields["Filmes, séries, anime"]
        XCTAssertTrue(field.waitForExistence(timeout: 5))
        field.tap()
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 5))
        let hidden = expectation(for: NSPredicate(format: "exists == false"), evaluatedWith: app.buttons["tab-search"])
        wait(for: [hidden], timeout: 5)
        field.typeText("teste\n")
        XCTAssertTrue(app.buttons["tab-search"].waitForExistence(timeout: 5))
    }
    @MainActor func testNavigationAndSettings() throws {
        let app = XCUIApplication(); app.launchArguments = ["--ui-testing"]; app.launch()
        XCTAssertTrue(app.buttons["tab-home"].waitForExistence(timeout: 15))
        XCTAssertEqual(app.tabBars.count, 0, "Não deve existir uma barra nativa por baixo da barra Reelo")
        snapshot("01-home", app)
        app.buttons["tab-library"].tap()
        XCTAssertTrue(app.staticTexts["A tua lista começa aqui"].waitForExistence(timeout: 5))
        XCTAssertEqual(app.tabBars.count, 0, "A Lista não deve mostrar uma segunda barra")
        let explore = app.buttons["Explorar o catálogo"]
        app.swipeUp()
        XCTAssertTrue(explore.isHittable)
        XCTAssertLessThanOrEqual(explore.frame.maxY, app.buttons["tab-library"].frame.minY, "A barra não deve cobrir a última ação")
        app.buttons["Definições"].firstMatch.tap()
        XCTAssertTrue(app.navigationBars["Definições"].waitForExistence(timeout: 5))
        snapshot("02-settings", app)
        let version = app.staticTexts["Versão"]
        for _ in 0..<4 where !version.isHittable { app.swipeUp() }
        XCTAssertTrue(version.isHittable, "O fim das definições deve continuar acessível")
        XCTAssertLessThanOrEqual(version.frame.maxY, app.buttons["tab-library"].frame.minY)
        app.navigationBars.buttons.firstMatch.tap()
        app.buttons["tab-search"].tap()
        XCTAssertTrue(app.navigationBars["Pesquisar"].waitForExistence(timeout: 5))
        snapshot("03-search", app)
        app.buttons["tab-library"].tap(); snapshot("04-library", app)
        app.buttons["tab-cinema"].tap()
        XCTAssertTrue(app.buttons["Criar sala"].waitForExistence(timeout: 5))
        snapshot("05-cinema", app)
        app.buttons["tab-home"].tap()
        app.buttons["Universos"].firstMatch.tap()
        XCTAssertTrue(app.staticTexts["Marvel"].firstMatch.waitForExistence(timeout: 5))
        snapshot("06-universes", app)
        app.buttons.matching(NSPredicate(format: "label CONTAINS 'Marvel'")).firstMatch.tap()
        app.swipeUp()
        app.buttons.matching(NSPredicate(format: "label CONTAINS 'Avengers: Endgame'")).firstMatch.tap()
        XCTAssertTrue(app.buttons.matching(NSPredicate(format: "label CONTAINS 'Reproduzir'")).firstMatch.waitForExistence(timeout: 5))
        XCTAssertEqual(app.buttons.matching(identifier: "Voltar").count, 1)
        snapshot("07-title", app)
    }
    @MainActor func testAccessibilityLargeText() throws {
        let app = XCUIApplication(); app.launchArguments = ["--ui-testing", "-UIPreferredContentSizeCategoryName", "UICTContentSizeCategoryAccessibilityXXXL"]; app.launch()
        XCTAssertTrue(app.buttons["tab-home"].waitForExistence(timeout: 15))
        app.buttons["tab-cinema"].tap(); snapshot("08-large-text", app)
    }
    @MainActor private func snapshot(_ name: String, _ app: XCUIApplication) {
        let attachment = XCTAttachment(screenshot: app.screenshot()); attachment.name = name; attachment.lifetime = .keepAlways; add(attachment)
        let window = app.windows.firstMatch.frame
        for id in ["tab-home", "tab-cinema", "tab-search", "tab-library"] {
            let button = app.buttons[id]
            if button.isHittable { XCTAssertTrue(window.contains(button.frame), "Navigation must remain inside the window") }
        }
    }
}
