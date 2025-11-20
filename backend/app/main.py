from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.v1 import auth, users, sessions, websockets
from app.api.v1.websockets import socket_app
import logging

  # Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI()

  # Re-enable CORS middleware for REST API only
app.add_middleware(
      CORSMiddleware,
      allow_origins=["http://localhost:8080"],  # Match socketio origins
      allow_headers=["*"],
      allow_credentials=True,
      allow_methods=["*"],  # Allow all methods
      
          # Allow all headers
  )

  # Mount the socket.io app
app.mount('/socket.io', socket_app)

  # Include all your API routers
app.include_router(auth.router, prefix='/api/v1/auth', tags=['auth'])
app.include_router(users.router, prefix='/api/v1/users', tags=['users'])
app.include_router(sessions.router, prefix='/api/v1/sessions', tags=['sessions'])

@app.get('/')
async def root():
      return {'message': 'Welcome to the Brainstorm Platform API'}

if __name__ == "__main__":
      logger.info("Starting server...")
      import uvicorn
      uvicorn.run(app, host="0.0.0.0", port=8000, reload=True)