# HIBP Pwned Passwords

Adaptör, HTTPS range isteğinde SHA-1 özetinin ilk beş hex karakterini gönderir. Yanıt dolgusu etkinleştirilir ve pozitif sayılı eşleşmeler yerelde belirlenir. Pwned Passwords uç noktası API anahtarı gerektirmez. [HIBP API belgeleri](https://haveibeenpwned.com/API/v3#PwnedPasswords)

`pnpm --filter @arkesoft/integrations test:contract` istek biçimini, eşleştirmeyi ve hata eşlemesini sahte taşıyıcıyla doğrular. Canlı sağlayıcı bu testin kapsamı dışındadır.
