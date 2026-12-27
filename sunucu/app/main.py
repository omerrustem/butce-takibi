"""FastAPI uygulaması: çalıştırmak için `uvicorn app.main:app --reload`."""
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app.ayarlar import ayarlar
from app.rotalar import auth, butceler, hesaplar, islemler, kategoriler, raporlar, yonetim
from app.veritabani import Base, motor


@asynccontextmanager
async def yasam_dongusu(_app: FastAPI):
    Base.metadata.create_all(motor)
    yield


app = FastAPI(title="Kişisel Bütçe Takibi API", version="1.0.0", lifespan=yasam_dongusu)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ayarlar.cors_kaynaklari,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
    expose_headers=["Content-Disposition"],
)


@app.middleware("http")
async def guvenlik_basliklari(request: Request, call_next):
    """Ek puan (E1): temel güvenlik başlıkları."""
    yanit = await call_next(request)
    yanit.headers["X-Content-Type-Options"] = "nosniff"
    yanit.headers["X-Frame-Options"] = "DENY"
    yanit.headers["Referrer-Policy"] = "no-referrer"
    return yanit


for modul in (auth, hesaplar, kategoriler, islemler, butceler, raporlar, yonetim):
    app.include_router(modul.router)


@app.get("/", tags=["Genel"])
def kok() -> dict[str, str]:
    return {"mesaj": "Kişisel Bütçe Takibi API çalışıyor", "belgeler": "/docs"}
