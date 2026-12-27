from fastapi import APIRouter

from app.semalar import AylikRapor
from app.servis import Servis

router = APIRouter(prefix="/raporlar", tags=["Raporlar"])


@router.get("/aylik", response_model=AylikRapor)
def aylik(ay: str, servis: Servis):
    """Toplam gelir/gider/net ve kategori başına harcama; ay biçimi elle doğrulanır (yanlışsa 422)."""
    return servis.aylik_rapor(ay)
