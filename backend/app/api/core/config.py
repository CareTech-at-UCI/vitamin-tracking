"""
Configuration for the API

loads environment variables and handles settings for the API.
"""

from __future__ import annotations

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
    )

    # Supabase
    supabase_url: str
    supabase_anon_key: str
    supabase_service_role_key: str

    # API
    enable_workshop: bool = False
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    # Roboflow
    roboflow_api_url: str = "https://serverless.roboflow.com"
    roboflow_api_key: str

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()