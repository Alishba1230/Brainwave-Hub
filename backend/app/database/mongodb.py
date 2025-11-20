from pymongo import MongoClient
from pymongo.database import Database
from app.core.config import settings

def get_database():
    client = MongoClient(settings.MONGO_URI)
    db = client['brainstorm_db']
    db.users.create_index('email', unique=True)
    db.users.create_index('phone_number', unique=True)
    db.sessions.create_index('created_by')
    db.sessions.create_index('is_public')
    db.sessions.create_index('title')
    db.sessions.create_index('ideas.refined_from')
    return db