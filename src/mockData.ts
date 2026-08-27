import { Task, AccountUser, Assignee } from './types';

export const DEFAULT_DUTY_OPTIONS = [
  'Đăng ký phương tiện',
  'Cấp đổi, cấp lại giấy phép lái xe',
  'Làm căn cước, định danh điện tử',
  'Tiếp nhận xử lý Thủ tục hành chính',
  'Phòng cháy chữa cháy',
  'Công tác thi hành án tại cộng đồng',
  'Quản lý đối tượng',
  'Công tác tuyên truyền',
  'Thu hồi vũ khí, VLN, CCHT',
];

export const SPECIALTIES = [
  'Kỹ thuật, CNTT & Hạ tầng số',
  'Kế hoạch, Tài chính & Ngân sách',
  'Hành chính - Quản trị công sở',
  'Văn thư - Lưu trữ & Tiếp nhận Một cửa',
  'Thống kê, Báo cáo & Phân tích số liệu',
  'Giám sát tiến độ & Cải cách hành chính',
  'Pháp chế, Thẩm định văn bản & Thanh tra',
  'Nghiệp vụ thực địa, Kiểm tra liên ngành & Xử lý đột xuất',
  'Đề án, Quy hoạch & Nghiên cứu chính sách',
  'Công tác phòng cháy chữa cháy, cứu nạn cứu hộ',
  'Đăng ký phương tiện & Trật tự an toàn giao thông',
  'Làm căn cước & Định danh điện tử Đề án 06',
];

// 11 CÁN BỘ / CÔNG CHỨC / VIÊN CHỨC TRONG CƠ QUAN NHÀ NƯỚC:
// - 2 Lãnh đạo cơ quan / Ban Quản trị điều hành
// - 9 Chuyên viên phụ trách các mảng chuyên môn chuyên sâu
export const INITIAL_USERS: AccountUser[] = [
  // LÃNH ĐẠO CƠ QUAN / BAN QUẢN TRỊ ĐIỀU HÀNH
  {
    id: 'admin-1',
    name: 'Nguyễn Quốc Bảo',
    username: 'admin',
    password: 'Admin@123',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    email: 'quocbao.admin@donvi.gov.vn',
    role: 'ADMIN',
    roleTitle: 'Lãnh đạo cơ quan - Quản trị viên trưởng',
    department: 'Ban Lãnh Đạo Cơ Quan',
    phone: '0901 234 567',
    specialty: 'Chỉ đạo điều hành chung & Ban hành quyết định',
    mainDuties: [
      'Chỉ đạo toàn diện hoạt động thực thi công vụ',
      'Ký duyệt văn bản chỉ đạo, công văn hỏa tốc',
      'Đôn đốc, kiểm tra tiến độ thực hiện nhiệm vụ trọng tâm',
    ],
    isOnline: true,
  },

  // 8 CÁN BỘ / CHUYÊN VIÊN THEO DANH SÁCH CHỈ ĐỊNH
  {
    id: 'member-1',
    name: 'Trần Văn Khoa',
    username: 'khoa.tv',
    password: 'Member@123',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    email: 'trankhoa@donvi.gov.vn',
    role: 'MEMBER',
    roleTitle: 'Cán bộ - Chuyên viên Kỹ thuật & Hạ tầng số',
    department: 'Bộ phận Công tác Chuyên môn 1',
    phone: '0903 111 001',
    specialty: 'Kỹ thuật, CNTT & Hạ tầng số',
    mainDuties: [
      'Quản trị vận hành hệ thống máy chủ, mạng LAN và CSDL',
      'Đảm bảo an toàn thông tin, bảo mật dữ liệu công vụ',
      'Hỗ trợ kỹ thuật phần mềm điều hành tác nghiệp',
    ],
    isOnline: true,
  },
  {
    id: 'member-2',
    name: 'Khoàng Văn Thoả',
    username: 'thoa.kv',
    password: 'Member@123',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
    email: 'khoangthoa@donvi.gov.vn',
    role: 'MEMBER',
    roleTitle: 'Cán bộ - Chuyên viên Kế hoạch & Tổng hợp',
    department: 'Bộ phận Công tác Chuyên môn 2',
    phone: '0903 111 002',
    specialty: 'Kế hoạch, Tài chính & Ngân sách',
    mainDuties: [
      'Lập dự toán và phân bổ ngân sách nhà nước',
      'Theo dõi và báo cáo tiến độ giải ngân vốn đầu tư',
      'Kiểm soát chứng từ thanh quyết toán tài chính',
    ],
    isOnline: true,
  },
  {
    id: 'member-3',
    name: 'Hạng A Súa',
    username: 'sua.ha',
    password: 'Member@123',
    avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80',
    email: 'hangsua@donvi.gov.vn',
    role: 'MEMBER',
    roleTitle: 'Cán bộ - Chuyên viên Quản lý địa bàn & Thực địa',
    department: 'Bộ phận Nghiệp vụ Thực địa',
    phone: '0903 111 003',
    specialty: 'Nghiệp vụ thực địa, Kiểm tra liên ngành & Xử lý đột xuất',
    mainDuties: [
      'Trực tiếp kiểm tra, khảo sát thực địa tại địa bàn cơ sở',
      'Phối hợp đoàn kiểm tra liên ngành xử lý vi phạm',
      'Tiếp nhận và xử lý nhanh các sự vụ đột xuất trên địa bàn',
    ],
    isOnline: true,
  },
  {
    id: 'member-4',
    name: 'Khoàng Văn Chỉnh',
    username: 'chinh.kv',
    password: 'Member@123',
    avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150&auto=format&fit=crop&q=80',
    email: 'khoangchinh@donvi.gov.vn',
    role: 'MEMBER',
    roleTitle: 'Cán bộ - Chuyên viên Hành chính & Quản trị',
    department: 'Bộ phận Hành chính - Quản trị',
    phone: '0903 111 004',
    specialty: 'Hành chính - Quản trị công sở',
    mainDuties: [
      'Quản lý cơ sở vật chất, tài sản công và phương tiện',
      'Đảm bảo hậu cần, trang thiết bị phòng họp và hội nghị',
      'Điều phối tiếp khách và công tác lễ tân cơ quan',
    ],
    isOnline: false,
  },
  {
    id: 'member-5',
    name: 'Giàng A Ký',
    username: 'ky.ga',
    password: 'Member@123',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&auto=format&fit=crop&q=80',
    email: 'giangky@donvi.gov.vn',
    role: 'MEMBER',
    roleTitle: 'Cán bộ - Chuyên viên Pháp chế & Thẩm định',
    department: 'Bộ phận Pháp chế - Kiểm tra',
    phone: '0903 111 005',
    specialty: 'Pháp chế, Thẩm định văn bản & Thanh tra',
    mainDuties: [
      'Thẩm định tính hợp hiến, hợp pháp các dự thảo văn bản',
      'Tham mưu giải quyết khiếu nại, tố cáo và kiến nghị cử tri',
      'Kiểm tra công tác phòng chống tham nhũng, lãng phí',
    ],
    isOnline: true,
  },
  {
    id: 'member-6',
    name: 'Đinh Thành Long',
    username: 'long.dt',
    password: 'Member@123',
    avatar: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=150&auto=format&fit=crop&q=80',
    email: 'dinhlong@donvi.gov.vn',
    role: 'MEMBER',
    roleTitle: 'Cán bộ - Chuyên viên Thống kê & Giám sát tiến độ',
    department: 'Bộ phận Giám sát & Báo cáo',
    phone: '0903 111 006',
    specialty: 'Thống kê, Báo cáo & Phân tích số liệu',
    mainDuties: [
      'Tổng hợp số liệu báo cáo tuần, tháng, quý và năm',
      'Phân tích chỉ số tăng trưởng và dự báo kết quả thực hiện',
      'Xây dựng biểu đồ dashboard phục vụ giao ban Lãnh đạo',
    ],
    isOnline: true,
  },
  {
    id: 'member-7',
    name: 'Tẩn Minh Tiến',
    username: 'tien.tm',
    password: 'Member@123',
    avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
    email: 'tantien@donvi.gov.vn',
    role: 'MEMBER',
    roleTitle: 'Cán bộ - Chuyên viên Đề án 06 & Định danh điện tử',
    department: 'Bộ phận Cải cách TTHC & Đề án 06',
    phone: '0903 111 007',
    specialty: 'Làm căn cước & Định danh điện tử Đề án 06',
    mainDuties: [
      'Triển khai thực hiện các nhiệm vụ thuộc Đề án 06',
      'Thu nhận hồ sơ cấp căn cước, kích hoạt tài khoản định danh VNeID',
      'Làm sạch dữ liệu và số hóa hồ sơ theo quy định',
    ],
    isOnline: true,
  },
  {
    id: 'member-8',
    name: 'Hờ A Bống',
    username: 'bong.ha',
    password: 'Member@123',
    avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80',
    email: 'hoabong@donvi.gov.vn',
    role: 'MEMBER',
    roleTitle: 'Cán bộ - Chuyên viên Văn thư & Tiếp nhận Một cửa',
    department: 'Bộ phận Văn thư & Tiếp nhận Hồ sơ',
    phone: '0903 111 008',
    specialty: 'Văn thư - Lưu trữ & Tiếp nhận Một cửa',
    mainDuties: [
      'Tiếp nhận, đăng ký, luân chuyển công văn đến/đi kịp thời',
      'Quản lý con dấu, chứng thư số và số hóa hồ sơ lưu trữ',
      'Tiếp nhận hồ sơ thủ tục hành chính tại bộ phận Một cửa',
    ],
    isOnline: true,
  },
];

export const INITIAL_ASSIGNEES: Assignee[] = INITIAL_USERS.map((u) => ({
  id: u.id,
  name: u.name,
  avatar: u.avatar,
  email: u.email,
  role: u.roleTitle,
  userRole: u.role,
  department: u.department,
  phone: u.phone,
  specialty: u.specialty,
  dutyAssignments: u.dutyAssignments || [],
}));

export const CATEGORIES = [
  { id: 'dev', name: 'Nhiệm vụ thường xuyên, xuyên suốt', color: 'bg-emerald-500 text-emerald-700 dark:text-emerald-300' },
  { id: 'design', name: 'Nhiệm vụ đột xuất, hỏa tốc', color: 'bg-rose-500 text-rose-700 dark:text-rose-300' },
  { id: 'marketing', name: 'Kế hoạch, chuyên đề, đề án', color: 'bg-purple-500 text-purple-700 dark:text-purple-300' },
  { id: 'management', name: 'Xử lý công văn, văn bản đến', color: 'bg-blue-500 text-blue-700 dark:text-blue-300' },
  { id: 'qa', name: 'Báo cáo định kỳ (Ngày/Tuần/Tháng/Quý)', color: 'bg-amber-500 text-amber-700 dark:text-amber-300' },
];

export const AVAILABLE_TAGS = [
  'Nhiệm vụ trọng tâm',
  'Hỏa tốc',
  'Khẩn cấp',
  'Hằng ngày',
  'Hằng tuần',
  'Hằng tháng',
  'Thường xuyên',
  'Thực địa',
  'Pháp lý',
  'Tổng hợp',
  'Báo cáo Lãnh đạo',
];

/**
 * Yêu cầu: Không đưa ra các nhiệm vụ ví dụ minh họa.
 * Trả về mảng rỗng để người dùng và quản trị viên tự khởi tạo nhiệm vụ thực tế của cơ quan.
 */
export function getInitialTasks(): Task[] {
  return [];
}
