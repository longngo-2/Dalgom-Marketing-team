# Đối chiếu tên, địa chỉ, điện thoại (NAP) và schema

Khách và Google chỉ tin quán khi thông tin giống nhau ở mọi nơi. Mỗi chỗ ghi khác là một lý do để Google (và Ask Maps) trả lời sai về quán.

## Chuẩn của quán
| Mục | Chuẩn | Nguồn |
|---|---|---|
| Tên | `dalgom coffee` (viết thường, không dấu gạch) | Bảng hiệu |
| Tên tiếng Hàn | 달곰 (chỉ dùng trong mô tả và bài đăng, không đưa vào tên hồ sơ) | `facts.md` |
| Địa chỉ | `61 Nguyễn Hy Quang, Ô Chợ Dừa, Đống Đa, Hà Nội` | `facts.md`, chữ in trên gương |
| Điện thoại | `[CẦN XÁC NHẬN]` | |
| Giờ | 7:00 đến 23:00 mỗi ngày | `facts.md` |

## Những chỗ đã từng ghi khác, cần tìm
- Mọi số nhà khác **61** là sai (một bài báo từng ghi 169 Nguyễn Hy Quang)
- Tên viết sai: "Dalcom Coffee", "Dalgom Coffee" (viết hoa), "Dal Gom"
Nếu thấy hồ sơ, bài đăng, trang đặt đồ ăn mang tên hay địa chỉ như vậy thì báo chủ quán để yêu cầu sửa hoặc gộp.

## Bảng đối chiếu (chủ quán điền, Gấu chấm)
| Nền tảng | Tên | Địa chỉ | Điện thoại | Giờ | Link | Kết luận |
|---|---|---|---|---|---|---|
| Google Maps | | | | | | |
| Facebook | | | | | | |
| Instagram | | | | | | |
| TikTok (nếu có vị trí) | | | | | | |
| Apple Maps | | | | | | |
| Bing Places | | | | | | |
| Foody / ShopeeFood | | | | | | |
| GrabFood | | | | | | |

Chỉ điền nơi quán **đang có** trang. Chưa biết chắc thì ghi ❓.

**Quy ước:** ✅ khớp hoàn toàn / ⚠️ khác cách viết (viết tắt, thiếu phường) / ❌ khác thông tin (sai số nhà, sai giờ). Sửa ❌ trước, rồi ⚠️.

**Thứ tự ưu tiên sửa:** Google Maps, Facebook, Instagram, rồi các nền tảng đặt đồ ăn, rồi còn lại.

## Schema JSON-LD cho website
Chỉ cần khi quán **có website riêng**. Chưa có thì bỏ qua, dùng link Facebook hoặc Instagram trong hồ sơ Google.

```json
{
  "@context": "https://schema.org",
  "@type": "CafeOrCoffeeShop",
  "name": "dalgom coffee",
  "alternateName": "달곰",
  "url": "[WEBSITE: CẦN XÁC NHẬN]",
  "image": ["[URL ẢNH THẬT]"],
  "telephone": "[SỐ ĐIỆN THOẠI: CẦN XÁC NHẬN]",
  "priceRange": "[KHOẢNG GIÁ: CẦN XÁC NHẬN]",
  "servesCuisine": "Cà phê, bánh ngọt",
  "address": {
    "@type": "PostalAddress",
    "streetAddress": "61 Nguyễn Hy Quang, Ô Chợ Dừa",
    "addressLocality": "Đống Đa",
    "addressRegion": "Hà Nội",
    "addressCountry": "VN"
  },
  "openingHoursSpecification": [{
    "@type": "OpeningHoursSpecification",
    "dayOfWeek": ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"],
    "opens": "07:00",
    "closes": "23:00"
  }],
  "sameAs": [
    "https://www.facebook.com/profile.php?id=61565981614788",
    "https://www.instagram.com/dalgom.coffee/"
  ]
}
```

Chỉ giữ các trường **đã có dữ liệu thật**. Trường nào còn `[...]` thì xóa dòng đó, đừng để placeholder trên website. Kiểm tra bằng công cụ Rich Results Test của Google trước khi đưa lên.
