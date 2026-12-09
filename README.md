# Yılbaşı Çekilişi — Uzaktan Gizli Hediye Kurası

Kimsenin (organizatör dahil) kime hediye aldığını bilmeden uzaktan yılbaşı çekilişi yapabilmesi için hazırlanmış, sıfır kurulum gerektiren saf **HTML / CSS / JavaScript** uygulaması.

## Özellikler

- **Organizatör Bile Görmez:** Eşleştirmeler ekranda gösterilmez; her katılımcı için yalnızca kendi sonucunu içeren şifreli ve bütünlük doğrulamalı bir bağlantı üretilir.
- **Sunucusuz & Kayıtsız:** Hiçbir isim veya sonuç sunucuya gönderilmez. Her şey tarayıcınızda çalışır.
- **Mesaj Önizlemesinde Sızmaz:** Şifreli veri URL'nin `#s=...` bölümünde tutulur ve katılımcı zarfın mührünü tıklayıp kırmadan isim ekranda görünmez.
- **Yasaklı Eşleşmeler:** Karşılıklı (`↔`, örn. eşler/kardeşler) veya tek yönlü (`→`) yasaklı eşleşmeler tanımlanabilir.
- **Kesintisiz Zincir Modu (Tek Halka):** Hediyeyi alanın bir sonrakine hediye verdiği oyun düzeni için tüm katılımcıları tek bir kesintisiz döngüde (`A → B → C → ... → A`) eşleştirir; karşılıklı eşleşmeleri (`A ↔ B`) ve zinciri kıran küçük alt döngüleri engeller.
- **Kolay Paylaşım:** Tek tıkla bağlantı kopyalama, doğrudan WhatsApp mesajı oluşturma ve kime gönderildiğini takip etme.
- **Toplu İsim Ekleme:** WhatsApp listesini kopyalayıp yapıştırarak tüm katılımcıları tek seferde ekleyebilirsiniz.

## Yerel Olarak Çalıştırma

Kurulum veya paket yükleme gerekmez:

- `index.html` dosyasını doğrudan tarayıcınızda açabilirsiniz, **veya**
- Yerel sunucuyla açmak için proje klasöründe şu komutu çalıştırabilirsiniz:
  ```bash
  python3 -m http.server 8000
  ```
  Ardından tarayıcıda `http://localhost:8000` adresine gidin.

## Ücretsiz Yayınlama (Arkadaşlarınızla Uzaktan Paylaşmak İçin)

Statik dosyalardan oluştuğu için bu klasörü 1 dakikada ücretsiz yayınlayabilirsiniz:

- **Netlify Drop:** `https://app.netlify.com/drop` adresine bu klasörü sürükleyip bırakın.
- **GitHub Pages:** Projeyi bir GitHub deposuna yükleyip *Settings → Pages* üzerinden yayınlayın.
- **Vercel / Cloudflare Pages:** Depoyu bağlayın (build komutu gerekmez, kök dizin doğrudan yayınlanır).
