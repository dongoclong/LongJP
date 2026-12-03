/** Every UI string (frontend-dev skill). Keys grouped by feature. */
export const vi = {
  app: {
    name: 'nihongo',
  },
  nav: {
    label: 'Điều hướng chính',
    today: 'Hôm nay',
    review: 'Ôn',
    lesson: 'Học',
    settings: 'Cài đặt',
  },
  notFound: {
    title: 'Không tìm thấy trang',
    back: 'Về trang Hôm nay',
  },
  grade: {
    correct: 'Đúng',
    near: 'Gần đúng',
    wrong: 'Sai',
  },
  register: {
    'formal-written': 'Văn viết',
    'business-spoken': 'Văn nói công việc',
    'business-chat': 'Chat công việc',
    casual: 'Đời thường',
    neutral: 'Trung tính',
  },
  settings: {
    title: 'Cài đặt',
    theme: {
      title: 'Giao diện',
      system: 'Theo hệ thống',
      light: 'Sáng',
      dark: 'Tối',
    },
    system: 'Hệ thống',
  },
  health: {
    title: 'Trạng thái',
    checking: 'Đang kiểm tra API…',
    ok: 'API OK',
    studyDay: 'Ngày học hiện tại',
    error: 'Không kết nối được API',
    retry: 'Thử lại',
  },
  auth: {
    title: 'Nhập mã PIN',
    description: 'Ứng dụng đang mở qua mạng LAN, cần mã PIN để tiếp tục.',
    pinLabel: 'Mã PIN',
    submit: 'Vào',
    submitting: 'Đang kiểm tra…',
    errors: {
      PIN_INVALID: 'Mã PIN không đúng.',
      PIN_LOCKED: 'Nhập sai quá nhiều lần. Đợi 1 phút rồi thử lại.',
      unknown: 'Có lỗi xảy ra, thử lại sau.',
    },
  },
} as const;
