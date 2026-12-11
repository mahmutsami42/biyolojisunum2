# Hücresel Solunum – 3B Eğitim Programı

Gerçek zamanlı 3B (three.js) etkileşimli program. Tüm ekran metinleri Türkçedir.

## Çalıştırma
```
npm install
npm run dev        # geliştirme sunucusu
npm run build      # dist/index.html (tek dosya) üretir
```
`dist/index.html` doğrudan tarayıcıda da açılabilir (WebGL gerekir).

## Kullanım
- Ana ekran: "Hücresel Solunum Yolculuğu" (8 adım) veya "Sadece Mitokondri" (7 adım).
- Büyük düğme: Başla → Geç → Başa dön. Hiçbir adım otomatik ilerlemez.
- Sürükle: döndür. Tekerlek / çimdik: yakınlaştır. "Görünümü sıfırla": kamerayı adımın görünümüne döndürür.
- "Kesit": mitokondrinin kesitini yumuşakça açar/kapatır.
- Sadece Mitokondri modunda bir parçanın üzerine gelince vurgulanır ve açıklaması görünür; tıklayınca o adıma gidilir.

## Kaynak dosyalar
- `src/three/mito.ts` – mitokondri modeli (parametrik kalın zarlar, kristalar, kesit animasyonu, DNA, ribozom, proteinler)
- `src/three/engine.ts` – sahne, ışık, kamera, etiketler, geçişler
- `src/three/*.ts` – koşucu, akciğer/damar/hücre, glikoliz, pirüvat oksidasyonu, Krebs, ETS animasyonları
- `src/data.ts` – adım metinleri, kamera ve etiket tanımları
- `src/App.tsx` – arayüz
