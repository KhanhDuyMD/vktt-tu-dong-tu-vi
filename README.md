# Tự Động Tu Vi

Mod cá nhân cho game Vạn Kiếp Tu Tiên (Myriad Fates). Khi bật, mod tự chọn phương án cho nhiều tu vi nhất trong sự kiện đang mở.

## Cài đặt

1. Trong game vào Cấu hình, chọn Mods rồi bấm Cài mod.
2. Chọn tệp `tu_dong_tu_vi.zip`.
3. Bật mod và tải lại game.
4. Mở nút mảnh ghép ở góc phải dưới. Ở ô Tự động tu vi, bấm Bật / tắt.

Mỗi lần mở game, mod trở về trạng thái tắt.

## Quy tắc

- Bỏ qua phương án có trận đánh, cảnh báo, mất vật phẩm, tâm ma hoặc bị thương.
- Loại hiệu ứng lạ được coi là có hại.
- Dừng khi tu vi đầy hoặc sự kiện lặp quá 30 lần.

## Giới hạn

- Không tự đi tìm sự kiện.
- Chỉ đọc được giao diện tiếng Việt.
- Đã thử trên game 0.3.5j với một sự kiện thật. Các trường hợp phải dừng mới qua kiểm thử giả lập.

## Phát triển

```
node test.js
```

Sau khi sửa mã, nén lại thư mục `tu_dong_tu_vi` thành `tu_dong_tu_vi.zip`.
