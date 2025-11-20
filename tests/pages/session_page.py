from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

class SessionPage:
    def __init__(self, driver):
        self.driver = driver
        self.wait = WebDriverWait(driver, 10)
        self.idea_title_input = (By.ID, "ideaTitleInput")
        self.idea_description_input = (By.ID, "ideaDescriptionInput")
        self.submit_idea_button = (By.ID, "submitIdea")
        self.ai_insights_div = (By.ID, "aiInsightsDiv")
        self.insight_card = (By.CLASS_NAME, "insight-card")

    def navigate_to_session(self, session_id):
        self.driver.get(f"http://localhost:8080/session.html?sessionId={session_id}")

    def submit_idea(self, title, description):
        self.wait.until(EC.presence_of_element_located(self.idea_title_input)).send_keys(title)
        self.driver.find_element(*self.idea_description_input).send_keys(description)
        self.driver.find_element(*self.submit_idea_button).click()
        self.wait.until(EC.presence_of_element_located((By.XPATH, f"//h3[contains(text(), '{title}')]")))

    def verify_ai_insights(self):
        return self.wait.until(EC.presence_of_element_located(self.insight_card))