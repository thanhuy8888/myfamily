# Gia đình mình

Web app phả hệ, tiểu sử và kỷ niệm cho cả nhà. Dùng được trên điện thoại và máy tính.

- **Phả hệ**: kéo, chụm hai ngón để phóng to, chuyển nhánh nội/ngoại, mỗi đời một màu
- **Mọi người**: tiểu sử, quan hệ, tìm kiếm không cần gõ dấu
- **Kỷ niệm**: chuyến đi, câu chuyện, ảnh, ai có mặt
- **Giao diện riêng**: quản trị viên đổi ảnh bìa, ảnh nền và màu cho cả nhà; ảnh kỷ niệm tự chạy trên khung bìa
- **Nạp ảnh nhanh**: chọn hoặc kéo thả cả loạt ảnh ngay ở trang nhà, rồi xếp vào kỷ niệm mới hoặc có sẵn
- **Nhắc ngày**: sinh nhật và ngày giỗ theo âm lịch Việt Nam

Khi `config.js` còn trống, app chạy **chế độ xem thử** với một gia đình hư cấu, dữ liệu chỉ nằm trên máy đang mở.

## Dùng thật (khoảng 15 phút, làm một lần)

1. Tạo dự án tại [supabase.com](https://supabase.com), chọn vùng Singapore cho gần Việt Nam.
2. Mở **SQL Editor**, dán toàn bộ [`supabase/schema.sql`](supabase/schema.sql), bấm **Run**. Chép lại **mã gia đình** hiện ở kết quả.
3. Vào **Authentication → Sign In / Providers → Email**, tắt **Confirm email** (email gửi kèm của Supabase bị giới hạn, người nhà dễ không nhận được thư).
4. Vào **Project Settings → API Keys**, chép Project URL và khóa **publishable/anon** vào `config.js`. Khóa này được phép công khai. **Không bao giờ** dùng khóa `secret`/`service_role`.
5. Đưa lên [vercel.com](https://vercel.com): **Add New → Project**, chọn repo này, bấm **Deploy** (không cần chỉnh gì).
6. Mở trang, bấm **Tạo tài khoản** với mã gia đình. **Người đầu tiên vào là quản trị viên**, nên bạn hãy vào trước rồi mới gửi link và mã cho mọi người.

Trên điện thoại: mở trang, chọn **Chia sẻ → Thêm vào màn hình chính** để dùng như một app.

## Ai làm được gì

| | Xem, thêm, sửa | Xóa |
|---|---|---|
| Thành viên | có | chỉ mục mình thêm |
| Quản trị viên | có | mọi thứ |
| Người ngoài | không | không |

- Đổi mã gia đình (SQL Editor): `update family_code set code = 'mã mới viết thường';`
- Thêm quản trị viên: `update members set is_admin = true where name = '...';`
- Mời một người ra: xóa tài khoản trong **Authentication → Users**, rồi đổi mã. Quên mật khẩu cũng xóa tài khoản rồi đăng ký lại, bài đã viết vẫn còn.
- **Đừng ghi thông tin thật của gia đình vào repo này**, vì repo đang công khai. Dữ liệu thật chỉ nằm trong Supabase.
- Nút tròn góc phải có **Tải bản sao lưu** (phần chữ, không gồm file ảnh).

## Phát triển

Không có bước build. Chạy `python3 -m http.server` rồi mở `http://localhost:8000`. Kiểm thử: `node --test`.

Font Be Vietnam Pro và Bricolage Grotesque (giấy phép OFL), supabase-js (MIT) nằm trong `vendor/`.
