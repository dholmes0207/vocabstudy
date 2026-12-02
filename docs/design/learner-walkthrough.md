# Đi thử như người học mới (12/2026)

Một buổi đóng vai người học: vào trang đầu, chọn ngôn ngữ, học 5 từ đầu, luyện nhớ, hôm sau quay
lại ôn, rồi mở lần lượt các màn trong Luyện tập. Đi tiếng Anh trước, tiếng Trung sau, trên điện
thoại (Pixel 7) và máy tính, giao diện tiếng Anh (mặc định) và tiếng Việt. Không thêm tính năng
mới: chỉ sửa chỗ sai và chỗ làm người mới nản.

## Vấn đề tìm thấy

Mức: **P1** sai hẳn (người học thấy lỗi), **P2** làm người mới nản hoặc rối, **P3** nhỏ.

| #   | Mức | Ở đâu                                        | Người học thấy gì                                                                                                                                                                                                                | Nguyên nhân gốc                                                                                                       |
| --- | --- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| 1   | P1  | Mọi câu trắc nghiệm (học, ôn, quiz…)         | Học xong "like", đáp án nhiễu là "đi khập khiễng", "nhai rau ráu", "plateau", "withdraw": từ ở tận cấp cao, chưa gặp bao giờ. Chọn đúng nhờ loại trừ, không nhờ nhớ.                                                             | `chooseDistractors` lấy ngẫu nhiên trong cả kho 4.500 từ, chỉ ưu tiên cùng từ loại.                                   |
| 2   | P1  | Câu điền chỗ trống với "a / an"              | "She has \_\_\_ book and an apple." — đáp án ghi "a / an" (chỗ trống chỉ cần "a"), ba đáp án còn lại "hello", "oh", "plateau".                                                                                                   | "a / an" bị gắn từ loại `other` như hai thán từ hello/oh; đáp án hiện nguyên headword thay vì dạng dùng trong câu.    |
| 3   | P1  | Câu điền chỗ trống với từ ngữ pháp           | Nếu đáp án nhiễu là "the" hay "this", câu "She has \_\_\_ book" có hai đáp án đúng.                                                                                                                                              | Từ ngữ pháp được lấy đáp án nhiễu cùng nhóm (mạo từ, hạn định từ…), mà các từ này thường thay được cho nhau.          |
| 4   | P1  | Nút loa ở "Cụm từ hay dùng" (và mọi nút loa) | Bấm loa này rồi bấm loa khác: loa trước vẫn nhấp nháy viền xanh mãi.                                                                                                                                                             | Khi phát âm mới, app dừng file đang phát nhưng không báo cho nút cũ là đã dừng (`pause()` không bắn sự kiện `ended`). |
| 5   | P1  | 6 câu chữ giao diện tiếng Anh                | "Hear a English sentence", "Tap a English word", "Type a English sentence"…                                                                                                                                                      | Ghép chuỗi `a ${tên ngôn ngữ}` không tính "an" trước nguyên âm.                                                       |
| 6   | P2  | Thẻ làm quen từ ở cấp Khởi động              | Mỗi thẻ có 8–9 khối: phiên âm, nghĩa, ví dụ, 3 cụm từ, họ từ, chữ Hán Việt cùng gốc, mẹo, "Viết câu của bạn", "Nói thử", "Mình biết rồi". Người mới bị ngợp; ô viết câu gượng ép (tiếng Trung còn hiện "Chưa gõ được chữ Hán?"). | Thẻ dùng chung một bố cục cho mọi trình độ.                                                                           |
| 7   | P2  | Bài học đầu tiên tiếng Anh                   | 5 từ đầu: the, **said**, like, look, go: học "đã nói (quá khứ của say)" khi chưa biết "say".                                                                                                                                     | Thứ tự khoá học theo tần suất: "said" (vị trí 31) đứng trước "say" (vị trí 88).                                       |
| 8   | P2  | "Hôm nay thử gì mới?" và gợi ý ở Luyện tập   | Người vừa học 5 từ được gợi ý Nghe chép, Đúng hay sai 60 giây, Luyện thi TOEIC, Nói nhanh 四是四…                                                                                                                                | Gợi ý xoay vòng mọi màn chưa mở, không xét trình độ.                                                                  |
| 9   | P2  | Trang Luyện tập                              | Nhóm đầu tiên là "Luyện thi": TOEIC, TOEIC Speaking, TOEIC Writing, IELTS: đè lên các màn hợp với người mới.                                                                                                                     | Thứ tự nhóm cố định cho mọi người.                                                                                    |
| 10  | P2  | Thử thách hôm nay                            | Người mới được nhắc "làm để giữ chuỗi", mở ra là "cure", "kỳ lân", "chương trình họp".                                                                                                                                           | 5 từ của ngày bốc trong cả kho.                                                                                       |
| 11  | P3  | Câu hỏi tiếng Trung                          | Nhãn từ loại "Other" trên 你好, 谢谢…: không cho người học biết gì.                                                                                                                                                              | Thẻ nhãn hiện cả loại `other`.                                                                                        |
| 12  | P3  | Nghe chép                                    | Màn ghi "câu lấy từ những từ bạn đã học", nhưng người mới 5 từ nhận "If it rains, I stay home." — không chứa từ nào đã học.                                                                                                      | Dưới 6 từ đã gặp thì bỏ hẳn các từ đó, lấy 40 câu đầu kho.                                                            |

Thấy nhưng **không** sửa trong đợt này, cần chủ dự án quyết:

- Hai chữ "Cấp/Level" khác nghĩa cùng lúc: "Level 2" (theo điểm sao, ở thanh bên) và "Cấp 1/6"
  (lộ trình). Đổi tên một trong hai là quyết định về cách gọi, không phải sửa lỗi.
- Tiếng Trung: trang chủ mời "Học 5 từ đầu tiên" trong khi lộ trình bảo bắt đầu bằng "Pinyin &
  thanh điệu". Cả hai đều dẫn tới việc học được; chọn một lối vào là quyết định sản phẩm.

Đã kiểm và **không phải lỗi**: màn kết quả ôn tập lúc đầu hiện "4 đúng / 85%" rồi mới thành "5 /
100%" — đó là hiệu ứng đếm số chạy lên, số cuối đúng.

## Cách sửa

1. **Đáp án nhiễu ở gần trình độ của từ.** Kho xếp theo thứ tự khoá học (từ thông dụng trước), nên
   lấy đáp án nhiễu trong các từ đứng gần từ cần hỏi: 40 từ cùng từ loại gần nhất, chưa đủ thì 40
   từ bất kỳ gần nhất. Người học "like" sẽ gặp "eat", "want", "see" chứ không gặp "withdraw".
2. **"a / an"**: sửa từ loại thành `article`. Câu điền chỗ trống hiện đúng dạng trong câu ("a")
   làm đáp án. Khi từ cần điền là từ ngữ pháp, đáp án nhiễu là từ nội dung (danh, động, tính từ),
   để chỉ một đáp án điền được.
3. **Nút loa**: dừng một âm thì gọi luôn `onEnd` của nó, nút cũ tắt viền.
4. **"an English"**: một hàm `withArticle` chọn a/an theo chữ cái đầu.
5. **Thẻ gọn cho người mới**: trong cấp Khởi động (dưới 150 từ đã bắt đầu), thẻ chỉ giữ từ, phát
   âm, nghĩa, ví dụ và mẹo; cụm từ, họ từ, chữ cùng gốc Hán Việt, "Viết câu của bạn", "Nói thử"
   gập vào "Thêm về từ này" (bấm mới mở). Qua Khởi động, thẻ đầy đủ như cũ.
6. **say trước said**: đổi chỗ hai từ trong thứ tự khoá học.
7. **Gợi ý hợp trình độ**: trong Khởi động, "Thử gì mới" chỉ gợi ý các màn hợp người mới (cụm câu
   giao tiếp, ngữ pháp, theo chủ đề, truyện ngắn, ghép cặp, nghe thụ động, quiz, pinyin/hangul,
   âm khó); trang Luyện tập đẩy nhóm "Luyện thi" xuống cuối.
8. **Thử thách hôm nay** chọn trong 1.000 từ thông dụng đầu kho (vẫn giống nhau cho mọi người).
9. Ẩn nhãn từ loại `other`.
10. **Nghe chép**: lấy câu của từ đã gặp trước, thiếu mới thêm câu từ thông dụng.

## Kiểm tra

- Unit test cho từng chỗ sửa: đáp án nhiễu nằm trong khoảng gần; câu "a / an" hiện "a" và không
  có từ ngữ pháp khác; nút loa cũ nhận `onEnd`; `withArticle`; thẻ gọn ở Khởi động; gợi ý chỉ
  trong nhóm người mới; thử thách trong 1.000 từ đầu; nhãn `other` bị ẩn; Nghe chép lấy từ đã gặp.
- Đi lại đúng kịch bản trên bằng trình duyệt sau khi sửa và so ảnh trước/sau.
- Đủ bộ kiểm như CI (format, lint, typecheck, test, build, e2e kèm quét a11y).

## Lượt 2: quét độ ổn định

- 52 màn × 3 ngôn ngữ × giao diện sáng và tối, trên điện thoại, với người học có 60 từ đang học:
  không lỗi JavaScript, không màn trắng, không lọt chữ `undefined`/`NaN`, không tràn ngang.
- Thêm hai trạng thái cực đoan: người hoàn toàn mới (chưa có dữ liệu), và người học lâu (4.515 thẻ,
  hàng nghìn từ quá hạn, 365 ngày lịch sử, 522 KB dữ liệu). Cả hai đều sạch.
- Tốc độ, giả lập CPU điện thoại chậm gấp 4 lần: tải các màn chính 1,0–1,7 giây; mỗi lần trả lời
  150–380 ms. Không khác đáng kể giữa 13 KB và 522 KB dữ liệu.
- Service worker: khung app ưu tiên mạng, nên bản deploy mới luôn được dùng; dữ liệu bài học dùng
  bản cache rồi làm mới ngầm; có công tắc tắt khẩn cấp.

## Lượt 3: chạy hết từng luồng

Đã chạy tới màn kết quả và kiểm tiến độ được lưu:

- ngữ pháp (4 bài tiếng Anh, 1 bài tiếng Trung);
- truyện ngắn (2 truyện mỗi ngôn ngữ, lộ trình ghi 2/2);
- câu giao tiếp, quiz gõ chữ (có pinyin không dấu);
- Ghép cặp, Xếp câu, bài xếp lớp, học theo chủ đề, ôn bằng thẻ lật;
- pinyin, lượng từ, HSK, cụm động từ, thành ngữ, collocation, từ dễ nhầm;
- tiếng Hàn từ đầu.

Đã thử thêm:

- đổi giao diện Việt/Anh và đổi ngôn ngữ học (Anh → Trung → Anh → Hàn) giữa phiên ôn;
- tải lại trang, Quay lại/Tiến tới của trình duyệt;
- micro bị chặn (app báo rõ cách bật);
- trợ lý AI khi chưa đăng nhập (mời đăng nhập).

| #   | Mức | Ở đâu                          | Người học thấy gì                                                                                             | Sửa ở  |
| --- | --- | ------------------------------ | ------------------------------------------------------------------------------------------------------------- | ------ |
| 13  | P1  | HSK hỏi–đáp (do #296)          | Sang câu mới khi câu hỏi cũ còn phát: câu trả lời cũ phát chồng lên câu mới.                                  | #299   |
| 14  | P1  | Truyện ngắn                    | Bảng nghĩa của từ không đóng được bằng Esc, che nút "Trả lời câu hỏi" ở cuối truyện.                          | #300   |
| 15  | P2  | Tra từ                         | Tìm "went" thì "twenty" lên trước "went".                                                                     | #301   |
| 16  | P3  | Giao diện tiếng Anh            | Chữ tiếng Việt lọt: "trang 1/32" (Tra từ), "mới/1n/2n" (Thống kê), "Nữ (Mỹ)" (Cài đặt), "Từ 1/5" (Luyện nói). | #301   |
| 17  | P3  | Nút chọn ngôn ngữ (điện thoại) | Trình đọc màn hình chỉ đọc "cờ Anh", không biết là nút chọn ngôn ngữ học.                                     | #301   |
| 18  | P3  | Lỗi tải dữ liệu                | Mạng hỏng lúc mở app: màn lỗi chỉ ghi "Failed to fetch". Giờ có câu dễ hiểu, lỗi kỹ thuật để dòng nhỏ.        | PR này |

Thấy nhưng không sửa, vì là cách diễn đạt chứ không phải lỗi:

- "🥉 còn 15 từ" cạnh "0/20 thành thạo" ở Học theo chủ đề. Huy chương Đồng tính theo từ đã bắt đầu
  học, không phải thành thạo; đọc lướt dễ hiểu nhầm.
