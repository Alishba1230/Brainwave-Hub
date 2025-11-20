from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime

class Vote(BaseModel):
    user: str
    vote_type: str = Field(..., pattern='^(up|down)$')

class Comment(BaseModel):
    content: str
    created_by: str
    created_at: datetime = datetime.utcnow()

class Idea(BaseModel):
    idea_id: Optional[str] = None
    idea: str
    idea_description: str
    created_by: str
    created_at: datetime = datetime.utcnow()
    votes: List[Vote] = []
    comments: List[Comment] = []
    refined_from: Optional[str] = None
    linked_to: Optional[str] = None
    refinement_description: Optional[str] = None

class SessionBase(BaseModel):
    title: str
    description: Optional[str] = None
    is_public: bool = True

class SessionCreate(SessionBase):
    pass

class SessionUpdate(SessionBase):
    title: Optional[str] = None
    is_public: Optional[bool] = None

class Session(SessionBase):
    id: Optional[str] = None
    created_by: str
    created_at: datetime = datetime.utcnow()
    participants: List[str] = []
    ideas: List[Idea] = []