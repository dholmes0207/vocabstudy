# Audio trên Cloudflare R2

## Vấn đề

- Cloudflare Pages (gói Free) nhận tối đa **20.000 file** mỗi lần deploy.
- Ngày 21/10/2026: `main` deploy 18.089 file, trong đó audio tiếng Anh đã chiếm 17.961
  (8.980 file × 2 giọng). Thêm audio tiếng Hàn (1.144) và tiếng Trung (1.320) thì lên 20.555,
  Pages sẽ từ chối deploy.
- Mỗi 100 từ tiếng Anh mới cũng thêm 400 file (từ + câu ví dụ, 2 giọng), nên dù không có tiếng
  Hàn/Trung thì sớm muộn cũng chạm trần.

## Cách làm

- **Bucket R2 là nơi giữ audio duy nhất** (mặc định tên `vocastudy-audio`), khoá giống đường dẫn
  `/audio/…`: `ko/sunhi/w12.mp3`, `ko/index.json`. File mp3 không nằm trong repo (`.gitignore`
  bỏ qua `public/audio/**/*.mp3`).
- Repo chỉ giữ phần nhỏ, cần cho code và test:
  - manifest giọng `public/audio/<gói>/index.json` (app, `contentStats` và test đọc);
  - bản ghi câu mà mỗi clip đọc: `scripts/audio-texts/<gói>.json`,
    `scripts/audio-texts/phrases-<gói>.json`.
- Workflow **"Generate audio"** (`.github/workflows/audio.yml`, chạy tay, chọn gói):
  - liệt kê khoá bucket đang có, truyền cho script bằng `--have`;
  - `generate_audio.py` và `generate_phrase_audio.py` chỉ thu clip thiếu hoặc lệch câu vào
    `public/audio/<gói>/` của máy chạy, xoá clip thu lỗi để không bao giờ tải file hỏng;
  - tải lên bucket, liệt kê lại rồi chạy `--check`: thiếu clip nào là workflow đỏ;
  - đẩy thay đổi của bản ghi câu và manifest lên nhánh `chore/audio-<gói>` để mở PR.
    `src/lib/packAudio.test.ts` đỏ trên `main` khi có từ mới hay câu mới chưa thu, cho tới khi
    PR này được merge.
- **Pages Function** `functions/audio/[[path]].ts` trả `/audio/*` từ bucket qua binding
  `AUDIO_BUCKET`:
  - đường dẫn không đổi, nên service worker (cache để học offline), header cache và mọi chỗ phát
    audio giữ nguyên;
  - hỗ trợ `Range` (Safari luôn xin từng đoạn) và `If-None-Match` (trả 304);
  - xin cả file (`bytes=0-`) thì trả 200 chứ không trả 206, vì service worker chỉ lưu được 200;
  - không có binding, hoặc bucket thiếu file, thì trả file tĩnh của bản deploy (giờ chỉ còn
    manifest); file không có ở đâu cả thì trả 404, app đọc bằng giọng trình duyệt. Không để
    Pages trả `index.html` với mã 200, vì service worker sẽ lưu trang đó thay cho file mp3 và
    người học không bao giờ nghe được từ đó nữa.
- Ở máy: `npm run dev` chuyển `/audio/*` sang vocastudy.app (proxy trong `vite.config.ts`, đổi
  bằng biến `AUDIO_ORIGIN`). `npm run build`, `preview` và e2e không có audio, app đọc bằng giọng
  trình duyệt.

**Trước đây** (tới 12/2026) `public/audio/` trong repo là nguồn gốc, workflow "Sync audio to R2"
chép sang bucket, và biến `AUDIO_FROM_R2=1` bảo bản build bỏ thư mục audio. Cách đó làm repo nặng
hơn 330 MB với khoảng 22.000 file. Workflow đồng bộ và plugin `audioFromR2` đã bỏ; biến
`AUDIO_FROM_R2` trên Cloudflare không còn tác dụng, có thể xoá. Các file cũ vẫn nằm trong lịch sử
git; muốn repo nhẹ hẳn thì phải viết lại lịch sử (mục cuối).

Vì sao không dùng tên miền riêng (`audio.vocastudy.app`) trỏ thẳng vào bucket: service worker
bỏ qua mọi request khác tên miền, nên audio sẽ không còn dùng được khi mất mạng; ngoài ra phải
cấu hình CORS cho `prefetchAudio`.

**Cache ở biên Cloudflare.** Cloudflare không tự cache những gì Function trả về, nên trước đây
lần đầu nghe mỗi file đều phải qua Function rồi đọc R2, mất 0,5–2 giây. Function giờ lưu bản đầy
đủ của mỗi file vào Cache API của trung tâm dữ liệu:

- khoá cache là cả URL, gồm `?v=`, nên câu ví dụ đã sửa không bị phát bản ghi cũ;
- `Range` và `If-None-Match` do Cache API trả (206, 304); riêng `bytes=0-` vẫn trả 200 để
  service worker lưu được;
- header `X-Audio-Cache: hit` hoặc `miss` cho biết file lấy từ cache hay từ R2;
- cache chỉ nằm ở từng trung tâm dữ liệu, không đồng bộ giữa các nơi.

Đánh đổi: mỗi lần tải một file audio là một lượt gọi Function, kể cả khi lấy từ cache. Gói Free cho 100.000 lượt mỗi
ngày (chung cho Workers và Pages Functions). Service worker và header `Cache-Control` một tháng
giúp mỗi người học chỉ tải mỗi file một lần. Nếu sau này vượt mức đó, có thể chuyển sang tên miền
riêng cho bucket (phải xử lý offline như trên) hoặc lên gói trả phí.

## Câu ngoài gói từ (chỉ có trên R2)

Ngoài từ, câu ví dụ và mẫu câu, app còn đọc khoảng 15.000 câu khác:

- cụm "Hay đi chung với" trên thẻ từ tiếng Anh (khoảng 9.500 cụm);
- câu ví dụ và đáp án "xếp câu" của bài ngữ pháp;
- câu trong truyện, kể cả khi nghe – chép theo truyện hay bài ngữ pháp;
- những gì các trang riêng của từng gói đọc: chữ mẫu Hangul và âm tiết ở "Tự ghép chữ", thanh
  điệu và âm Pinyin, lượng từ và đơn vị đếm, mọi câu hỏi của "Nghe số", chữ trong bảng Hán
  Việt, câu tục ngữ hằng ngày, quà nhãn dán (khoảng 5.000 câu).

Phần cuối viết trong code chứ không nằm trong `public/data`. `src/lib/screenTexts.test.ts`
liệt kê nó ra `scripts/audio-texts/screens.json` để script thu. Sửa chữ trên các trang đó thì
ghi lại file bằng `WRITE_SCREEN_TEXTS=1 npx vitest run src/lib/screenTexts.test.ts`, nếu không
test sẽ báo lỗi. Trên các trang này, từ nào có trong gói thì phát luôn file của từ đó
(`usePackSay`). "Tự ghép chữ" chỉ thu khối không có phụ âm cuối hoặc có một trong 7 âm cuối;
khối hiếm hơn vẫn đọc bằng giọng trình duyệt.

Trước đây các câu này đọc bằng giọng của trình duyệt. Firefox và nhiều máy Windows chỉ có giọng
robot, nghe rất méo.

- Workflow **"Record sentence audio to R2"** (`.github/workflows/text-audio.yml`) thu các câu
  này bằng cùng giọng edge-tts, rồi tải **thẳng lên bucket** như audio từ: khoảng 30.000 file,
  sinh ra từ `public/data` và `screens.json`.
- Tên file là dấu vân tay của chính câu đó: `<gói>/<giọng>/t/<clipId>.mp3` (`clipId` trong
  `src/lib/textHash.ts`, bản Python trong `scripts/generate_text_audio.py`, test giữ hai bên
  khớp nhau). Sửa câu thì có file mới, không bao giờ phát nhầm bản ghi cũ.
- Mỗi lần `main` đổi `public/data`, workflow chỉ thu câu mới hay câu đã sửa. Chạy tay để đổ
  đầy lần đầu, khoảng 1 giờ. Workflow thu từng đợt 2.000 file và tải lên ngay, nên nếu hết giờ
  thì lần chạy sau làm tiếp.
- Câu chưa có file thì Function trả 404, app đọc bằng giọng trình duyệt như trước.
- `src/lib/textAudio.test.ts` kiểm tra script gom đúng những câu mà màn hình phát.

## Cài đặt (làm một lần, trên Cloudflare và GitHub)

1. Cloudflare → **R2** → Create bucket, tên `vocastudy-audio`. Không cần bật truy cập công
   khai.
2. R2 → **Manage API tokens** → Create API token:
   - quyền **Object Read & Write**, chỉ cho bucket `vocastudy-audio`;
   - ghi lại Access Key ID, Secret Access Key, và Account ID (ở trang tổng quan R2).
3. GitHub → repo → Settings → Secrets and variables → Actions → **New repository secret**:
   - `R2_ACCOUNT_ID`;
   - `R2_ACCESS_KEY_ID`;
   - `R2_SECRET_ACCESS_KEY`.
   - Nếu đặt tên bucket khác: thêm biến (Variables) `R2_AUDIO_BUCKET`.
4. Cloudflare → Pages → dự án → Settings → **Bindings** → Add → R2 bucket:
   - tên biến `AUDIO_BUCKET`, chọn `vocastudy-audio`;
   - làm cho cả Production và Preview.
5. GitHub → Actions → **Generate audio** → Run workflow, lần lượt cho `en`, `ko`, `zh`. Bucket
   rỗng thì lần đầu thu cả gói (gói `en` khoảng 18.000 file, có thể phải chạy lại nếu hết giờ;
   lần sau làm tiếp phần còn thiếu). Sau đó chạy **Record sentence audio to R2** để thu các câu
   ngoài gói từ (mục trên), khoảng 1 giờ.
6. Kiểm tra:
   - `https://vocastudy.app/audio/en/aria/w1.mp3` trả `200 audio/mpeg` và có header
     `X-Audio-Source: r2` (`curl -sI <địa chỉ> | grep -i x-audio-source`);
   - `https://vocastudy.app/audio/en/aria/w99999.mp3` trả `404`.

   Đừng dựa vào mã 206 khi gửi `Range`: bộ nhớ đệm CDN của Cloudflare cũng trả 206 cho file
   tĩnh, nên mã này không chứng minh audio đến từ R2.

Thiếu binding hoặc bucket chưa có file thì app vẫn chạy, chỉ là đọc bằng giọng trình duyệt.

## Làm repo nhẹ hẳn (viết lại lịch sử, tuỳ chọn)

Gỡ mp3 khỏi cây thư mục chỉ làm bản checkout nhẹ đi; khoảng 250 MB vẫn nằm trong lịch sử git.
Muốn xoá hẳn phải viết lại lịch sử của `main`, mọi bản clone và nhánh đang mở đều phải lấy lại.
Chỉ làm khi đã chắc bucket đủ file (bước 6), từ một bản clone mới:

```bash
pip install git-filter-repo
git clone --mirror https://github.com/dholmes0207/vocabstudy.git && cd vocabstudy.git
git filter-repo --path-glob 'public/audio/*/*/*.mp3' --invert-paths
git push --force --mirror
```

Sau đó mỗi máy clone lại từ đầu. Pull request đã merge trên GitHub vẫn giữ commit cũ, nên dung
lượng phía GitHub chỉ giảm hẳn khi nhờ GitHub Support dọn.

## Kiểm tra đã làm

- `src/lib/audioServe.test.ts`: khoá hợp lệ, kiểu nội dung, mọi dạng `Range` của R2.
- `wrangler pages dev` với R2 cục bộ, bản build không có thư mục audio:
  - cả file 200 và trùng từng byte với file gốc;
  - `bytes=0-` trả 200; `bytes=0-1`, `bytes=100-199`, `bytes=-100` trả 206 đúng `Content-Range`;
  - `If-None-Match` trả 304; `HEAD` đúng `Content-Length`;
  - file không có và đường dẫn lạ trả 404.
- Chromium có service worker: phát được qua Function, file được lưu vào cache
  `vocabstudy-content-v3`, ngắt mạng vẫn phát được.
- `generate_audio.py` / `generate_phrase_audio.py` với danh sách khoá của 22.012 file cũ làm
  `--have` và thư mục `public/audio` rỗng: `--check` qua cho cả ba gói, lần chạy thường không
  có gì để thu; bỏ `--have` thì `--check` báo thiếu (gói `ko`: 1.012 clip).
