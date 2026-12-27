"""Kayıt, giriş (OAuth2 password akışı) ve oturum bilgisi."""
import time
from collections import defaultdict, deque
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.guvenlik import mevcut_kullanici, sifre_dogrula, sifre_ozetle, token_uret
from app.modeller import Kullanici
from app.semalar import KayitGirdi, KullaniciCikti, TokenCikti
from app.veritabani import get_db

router = APIRouter(prefix="/auth", tags=["Kimlik"])

# Basit hız sınırlama: aynı IP'den 60 saniyede en fazla 5 başarısız giriş denemesi.
DENEME_SINIRI = 5
DENEME_PENCERESI = 60.0
_basarisiz_denemeler: dict[str, deque[float]] = defaultdict(deque)


def _deneme_kontrol(ip: str) -> None:
    simdi = time.monotonic()
    kuyruk = _basarisiz_denemeler[ip]
    while kuyruk and simdi - kuyruk[0] > DENEME_PENCERESI:
        kuyruk.popleft()
    if len(kuyruk) >= DENEME_SINIRI:
        raise HTTPException(status_code=429, detail="Çok fazla başarısız deneme, bir dakika sonra tekrar deneyin")


@router.post("/kayit", response_model=KullaniciCikti, status_code=status.HTTP_201_CREATED)
def kayit(veri: KayitGirdi, db: Annotated[Session, Depends(get_db)]) -> Kullanici:
    mevcut = db.execute(select(Kullanici).where(Kullanici.kullanici_adi == veri.kullanici_adi)).first()
    if mevcut is not None:
        raise HTTPException(status_code=409, detail="Bu kullanıcı adı alınmış")
    # Rol istemciden alınmaz: kayıt olan herkes 'kullanici' olur.
    kullanici = Kullanici(kullanici_adi=veri.kullanici_adi, sifre_ozeti=sifre_ozetle(veri.sifre), rol="kullanici")
    db.add(kullanici)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Bu kullanıcı adı alınmış") from None
    return kullanici


@router.post("/token", response_model=TokenCikti)
def token(
    request: Request,
    form: Annotated[OAuth2PasswordRequestForm, Depends()],
    db: Annotated[Session, Depends(get_db)],
) -> TokenCikti:
    ip = request.client.host if request.client else "bilinmiyor"
    _deneme_kontrol(ip)
    kullanici = db.execute(select(Kullanici).where(Kullanici.kullanici_adi == form.username)).scalar_one_or_none()
    if kullanici is None or not sifre_dogrula(form.password, kullanici.sifre_ozeti):
        _basarisiz_denemeler[ip].append(time.monotonic())
        raise HTTPException(
            status_code=401, detail="Kullanıcı adı ya da şifre hatalı", headers={"WWW-Authenticate": "Bearer"}
        )
    _basarisiz_denemeler.pop(ip, None)
    return TokenCikti(access_token=token_uret(kullanici))


@router.get("/ben", response_model=KullaniciCikti)
def ben(kullanici: Annotated[Kullanici, Depends(mevcut_kullanici)]) -> Kullanici:
    return kullanici
