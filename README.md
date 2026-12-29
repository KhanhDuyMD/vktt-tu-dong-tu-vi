# Tự Động Farm

Mod cá nhân cho game Vạn Kiếp Tu Tiên (Myriad Fates). Khi bật, mod tự chọn phương án lợi nhất trong sự kiện đang mở.

## Cài đặt

1. Trong game vào Cấu hình, chọn Mods rồi bấm Cài mod.
2. Chọn tệp `tu_dong_tu_vi.zip`.
3. Bật mod và tải lại game.
4. Biểu tượng 🌾 hiện ở góc trái dưới màn hình. Bấm vào để mở bảng, chọn ưu tiên rồi bấm nút để bật hoặc tắt. Bấm ra ngoài hoặc nhấn Esc để thu lại. Biểu tượng chuyển đỏ khi mod đang bật.

Mỗi lần mở game, mod trở về trạng thái tắt. Ưu tiên đã chọn được giữ lại.

## Ưu tiên

Mod chọn theo loại được ưu tiên trước. Nếu bằng nhau hoặc không có loại đó, mod xét hai loại còn lại. Vật phẩm được tính theo số lượng, chưa xét phẩm cấp.

## Tự tìm sự kiện

Ô này mặc định tắt và không được lưu. Khi bật, mod đi tới sự kiện gần nhất có thời gian đi ngắn hơn thời hạn còn lại. Mod bỏ qua giao chiến và sự kiện không có phương án vừa an toàn vừa có lợi. Mỗi sự kiện chỉ thử một lần.

Hết sự kiện trên bản đồ, mod ghé lần lượt các thành, trấn, kinh đô gần nhất và làm những việc vừa an toàn vừa có lợi trong nhóm Chuyện lớn, Thời thế và Trước mắt. Nhóm Thường nhật được bỏ qua. Mod tự tắt sau 30 nơi liền không có việc.

Đi đường làm tốn thọ nguyên và có thể bị chặn đánh. Gặp trận đánh, mod dừng chờ người chơi.

## Quy tắc

- Lôi đài treo thưởng, đánh thay và đại bỉ: mod vào đài kể cả phải đặt cược, đánh tiếp khi game báo thắng được, không thì rút.

- Trận thú triều, diệt ma tu và treo thưởng được đánh khi game báo thắng được.

- Ngoài thành trấn, mod ghé cả di tích đang có việc và ưu tiên di tích.
- Sự kiện Cố nhân: từ chối lễ vật để lấy tu vi.
- Không có tu vi thì chọn phương án lợi nhất, kể cả đánh khi game báo thắng được.

- Sự kiện dấu chấm hỏi trên bản đồ được đi trước, kể cả khi xa hơn loại khác.
- Mọi sự kiện thường ở bản đồ và ở mục Trước mắt đều được làm nếu có phương án không gây hại.
- Lựa chọn gieo ân nghĩa được xem là có lợi.

- Sau khi thắng trận, kẻ bại được xử trí bằng cách Phế tu vi.

- Sự kiện không cho tu vi, linh thạch hay vật phẩm vẫn được làm nếu có lợi ích khác, ví dụ khí vận. Mod trả tối đa 100 linh thạch cho loại lợi ích này.
- Khi đang tự tìm sự kiện mà không phương án nào có lợi, mod chọn phương án không gây hại. Cửa hàng được bỏ qua.

- Lựa chọn mở hoặc đi tiếp một chuỗi truyện được nhận khi không có lợi ích nào khác.

- Trận ẩn sau một lần tung xúc xắc mà game không cảnh báo vẫn được chọn. Khi trận mở ra, mod chỉ đánh nếu game dự kiến thắng.

- Lựa chọn tốn linh thạch chỉ được chọn khi cho nhiều tu vi hơn mọi lựa chọn không tốn. Chế độ ưu tiên linh thạch không bao giờ trả.

- Trận game đánh giá là dễ thắng hoặc thắng nhưng mang thương thì vẫn đánh. Trận khó thắng, tử địa hoặc không dò ra bị bỏ qua.
- Bỏ qua phương án có cảnh báo, mất vật phẩm, tâm ma hoặc bị thương ngoài giao chiến.
- Loại hiệu ứng lạ được coi là có hại.
- Dừng khi tu vi đầy (chỉ ở chế độ ưu tiên tu vi) hoặc sự kiện lặp quá 30 lần.

## Giới hạn

- Chỉ đọc được giao diện tiếng Việt.
- Đã thử trên game 0.3.5j với vài sự kiện thật. Việc chọn giữa các phương án khác nhau và các trường hợp phải dừng mới qua kiểm thử giả lập.

## Phát triển

```
node test.js
```

Sau khi sửa mã, nén lại thư mục `tu_dong_tu_vi` thành `tu_dong_tu_vi.zip`.
