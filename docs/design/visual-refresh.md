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

## Đã làm (07/12)

| Bước | PR   | Nội dung                                                                                                      |
| ---- | ---- | ------------------------------------------------------------------------------------------------------------- |
| 1    | #303 | Font, thang màu xanh ngọc, nền giấy `#fcfaf6`, thẻ đặc, tiêu đề chữ mực, hiệu ứng trang trí mặc định tắt      |
| 2    | #304 | Bỏ emoji ở 29 tiêu đề trang; ô biểu tượng Luyện tập, thẻ "Thử gì mới", thẻ Lộ trình màu phẳng                 |
| 3a   | #305 | Logo, favicon, icon PWA, ảnh xem trước khi chia sẻ link (`scripts/make_brand_assets.mjs`), `theme-color`      |
| 3b   | #306 | Trang giới thiệu và trang Giới thiệu dự án: bỏ gradient chàm, tím, hồng                                       |
| 3c   | #307 | Lộ trình, bài kiểm tra cấp, thanh tiến độ, ô biểu tượng còn lại; bỏ vệt sáng ở nút và viền cầu vồng           |
| —    | #308 | Quét tương phản 52 màn × 2 ngôn ngữ × sáng/tối, sửa 90 chỗ; e2e quét thêm `/patterns`, `/speaking`, `/browse` |

Không còn `bg-gradient-to-*` trang trí trong `src/**/*.tsx`. Màu tím, chàm, hồng chỉ còn ở chỗ màu là
mã phân loại: nhãn từ loại (`PosBadge`) và khối vai trò câu (`lib/patterns.ts`).

Còn để chủ dự án quyết:

- Tiêu đề trang (`h1`) dùng Lora. Lora không có chữ Hán, Hangul: trình duyệt dùng font có chân của hệ
  thống cho phần đó (kiểu Song trên máy có sẵn), còn chữ thường dùng font không chân. Nếu muốn tiêu đề
  tiếng Trung không chân cho đồng bộ, thêm một font CJK không chân vào trước `serif` trong `display`.
- Bầu trời sao ("Bầu trời của bạn") vẫn bật được trong Cài đặt; người dùng cũ đã tự chọn "Full" giữ
  nguyên.

## Chỉnh lại sau phản hồi (07/12): màu quá đục

Chủ dự án thấy giao diện sau #303–#308 "giống chế độ mù màu": mọi ô biểu tượng cùng một xanh ngọc
nhạt, chế độ tối nền xanh than. Sửa:

- Thang `brand` tươi hơn (emerald; 600 = `#047857`, chữ trên nền trắng 5,5:1). Logo, icon, ảnh xem
  trước theo màu mới.
- `slate` của Tailwind đổi sang xám trung tính `zinc` cho cả app: chế độ tối thành xám đen trung tính
  (`#09090b`) thay vì xanh than; chế độ sáng xám bớt ánh xanh.
- Mỗi nhóm Luyện tập có màu phẳng riêng (`GROUP_TINT`: nghe xanh da trời, nói hồng, đọc viết hổ phách,
  từ xanh lá, chữ và âm cam, trò chơi xanh mòng két, luyện thi xanh dương), không gradient, không tím.
- Điểm sao màu hổ phách, thẻ lộ trình và ô "7 ngày đầu" xanh tươi hơn.
