# T-029 — UX: Şifre politikası ve parola sızıntı kontrolü

> **Kapsam notu.** Bu belge **yeni bir ekran tasarlamaz** — mevcut `/kayit` formuna
> (`apps/admin/src/routes/_auth.kayit.tsx`) iki ekleme yapar: (1) şifre alanının altında
> her zaman görünen bir kural bloğu, (2) iki yeni hata mesajı (politika ihlali + sızıntı).
> `docs/ux/T-019-kayit-ve-kiraci-olusturma.md` bu formun kendisini tasarladı — o belge
> **değiştirilmedi**; burada yalnızca o belgenin "Hesap oluştur (Ekran 1)" bölümüne delta
> yazılıyor. Parola sıfırlama ekranı `apps/admin`'de **yok** (mimari KARAR 8/M16, ölçüldü)
> — bu yüzden bu belge **yalnızca `_auth.kayit.tsx`'i** kapsar, ikinci bir ekrana bölünmez.

## Hedef kullanıcı

Teknik bilgisi olmayan bir KOBİ sahibi, hesabını **ilk kez** oluştururken. Bu kişi
"entropi", "karmaşıklık skoru", "k-anonymity" gibi kelimeleri **hiç görmez**. İki şeyi
anlaması gerekir: (1) şifresinin hangi kurala uyması gerektiğini — hata aldıktan **sonra**
değil, yazmaya **başlamadan önce**; (2) şifresi reddedildiğinde bunun "kötü bir şifre
seçtiği" anlamına gelmediğini, bazen şifrenin **başka bir yerde** çalındığı anlamına
geldiğini — ve bu durumda ne yapması gerektiğini.

## Ekranlar ve rotalar

Yeni ekran/rota **yok**. Dokunulan tek yüzey:

| Ekran                          | Rota                         | Değişen kısım                                                                  |
| ------------------------------ | ---------------------------- | ------------------------------------------------------------------------------ |
| Hesap oluştur (Ekran 1, T-019) | `/kayit` (`_auth.kayit.tsx`) | Şifre alanının altına **her zaman görünen kural bloğu** + iki yeni hata mesajı |

## Mutlu yol (delta — T-019'un akışına ekleniyor)

1. Kullanıcı `/kayit`'e gelir. Şifre alanına **hiç dokunmadan** bile kural bloğunu görür
   (alanın hemen altında, sabit metin — bir tıklama/odaklanma ile açılmaz).
2. Kurallara uyan bir şifre yazar, "Hesap oluştur"a basar.
3. Düğme "Hesap oluşturuluyor…" durumuna geçer (**mevcut** mekanizma — T-019). Bu durum
   bu sürümde biraz daha uzun sürebilir (sızıntı kontrolü eklendiği için), kullanıcıya
   görünen davranış **değişmez**: aynı metin, aynı salt-okunur alanlar.
4. Sunucu şifreyi kabul eder → mevcut "E-postanı doğrula" durumuna geçilir (T-019,
   değişmedi).

### Alternatif yol — şifre kuralı ihlali

1. Kullanıcı kurala uymayan bir şifre yazar (örn. 8 karakter, veya tek karakter sınıfı).
2. "Hesap oluştur"a basar.
3. Şifre alanının altında (kural bloğunun **yanında**, onun yerine geçmeden) tek ve genel
   bir hata metni görünür: _"Şifren bu kuralları karşılamıyor."_ Kural bloğu hâlâ
   görünürdür — kullanıcı hangi kuralı kaçırdığını kural bloğuna bakarak kendi başına
   anlar.
4. Şifreyi düzeltir, tekrar gönderir.

### Alternatif yol — sızmış şifre

1. Kullanıcı **kurallara tamamen uyan** ama bilinen bir sızıntı listesinde bulunan bir
   şifre yazar (örn. `Guvenli123!`).
2. "Hesap oluştur"a basar. Düğme normal "Hesap oluşturuluyor…" durumuna geçer —
   kullanıcı bu anda sızıntı kontrolünün yapıldığını **bilmez**, yapılmasına da gerek yok.
3. Sunucu reddeder. Şifre alanının altında **kural ihlalinden farklı, suçlayıcı olmayan**
   bir metin görünür: _"Bu şifre daha önce bir veri sızıntısında ele geçirilmiş
   görünüyor. Hesabının güvenliği için farklı bir şifre seç."_
4. Kullanıcı **başka** bir şifre seçer (kurallara uyan ama daha önce kullanmadığı bir
   şifre), tekrar gönderir.

### Sessiz yol — sızıntı kontrolü yapılamadı (bilinçli, kullanıcıya hiçbir şey söylenmez)

HIBP servisine ulaşılamazsa veya devre kesici açıksa (iki durum da kullanıcı için
**aynı**): kayıt **başarılı olur**, kullanıcı normal şekilde "E-postanı doğrula"
durumuna geçer. **Hiçbir uyarı, rozet veya gecikme açıklaması gösterilmez.** Bu bir eksik
değil, bilinçli bir tasarım kararıdır (architect KARAR 6): "sızıntı kontrolü
yapılamadı" demek saldırgana platformun o anki savunma durumunu bildirmek olurdu.
Kullanıcı açısından bu yol, 2. adımdaki normal başarı yoluyla **birebir aynı**.

## Ekran durumları

### Şifre alanı (Hesap oluştur, `/kayit`)

| Durum                                       | Kullanıcı ne görür                                                                                                                                                                                                                                                                                                             | Eylemler                                      |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| **Normal (dokunulmamış)**                   | Şifre alanı + alanın altında kural bloğu: "Şifren şu kuralları karşılamalı: {min}-{max} karakter arasında olmalı. En az üç farklı karakter türü içermeli: küçük harf, BÜYÜK HARF, rakam, ya da sembol/boşluk gibi diğer karakterler." Kural bloğu **her zaman** görünür — gizlenmez, bir "göster" bağlantısına bağlı değildir. | Yazmaya başlar.                               |
| **Yazılıyor (odakta)**                      | Kural bloğu **aynen görünür kalır** (yazarken kaybolmaz/kayarak gitmez); herhangi bir canlı güç göstergesi **yok** (kapsam dışı, `pm`: yeni ana bağımlılık olurdu).                                                                                                                                                            | Yazmayı sürdürür.                             |
| **Boş gönderim**                            | Mevcut "Şifrenizi girin." mesajı (**değişmedi** — e2e pini, `registration-flow.spec.ts:128`) + kural bloğu hâlâ görünür.                                                                                                                                                                                                       | Alanı doldurur.                               |
| **Gönderiliyor (submit)**                   | Alan salt okunur olur, düğme "Hesap oluşturuluyor…" (mevcut mekanizma) — bu durum HIBP çağrısı nedeniyle **2000 ms'ye kadar** uzayabilir; kullanıcıya **ayrı bir "kontrol ediliyor" metni gösterilmez**, mevcut gönderim durumu bu süreyi de kapsar.                                                                           | Yok (çift gönderim engellenir, mevcut desen). |
| **Politika ihlali hatası**                  | Kural bloğunun yanında tek, genel hata: "Şifren bu kuralları karşılamıyor. Kuralları gözden geçirip şifreni güncelle." (dört eksen için **de** aynı metin — kural bloğu hangi kuralın kaçırıldığını gösterir, hata metni göstermez.)                                                                                           | Şifreyi düzeltir, tekrar gönderir.            |
| **Sızıntı hatası**                          | Kural bloğunun yanında, politika hatasından **görsel ve metinsel olarak ayrı**: "Bu şifre daha önce bir veri sızıntısında ele geçirilmiş görünüyor. Hesabının güvenliği için farklı bir şifre seç."                                                                                                                            | Başka bir şifre seçer, tekrar gönderir.       |
| **Sızıntı kontrolü yapılamadı (fail-open)** | Hiçbir şey — kayıt başarıyla ilerler, "E-postanı doğrula" durumuna geçilir.                                                                                                                                                                                                                                                    | Yok (kullanıcı için normal başarı yolu).      |
| **Boş**                                     | N/A — bu bir form alanı, veri çekmez.                                                                                                                                                                                                                                                                                          | —                                             |

> **Not — WCAG 3.3.2 gereği (zorunlu):** kural bloğu **hatadan önce de** görünür olmalı.
> Bir "kurallara uy" talimatını yalnızca hata oluştuğunda göstermek bu maddeyi karşılamaz.
> Kural bloğu dokunulmamış alanda da, hatalı alanda da, başarılı gönderimden sonraki
> (ekran değiştiği için artık görünmeyen) anda da **aynı metinle** durur — koşullu olarak
> gizlenmez.

## Hata durumları

| Durum                                                                                                              | Ne oldu                                                           | Kullanıcı ne görür                                                                                                                                                                           | Nasıl kurtulur                          |
| ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| **Şifre zorunlu (boş)**                                                                                            | Alan boş gönderildi.                                              | "Şifrenizi girin." (**değişmedi**)                                                                                                                                                           | Alanı doldurur.                         |
| **Şifre politikayı karşılamıyor** (çok kısa / çok uzun / yetersiz karakter çeşitliliği / izin verilmeyen karakter) | Dört eksenden biri veya birkaçı ihlal edildi.                     | **Tek, genel** mesaj: "Şifren bu kuralları karşılamıyor. Kuralları gözden geçirip şifreni güncelle." Hangi eksenin ihlal edildiği **söylenmez** — kural bloğu zaten bunu önceden anlatmıştı. | Kural bloğuna bakıp şifresini düzeltir. |
| **Şifre sızıntı listesinde bulundu**                                                                               | Şifre kurallara uyuyor ama bilinen bir veri sızıntısında geçiyor. | "Bu şifre daha önce bir veri sızıntısında ele geçirilmiş görünüyor. Hesabının güvenliği için farklı bir şifre seç."                                                                          | Farklı bir şifre seçer.                 |
| **Şifreler eşleşmiyor**                                                                                            | "Şifre (tekrar)" alanı birincisiyle aynı değil.                   | "Şifreler eşleşmiyor." (**değişmedi**)                                                                                                                                                       | Alanı düzeltir.                         |
| **429 çok fazla deneme**                                                                                           | IP/hesap başına kayıt denemesi sınırı aşıldı.                     | "Çok fazla deneme yapıldı. Lütfen birkaç dakika sonra tekrar deneyin." (**mevcut, değişmedi**)                                                                                               | Birkaç dakika bekler.                   |
| **Ağ/bilinmeyen hata**                                                                                             | İstek sunucuya ulaşmadı.                                          | "Bağlantı kurulamadı. İnternet bağlantınızı kontrol edip tekrar deneyin." (**mevcut, değişmedi**)                                                                                            | Tekrar dener.                           |
| **Sızıntı servisi erişilemez/devre açık**                                                                          | HIBP'e ulaşılamadı veya devre kesici açık.                        | **Hiçbir hata metni yok** — kayıt normal şekilde tamamlanır (bilinçli fail-open, bkz. yukarıdaki "Sessiz yol").                                                                              | Gerekmez — işlem zaten başarılı.        |

**Kritik uygulama notu (frontend'e, bu belgenin kararı değil ama gözden kaçmaması
gereken bir bağımlılık):** `resolveShapeErrorMessage`'ın `'too_small'` → `messages.required`
eşlemesi (R-PO29-3) nedeniyle şifre alanının `'custom'` kuralı (politika ihlali),
alan **tamamen boşken değil**, yalnızca **doldurulmuş ama kurala uymayan** değerlerde
tetiklenmelidir — aksi hâlde boş alanın mevcut "Şifrenizi girin." pini bozulur
(R-PO29-5). Bu bir doğrulama şeması sıralaması/koşulu kararıdır, metin tasarımı değil.

## Yıkıcı işlemler

Bu eklemede klasik bir silme/iptal/yayından kaldırma işlemi **yok**. En yakın aday:

| İşlem                                                        | Yıkıcı mı                                                                                               | Onay gerekir mi              | Geri alınabilir mi            |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- | ---------------------------- | ----------------------------- |
| Reddedilen şifreyi değiştirip tekrar gönderme                | Hayır — hiçbir veri yazılmadı, kullanıcı yalnızca aynı alanı tekrar dener.                              | Hayır                        | N/A — kaybedilen bir şey yok. |
| Sızıntı listesinde bulunan şifreyi ısrarla kullanma denemesi | Hayır — sunucu bunu her denemede **engeller**, "yıkıcı" olan bir eylem gerçekleşmez (hesap yaratılmaz). | Konusuz (zaten engelleniyor) | N/A.                          |

Bu nedenle bir onay diyaloğu (modal) **açılmaz** — tüm geri bildirim alan seviyesinde,
sayfa içi metinle verilir.

## Mobil davranış (360px)

- Kural bloğu 360px'te **tam genişlik**, şifre alanının hemen altında, metin doğal
  olarak sarmalanır — kısaltılmaz, "…" ile kesilmez, bir "devamını oku" bağlantısının
  arkasına **gizlenmez** (WCAG 3.3.2 ile aynı gerekçe: talimat her zaman tam görünür
  olmalı).
- Kural bloğu **katlanabilir (accordion) değildir** — kapalı başlayan, tıklayınca açılan
  bir yapı bu gereği karşılamaz; blok **her zaman açık** render edilir.
- İki satır (uzunluk + karakter çeşitliliği) 360px genişlikte yaklaşık 3-4 satıra
  sarmalanabilir; bu, formun biraz daha uzun bir şifre alanı bölümüne sahip olması
  anlamına gelir — kabul edilen bir trade-off (talimatın tam görünürlüğü, kompaktlıktan
  önce gelir).
- Hata metni (politika ihlali veya sızıntı) göründüğünde kural bloğunun **yerini almaz**
  — ikisi alt alta durur, kural bloğu üstte (ilk okunan), hata metni onun altında veya
  üstünde (ui'nin yerleşim kararı), ikisi de aynı anda okunabilir, biri diğerini
  ekrandan **itmez/gizlemez**.
- Düğme davranışı değişmedi (T-019'un mevcut mobil tam genişlik düğme deseni).

## Microcopy (i18n anahtarlarıyla)

**Mekanizma hatırlatması.** Panel metinleri `apps/admin/src/messages/messages.ts` →
`MESSAGES.auth.signUp.*` altına eklenir (T-019/T-016'nın kurduğu desen, `packages/i18n`
henüz yok). Sayılar **asla gömülmez** — `{min}`/`{max}` yer tutucuları, metni gösteren
kod `PASSWORD_POLICY`'nin (⭐ `packages/trpc`'nin şema katmanından, architect KARAR 8)
gerçek `minLength`/`maxLength` değerleriyle **enterpolasyon** yapar.

### Her zaman görünür kural bloğu (yeni)

| Anahtar                                  | Metin                                                                                                              | Not                                                                                                                                                                                                          |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `auth.signUp.passwordRequirementsIntro`  | Şifren şu kuralları karşılamalı:                                                                                   | Kural bloğunun giriş cümlesi.                                                                                                                                                                                |
| `auth.signUp.passwordRequirementLength`  | {min}-{max} karakter arasında olmalı.                                                                              | `{min}`/`{max}` → `PASSWORD_POLICY.minLength`/`maxLength`. **Sayı asla sabit yazılmaz.**                                                                                                                     |
| `auth.signUp.passwordRequirementVariety` | En az üç farklı karakter türü içermeli: küçük harf, BÜYÜK HARF, rakam, ya da sembol/boşluk gibi diğer karakterler. | "4'ün 3'ü" kuralının kullanıcı diline çevirisi; boşluğun izinli olduğu burada **zaten** söyleniyor, ayrı bir "kırpma yapılmaz" cümlesi gerekmez (iç uygulama detayı, kullanıcıya anlatılacak bir şey değil). |

### Yeni hata mesajları

| Anahtar (öneri)                                                                                          | Metin                                                                                                             | Kullanım yeri                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `auth.signUp.passwordPolicyViolation`                                                                    | Şifren bu kuralları karşılamıyor. Kuralları gözden geçirip şifreni güncelle.                                      | **İstemci** tarafı: `signUpFormSchema`'nın şifre alanına eklenecek `.refine`/`.superRefine`'ın ürettiği Zod `'custom'` kodu → `resolveShapeErrorMessage`'ın `ShapeErrorFieldMessages.custom`'ı (ölçülmüş kısıt R-PO29-3 — **tek** mesaj, eksen başına ayrım yok). **Sunucu** tarafı: aynı ihlal 400 ile dönerse (savunma derinliği), alan hatası metni **birebir aynı** olmalı — kullanıcı istemci/sunucu doğrulamasının hangisinin yakaladığını fark etmemeli. |
| `auth.signUp.passwordBreached` (sunucu alan hatası, `errors.password.breached` kod ailesiyle aynı desen) | Bu şifre daha önce bir veri sızıntısında ele geçirilmiş görünüyor. Hesabının güvenliği için farklı bir şifre seç. | **Yalnızca sunucu** (istemci sızıntı listesini bilemez). Politika ihlalinden **ayrı** metin — suçlayıcı değil ("kötü şifre" denmiyor), **ne yapması gerektiğini** söylüyor ("farklı bir şifre seç").                                                                                                                                                                                                                                                            |

`errors.network` / `RATE_LIMIT_EXCEEDED` / "Şifrenizi girin." / "Şifreler eşleşmiyor."
zaten katalogda — bu ekte **yeniden kullanılır**, değiştirilmez.

### Tonlama kararı — sızıntı mesajı neden böyle yazıldı

- "Bu şifre **daha önce bir veri sızıntısında ele geçirilmiş görünüyor**" — kullanıcıyı
  suçlamaz ("şifren kötü/zayıf" **denmez**); sorumluluğu şifrenin **kendisine** değil,
  **başka bir yerdeki** bir olaya bağlar.
- "görünüyor" kelimesi kasıtlı: sunucunun kesin bir iddia yerine bir sinyale dayandığını
  taşır, ama bu teknik bir detay olarak hissettirmez.
- "Hesabının güvenliği için farklı bir şifre seç" — **eylem** verir, kullanıcıyı
  "ne yapacağım şimdi?" sorusunda bırakmaz.
- Mesaj **hiçbir zaman** "parola tahmin edildi", "hesabın ele geçirildi", "biri seni
  hackledi" gibi alarm veren ifadeler kullanmaz — bu bir **önleyici** kontrol, bir
  **ihlal bildirimi değil**.

## Erişilebilirlik niyeti

**Kablolama kararı (`aria-describedby`'ın hangi id'leri taşıyacağı, HTML yapısı) `ui`'nin
işi** — burada yalnızca **içerik ve duyuru niyeti** tanımlanıyor:

1. **Kural bloğu her zaman şifre alanının `aria-describedby`'ına bağlı olmalı** —
   alanda hata olsun veya olmasın. Bu, WCAG 3.3.2 (Seviye A: "Etiketler veya Talimatlar")
   gereği — talimat alanla ilişkilendirilmemiş, yalnızca görsel olarak yakınında duran bir
   metin bu maddeyi karşılamaz.
2. **Hata oluştuğunda duyuru sırası:** ekran okuyucu kullanıcısı önce **hatanın kendisini**
   (politika ihlali veya sızıntı mesajı), sonra **kural bloğunu** duymalı — kullanıcı
   "ne yanlış gitti"yi önce öğrenir, "doğrusu ne olmalı"yı referans olarak elinde tutar.
   Bu, `T-016`/`T-017`'nin `Input.error` deseniyle (hata metni alanın kendi açıklamasına
   bağlı, ayrı bir `role="alert"` kutusu değil) **tutarlı** bir genişletme — kural bloğu
   bu deseni **bozmaz**, ona ek bir tanımlayıcı ekler.
3. **Kural bloğu kendisi `aria-live` DEĞİLDİR** — statik, her zaman orada duran bir
   metin olarak var olur; dinamik bir duyuru tetiklemez (yalnızca hata mesajının kendisi,
   mevcut `Input.error` mekanizması üzerinden, odak/duyuru gerektirir).
4. **Renk tek başına anlam taşımaz (WCAG 1.4.1).** Politika ihlali ile sızıntı
   mesajı arasındaki ayrım yalnızca **metinle** yapılır (yukarıdaki iki farklı cümle) —
   ikisi de aynı kırmızı/hata rengiyle gösterilse bile kullanıcı metni okuyarak ayrımı
   anlayabilmeli, bir renk kodunu öğrenmek **zorunda kalmamalı**.
5. **Klavye akışı değişmiyor.** Şifre alanı zaten `Tab` ile erişiliyor, kural bloğu
   kendi başına odaklanabilir bir öğe **değildir** (bir buton/bağlantı taşımaz, salt
   bilgi metni) — klavye kullanıcısının gezinme sırasına yeni bir durak **eklenmez**.
6. **Odak yönetimi değişmiyor.** T-019'un mevcut `headingRef`/`tabIndex={-1}`/`focus()`
   deseni (form → e-postanı doğrula geçişi) bu ekten **etkilenmez** — kural bloğu veya
   yeni hata mesajları yeni bir odak hedefi **icat etmez**, mevcut `Input.error` odak
   davranışına (hatalı alana dönüş) biner.

---

**VARSAYIMLAR:**

1. Sunucu tarafı politika ihlali (savunma derinliği, istemci doğrulamasını atlayan bir
   istek) ve sızıntı hatası, slug hatalarının (`errors.slug.taken` vb., T-019 deseni)
   **aynı mekanizmasıyla** — alanın kendi `Input.error`'u olarak, üstte genel bir
   `role="alert"` banner'ı **olmadan** — render edilir. Bugünkü `SignUpController`
   yalnızca form seviyesi bir `errorMessage` banner'ı taşıyor (`sign-up-controller.ts:46`);
   bu belge şifre alanı hatalarının **alan seviyesinde** göründüğünü öneriyor — `frontend`
   bunu `setError`/eşdeğer bir mekanizmayla uygulamalı. Banner yerine alan hatası
   seçilmezse, bu belgenin "Ekran durumları" ve "Erişilebilirlik niyeti" bölümlerindeki
   duyuru sırası varsayımı (madde 2) banner'a göre yeniden değerlendirilmeli.
2. Politika ihlali mesajının istemci (`'custom'` Zod refine) ve sunucu (savunma derinliği 400) tarafında **birebir aynı metni** kullanması bu belgenin kararıdır — iki ayrı metin
   olursa kullanıcı aynı hatayı iki farklı cümleyle görebilir, bu tutarsız bir deneyim
   olurdu.

**RİSKLER (sonraki ajanlar için):**

1. İstemci tarafı `.refine`/`.superRefine`'ın **ne zaman** tetikleneceği (alan tamamen
   boşken değil) bu belgede bir **kısıt** olarak işaretlendi ama **uygulama sırası**
   `frontend`'in kararı — `R-PO29-5`'in e2e pinini bozmadan uygulanmalı.
2. Kural bloğunun tam HTML yapısı (bir `<ul>` mi, tek paragraf mı) `ui`'nin kararı; bu
   belge yalnızca **iki ayrı bilgi birimi** (uzunluk, çeşitlilik) olduğunu ve ikisinin de
   her zaman birlikte göründüğünü söylüyor.
3. `auth.signUp.passwordBreached`'ın gerçek i18n anahtar/kod ailesi (`FIELD_ERROR_MESSAGES`
   içine mi, yoksa `PANEL_ERROR_CODES` kaydına mı gireceği) `backend`/`frontend`'in
   `messages.ts`'teki mevcut iki mekanizmadan (Better Auth ailesi vs. `VALIDATION_ERROR`
   `fields` ailesi) hangisine oturacağına bağlı — bu belge **metni** sabitliyor, **kod
   adını** sabitlemiyor.
