from pages.login_page import LoginPage
from pages.session_page import SessionPage

def test_submit_idea(driver):
    login_page = LoginPage(driver)
    session_page = SessionPage(driver)
    
    login_page.navigate()
    login_page.login("wsuser@example.com", "Test1234!")
    
    session_page.navigate_to_session("68d2ea6f1681ba49be48f75f")
    session_page.submit_idea("Test Idea", "This is a test idea description.")
    assert "Test Idea" in driver.page_source
    driver.save_screenshot("tests/screenshots/idea_submitted.png")