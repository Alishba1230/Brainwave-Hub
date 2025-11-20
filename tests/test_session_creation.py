from pages.login_page import LoginPage
from pages.dashboard_page import DashboardPage

def test_create_public_session(driver):
    login_page = LoginPage(driver)
    dashboard_page = DashboardPage(driver)
    
    login_page.navigate()
    login_page.login("wsuser@example.com", "Test1234!")
    
    dashboard_page.create_public_session("Test Public Session", "Test description for public session")
    assert "Test Public Session" in driver.page_source
    driver.save_screenshot("tests/screenshots/session_created.png")