"""SQLAlchemy 2 ORM modelleri. Para alanlarının tamamı kuruş cinsinden tam sayıdır."""
from sqlalchemy import CheckConstraint, ForeignKey, Index, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.veritabani import Base


class Kullanici(Base):
    __tablename__ = "kullanicilar"

    id: Mapped[int] = mapped_column(primary_key=True)
    kullanici_adi: Mapped[str] = mapped_column(String(50), unique=True)
    sifre_ozeti: Mapped[str] = mapped_column(String(100))
    rol: Mapped[str] = mapped_column(String(20), default="kullanici")  # kullanici | yonetici

    hesaplar: Mapped[list["Hesap"]] = relationship(back_populates="kullanici", cascade="all, delete-orphan")
    kategoriler: Mapped[list["Kategori"]] = relationship(back_populates="kullanici", cascade="all, delete-orphan")
    butceler: Mapped[list["Butce"]] = relationship(cascade="all, delete-orphan")


class Hesap(Base):
    __tablename__ = "hesaplar"

    id: Mapped[int] = mapped_column(primary_key=True)
    kullanici_id: Mapped[int] = mapped_column(ForeignKey("kullanicilar.id", ondelete="CASCADE"), index=True)
    ad: Mapped[str] = mapped_column(String(60))
    tur: Mapped[str] = mapped_column(String(10))  # nakit | banka | kredi
    acilis_kurus: Mapped[int] = mapped_column(default=0)

    kullanici: Mapped[Kullanici] = relationship(back_populates="hesaplar")
    # Hesap silinince işlemleri de silinir (1–N, cascade).
    islemler: Mapped[list["Islem"]] = relationship(back_populates="hesap", cascade="all, delete-orphan")


class Kategori(Base):
    __tablename__ = "kategoriler"

    id: Mapped[int] = mapped_column(primary_key=True)
    # Boş (NULL) ise varsayılan kategoridir ve herkes görür.
    kullanici_id: Mapped[int | None] = mapped_column(ForeignKey("kullanicilar.id", ondelete="CASCADE"), index=True)
    ad: Mapped[str] = mapped_column(String(50))
    tur: Mapped[str] = mapped_column(String(10))  # gelir | gider

    kullanici: Mapped[Kullanici | None] = relationship(back_populates="kategoriler")


class Islem(Base):
    __tablename__ = "islemler"
    __table_args__ = (
        CheckConstraint("tutar_kurus > 0", name="ck_islem_tutar_pozitif"),
        Index("ix_islem_kullanici_tarih", "kullanici_id", "tarih"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    # kullanici_id hesaptan türetilebilir; yine de tutulur, sahiplik süzgecini tek koşula indirir.
    kullanici_id: Mapped[int] = mapped_column(ForeignKey("kullanicilar.id", ondelete="CASCADE"))
    hesap_id: Mapped[int] = mapped_column(ForeignKey("hesaplar.id", ondelete="CASCADE"), index=True)
    kategori_id: Mapped[int] = mapped_column(ForeignKey("kategoriler.id"), index=True)
    tutar_kurus: Mapped[int]
    tarih: Mapped[str] = mapped_column(String(10))  # ISO biçimi: 2026-11-23
    aciklama: Mapped[str] = mapped_column(String(200), default="")

    hesap: Mapped[Hesap] = relationship(back_populates="islemler")
    kategori: Mapped[Kategori] = relationship()

    @property
    def tur(self) -> str:
        return self.kategori.tur

    @property
    def kategori_ad(self) -> str:
        return self.kategori.ad

    @property
    def hesap_ad(self) -> str:
        return self.hesap.ad


class Butce(Base):
    __tablename__ = "butceler"
    __table_args__ = (
        # Kullanıcı + kategori + ay tekilliği veritabanı düzeyinde de korunur.
        UniqueConstraint("kullanici_id", "kategori_id", "ay", name="uq_butce_kullanici_kategori_ay"),
        CheckConstraint("sinir_kurus > 0", name="ck_butce_sinir_pozitif"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    kullanici_id: Mapped[int] = mapped_column(ForeignKey("kullanicilar.id", ondelete="CASCADE"), index=True)
    kategori_id: Mapped[int] = mapped_column(ForeignKey("kategoriler.id"))
    ay: Mapped[str] = mapped_column(String(7))  # 2026-11
    sinir_kurus: Mapped[int]

    kategori: Mapped[Kategori] = relationship()

    @property
    def kategori_ad(self) -> str:
        return self.kategori.ad
