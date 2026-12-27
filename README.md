# Bütçem — Kişisel Bütçe Takibi

**Ömer Rüstem Kılıçarslan**, 425848 · [Demo videosu](https://youtu.be/e0admGusll8) · [Rapor](docs/RAPOR.pdf)

WP (IST4017) dönem projesi, **Proje 5**. Kullanıcılar hesaplarını (nakit, banka, kredi) tanımlar, gelir ve giderlerini kategorilere göre kaydeder, kategori başına aylık bütçe sınırı koyup doluluğunu izler. Verinin tamamı kişiseldir: bir kullanıcı başkasının tek bir kaydını bile göremez. Yönetici yalnız varsayılan kategorileri yönetir ve anonim sayıları görür.

**Yığın:** React 19 + TypeScript (Vite, react-router) · düz CSS (Flexbox/Grid) · Python 3.12 + FastAPI + Pydantic 2 · SQLAlchemy 2 (`select()`) + SQLite · bcrypt + PyJWT + OAuth2 password akışı + pydantic-settings · pytest + TestClient.

```
butce-takibi/
├── sunucu/                 FastAPI arka uç
│   ├── app/
│   │   ├── main.py         uygulama, CORS, güvenlik başlıkları
│   │   ├── ayarlar.py      .env okuma (pydantic-settings)
│   │   ├── veritabani.py   motor, oturum, Base, get_db
│   │   ├── modeller.py     ORM modelleri (5 tablo)
│   │   ├── semalar.py      Pydantic girdi/çıktı modelleri (camelCase)
│   │   ├── guvenlik.py     bcrypt, JWT, rol bağımlılıkları
│   │   ├── servis.py       ButceServisi: sahiplik süzgeçli veri katmanı
│   │   ├── tohum.py        python -m app.tohum
│   │   └── rotalar/        auth, hesaplar, kategoriler, islemler, butceler, raporlar, yonetim
│   └── tests/              37 pytest testi
├── istemci/                React ön yüz
│   └── src/
│       ├── api/            istekGonder + tipli servis fonksiyonları
│       ├── baglam/         OturumBaglami (Context) + useOturum
│       ├── kancalar/       useYukle (özel hook, AbortController)
│       ├── bilesenler/     Yerlesim, KorumaliRota, ButceCubugu, AySecici, Sayfalama, Durumlar
│       ├── sayfalar/       10 sayfa
│       └── yardimcilar/    para.ts (kuruş ↔ TL), tarih.ts
└── docs/                   rapor (PDF) ve ekran görüntüleri
```

## Kurulum

Gerekenler: **Python 3.12**, **Node.js 24 LTS** (en az 22) ve npm.

### 1. Arka uç

```bash
cd sunucu
python3.12 -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                 # Windows: copy .env.example .env
```

`.env` içindeki `SECRET_KEY` değerini uzun, rastgele bir metinle değiştirin. Üretmek için:

```bash
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

### 2. Ön yüz

```bash
cd istemci
npm install
cp .env.example .env                 # isteğe bağlı; varsayılan API adresi http://localhost:8000
```

## Çalıştırma

İki ayrı terminalde:

```bash
# Terminal 1 — arka uç (sunucu/ içinde, sanal ortam etkin)
python -m app.tohum                  # veritabanını sıfırlar ve örnek veriyi yükler
uvicorn app.main:app --reload        # http://localhost:8000  (Swagger: /docs)

# Terminal 2 — ön yüz (istemci/ içinde)
npm run dev                          # http://localhost:5173
```

### Testler ve denetimler

```bash
cd sunucu && pytest -v               # 37 test
cd istemci && npx tsc --noEmit -p tsconfig.app.json && npm run build
```

## Deneme hesapları

`python -m app.tohum` sonrası (yalnız yerel geliştirme içindir):

| Rol | Kullanıcı adı | Şifre | Not |
|---|---|---|---|
| yonetici | `yonetici` | `Yonetici123` | Varsayılan kategoriler + anonim özet |
| kullanici | `ayse` | `Ayse12345` | 3 hesap, iki aylık işlem, bütçeler (%85 turuncu, %105 kırmızı, %40 normal) |
| kullanici | `mehmet` | `Mehmet12345` | Az veri; Ayşe'nin verisini göremediğini denemek için |

Kayıt sayfasından açılan her hesap `kullanici` rolündedir; rol istemciden alınmaz.

## Uç noktalar

Tüm JSON alanları camelCase'tir. Para alanları kuruş cinsinden tam sayıdır (`tutarKurus: 1250` = 12,50 TL).

| Metot | Yol | Erişim | Açıklama |
|---|---|---|---|
| POST | `/auth/kayit` | Herkes | 201; aynı ad 409; kısa şifre 422 |
| POST | `/auth/token` | Herkes | form-encoded; hatalıysa 401; 60 sn'de 5 hatalı denemeden sonra 429 |
| GET | `/auth/ben` | Giriş yapmış | Oturumdaki kullanıcı |
| GET / POST | `/hesaplar` | Kullanıcı | Kendi hesapları, bakiye sunucuda hesaplanır |
| GET / PUT / DELETE | `/hesaplar/{id}` | Sahibi | Başkasınınki 404; silinince işlemleri de silinir |
| GET / POST | `/kategoriler` | Kullanıcı | Varsayılanlar + kendi kategorileri; aynı ad 409 |
| PUT / DELETE | `/kategoriler/{id}` | Sahibi | Varsayılan 403; kullanımdaysa 409 |
| GET | `/islemler` | Kullanıcı | `baslangic, bitis, hesapId, kategoriId, tur, sayfa, boyut`; tarihe göre yeniden eskiye |
| POST | `/islemler` | Kullanıcı | 201; yabancı hesap/kategori 404; tutar ≤ 0 422 |
| GET | `/islemler/disa-aktar` | Kullanıcı | CSV (ek puan E4) |
| GET / PUT / DELETE | `/islemler/{id}` | Sahibi | Başkasınınki 404 |
| GET / POST | `/butceler` | Kullanıcı | `?ay=2026-11`; aynı kategori + ay 409; gelir kategorisi 422 |
| PUT / DELETE | `/butceler/{id}` | Sahibi | Sınır değiştir / sil |
| GET | `/raporlar/aylik` | Kullanıcı | `?ay=`; gelir, gider, net, kategori toplamları; yanlış ay biçimi 422 |
| GET / POST | `/yonetim/kategoriler` | Yönetici | Varsayılan kategoriler |
| PUT | `/yonetim/kategoriler/{id}` | Yönetici | Kullanıcıya özel kategori 404 |
| GET | `/yonetim/ozet` | Yönetici | Yalnız sayılar, kişisel veri yok |

Tokensiz istek **401**, yanlış rol **403**, başkasının kaydı **404**.

## Ön yüz sayfaları

| Rota | Sayfa | Erişim |
|---|---|---|
| `/giris`, `/kayit` | GirisSayfasi, KayitSayfasi | Herkes |
| `/` | OzetSayfasi: ay seçici (`?ay=`), gelir/gider/net kutuları, bütçe çubukları, kategori harcamaları | Kullanıcı |
| `/islemler` | IslemlerSayfasi: süzgeçler URL'de, tablo, sayfalama, CSV indir | Kullanıcı |
| `/islemler/yeni`, `/islemler/:id` | IslemFormuSayfasi: ekleme ve düzenleme aynı bileşen | Kullanıcı |
| `/hesaplar` | HesaplarSayfasi: hesap kartları ve bakiyeler | Kullanıcı |
| `/butceler` | ButcelerSayfasi: kategori başına aylık sınır | Kullanıcı |
| `/kategoriler` | KategorilerSayfasi: kendi kategorileri | Kullanıcı |
| `/yonetim` | YonetimPaneli | Yönetici |

Sayfa yenilendiğinde oturum korunur (token `localStorage`'da, açılışta `/auth/ben` ile doğrulanır). Herhangi bir istek 401 alırsa oturum kapanır.

## Ek puan maddeleri ve nasıl denenir

| Madde | Durum | Nasıl denenir |
|---|---|---|
| E1 Güvenlik sertleştirme | Kısmen | Giriş hız sınırlama (`test_giris_hiz_sinirlamasi_429`), güvenlik başlıkları (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`), hesap silinince işlemleri silinir (`test_hesap_silinince_islemleri_silinir`). Tehdit modeli `docs/RAPOR.pdf` içinde. |
| E3 SQL ile toplama | Kısmen | Bütçe tekilliği bileşik `UniqueConstraint` ile veritabanında da korunur. Aylık rapor ise Z7 gereği Python'da toplanır. |
| E4 CSV dışa aktarma | Var | İşlemler sayfasında "CSV indir" ya da `GET /islemler/disa-aktar` (`test_csv_disa_aktarma`). İçe aktarma yok. |
| E2, E5 | Yok | — |

## Bilinen eksikler

- Kullanıcı hesabını silme uç noktası yok (modelde cascade hazır).
- CSV içe aktarma ve tekrarlayan işlemler (E5) yapılmadı.
- Hız sınırlama bellek içidir; sunucu yeniden başlayınca sıfırlanır, birden çok süreçte paylaşılmaz.
- Model değiştirilirse eski `butce.db` silinmeli ya da `python -m app.tohum` yeniden çalıştırılmalı (`create_all` var olan tabloya sütun eklemez).
