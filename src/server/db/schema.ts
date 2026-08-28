import { AccountUser, Task, NotificationLog, SecurityAuditLog, AdminReminderMessage, SystemStorageConfig } from '../../types';

export interface UserEntity {
  id: string;
  username: string;
  email: string;
  password_hash: string;
  name: string;
  role: 'ADMIN' | 'MEMBER';
  role_title: string;
  department: string;
  position: string;
  phone: string;
  avatar_url?: string;
  is_active: boolean;
  failed_login_attempts: number;
  locked_until?: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaskEntity {
  id: string;
  code?: string;
  title: string;
  description: string;
  category: string;
  priority: 'KHAN_CAP' | 'CAO' | 'TRUNG_BINH' | 'THAP';
  status: 'CHUA_THUC_HIEN' | 'DANG_THUC_HIEN' | 'HOAN_THANH' | 'QUA_HAN';
  deadline: string;
  start_date?: string;
  progress: number;
  created_by: string; // User ID
  created_by_name?: string;
  is_urgent?: boolean;
  assigned_to: string[]; // List of user IDs
  assigned_names?: string[];
  proof_notes?: string;
  proof_file_ids?: string[];
  created_at: string;
  updated_at: string;
}

export interface AttachmentEntity {
  id: string;
  task_id?: string;
  file_name: string;
  stored_name: string;
  file_path: string;
  file_size: number;
  mime_type: string;
  file_category: 'attachment' | 'proof' | 'document';
  uploaded_by: string;
  uploaded_by_name: string;
  uploaded_at: string;
}

export interface NotificationEntity {
  id: string;
  recipient_id: string;
  title: string;
  message: string;
  type: 'ASSIGN' | 'REMINDER' | 'COMPLETED' | 'DEADLINE_WARNING' | 'SYSTEM';
  task_id?: string;
  is_read: boolean;
  created_at: string;
}

export interface AdminReminderEntity {
  id: string;
  task_id?: string;
  task_title: string;
  sender_id: string;
  sender_name: string;
  recipient_id: string;
  recipient_name: string;
  content: string;
  created_at: string;
  is_acknowledged: boolean;
}

export interface RefreshTokenEntity {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: string;
  revoked: boolean;
  created_at: string;
  created_ip?: string;
}

export interface DepartmentEntity {
  id: string;
  code: string;
  name: string;
  description?: string;
  leader_id?: string;
}
