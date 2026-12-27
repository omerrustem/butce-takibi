# Proje raporu (ara sürüm) — Kişisel Bütçe Takibi

Ekran görüntüleri `docs/ekran-goruntuleri/` içindedir.

## 1. Giriş ve roller

Kullanıcıların hesaplarını tanımlayıp gelir ve giderlerini kategorilere göre kaydettiği, aylık bütçe sınırı koyup doluluğunu izlediği bir kişisel finans uygulaması.

- **Kullanıcı** (`rol='kullanici'`): kendi hesaplarını, kategorilerini, işlemlerini ve bütçelerini yönetir.
- **Yönetici** (`rol='yonetici'`): varsayılan kategorileri (Market, Ulaşım, Kira, Burs…) yönetir, anonim özet sayıları görür. Kullanıcıların işlemlerini **göremez** (bkz. Tasarım kararı 3).

## 2. Mimari ve klasör yapısı

```
Tarayıcı (React 19 + TS, Vite :5173)
   │  fetch + Authorization: Bearer <JWT>
   ▼
FastAPI (:8000) ── rotalar ── bağımlılıklar (mevcut_kullanici → kullanici_gerekli / yonetici_gerekli)
   │                              │
   │                              ▼
   │                        ButceServisi(db, kullanici_id)  ← her sorgu sahiplik süzgeçli
   ▼
SQLAlchemy 2 (select()) ── SQLite (butce.db)
```

Klasör yapısı için README'ye bakın.

## 3. Varlık-ilişki şeması

```mermaid
erDiagram
  kullanicilar ||--o{ hesaplar : sahip
  kullanicilar ||--o{ kategoriler : "özel kategori (boşsa varsayılan)"
  kullanicilar ||--o{ islemler : sahip
  kullanicilar ||--o{ butceler : sahip
  hesaplar ||--o{ islemler : "cascade"
  kategoriler ||--o{ islemler : ""
  kategoriler ||--o{ butceler : ""

  kullanicilar { int id PK
    string kullanici_adi UK
    string sifre_ozeti
    string rol }
  hesaplar { int id PK
    int kullanici_id FK
    string ad
    string tur "nakit|banka|kredi"
    int acilis_kurus }
  kategoriler { int id PK
    int kullanici_id FK "NULL = varsayılan"
    string ad
    string tur "gelir|gider" }
  islemler { int id PK
    int kullanici_id FK
    int hesap_id FK
    int kategori_id FK
    int tutar_kurus "CHECK > 0"
    string tarih "YYYY-AA-GG"
    string aciklama }
  butceler { int id PK
    int kullanici_id FK
    int kategori_id FK
    string ay "YYYY-AA"
    int sinir_kurus "CHECK > 0" }
```

Veritabanı düzeyi kısıtlar: `kullanicilar.kullanici_adi` UNIQUE; `butceler (kullanici_id, kategori_id, ay)` bileşik UNIQUE; `islemler.tutar_kurus > 0` ve `butceler.sinir_kurus > 0` CHECK; yabancı anahtarlar (`PRAGMA foreign_keys=ON`) ve `ON DELETE CASCADE`.

## 4. Uç nokta tablosu ve yetki matrisi

Uç nokta tablosu README'de. Yetki matrisi:

| Kaynak | Ziyaretçi | Kullanıcı (kendi) | Kullanıcı (başkasının) | Yönetici |
|---|---|---|---|---|
| Kayıt / giriş | ✓ | ✓ | — | ✓ |
| Hesaplar | 401 | CRUD | 404 | 403 |
| Kategoriler (özel) | 401 | CRUD | 404 | 403 (`/yonetim/...` altında 404) |
| Kategoriler (varsayılan) | 401 | Okur, kullanır; değiştirirse 403 | — | Ekler, düzenler |
| İşlemler | 401 | CRUD + CSV | 404 | 403 |
| Bütçeler | 401 | CRUD | 404 | 403 |
| Aylık rapor | 401 | Okur | Yalnız kendi verisi toplanır | 403 |
| Yönetim özeti | 401 | 403 | — | Okur (yalnız sayılar) |

## 5. Tasarım kararları ve gerekçeleri

1. **Para kuruş cinsinden tam sayı.** Kayan noktalı sayılar toplamda hata biriktirir (`0.1 + 0.2 != 0.3`). Tüm para alanları `int`; TL'ye yalnız ekranda çevrilir. Formda tutar metin olarak tutulur ve `kurusaCevir` ile çevrilir. `"12,5"` → 1250, `"1.200,50"` reddedilir: binlik ayracı nokta ondalıkla karışacağı için belirsizdir.
2. **Sahiplik süzgeci veri katmanında, başkasının kaydına 404.** `ButceServisi` isteği yapan kullanıcının kimliğiyle kurulur; tüm sorgular `kullanici_id` koşulunu kendiliğinden içerir, bir rota unutsa bile başkasının verisine ulaşamaz. 403 yerine 404, "kayıt var ama senin değil" bilgisini de sızdırmamak içindir. İşlem eklerken hesap ve kategori ayrı ayrı denetlenir; aksi halde başkasının hesap numarasını yazan biri onun bakiyesini değiştirebilirdi.
3. **Yönetici kişisel veriyi göremez.** Kişisel finans verisi hassastır; yöneticinin işi varsayılan kategorileri yönetmektir. Kişisel rotalar `kullanici_gerekli` ile yalnız `kullanici` rolüne açıktır; yönetici bunlara 403 alır. `/yonetim/ozet` yalnız sayıları döndürür (en az yetki ilkesi).
4. **Bütçe tekilliği iki katmanda.** Eklemeden önce uygulama kodunda sorgulanır (anlamlı 409 mesajı), aynı anda gelen iki istek için bileşik `UniqueConstraint` yedektir. `IntegrityError` yakalanıp `rollback` sonrası 409'a çevrilir, istemci 500 görmez.
5. **Aylık rapor Python'da toplanır.** Z7 gereği ayın işlemleri tek sorguyla çekilip kategori kimliğine göre sözlükte toplanır. Hesap bakiyeleri ise `func.sum` + `group_by` ile hesaplanır, çünkü tüm işlemleri belleğe çekmek gereksizdir.
6. **Süzgeçler ve ay URL'de.** `useSearchParams` ile tutulur; sayfa yenilendiğinde ya da bağlantı paylaşıldığında görünüm korunur. Sorgu dizesi `URLSearchParams` ile kurulur.

## 6. Tehdit modeli (ek puan E1)

| Tehdit | Önlem |
|---|---|
| Başkasının kaydına ID tahminiyle erişim (OWASP A01) | Veri katmanında sahiplik süzgeci, 404 |
| Başkasının hesabına işlem yazma | Hesap ve kategori sahipliği her eklemede/güncellemede denetlenir |
| Kayıtta rol yükseltme (`"rol": "yonetici"` gönderme) | Rol istemciden alınmaz; `test_kayitta_rol_secilemez` |
| Kaba kuvvet şifre denemesi | IP başına 60 sn'de 5 hatalı deneme → 429 |
| Şifre sızıntısı | bcrypt özet; yanıtlarda şifre/özet yok; bcrypt 72 bayt sınırı nedeniyle şifre en fazla 72 karakter |
| Gizli anahtar sızıntısı | `SECRET_KEY` yalnız `.env`'de; depoda `.env.example`; `.env` ve `*.db` `.gitignore`'da |
| Clickjacking, MIME koklama | `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` |
| Token süresiz kullanımı | JWT `exp` 60 dk; 401 alınca istemci oturumu kapatır |

## 7. Ekran görüntüleri

1. Giriş — `01-giris.png`
2. Aylık özet, bütçe çubukları (%85 turuncu, %105 kırmızı) — `02-ozet.png`
3. İşlem listesi, süzgeçler, sayfalama — `03-islemler.png`
4. Kontrollü form hataları — `04-form-hatalari.png`
5. Çift bütçe 409 mesajı — `05-butceler.png`
6. Hesaplar ve sunucuda hesaplanan bakiyeler — `06-hesaplar.png`
7. Kategoriler — `07-kategoriler.png`
8. Yönetim paneli — `09-yonetim.png`
9. Mobil görünüm — `10-mobil-ozet.png`, `12-mobil-form.png`

## 8. Test özeti

`pytest -v` → 37 test, hepsi geçiyor.

| Dosya | Kapsam |
|---|---|
| `test_kimlik.py` (11) | Kayıt 201/409/422, giriş 401, hız sınırı 429, tokensiz/bozuk token 401, kullanıcı → yönetim 403, yönetici → kişisel veri 403, rol yükseltme |
| `test_sahiplik.py` (7) | Başkasının hesap/işlem/kategori/bütçesine okuma-düzenleme-silme 404, başkasının hesabına işlem eklenemez, listeler yalnız kendi kayıtları |
| `test_islemler.py` (11) | Bakiye hesabı, sıfır/negatif tutar 422, geçersiz tarih 422, süzgeçler ve sıralama, sayfalama, cascade silme, kategori 409, CSV |
| `test_butce_rapor.py` (8) | Çift bütçe 409, farklı kullanıcılar aynı bütçeyi açabilir, gelir kategorisine bütçe 422, `ay=2026-1` 422, rapor toplamları ve başka kullanıcının tutarlarını içermemesi, yönetici işlemleri |

## 9. Kaynaklar ve YZ kullanımı

Projede yapay zekâ aracı olarak Claude (Anthropic) kullanılmıştır. İş bölümü:

| Rol | Kim? | Yapılan iş |
|---|---|---|
| Proje seçimi ve yönlendirme | Öğrenci | Altı proje arasından seçim, ders belgesindeki gereksinimlerin ve sınırlamaların verilmesi, sunum akışının belirlenmesi |
| Kodlama | Claude | Arka uç, ön yüz ve testlerin gereksinimlere göre yazılması |
| Belgeleme | Claude | README, bu raporun metni ve ekran görüntüleri |
| Kurulum ve çalıştırma | Öğrenci (Claude'un yönergeleriyle) | Python 3.12 ortamı, `.env`, paketler ve uygulamanın kendi bilgisayarında çalıştırılması |

| Araç | Ne için? | Etkilenen dosyalar | Nasıl doğrulandı? |
|---|---|---|---|
| Claude (Anthropic) | Arka uç, ön yüz ve testlerin yazımı | `sunucu/app/*`, `sunucu/tests/*`, `istemci/src/*` | `pytest` (37 test), `npx tsc --noEmit`, `npm run build`, Claude'un çalıştırdığı otomatik tarayıcı denemesi |
| Claude (Anthropic) | README, rapor metni ve ekran görüntüleri | `README.md`, `docs/*` | Belgedeki gereksinimlerle karşılaştırma |

Kaynaklar: ders proje belgesi (WP IST4017 Dönem Projeleri, 2026–2027 Güz); FastAPI, SQLAlchemy 2, Pydantic 2 ve React Router belgeleri.
