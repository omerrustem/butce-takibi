"""Veritabanı bağlantısı, oturum üretici ve bildirimsel taban sınıf."""
from collections.abc import Iterator

from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.ayarlar import ayarlar

motor = create_engine(ayarlar.veritabani_url, connect_args={"check_same_thread": False})
OturumUretici = sessionmaker(bind=motor, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


@event.listens_for(Engine, "connect")
def _sqlite_yabanci_anahtar(dbapi_baglanti, _kayit) -> None:
    # SQLite yabancı anahtar ve ON DELETE CASCADE kurallarını varsayılan olarak uygulamaz.
    imlec = dbapi_baglanti.cursor()
    imlec.execute("PRAGMA foreign_keys=ON")
    imlec.close()


def get_db() -> Iterator[Session]:
    db = OturumUretici()
    try:
        yield db
    finally:
        db.close()
