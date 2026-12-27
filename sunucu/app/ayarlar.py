"""Uygulama ayarları: değerler .env dosyasından ya da ortam değişkenlerinden okunur."""
from pydantic_settings import BaseSettings, SettingsConfigDict


class Ayarlar(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    secret_key: str  # zorunlu: .env içinde SECRET_KEY=...
    algoritma: str = "HS256"
    token_sure_dakika: int = 60
    veritabani_url: str = "sqlite:///./butce.db"
    cors_kaynaklari: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]


ayarlar = Ayarlar()
