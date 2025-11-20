from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

class DashboardPage:
    def __init__(self, driver):
        self.driver = driver
        self.wait = WebDriverWait(driver, 10)
        self.create_public_session_button = (By.ID, "createPublicSession")
        self.session_title_input = (By.ID, "sessionTitleInputModal")
        self.session_description_input = (By.ID, "sessionDescriptionInputModal")
        self.submit_session_button = (By.ID, "submitPublicSession")

    def create_public_session(self, title, description):
        self.wait.until(EC.element_to_be_clickable(self.create_public_session_button)).click()
        self.wait.until(EC.presence_of_element_located(self.session_title_input)).send_keys(title)
        self.driver.find_element(*self.session_description_input).send_keys(description)
        self.driver.find_element(*self.submit_session_button).click()
        self.wait.until(EC.presence_of_element_located((By.XPATH, f"//p[contains(text(), '{title}')]")))