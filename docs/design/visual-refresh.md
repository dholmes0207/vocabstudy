# Giao diện bớt "giống AI" (12/2026)

Chủ dự án nhận xét giao diện trông giống trang do AI làm. Đối chiếu với các bài phân tích công khai
về "dấu hiệu AI" trong thiết kế web (dev.to, 21st.dev, utsubo.com, superdesign.dev) và các UI kit
học ngôn ngữ trên Dribbble, Creative Market, Figma: VocaStudy có gần đủ các dấu hiệu đó.

| Dấu hiệu                                        | Ở VocaStudy                                                           |
| ----------------------------------------------- | --------------------------------------------------------------------- |
| Chữ tiêu đề tô gradient (background-clip: text) | `.text-aurora`: xanh → tím → hồng, chạy liên tục, ở 50 tiêu đề        |
| Màu chủ đạo xanh chàm / tím                     | Thang `brand` xanh #1b5ef5, gradient tím ở nhiều chỗ                  |
| Kính mờ, đổ bóng, phát sáng khắp nơi            | `.card` trong suốt + `backdrop-blur`, ô biểu tượng gradient (32 file) |
| Một font cho mọi thứ (Inter/Roboto)             | Chỉ Inter                                                             |
| Emoji thay biểu tượng, cuối mọi tiêu đề         | "Luyện tập 💪", "Ôn tập 🔁", "✨ Hôm nay thử gì mới?"                 |
| Nhiều chuyển động trang trí                     | Bầu trời sao động, tuyết rơi, vệt lấp lánh theo chuột, bật sẵn        |

## Hướng mới: sổ tay học tiếng

Một bản sắc riêng thay vì mặc định của công cụ, dựa trên thứ người Việt học tiếng quen dùng: cuốn
sổ, bút mực, bút dạ quang, con dấu đỏ.

- **Nền giấy, chữ mực.** Nền sáng màu giấy ấm `#fcfaf6` thay vì xám lạnh, chữ gần đen. Thẻ là tờ
  giấy trắng đặc, viền mảnh, không kính mờ, không bóng phát sáng.
- **Một màu chính, một màu nhấn.** Xanh ngọc thẫm (thang `brand` mới, 600 = `#11735a`, chữ trên nền
  trắng 5,8:1) thay xanh chàm; đỏ son kiểu con dấu cho chuỗi ngày, điểm nhấn hiếm. Không gradient
  tím, không chữ gradient.
- **Hai font, đều có dấu tiếng Việt chuẩn.** Be Vietnam Pro (do người Việt thiết kế) cho chữ thường
  và nút; Lora (có chân) cho tiêu đề trang, như tiêu đề trong sổ. Chữ Hán, Hangul dùng font hệ thống.
- **Bớt trang trí.** Bầu trời động, tuyết, vệt lấp lánh mặc định tắt cho người mới (vẫn bật lại được
  trong Cài đặt); "Bầu trời của bạn" vẫn là thẻ tiến độ. Emoji giữ ở nội dung (thẻ từ 👋, nhãn dán),
  bỏ khỏi tiêu đề trang. Ô biểu tượng màu phẳng thay gradient.

Không sao chép giao diện của app khác (Duolingo dùng xanh lá tươi, font Feather/DIN Rounded, nút
nổi khối): VocaStudy giữ hướng sổ tay, màu thẫm, tiêu đề có chân.

## Các bước (mỗi bước một PR, đủ bộ kiểm, quét truy cập e2e cả sáng lẫn tối)

1. **Nền tảng**: font, thang màu, nền giấy, thẻ đặc, `.text-aurora` thành chữ mực, hiệu ứng trang
   trí mặc định tắt. Đổi ở token nên phủ cả app mà ít sửa code.
2. **Tiêu đề và biểu tượng**: bỏ emoji cuối tiêu đề trang, ô biểu tượng gradient thành màu phẳng.
3. **Soát từng màn**: trang chủ, thẻ học, câu hỏi, trang giới thiệu; chỉnh chỗ còn lệch tông.
