// Gia đình hư cấu, chỉ dùng cho chế độ xem thử (khi config.js còn trống).
const P = (id, name, gender, birth, x = {}) => ({ id, name, gender, birth, created_by: 'demo', ...x });
export const SAMPLE = {
  people: [
    P('an', 'Trần Văn An', 'm', '1932', { nickname: 'Cụ An', death: '2010-08-24', hometown: 'Nam Định', job: 'Thầy giáo làng', bio: 'Cụ dạy học ở trường làng hơn ba mươi năm. Học trò cũ vẫn nhớ chiếc xe đạp Phượng Hoàng và chồng vở chấm dở cụ chở theo mỗi chiều.\n\nCụ thích trồng hoa giấy. Giàn hoa trước cổng là cụ trồng năm 1975, tới nay vẫn nở.' }),
    P('binh', 'Lê Thị Bình', 'f', '1936', { nickname: 'Cụ Bình', death_lunar: '20/1', deceased: true, spouse_id: 'an', hometown: 'Thái Bình', job: 'Thợ dệt', bio: 'Cụ nổi tiếng cả xóm với món bánh cuốn. Sáng mùng một nào con cháu cũng được ăn mẻ bánh đầu tiên.' }),
    P('cuong', 'Trần Quốc Cường', 'm', '1958-01-09', { father_id: 'an', mother_id: 'binh', hometown: 'Nam Định', job: 'Kỹ sư cầu đường', bio: 'Cả đời đi theo các công trình, từ cầu Thăng Long tới hầm Hải Vân. Về hưu, ông mê câu cá và chụp ảnh các cháu.' }),
    P('dung', 'Phạm Thị Dung', 'f', '1961-04-18', { father_id: 'phuc', mother_id: 'quy', spouse_id: 'cuong', hometown: 'Hải Phòng', job: 'Y tá', bio: 'Hai mươi năm trực đêm ở bệnh viện huyện. Giờ bà là “bác sĩ riêng” của cả nhà.' }),
    P('giang', 'Trần Thị Giang', 'f', '1963-07-02', { father_id: 'an', mother_id: 'binh', job: 'Chủ tiệm may' }),
    P('hai', 'Vũ Đình Hải', 'm', '1960', { spouse_id: 'giang', job: 'Lái tàu' }),
    P('khoa', 'Trần Minh Khoa', 'm', '1986-01-15', { father_id: 'cuong', mother_id: 'dung', job: 'Lập trình viên', bio: 'Người chụp hầu hết ảnh trong các chuyến đi, nên hiếm khi có mặt trong ảnh.' }),
    P('linh', 'Ngô Thùy Linh', 'f', '1989-03-08', { spouse_id: 'khoa', job: 'Giáo viên mầm non' }),
    P('mai', 'Trần Ngọc Mai', 'f', '1991-12-30', { father_id: 'cuong', mother_id: 'dung', job: 'Kiến trúc sư' }),
    P('nam', 'Vũ Hoài Nam', 'm', '1990-10-11', { father_id: 'hai', mother_id: 'giang', job: 'Đầu bếp' }),
    P('bong', 'Trần Bảo Anh', 'f', '2015-06-01', { nickname: 'Bống', father_id: 'khoa', mother_id: 'linh', bio: 'Thích vẽ khủng long.' }),
    P('tit', 'Trần Gia Huy', 'm', '2019-02-14', { nickname: 'Tít', father_id: 'khoa', mother_id: 'linh' }),
    P('phuc', 'Phạm Hữu Phúc', 'm', '1930', { nickname: 'Cụ Phúc', death: '2001-01-03', hometown: 'Hải Phòng', job: 'Thợ đóng tàu' }),
    P('quy', 'Đỗ Thị Quý', 'f', '1935', { nickname: 'Cụ Quý', spouse_id: 'phuc', hometown: 'Hải Phòng' }),
    P('son', 'Phạm Thanh Sơn', 'm', '1965-09-20', { father_id: 'phuc', mother_id: 'quy', job: 'Thuyền trưởng' }),
  ],
  memories: [
    { id: 'm1', title: 'Hạ Long, cả nhà ba thế hệ', date: '2025-06-14', place: 'Hạ Long, Quảng Ninh', people: ['cuong', 'dung', 'khoa', 'linh', 'mai', 'bong', 'tit'], story: 'Lần đầu Tít thấy biển, con đứng im năm phút rồi hỏi “ai đổ nhiều nước thế?”.\n\nÔng Cường câu được đúng một con cá, bé hơn bàn tay, và kể lại chuyện đó suốt quãng đường về.', created_by: 'demo' },
    { id: 'm2', title: 'Tết ở nhà cũ', date: '2025-01-29', place: 'Nam Định', people: ['cuong', 'dung', 'giang', 'hai', 'nam', 'bong'], story: 'Hai mươi cái bánh chưng, một nồi, một đêm thức trông lửa. Anh Nam nấu, cả nhà ăn.', created_by: 'demo' },
    { id: 'm3', title: 'Lên Sa Pa săn mây', date: '2023-10', place: 'Sa Pa, Lào Cai', people: ['khoa', 'linh', 'mai', 'nam'], story: 'Dậy từ bốn giờ sáng, leo hai tiếng, mây tan sau mười phút. Vẫn đáng.', created_by: 'demo' },
  ],
  photos: [],
};
