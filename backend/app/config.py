from pydantic_settings import BaseSettings
 
class Settings(BaseSettings):
    supabase_url: str
    supabase_service_role_key: str
    gemini_api_key: str = ""
    groq_api_key: str = ""
    chroma_db_path: str = "./chroma_amendments"
 
    class Config:
        env_file = ".env"
        extra = "ignore"
 
settings = Settings()
