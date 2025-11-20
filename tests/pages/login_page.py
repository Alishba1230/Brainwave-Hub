from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

class LoginPage:
    def __init__(self, driver):
        self.driver = driver
        self.wait = WebDriverWait(driver, 10)
        self.url = "http://localhost:8080/signin.html"
        self.email_input = (By.ID, "signInEmail")
        self.password_input = (By.ID, "signInPassword")
        self.submit_button = (By.ID, "submitSignIn")

    def navigate(self):
        self.driver.get(self.url)

    def login(self, email, password):
        self.wait.until(EC.presence_of_element_located(self.email_input)).send_keys(email)
        self.driver.find_element(*self.password_input).send_keys(password)
        self.driver.find_element(*self.submit_button).click()
        self.wait.until(EC.url_contains("dashboard.html"))