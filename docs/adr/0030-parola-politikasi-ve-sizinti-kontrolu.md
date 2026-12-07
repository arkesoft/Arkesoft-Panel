# ADR-0030 — Parola politikası ve sızıntı kontrolü

Kayıt ve parola sıfırlama uçlarında oran sınırından sonra çalışan Nest guard ortak politikayı uygular. Uzunluk 12–128 UTF-16 kod birimidir. Dört karakter sınıfından en az üçü gerekir. Küçük harf, büyük harf ve ondalık rakam Unicode kategorileriyle belirlenir. Semboller ve boşluklar diğer sınıfına girer. Parola kırpılmaz.

Better Auth uzunluk sınırlarını ortak sabitlerden alır. Admin kayıt formu aynı sabitleri ve karakter sınıflandırmasını kullanır. Karmaşıklık kuralı ürün kapsamındaki güvenlik gereksinimidir. Sızıntı kontrolü ise bu kuralları karşılayan ancak daha önce açığa çıkmış parolaları da engeller.

Sağlayıcı zaman aşımında veya erişilemediğinde yerel politikayı geçen istek devam eder. Böylece üçüncü taraf arızası kayıt ve sıfırlamayı durdurmaz. Üç ardışık hata ardından süreç içi devre 30 saniye açılır. Süre dolunca tek isteğe deneme izni verilir. Her çağrının zaman aşımı iki saniyedir. Yeniden deneme ve sonuç önbelleği kullanılmaz.

SHA-1 yalnızca HIBP sorgu sözleşmesi için kullanılır. Better Auth parola saklama ayarları korunur. Uygulama logları ve telemetrisi parola, önek, tam hash veya eşleşme sayısını içermemelidir. HIBP'ye gönderilen önek sağlayıcının altyapısında görülebilir. Undici enstrümantasyonu eklenirse bu çağrı için telemetri bastırması gerekecektir.

Sağlayıcı platform seviyesinde yapılandırılır. Kiracı kimlik bilgisi, sağlayıcı kaydı, ayar formu ve webhook gerektirmez. Ham yanıt parola türevleri içerdiğinden denetim kaydına alınmaz. Sözleşme testleri sahte taşıyıcıyla çalışır.
