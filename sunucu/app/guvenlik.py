"""Şifre özetleme (bcrypt), JWT üretme/çözme (PyJWT) ve rol bağımlılıkları."""
from datetime import UTC, datetime, timedelta
from typing import Annotated

import bcrypt
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.ayarlar import ayarlar
from app.modeller import Kullanici
from app.veritabani import get_db

oauth2_semasi = OAuth2PasswordBearer(tokenUrl="/auth/token")


def sifre_ozetle(sifre: str) -> str:
    return bcrypt.hashpw(sifre.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def sifre_dogrula(sifre: str, ozet: str) -> bool:
    return bcrypt.checkpw(sifre.encode("utf-8"), ozet.encode("utf-8"))


def token_uret(kullanici: Kullanici) -> str:
    simdi = datetime.now(UTC)
    yuk = {
        "sub": str(kullanici.id),
        "rol": kullanici.rol,
        "iat": simdi,
        "exp": simdi + timedelta(minutes=ayarlar.token_sure_dakika),
    }
    return jwt.encode(yuk, ayarlar.secret_key, algorithm=ayarlar.algoritma)


_YETKISIZ = HTTPException(
    status_code=status.HTTP_401_UNAUTHORIZED,
    detail="Oturum geçersiz ya da süresi dolmuş",
    headers={"WWW-Authenticate": "Bearer"},
)


def mevcut_kullanici(
    token: Annotated[str, Depends(oauth2_semasi)],
    db: Annotated[Session, Depends(get_db)],
) -> Kullanici:
    try:
        yuk = jwt.decode(token, ayarlar.secret_key, algorithms=[ayarlar.algoritma])
        kullanici_id = int(yuk["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        raise _YETKISIZ from None
    kullanici = db.get(Kullanici, kullanici_id)
    if kullanici is None:
        raise _YETKISIZ
    return kullanici


def kullanici_gerekli(kullanici: Annotated[Kullanici, Depends(mevcut_kullanici)]) -> Kullanici:
    """Kişisel finans verisine yalnız 'kullanici' rolü erişir; yönetici bile erişemez."""
    if kullanici.rol != "kullanici":
        raise HTTPException(status_code=403, detail="Bu işlem yalnız kullanıcı hesapları içindir")
    return kullanici


def yonetici_gerekli(kullanici: Annotated[Kullanici, Depends(mevcut_kullanici)]) -> Kullanici:
    if kullanici.rol != "yonetici":
        raise HTTPException(status_code=403, detail="Yetkiniz yok")
    return kullanici
