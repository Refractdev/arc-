import XCTest

final class ArcUITests: XCTestCase {
    @MainActor func testNavigationAndSettings() throws {
        let app = XCUIApplication(); app.launchArguments = ["--ui-testing"]; app.launch()
        XCTAssertTrue(app.tabBars.buttons["Início"].waitForExistence(timeout: 15))
        snapshot("01-home", app)
        app.tabBars.buttons["Lista"].tap()
        app.buttons["Definições"].firstMatch.tap()
        XCTAssertTrue(app.navigationBars["Definições"].waitForExistence(timeout: 5))
        snapshot("02-settings", app)
        app.navigationBars.buttons.firstMatch.tap()
        app.tabBars.buttons["Pesquisar"].tap()
        XCTAssertTrue(app.navigationBars["Pesquisar"].waitForExistence(timeout: 5))
        snapshot("03-search", app)
        app.tabBars.buttons["Lista"].tap(); snapshot("04-library", app)
        app.tabBars.buttons["Sala"].tap()
        XCTAssertTrue(app.buttons["Criar sala"].waitForExistence(timeout: 5))
        snapshot("05-cinema", app)
        app.tabBars.buttons["Início"].tap()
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
        XCTAssertTrue(app.tabBars.buttons["Início"].waitForExistence(timeout: 15))
        app.tabBars.buttons["Sala"].tap(); snapshot("08-large-text", app)
    }
    @MainActor private func snapshot(_ name: String, _ app: XCUIApplication) {
        let attachment = XCTAttachment(screenshot: app.screenshot()); attachment.name = name; attachment.lifetime = .keepAlways; add(attachment)
        let window = app.windows.firstMatch.frame
        for button in app.tabBars.buttons.allElementsBoundByIndex where button.isHittable { XCTAssertTrue(window.intersects(button.frame), "Navigation must remain inside the window") }
    }
}
