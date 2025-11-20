from pages.login_page import LoginPage

def test_successful_login(driver):
    login_page = LoginPage(driver)
    login_page.navigate()
    login_page.login("wsuser@example.com", "Test1234!")
    assert "dashboard.html" in driver.current_url
    driver.save_screenshot("tests/screenshots/login_success.png")