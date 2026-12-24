[README.md](https://github.com/user-attachments/files/36814455/README.md)
# ChessModder

Tiện ích Chrome giúp bạn tùy chỉnh [Chess.com](https://www.chess.com/) theo cách chơi của mình. Bạn có thể phóng to đồng hồ khi chơi Blitz, ẩn thông tin đối thủ để tập trung hoặc thay đổi bộ quân và tọa độ để dễ theo dõi ván cờ.

**Phiên bản 2.0** · **Manifest V3** · **Giao diện tiếng Việt và tiếng Anh**

> Trong danh sách tiện ích của Chrome, hãy tìm **ChessVN - UI Enhancer for Chess.com**. Khi mở cửa sổ cài đặt, bạn sẽ thấy tên **ChessModder**.

## Cài đặt trên Chrome

1. Tải [mã nguồn dạng ZIP](https://github.com/Long-Phan-R1YSu/chess-extention/archive/refs/heads/main.zip) rồi giải nén, hoặc dùng Git để lấy mã nguồn.

   ```bash
   git clone https://github.com/Long-Phan-R1YSu/chess-extention.git
   ```

2. Mở `chrome://extensions` và bật **Chế độ dành cho nhà phát triển** (Developer mode).
3. Chọn **Tải tiện ích đã giải nén** (Load unpacked). Chọn thư mục chứa trực tiếp `manifest.json`.
4. Mở hoặc tải lại [Chess.com](https://www.chess.com/). Bấm biểu tượng mảnh ghép trên thanh công cụ Chrome và chọn **ChessVN**.

Tiện ích chạy trực tiếp từ thư mục đã chọn. Bạn không cần cài Node.js hay chạy lệnh build. Hãy giữ thư mục này ở vị trí cố định sau khi cài.

## Dùng thử trong một phút

Mở một bàn cờ trên Chess.com và giữ tab đó ở phía trước. Trong cửa sổ ChessModder, chọn **Bàn cờ → Tọa độ ô vuông** để xem tọa độ ngay trên từng ô. Nếu chỉ muốn thấy ký hiệu ở mép bàn, hãy tắt tùy chọn này và bật **Viền tọa độ bàn cờ**.

Khi chơi ván có tính giờ, vào **Giao diện** và bật **Đồng hồ to hơn**. Nếu muốn giảm xao nhãng, bật thêm **Ẩn đối thủ (Tập trung)** và **Ẩn thông báo trong ván**.

| Thẻ | Tùy chọn |
| --- | --- |
| **Bàn cờ** | Đổi chủ đề, bộ quân, kích thước quân và con trỏ. Bật bàn cờ gương hoặc tọa độ. |
| **Giao diện** | Điều chỉnh đồng hồ, thu gọn giao diện, ẩn thông báo và thông tin đối thủ. |
| **Hiệu ứng** | Làm nổi nước đi cuối, cảnh báo khi vua bị chiếu, đánh dấu ô có thể bắt quân và đổi kiểu mũi tên. |
| **Công cụ** | Xem lịch sử nước đi tùy chỉnh, bật dịch chat tự động và chọn ngôn ngữ đích. |
| **Khác** | Chuyển ngôn ngữ giao diện, tùy chỉnh tên và danh hiệu hiển thị trên trình duyệt của bạn. |

Tên và danh hiệu tùy chỉnh chỉ thay đổi cách trang hiển thị trên máy bạn. Hồ sơ Chess.com của bạn vẫn giữ nguyên.

## Dữ liệu và quyền riêng tư

| Thành phần | Dữ liệu được sử dụng |
| --- | --- |
| Cài đặt | Tiện ích lưu tùy chọn bằng `chrome.storage.sync`. Chrome có thể đồng bộ chúng giữa các thiết bị tùy theo cấu hình tài khoản. |
| Thống kê phiên chơi | Tiện ích lưu kết quả phiên trong `chrome.storage.local`. Ngày thống kê tính theo UTC khi tải trang. Nếu mở tab qua ngày mới, hãy tải lại để cập nhật mốc ngày. |
| Thông tin đối thủ | Tiện ích dùng tên người chơi để truy vấn hồ sơ và thống kê công khai từ `api.chess.com`. Kết quả được lưu tạm trên máy để giảm số lần gọi API. |
| Dịch chat | Khi bật dịch tự động, tiện ích gửi nội dung cần dịch và ngôn ngữ đích đến `translate.googleapis.com`. Hãy tắt tính năng này nếu bạn muốn giữ nội dung chat trong Chess.com. |
| Hình ảnh | Một số chủ đề và bộ quân tải ảnh từ `i.imgur.com` hoặc `images.chesscomfiles.com`. |

## Giới hạn và xử lý sự cố

- **Cài xong nhưng trang chưa thay đổi** — Kiểm tra địa chỉ trang có dạng `https://www.chess.com/*`, tải lại tab rồi mở lại cửa sổ tiện ích. Một số tùy chọn chỉ có tác dụng khi trang hiển thị bàn cờ hoặc đồng hồ.
- **Thiếu thống kê đối thủ** — API có thể trả về dữ liệu chưa đầy đủ hoặc giới hạn số yêu cầu. Tiện ích tạm ngừng truy vấn sau lỗi và có thể hiển thị dữ liệu đã lưu trước đó.
- **Đánh dấu trên bàn cờ chưa chính xác** — Khi dựng thế cờ từ các quân đang hiển thị, tiện ích có thể thiếu thông tin về lượt đi, quyền nhập thành và bắt tốt qua đường. Hãy kiểm tra lại trên bàn cờ gốc.

Chỉ sử dụng các tính năng hỗ trợ nước đi trong môi trường cho phép, chẳng hạn khi tự luyện tập. Hãy kiểm tra [quy định Fair Play của Chess.com](https://www.chess.com/legal/fair-play) trước khi chơi với người khác.

## Phát triển

Mã nguồn dùng JavaScript thuần, HTML, CSS và Chrome Extensions API. Khi bạn thay đổi một tùy chọn, cửa sổ cài đặt lưu giá trị và gửi thông điệp `updateSettings` đến tab đang mở.

| Tệp hoặc thư mục | Vai trò |
| --- | --- |
| [manifest.json](manifest.json) | Khai báo quyền, phạm vi trang web, tài nguyên và thứ tự nạp các script. |
| [popup/](popup/) | Giao diện cài đặt, bản dịch và điều hướng giữa các thẻ. |
| [js/](js/) | Theo dõi thao tác kéo quân, thay đổi URL và xác định phần thông tin đối thủ cần ẩn. |
| [content.js](content.js) | Áp dụng tùy chọn lên bàn cờ, lịch sử nước đi, bảng thống kê phiên và chat. |
| [cleanui.js](cleanui.js) | Đồng bộ đồng hồ tùy chỉnh với đồng hồ gốc và hiển thị thông tin đối thủ. |
| [background.js](background.js) | Xử lý yêu cầu đến API Chess.com, quản lý hàng đợi và bộ nhớ đệm. |
| [css/](css/) và [assets/](assets/) | Kiểu hiển thị, biểu tượng, con trỏ và thư viện đi kèm. |

