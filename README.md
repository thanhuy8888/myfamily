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
2. Mở **SQL Editor**, dán toàn bộ [`supabase/schema.sql`](supabase/schema.sql), bấm **Run**. Chép lại **mật khẩu gia đình** và **mật khẩu quản trị** hiện ở kết quả.
3. Vào **Authentication → Sign In / Providers**, bật **Allow new users to sign up** và **Allow anonymous sign-ins** (mỗi máy là một tài khoản ẩn danh, không cần email).
4. Vào **Project Settings → API Keys**, chép Project URL và khóa **publishable/anon** vào `config.js`. Khóa này được phép công khai. **Không bao giờ** dùng khóa `secret`/`service_role`.
5. Đưa lên [vercel.com](https://vercel.com): **Add New → Project**, chọn repo này, bấm **Deploy** (không cần chỉnh gì).
6. Mở trang, nhập **mật khẩu quản trị**. Bấm nút tròn góc phải → **Đổi mật khẩu** để đặt câu dễ nhớ, rồi gửi link và **mật khẩu gia đình** cho mọi người.

## Cài lên điện thoại

- **Android**: mở trang bằng Chrome, bấm **Cài**. Hoặc tải `gia-dinh.apk` ngay trong trang.
- **iPhone**: mở bằng Safari, **Chia sẻ → Thêm vào MH chính**.

APK chỉ là vỏ mở trang web, nên sửa web là app mới theo. Chỉ dựng lại APK khi đổi địa chỉ web, tên hoặc biểu tượng: xem `android/build.sh`. Khóa ký phải giữ riêng, không đưa vào repo này.

## Ai làm được gì

| | Xem, thêm, sửa | Xóa |
|---|---|---|
| Thành viên | có | chỉ mục mình thêm |
| Quản trị viên | có | mọi thứ |
| Người ngoài | không | không |

- Người thân chỉ nhập một mật khẩu, một lần trên mỗi máy. Đổi máy hoặc xóa dữ liệu trình duyệt thì nhập lại, và máy mới không tự xóa được mục đã thêm từ máy cũ (nhờ quản trị viên).
- Đổi mật khẩu: nút tròn góc phải → **Đổi mật khẩu**. Quên cả hai: `select code, admin_code from family_code;` trong SQL Editor.
- Mời mọi máy ra và bắt nhập lại: đổi mật khẩu, rồi chạy `delete from members;`. Bài đã viết vẫn còn.
- Nhập sai quá 30 lần trong một giờ thì cửa tạm khóa với máy mới; máy đã vào rồi không ảnh hưởng.
- **Đừng ghi thông tin thật của gia đình vào repo này**, vì repo đang công khai. Dữ liệu thật chỉ nằm trong Supabase.
- Nút tròn góc phải có **Tải bản sao lưu** (phần chữ, không gồm file ảnh).

## Phát triển

Không có bước build. Chạy `python3 -m http.server` rồi mở `http://localhost:8000`. Kiểm thử: `node --test`.

Font Be Vietnam Pro và Bricolage Grotesque (giấy phép OFL), supabase-js (MIT) nằm trong `vendor/`.
