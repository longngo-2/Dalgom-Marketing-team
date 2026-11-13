# Công thức chỉnh ảnh (recipe)

Một tệp JSON mô tả việc cần làm. Cùng khuôn với bộ chỉnh trong cửa sổ chat Gấu Họa trên trang 3D, nên công thức lưu trong phiếu việc dùng lại được. Mọi trường đều tùy chọn; giá trị ngoài khoảng cho phép bị kẹp lại, trường lạ bị bỏ.

**Tọa độ** là phân số 0..1 của ảnh GỐC, gốc ở góc trên trái, `x` ngang, `y` dọc. Với khung: `x, y` là góc trên trái, `w, h` là rộng và cao.

Thứ tự áp: xóa vùng → chỉnh màu → tách nền → đặt chữ → cắt khung → đổi cỡ.

```json
{
  "grade": {"brightness": 0.02, "contrast": 0.06, "saturation": 0.0, "warmth": 0.06, "vignette": 0, "grain": 0},
  "remove": [
    {"x": 0.43, "y": 0.28, "w": 0.12, "h": 0.06, "mode": "text", "why": "chữ cũ trên thẻ"},
    {"x": 0.83, "y": 0.87, "w": 0.07, "h": 0.055, "mode": "light", "delta": 40, "grow": 11, "radius": 8, "why": "biểu tượng sao"}
  ],
  "text": [
    {"text": "Coco\nAmericano", "x": 0.49, "y": 0.31, "fit_w": 0.108, "font": "Be Vietnam Pro", "weight": 600, "rotate": 7}
  ],
  "background": {"remove": false, "color": "#f3e9dc"},
  "crop": {"x": 0.05, "y": 0.05, "w": 0.9, "h": 0.9},
  "resize": {"max": 1600}
}
```

## grade (màu và ánh sáng)
| Khóa | Khoảng | Ý nghĩa |
|---|---|---|
| `brightness` | −0,3..0,3 | Độ sáng |
| `contrast` | −0,3..0,4 | Tương phản quanh xám giữa |
| `saturation` | −0,4..0,3 | Độ đậm màu |
| `warmth` | −0,3..0,3 | Dương = ấm (thêm đỏ, bớt xanh), âm = lạnh |
| `vignette` | 0..0,5 | Tối viền |
| `grain` | 0..0,15 | Hạt phim |

Món bán thật: `saturation` ≤ +0,15, `warmth` ≤ +0,12. Công thức không có `grade` thì dùng `grade` của `--style`; `--grade warmth=0.1` ghi đè từng khóa.

## remove (xóa vùng nhỏ, tối đa 8)
Khung `x, y, w, h` (diện tích tối đa 35% ảnh) cùng:
| Khóa | Mặc định | Ý nghĩa |
|---|---|---|
| `mode` | `fill` | `text`: nét chữ **tối** trên nền sáng (giấy, thẻ), chỉ xóa nét chữ nên giữ nguyên vân giấy · `light`: dấu **sáng** trên nền tối hoặc màu (icon, sticker) · `fill`: tô lại cả khung (mặc định, công thức từ trang 3D không ghi mode). Nên chọn `text` hoặc `light` khi biết loại vùng |
| `delta` | 40 | Độ lệch sáng so với nền để tính là "nét cần xóa" (10..120). Thấp hơn bắt được nhiều hơn |
| `grow` | 5 | Nở vùng xóa thêm vài điểm ảnh để lấy hết viền mềm (1..25). Icon viền mờ cần 9 đến 13 |
| `radius` | 4 | Bán kính tô lại (1..20) |
| `why` | | Ghi chú |

Chọn khung **sát** thứ cần xóa và tránh lấn sang vật khác (mép tay áo, mép khay), nếu không `light` sẽ bắt cả vật đó và nhòe. Script cảnh báo khi vùng bắt quá 60% hoặc không bắt được gì.

## text (đặt chữ, tối đa 12)
| Khóa | Mặc định | Ý nghĩa |
|---|---|---|
| `text` | | Nội dung, `\n` xuống dòng |
| `x`, `y` | 0,5 | **Tâm** khối chữ |
| `fit_w` hoặc `size` | `size` 0,05 | `fit_w`: khối chữ rộng bằng phân số này của chiều rộng ảnh (tiện khi đặt lên thẻ); `size`: chiều cao chữ theo chiều cao ảnh |
| `font` | Be Vietnam Pro | `Be Vietnam Pro` · `Baloo 2` · `Lora` (nghiêng) · `Jua` |
| `weight` | 600 | 400, 500, 600, 700, 800 (Be Vietnam Pro có 400/500/600/800) |
| `color` | `#302828` | `#rrggbb` |
| `rotate` | 0 | Độ, **dương = xoay theo chiều kim đồng hồ** (−45..45) |
| `align` | `left` | `left` hoặc `center` (căn các dòng với nhau) |
| `line_height` | 1,12 | Giãn dòng |
| `opacity` | 0,92 | Độ đậm của chữ |
| `maxw` | tắt | Tự xuống dòng khi dài hơn phân số này của chiều rộng ảnh |
| `soft` | 0,5 | Làm mềm nhẹ cho khớp độ nét của ảnh chụp |
| `shadow`, `bg` | tắt | Đổ bóng; nền chữ `#rrggbb` |

Chữ đặt lên thẻ nghiêng chỉ xoay được, chưa có phối cảnh: góc `rotate` đo bằng mắt, kiểm tra ở `vung-sua.png`.

## background, crop, resize
- `background`: `{"remove": true, "color": "#f3e9dc"}` tách nền bằng rembg; `color` bỏ trống thì ra PNG trong suốt. Cũng bật bằng `--tach-nen --mau-nen "#f3e9dc"`.
- `crop`: một khung, cạnh tối thiểu 30% ảnh.
- `resize`: `{"max": 1600}` đổi cạnh dài nhất (chỉ thu nhỏ).

## Tệp tạo ra (trong `--out`)
`goc-<tên>` (ảnh gốc, giữ nguyên) · `ket-qua.jpg` (hoặc `.png` khi nền trong suốt; lần sau `ket-qua-2`…) · `so-sanh.png` (trước | sau) · `vung-sua.png` (từng vùng, trước ở trên, sau ở dưới) · `ghi-chu.json` (công thức đã làm sạch, cảnh báo, phiên bản công cụ).
