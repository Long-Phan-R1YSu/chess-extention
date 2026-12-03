# Hướng dẫn phát triển ChessModder

## Tổng quan dự án

ChessModder là tiện ích Chrome Manifest V3, phiên bản `2.0` theo `manifest.json`. Tiện ích bổ sung tùy chỉnh giao diện Chess.com, đồng hồ, hiển thị bàn cờ và lịch sử nước đi, thông tin đối thủ, thống kê phiên chơi và dịch chat.

## Kiến trúc và công nghệ

- JavaScript thuần, HTML, CSS và Chrome Extensions API. Các script chạy trực tiếp từ thư mục dự án. `assets/chess.min.js` cung cấp `Chess` cho logic bàn cờ.
- `manifest.json` nạp content script trên `https://www.chess.com/*` ở `document_idle`. Thứ tự là `assets/chess.min.js`, `js/chessmodder-core.js`, `js/hide-opponent.js`, `content.js`, `cleanui.js`. Popup và background service worker có điểm vào riêng.
- Content script đọc và cập nhật DOM của Chess.com. `window.__CM` chia sẻ trạng thái kéo quân, bộ nhớ đệm FEN và hình học bàn cờ, cùng callback khi URL đổi trong một trang đã mở.

## Trách nhiệm từng mô-đun

| Tệp hoặc thư mục | Trách nhiệm |
| --- | --- |
| `manifest.json` | Khai báo quyền, phạm vi URL, CSP, popup, service worker, CSS, thứ tự script và tài nguyên mà trang có thể truy cập. |
| `popup/popup.html`, `popup/popup.css`, `popup/popup.js` | Giao diện cấu hình, bản dịch nhãn, đọc và lưu thiết lập, gửi thay đổi đến tab đang hoạt động. |
| `popup/tabs.js` | Điều hướng tab bằng chuột và bàn phím, cập nhật trạng thái ARIA và nhớ tab gần nhất qua `localStorage`. |
| `js/chessmodder-core.js` | Khởi tạo `window.__CM`, theo dõi kéo quân và URL, chia sẻ bộ nhớ đệm. |
| `js/hide-opponent.js` | Xác định người dùng đăng nhập và đối thủ từ panel và liên kết hồ sơ, đồng bộ danh tính với bản sao trong chat, đánh dấu panel đối thủ khi bật ẩn. |
| `content.js` | Áp dụng thiết lập, tùy chỉnh giao diện và bàn cờ, đọc FEN, vẽ overlay, thay thế giao diện lịch sử nước đi, quản lý HUD phiên chơi và dịch chat. |
| `cleanui.js` | Đồng bộ đồng hồ tùy chỉnh từ đồng hồ gốc, hiển thị thông tin đối thủ và cảnh báo tài khoản mới. |
| `background.js` | Xác thực yêu cầu `getOpponentIntelligence`, tải hồ sơ và thống kê từ API công khai Chess.com, điều phối yêu cầu, lưu cache và áp dụng thời gian chờ sau lỗi. |
| `css/`, `assets/` | Kiểu giao diện theo tính năng, thư viện cờ được đóng gói, biểu tượng và ảnh. Kiểm tra manifest để biết tệp nào được nạp trực tiếp. |

## Luồng dữ liệu

1. Popup lưu cấu hình vào `chrome.storage.sync` và gửi `updateSettings` đến tab đang hoạt động. `content.js` đọc cấu hình khi khởi tạo, chuẩn hóa `boardTheme`, gộp thay đổi và gọi `applySettings`. `hideOpponent` và `customClock` có listener riêng cho thay đổi vùng `sync`.
2. DOM bàn cờ, đồng hồ và danh sách nước đi cung cấp dữ liệu cho các lớp hiển thị. `window.martinGetFen()` ưu tiên tham số `fen` trên URL rồi dựng thế quân từ DOM. Lịch sử nước đi tùy chỉnh liên kết mục hiển thị với nút gốc của Chess.com. HUD phiên chơi lưu `martinSession` trong `chrome.storage.local`.
3. `cleanui.js` xác định tên đối thủ và gửi `getOpponentIntelligence`. Worker chuẩn hóa tên, gộp yêu cầu đang chạy cho cùng người chơi, rồi xử lý tuần tự endpoint hồ sơ và thống kê. Dữ liệu được cache trong `chrome.storage.local` theo tên và loại endpoint. Giao diện kiểm tra phiên bản yêu cầu và tên đối thủ hiện tại trước khi dùng phản hồi.
4. Tính năng dịch chat gửi đoạn văn bản cần dịch và ngôn ngữ đích đến `translate.googleapis.com` từ `content.js`.

## Quy ước mã nguồn

- Theo định dạng của tệp đang sửa. Các script chính thường dùng tab, dấu ngoặc kép và chia tính năng thành các hàm hoặc khối tự thực thi.
- Giữ đồng bộ `id`, class, thuộc tính `data-*` và selector giữa JavaScript, HTML và CSS. Dùng các tiền tố đang có của mô-đun, ví dụ `martin-`, `data-cm-` và `window._martinSet*`.
- Khi thay đổi một thiết lập, đối chiếu điều khiển popup, khóa lưu trữ, lần đọc lúc khởi tạo, listener cập nhật và khóa chống áp dụng lặp `lastAppliedKey` nếu tính năng đi qua `applySettings`.

## Build và kiểm thử

- Repo không có manifest gói, bước build hoặc bộ test tự động được cấu hình. Để chạy, mở `chrome://extensions`, bật Developer mode và dùng **Load unpacked** với thư mục gốc chứa `manifest.json`. Sau khi sửa, tải lại tiện ích và tab Chess.com trước khi kiểm thử thủ công.
- Kiểm tra cú pháp bằng Node.js từ thư mục gốc. Các lệnh sau đã chạy thành công trên các điểm vào hiện tại.

```powershell
$files = @('background.js', 'content.js', 'cleanui.js', 'js/chessmodder-core.js', 'js/hide-opponent.js', 'popup/popup.js', 'popup/tabs.js')
foreach ($file in $files) {
    node --check $file
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}
```

- `node check_delim.js` và `node check_tpl.js` chẩn đoán văn bản `content.js` bằng cách đếm ký tự. Dùng `node --check content.js` để xác nhận cú pháp.
- Với thay đổi giao diện, kiểm tra bật và tắt tính năng từ popup, tải lại trang và chuyển ván trong cùng tab. Với thay đổi bàn cờ, kiểm tra cả hai hướng bàn, kéo và hủy kéo quân, xem lại nước đi và kết thúc ván.

## Ràng buộc quan trọng và hành vi cần bảo vệ

- Giữ thứ tự nạp script, phạm vi URL và CSP trong manifest. Kiểm tra khai báo `web_accessible_resources` khi thay đổi các SVG mà giao diện trang dùng.
- Giữ các khóa thiết lập và dữ liệu đã lưu tương thích. Bảo toàn chuẩn hóa `boardTheme` và việc bổ sung nhóm ván còn thiếu khi đọc `martinSession`.
- Giữ tính lặp an toàn của thao tác bật và tắt, cơ chế khôi phục DOM gốc của lịch sử nước đi, cũng như dọn overlay và observer khi tính năng bị tắt hoặc chuyển ván. Giữ giới hạn cập nhật trong lúc kéo quân, vô hiệu hóa cache đúng lúc và các guard cho extension context.
- Bảo vệ trạng thái đồng hồ theo người đang đến lượt, tọa độ ô khi lật bàn, tương tác với bàn cờ dưới overlay và điều hướng nước đi qua nút gốc.
- Giữ xác minh danh tính khi ẩn đối thủ, kể cả khi tên hiển thị bị đổi hoặc panel được sao chép vào chat. Giữ kiểm tra người gửi, định dạng username và khớp tên hồ sơ, cùng xử lý phản hồi cũ khi người chơi đổi. Cảnh báo tài khoản mới phụ thuộc hồ sơ được xác minh và ngưỡng 14 ngày.
- Giữ khả năng hiển thị dữ liệu một phần, cache dự phòng, giới hạn thời gian yêu cầu và khoảng chờ sau lỗi hoặc giới hạn tần suất của API.

## Vấn đề đã xác minh

- `content.js` dựng FEN từ DOM với các trường cố định `w KQkq - 0 1`. Thế quân dựng theo đường này có thể đúng vị trí nhưng sai lượt đi, quyền nhập thành, ô bắt tốt qua đường hoặc bộ đếm nước đi.
- HUD phiên chơi lấy ngày từ `new Date().toISOString().slice(0, 10)` tại lúc khởi tạo script. Mốc ngày là UTC và tab mở qua nửa đêm giữ ngày đã tính cho đến khi script được nạp lại.
- `effectiveSettings()` đặt `opponentStats` thành `false` khi bật `maxPerformance`, nhưng Risk Analyzer HUD tự đọc `opponentStats` từ storage và payload `updateSettings`. Nhánh tắt này không chi phối trực tiếp HUD.
- `check_delim.js` báo lệch một dấu ngoặc nhọn và `check_tpl.js` in thông báo template chưa đóng quanh dòng 53 dù chính script báo đã ra khỏi template ở EOF. `node --check content.js` xác nhận tệp phân tích cú pháp được.

## Quy tắc dành cho AI Agent

- Đọc `manifest.json` và lần theo điểm vào thực tế trước khi sửa. Dựa vào mã và cấu hình hiện có khi mô tả hành vi.
- Sửa trong phạm vi yêu cầu. Tái sử dụng helper, selector dự phòng và quy trình dọn tài nguyên đang có. Tránh đổi tên khóa lưu trữ, action, hook hoặc cấu trúc dữ liệu nếu thay đổi không yêu cầu.
- Khi sửa tính năng phụ thuộc DOM Chess.com, kiểm tra cả lần nạp đầu, lần DOM dựng lại trong cùng tab và thao tác tắt tính năng. Khi sửa luồng bất đồng bộ, kiểm tra trường hợp đổi ván hoặc đối thủ trước khi yêu cầu cũ hoàn thành.
- Chạy kiểm tra cú pháp cho các script đã sửa. Nêu rõ kiểm tra thủ công nào đã thực hiện và hành vi nào còn cần xác minh trên Chrome.
