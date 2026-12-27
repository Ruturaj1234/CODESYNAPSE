import os
from pydantic_settings import BaseSettings
from typing import List


class Settings(BaseSettings):
    gemini_api_key: str = ""
    firebase_service_account_path: str = "./firebase-service-account.json"
    host: str = "0.0.0.0"
    port: int = 8000
    environment: str = "development"

    # Docker Execution — runtime limits (per program run)
    docker_timeout: int = 20
    docker_mem_limit: str = "256m"
    docker_cpu_quota: int = 100000

    # Docker Execution — compile stage needs far more headroom (javac/g++ memory + CPU)
    docker_compile_timeout: int = 180
    docker_compile_mem: str = "1g"
    docker_compile_cpu: int = 300000

    cors_origins: str = "http://localhost:5173,http://localhost:3000"

    # Admin credentials — set these in .env, never hardcode
    admin_email: str = "admin@codesynapse.dev"
    admin_password: str = "Admin@CodeSynapse2024"
    admin_name: str = "Platform Admin"

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",")]

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
