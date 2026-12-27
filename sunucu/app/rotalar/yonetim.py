"""Yönetici rotaları. Yönetici yalnız varsayılan kategorileri ve anonim sayıları görür;
kullanıcıların işlemlerine, hesaplarına ya da bütçelerine erişemez (bilinçli gizlilik kararı)."""
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.guvenlik import yonetici_gerekli
from app.modeller import Butce, Hesap, Islem, Kategori, Kullanici
from app.semalar import KategoriCikti, KategoriGirdi, YonetimOzeti
from app.servis import kategori_cikti
from app.veritabani import get_db

router = APIRouter(prefix="/yonetim", tags=["Yönetim"], dependencies=[Depends(yonetici_gerekli)])
Db = Annotated[Session, Depends(get_db)]


def _ayni_ad_var_mi(db: Session, ad: str, tur: str, haric_id: int | None = None) -> bool:
    stmt = select(Kategori.id).where(
        Kategori.kullanici_id.is_(None), func.lower(Kategori.ad) == ad.lower(), Kategori.tur == tur
    )
    if haric_id is not None:
        stmt = stmt.where(Kategori.id != haric_id)
    return db.execute(stmt).first() is not None


@router.get("/kategoriler", response_model=list[KategoriCikti])
def varsayilanlari_listele(db: Db):
    stmt = select(Kategori).where(Kategori.kullanici_id.is_(None)).order_by(Kategori.tur, Kategori.ad)
    return [kategori_cikti(k) for k in db.execute(stmt).scalars()]


@router.post("/kategoriler", response_model=KategoriCikti, status_code=status.HTTP_201_CREATED)
def varsayilan_ekle(veri: KategoriGirdi, db: Db):
    if _ayni_ad_var_mi(db, veri.ad, veri.tur):
        raise HTTPException(status_code=409, detail="Bu adla bir varsayılan kategori zaten var")
    kategori = Kategori(kullanici_id=None, ad=veri.ad.strip(), tur=veri.tur)
    db.add(kategori)
    db.commit()
    return kategori_cikti(kategori)


@router.put("/kategoriler/{kategori_id}", response_model=KategoriCikti)
def varsayilan_guncelle(kategori_id: int, veri: KategoriGirdi, db: Db):
    kategori = db.get(Kategori, kategori_id)
    if kategori is None or kategori.kullanici_id is not None:
        # Kullanıcıya özel kategoriler yöneticiye "yok"tur.
        raise HTTPException(status_code=404, detail="Kategori bulunamadı")
    if _ayni_ad_var_mi(db, veri.ad, veri.tur, haric_id=kategori.id):
        raise HTTPException(status_code=409, detail="Bu adla bir varsayılan kategori zaten var")
    if veri.tur != kategori.tur:
        kullanimda = db.execute(select(Islem.id).where(Islem.kategori_id == kategori.id).limit(1)).first()
        if kullanimda is not None:
            raise HTTPException(status_code=409, detail="Kullanımdaki kategorinin türü değiştirilemez")
    kategori.ad, kategori.tur = veri.ad.strip(), veri.tur
    db.commit()
    return kategori_cikti(kategori)


@router.get("/ozet", response_model=YonetimOzeti)
def ozet(db: Db):
    """Yalnız sayılar: kişisel veri ya da tutar içermez."""
    return YonetimOzeti(
        kullanici_sayisi=db.scalar(select(func.count()).select_from(Kullanici).where(Kullanici.rol == "kullanici")) or 0,
        hesap_sayisi=db.scalar(select(func.count()).select_from(Hesap)) or 0,
        islem_sayisi=db.scalar(select(func.count()).select_from(Islem)) or 0,
        butce_sayisi=db.scalar(select(func.count()).select_from(Butce)) or 0,
        varsayilan_kategori_sayisi=db.scalar(
            select(func.count()).select_from(Kategori).where(Kategori.kullanici_id.is_(None))
        ) or 0,
    )
