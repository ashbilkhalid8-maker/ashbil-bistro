from sqlalchemy import create_engine,text
from sqlalchemy.orm import sessionmaker, declarative_base





from fastapi import Depends
engine = create_engine("postgresql+psycopg://postgres:goodtimes2026@127.0.0.1:5000/ashbil_bistro")
with engine.connect() as conn:
    print(conn.execute(text("SELECT version()")).scalar())
SessionLocal = sessionmaker(bind=engine)
db = SessionLocal() 
Base = declarative_base() 
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()