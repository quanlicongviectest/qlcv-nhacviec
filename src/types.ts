export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'REVIEW' | 'DONE';

export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH';

export type NotificationChannel = 'WEB_PUSH' | 'EMAIL' | 'IN_APP';

export type UserRole = 'ADMIN' | 'MEMBER';

// Trạng thái xử lý cá nhân của từng thành viên trong công việc giao chung
export type MemberExecutionStatus = 'PENDING' | 'RECEIVED' | 'DONE';

// Tần suất và tính chất thực hiện nhiệm vụ theo vị trí chuyên môn
export type TaskFrequency = 'ONGOING' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'ADHOC';

export interface Assignee {
  id: string;
  name: string;
  avatar: string;
  email: string;
  role: string;
  userRole?: UserRole;
  department?: string;
  phone?: string;
  specialty?: string;
  dutyAssignments?: string[];
}

export interface AccountUser {
  id: string;
  name: string;
  avatar: string;
  username: string; // Tên đăng nhập
  password?: string; // Mật khẩu truy cập
  email: string;
  role: UserRole; // 'ADMIN' (Quản trị chung) | 'MEMBER' (Thành viên thực thi)
  roleTitle: string; // Chức danh / Vị trí cụ thể
  department: string; // Phòng ban / Đơn vị
  phone: string;
  specialty?: string; // Mảng chuyên môn
  dutyAssignments?: string[]; // Danh mục các công việc đảm nhiệm (Đăng ký xe, Căn cước, PCCC,...)
  mainDuties?: string[];
  isOnline?: boolean;
  tasksCount?: number;
  completedTasksCount?: number;
  overdueTasksCount?: number;
}

export interface MemberProgressInfo {
  status: MemberExecutionStatus;
  receivedAt?: string;
  completedAt?: string;
  completionNote?: string;
}

export interface SubTask {
  id: string;
  title: string;
  completed: boolean;
  dueDate?: string;
}

export interface TaskReminder {
  id: string;
  taskId: string;
  type?: 'RELATIVE' | 'SPECIFIC_DATE' | 'DAILY_RECURRING'; // Phân loại: Trước hạn, Theo ngày chỉ định cụ thể, hoặc Lặp lại hằng ngày
  specificDate?: string; // YYYY-MM-DD - Ngày chỉ định nhắc việc cụ thể
  specificTime?: string; // HH:mm - Giờ chỉ định nhắc trong ngày
  remindAt: string; // ISO string
  isSent: boolean;
  channel: NotificationChannel;
  offsetMinutes?: number; // e.g. 0 (at due time), 15, 60, 1440 (1 day)
  label?: string;
  note?: string; // Ghi chú lưu ý khi phát thông báo nhắc việc
}

export interface TaskAttachment {
  id: string;
  name: string;
  size: number; // in bytes (maximum 50MB)
  type: string;
  url?: string;
  dataUrl?: string; // base64 preview for images/files
  uploadedBy: string;
  uploadedAt: string;
  category?: 'DISPATCH_DOC' | 'RESULT_PROOF'; // Văn bản giao việc hoặc Minh chứng kết quả
}

export interface CompletedByInfo {
  id: string;
  name: string;
  avatar: string;
  roleTitle?: string;
  department?: string;
  completedAt: string;
  note?: string;
}

export interface Task {
  id: string;
  userId?: string;
  createdById?: string; // ID của tài khoản tạo công việc
  createdByName?: string; // Tên của tài khoản tạo công việc
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  category: string;
  tags: string[];
  assignees: Assignee[];
  // Xử lý riêng biệt từng thành viên khi giao việc cho nhiều người
  completedMemberIds?: string[]; // Danh sách ID các thành viên đã bấm hoàn thành
  receivedMemberIds?: string[];  // Danh sách ID các thành viên đã bấm tiếp nhận
  memberProgress?: Record<string, MemberProgressInfo>; // Chi tiết tiến độ từng thành viên
  startDate: string; // YYYY-MM-DD
  dueDate: string;   // YYYY-MM-DD
  dueTime?: string;  // HH:mm 24h format (e.g. 17:00, 14:30)
  createdAt: string;
  completedAt?: string;
  completedBy?: CompletedByInfo; // Thông tin người hoàn thành
  completionNote?: string; // Ghi chú kết quả thực hiện
  attachments?: TaskAttachment[]; // Văn bản, tài liệu, tệp đính kèm khi giao việc (tối đa 50MB)
  proofAttachments?: TaskAttachment[]; // Tài liệu, hình ảnh minh chứng hoàn thành (tối đa 50MB)
  subtasks?: SubTask[];
  reminders: TaskReminder[];
  estimatedHours?: number;
  actualHours?: number;
  goalReference?: string;
  isUrgentDispatch?: boolean; // Nhiệm vụ khẩn cấp do Quản trị giao
  dispatchedBy?: string; // Tên quản trị viên giao
  isLocked?: boolean; // Khóa sau khi tạo
  isCoreTask?: boolean; // Nhiệm vụ chính, trọng tâm
  frequencyType?: TaskFrequency; // 'ONGOING' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'ADHOC' (Tần suất thực hiện nhiệm vụ)
  repeatEndDate?: string; // Hạn chót chu kỳ lặp lại (VD: 31/12/2026 - Đến hết năm)
  assignedSpecialty?: string;
  // Ngày chỉ định nhắc việc cụ thể (Tách bạch riêng với tần suất thực hiện định kỳ)
  hasSpecificReminder?: boolean;
  specificReminderDate?: string; // YYYY-MM-DD - Ngày chỉ định nhắc việc cụ thể
  specificReminderTime?: string; // HH:mm - Giờ chỉ định nhắc việc trong ngày đó
  specificReminderNote?: string; // Nội dung ghi chú kèm theo khi đến ngày nhắc
}

export interface NotificationLog {
  id: string;
  taskId: string;
  taskTitle: string;
  priority: TaskPriority;
  message: string;
  timestamp: string;
  isRead: boolean;
  channel: NotificationChannel;
  isUrgent?: boolean;
  isDirectNudge?: boolean;
  senderName?: string;
  targetUserId?: string;
  nudgeNote?: string;
}

export interface SecurityAuditLog {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  action:
    | 'LOGIN_SUCCESS'
    | 'LOGIN_FAILED'
    | 'LOGOUT'
    | 'PASSWORD_CHANGED'
    | 'USER_CREATED'
    | 'USER_DELETED'
    | 'USER_UPDATED'
    | 'TASK_CREATED'
    | 'TASK_UPDATED'
    | 'TASK_DELETED'
    | 'TASK_COMPLETED'
    | 'STORAGE_SYNC'
    | 'BACKUP_CREATED'
    | 'BACKUP_EXPORTED'
    | 'BACKUP_RESTORED'
    | 'ADMIN_REMINDER_SENT'
    | 'ACCOUNT_SWITCHED'
    | 'DIRECTIVE_ACKNOWLEDGED'
    | 'STORAGE_CONFIG_UPDATED';
  details: string;
  ipAddress?: string;
}

export interface AdminReminderMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRoleTitle: string;
  targetType: 'ALL' | 'SPECIFIC';
  targetUserIds: string[];
  targetUserNames?: string[];
  title: string;
  content: string;
  priority: 'URGENT' | 'HIGH' | 'NORMAL';
  relatedTaskId?: string;
  relatedTaskTitle?: string;
  createdAt: string;
  isAcknowledgedBy?: string[];
}

export interface SystemStorageConfig {
  storagePath: string;
  autoSync: boolean;
  lastSyncedAt?: string;
  storageDriver: 'LOCAL_PERSISTENT' | 'INDEXED_DB' | 'REMOTE_REST_ENDPOINT' | 'CENTRAL_SERVER_DATABASE';
  customEndpointUri?: string;
}

export type ViewMode =
  | 'dashboard'
  | 'calendar'
  | 'kanban'
  | 'list'
  | 'members'
  | 'completed-summary'
  | 'accounts'
  | 'reminders'
  | 'admin-reminders'
  | 'storage'
  | 'security';
export type CalendarViewType = 'month' | 'week' | 'day' | 'agenda';

export interface FilterState {
  search: string;
  status: TaskStatus | 'ALL' | 'PENDING_MY' | 'DONE_MY';
  priority: TaskPriority | 'ALL';
  category: string | 'ALL';
  tag: string | 'ALL';
  assigneeId: string | 'ALL';
  dateRange: 'ALL' | 'TODAY' | 'THIS_WEEK' | 'THIS_MONTH' | 'OVERDUE';
  myTasksOnly?: boolean;
  frequencyType?: TaskFrequency | 'ALL';
  coreTasksOnly?: boolean;
  specialty?: string | 'ALL';
}
