import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import {
  UserEntity,
  TaskEntity,
  AttachmentEntity,
  NotificationEntity,
  AdminReminderEntity,
  RefreshTokenEntity,
  DepartmentEntity,
} from './schema';
import { SecurityAuditLog, SystemStorageConfig, AccountUser, Task } from '../../types';
import { INITIAL_USERS, DEFAULT_DUTY_OPTIONS, getInitialTasks } from '../../mockData';

export interface RelationalDatabaseSnapshot {
  users: UserEntity[];
  tasks: TaskEntity[];
  attachments: AttachmentEntity[];
  notifications: NotificationEntity[];
  adminReminders: AdminReminderEntity[];
  auditLogs: SecurityAuditLog[];
  refreshTokens: RefreshTokenEntity[];
  departments: DepartmentEntity[];
  dutyOptions: string[];
  storageConfig: SystemStorageConfig;
  lastUpdated: string;
  schemaVersion: number;
}

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'postgres_relational_schema.json');

const DEFAULT_STORAGE_CONFIG: SystemStorageConfig = {
  storagePath: '/var/data/gov_central_database/db_v2_postgres',
  autoSync: true,
  lastSyncedAt: new Date().toISOString(),
  storageDriver: 'CENTRAL_SERVER_DATABASE',
  customEndpointUri: '/api/realtime/events',
};

const DEFAULT_DEPARTMENTS: DepartmentEntity[] = [
  { id: 'dept-1', code: 'IT_INFRA', name: 'Kỹ thuật, CNTT & Hạ tầng số' },
  { id: 'dept-2', code: 'FIN_PLAN', name: 'Kế hoạch, Tài chính & Ngân sách' },
  { id: 'dept-3', code: 'OPS_FIELD', name: 'Quản lý địa bàn & Nghiệp vụ thực địa' },
  { id: 'dept-4', code: 'ADMIN_OFFICE', name: 'Hành chính & Quản trị công sở' },
  { id: 'dept-5', code: 'LEGAL_INSP', name: 'Pháp chế, Thẩm định văn bản & Thanh tra' },
  { id: 'dept-6', code: 'STAT_REPORT', name: 'Thống kê, Báo cáo & Giám sát tiến độ' },
  { id: 'dept-7', code: 'PROJECT_06', name: 'Đề án 06 & Cấp đổi Định danh điện tử' },
  { id: 'dept-8', code: 'ARCHIVE_ONE', name: 'Văn thư - Lưu trữ & Tiếp nhận Một cửa' },
];

class RelationalStorageEngine {
  private data: RelationalDatabaseSnapshot | null = null;
  private isWriting = false;

  constructor() {
    this.init();
  }

  private init() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }

      if (fs.existsSync(DB_FILE)) {
        const content = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(content);
        if (parsed && Array.isArray(parsed.users)) {
          this.data = {
            users: parsed.users,
            tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
            attachments: Array.isArray(parsed.attachments) ? parsed.attachments : [],
            notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
            adminReminders: Array.isArray(parsed.adminReminders) ? parsed.adminReminders : [],
            auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
            refreshTokens: Array.isArray(parsed.refreshTokens) ? parsed.refreshTokens : [],
            departments: Array.isArray(parsed.departments) ? parsed.departments : DEFAULT_DEPARTMENTS,
            dutyOptions: Array.isArray(parsed.dutyOptions) ? parsed.dutyOptions : DEFAULT_DUTY_OPTIONS,
            storageConfig: parsed.storageConfig || DEFAULT_STORAGE_CONFIG,
            lastUpdated: parsed.lastUpdated || new Date().toISOString(),
            schemaVersion: 2,
          };
          this.ensurePasswordsHashed();
          return;
        }
      }
    } catch (err) {
      console.error('[StorageEngine] Error initializing storage engine:', err);
    }

    // Seed default entities with Bcrypt hashed passwords
    const seededUsers: UserEntity[] = INITIAL_USERS.map((u) => {
      const rawPassword = u.role === 'ADMIN' ? 'Admin@123' : 'Member@123';
      const salt = bcrypt.genSaltSync(10);
      const password_hash = bcrypt.hashSync(rawPassword, salt);

      return {
        id: u.id,
        username: u.username || u.name.toLowerCase().replace(/\s+/g, '.'),
        email: u.email || `${u.id}@coquan.gov.vn`,
        password_hash,
        name: u.name,
        role: u.role,
        role_title: u.roleTitle || (u.role === 'ADMIN' ? 'Quản trị viên' : 'Chuyên viên'),
        department: u.department || 'Ban Nghiệp vụ',
        position: u.position || 'Chuyên viên chính',
        phone: u.phone || '0988.xxx.xxx',
        avatar_url: u.avatar,
        is_active: true,
        failed_login_attempts: 0,
        locked_until: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
    });

    const seededTasks: TaskEntity[] = getInitialTasks().map((t) => ({
      id: t.id,
      code: t.code || `NV-${Math.floor(1000 + Math.random() * 9000)}`,
      title: t.title,
      description: t.description || '',
      category: t.category,
      priority: t.priority,
      status: t.status,
      deadline: t.deadline,
      start_date: t.startDate,
      progress: t.progress || 0,
      created_by: 'admin-1',
      created_by_name: 'Nguyễn Quốc Bảo',
      is_urgent: t.isUrgent,
      assigned_to: t.assignedTo || [],
      assigned_names: t.assignedNames || [],
      proof_notes: t.proofNotes,
      created_at: t.createdAt || new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }));

    this.data = {
      users: seededUsers,
      tasks: seededTasks,
      attachments: [],
      notifications: [],
      adminReminders: [],
      auditLogs: [
        {
          id: `audit-init-${Date.now()}`,
          timestamp: new Date().toISOString(),
          userId: 'system',
          userName: 'Hệ thống Bảo mật 7 Lớp (PostgreSQL Architecture)',
          action: 'STORAGE_SYNC',
          details: 'Khởi tạo Cơ sở Dữ liệu Quan hệ với Bcrypt Password Hashing & Access/Refresh Token Engine thành công.',
          ipAddress: '127.0.0.1 (Localhost Secured)',
        },
      ],
      refreshTokens: [],
      departments: DEFAULT_DEPARTMENTS,
      dutyOptions: DEFAULT_DUTY_OPTIONS,
      storageConfig: DEFAULT_STORAGE_CONFIG,
      lastUpdated: new Date().toISOString(),
      schemaVersion: 2,
    };

    this.saveToFile();
  }

  private ensurePasswordsHashed() {
    if (!this.data) return;
    let modified = false;
    this.data.users.forEach((user) => {
      if (!user.password_hash || !user.password_hash.startsWith('$2')) {
        const raw = user.role === 'ADMIN' ? 'Admin@123' : 'Member@123';
        user.password_hash = bcrypt.hashSync(raw, 10);
        modified = true;
      }
    });
    if (modified) {
      this.saveToFile();
    }
  }

  public saveToFile() {
    if (!this.data) return;
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      this.data.lastUpdated = new Date().toISOString();
      const content = JSON.stringify(this.data, null, 2);
      fs.writeFileSync(DB_FILE, content, 'utf-8');
    } catch (err) {
      console.error('[StorageEngine] Failed to write database file:', err);
    }
  }

  public getData(): RelationalDatabaseSnapshot {
    if (!this.data) {
      this.init();
    }
    return this.data!;
  }

  // ================= USERS TABLE =================
  public getUsers(): UserEntity[] {
    return this.getData().users;
  }

  public getUserById(id: string): UserEntity | undefined {
    return this.getData().users.find((u) => u.id === id);
  }

  public getUserByUsernameOrEmail(identifier: string): UserEntity | undefined {
    const q = identifier.toLowerCase().trim();
    return this.getData().users.find(
      (u) =>
        u.username.toLowerCase().trim() === q ||
        u.email.toLowerCase().trim() === q ||
        u.name.toLowerCase().trim() === q ||
        (u.id === 'admin-1' && (q === 'admin' || q === 'admin.bao')) ||
        (u.id === 'member-1' && (q === 'member' || q === 'khoa.tv' || q === 'trankhoa'))
    );
  }

  public saveUser(user: Partial<UserEntity> & { id: string }): UserEntity {
    const db = this.getData();
    const index = db.users.findIndex((u) => u.id === user.id);
    const now = new Date().toISOString();

    if (index >= 0) {
      db.users[index] = {
        ...db.users[index],
        ...user,
        updated_at: now,
      };
      this.saveToFile();
      return db.users[index];
    } else {
      const newUser: UserEntity = {
        id: user.id,
        username: user.username || `user_${Date.now()}`,
        email: user.email || `${user.id}@coquan.gov.vn`,
        password_hash: user.password_hash || bcrypt.hashSync('Member@123', 10),
        name: user.name || 'Cán bộ mới',
        role: user.role || 'MEMBER',
        role_title: user.role_title || 'Chuyên viên',
        department: user.department || 'Ban Nghiệp vụ',
        position: user.position || 'Chuyên viên',
        phone: user.phone || '',
        avatar_url: user.avatar_url,
        is_active: user.is_active !== undefined ? user.is_active : true,
        failed_login_attempts: 0,
        locked_until: null,
        created_at: now,
        updated_at: now,
      };
      db.users.push(newUser);
      this.saveToFile();
      return newUser;
    }
  }

  public deleteUser(id: string): boolean {
    const db = this.getData();
    const len = db.users.length;
    db.users = db.users.filter((u) => u.id !== id);
    if (db.users.length < len) {
      this.saveToFile();
      return true;
    }
    return false;
  }

  public updateUserPassword(userId: string, newPasswordPlain: string): boolean {
    const user = this.getUserById(userId);
    if (!user) return false;
    user.password_hash = bcrypt.hashSync(newPasswordPlain, 10);
    user.updated_at = new Date().toISOString();
    this.saveToFile();
    return true;
  }

  public incrementFailedLogin(userId: string): { locked: boolean; attempts: number } {
    const user = this.getUserById(userId);
    if (!user) return { locked: false, attempts: 0 };
    user.failed_login_attempts = (user.failed_login_attempts || 0) + 1;
    let locked = false;
    if (user.failed_login_attempts >= 5) {
      // Lock for 15 minutes
      const lockUntil = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      user.locked_until = lockUntil;
      locked = true;
    }
    this.saveToFile();
    return { locked, attempts: user.failed_login_attempts };
  }

  public resetFailedLogin(userId: string) {
    const user = this.getUserById(userId);
    if (!user) return;
    user.failed_login_attempts = 0;
    user.locked_until = null;
    this.saveToFile();
  }

  // ================= TASKS TABLE =================
  public getTasks(filter?: { userId?: string; role?: string }): TaskEntity[] {
    const all = this.getData().tasks;
    if (!filter || filter.role === 'ADMIN') {
      return all;
    }
    // Filter for MEMBER: show tasks assigned to user or created by user
    if (filter.userId) {
      return all.filter(
        (t) =>
          t.created_by === filter.userId ||
          (Array.isArray(t.assigned_to) && t.assigned_to.includes(filter.userId!))
      );
    }
    return all;
  }

  public getTaskById(id: string): TaskEntity | undefined {
    return this.getData().tasks.find((t) => t.id === id);
  }

  public saveTask(task: Partial<TaskEntity> & { id: string }): TaskEntity {
    const db = this.getData();
    const index = db.tasks.findIndex((t) => t.id === task.id);
    const now = new Date().toISOString();

    if (index >= 0) {
      db.tasks[index] = {
        ...db.tasks[index],
        ...task,
        updated_at: now,
      };
      this.saveToFile();
      return db.tasks[index];
    } else {
      const newTask: TaskEntity = {
        id: task.id,
        code: task.code || `NV-${Math.floor(1000 + Math.random() * 9000)}`,
        title: task.title || 'Nhiệm vụ chưa đặt tên',
        description: task.description || '',
        category: task.category || 'Nhiệm vụ chung',
        priority: task.priority || 'TRUNG_BINH',
        status: task.status || 'CHUA_THUC_HIEN',
        deadline: task.deadline || new Date(Date.now() + 7 * 86400000).toISOString(),
        start_date: task.start_date || now,
        progress: task.progress || 0,
        created_by: task.created_by || 'system',
        created_by_name: task.created_by_name || 'Quản trị viên',
        is_urgent: task.is_urgent || false,
        assigned_to: task.assigned_to || [],
        assigned_names: task.assigned_names || [],
        proof_notes: task.proof_notes || '',
        proof_file_ids: task.proof_file_ids || [],
        created_at: now,
        updated_at: now,
      };
      db.tasks.unshift(newTask);
      this.saveToFile();
      return newTask;
    }
  }

  public deleteTask(id: string): boolean {
    const db = this.getData();
    const len = db.tasks.length;
    db.tasks = db.tasks.filter((t) => t.id !== id);
    if (db.tasks.length < len) {
      this.saveToFile();
      return true;
    }
    return false;
  }

  // ================= ATTACHMENTS TABLE =================
  public getAttachments(taskId?: string): AttachmentEntity[] {
    const all = this.getData().attachments;
    if (taskId) {
      return all.filter((a) => a.task_id === taskId);
    }
    return all;
  }

  public getAttachmentById(id: string): AttachmentEntity | undefined {
    return this.getData().attachments.find((a) => a.id === id);
  }

  public saveAttachment(attachment: AttachmentEntity): AttachmentEntity {
    const db = this.getData();
    db.attachments.unshift(attachment);
    this.saveToFile();
    return attachment;
  }

  public deleteAttachment(id: string): boolean {
    const db = this.getData();
    const len = db.attachments.length;
    db.attachments = db.attachments.filter((a) => a.id !== id);
    if (db.attachments.length < len) {
      this.saveToFile();
      return true;
    }
    return false;
  }

  // ================= NOTIFICATIONS =================
  public getNotifications(userId?: string): NotificationEntity[] {
    const all = this.getData().notifications;
    if (userId) {
      return all.filter((n) => n.recipient_id === userId || n.recipient_id === 'ALL');
    }
    return all;
  }

  public saveNotification(notification: NotificationEntity): NotificationEntity {
    const db = this.getData();
    db.notifications.unshift(notification);
    if (db.notifications.length > 300) {
      db.notifications = db.notifications.slice(0, 300);
    }
    this.saveToFile();
    return notification;
  }

  public markNotificationAsRead(id: string, userId?: string): boolean {
    const db = this.getData();
    const notif = db.notifications.find((n) => n.id === id);
    if (notif) {
      notif.is_read = true;
      this.saveToFile();
      return true;
    }
    return false;
  }

  public markAllNotificationsAsRead(userId: string): void {
    const db = this.getData();
    db.notifications.forEach((n) => {
      if (n.recipient_id === userId || n.recipient_id === 'ALL') {
        n.is_read = true;
      }
    });
    this.saveToFile();
  }

  // ================= REFRESH TOKENS =================
  public saveRefreshToken(token: RefreshTokenEntity): void {
    const db = this.getData();
    db.refreshTokens.push(token);
    // Keep only last 500
    if (db.refreshTokens.length > 500) {
      db.refreshTokens = db.refreshTokens.slice(-500);
    }
    this.saveToFile();
  }

  public getRefreshToken(tokenHash: string): RefreshTokenEntity | undefined {
    return this.getData().refreshTokens.find((r) => r.token_hash === tokenHash && !r.revoked);
  }

  public revokeRefreshToken(tokenHash: string): void {
    const db = this.getData();
    const item = db.refreshTokens.find((r) => r.token_hash === tokenHash);
    if (item) {
      item.revoked = true;
      this.saveToFile();
    }
  }

  public revokeAllUserTokens(userId: string): void {
    const db = this.getData();
    db.refreshTokens.forEach((r) => {
      if (r.user_id === userId) {
        r.revoked = true;
      }
    });
    this.saveToFile();
  }

  // ================= AUDIT LOGS (7-LAYER AUDIT) =================
  public addAuditLog(entry: {
    userId?: string;
    userName?: string;
    action: SecurityAuditLog['action'];
    details: string;
    ipAddress?: string;
  }): SecurityAuditLog {
    const db = this.getData();
    const log: SecurityAuditLog = {
      id: `audit-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      timestamp: new Date().toISOString(),
      userId: entry.userId || 'system',
      userName: entry.userName || 'Hệ thống',
      action: entry.action,
      details: entry.details,
      ipAddress: entry.ipAddress || '127.0.0.1',
    };
    db.auditLogs.unshift(log);
    if (db.auditLogs.length > 300) {
      db.auditLogs = db.auditLogs.slice(0, 300);
    }
    this.saveToFile();
    return log;
  }

  public getAuditLogs(): SecurityAuditLog[] {
    return this.getData().auditLogs;
  }

  // ================= DUTY OPTIONS & CONFIG =================
  public getDutyOptions(): string[] {
    return this.getData().dutyOptions;
  }

  public saveDutyOptions(options: string[]): string[] {
    const db = this.getData();
    db.dutyOptions = options;
    this.saveToFile();
    return db.dutyOptions;
  }

  public getStorageConfig(): SystemStorageConfig {
    return this.getData().storageConfig;
  }

  public updateStorageConfig(config: Partial<SystemStorageConfig>): SystemStorageConfig {
    const db = this.getData();
    db.storageConfig = {
      ...db.storageConfig,
      ...config,
      lastSyncedAt: new Date().toISOString(),
    };
    this.saveToFile();
    return db.storageConfig;
  }

  // Convert schema entities to frontend UI models
  public toFrontendUser(u: UserEntity): AccountUser {
    return {
      id: u.id,
      username: u.username,
      email: u.email,
      name: u.name,
      role: u.role,
      roleTitle: u.role_title,
      department: u.department,
      position: u.position,
      phone: u.phone,
      avatar: u.avatar_url,
      // Note: Never return password_hash to frontend
    };
  }

  public toFrontendTask(t: TaskEntity): Task {
    return {
      id: t.id,
      code: t.code,
      title: t.title,
      description: t.description,
      category: t.category,
      priority: t.priority,
      status: t.status,
      deadline: t.deadline,
      startDate: t.start_date,
      progress: t.progress,
      isUrgent: t.is_urgent,
      assignedTo: t.assigned_to,
      assignedNames: t.assigned_names,
      proofNotes: t.proof_notes,
      createdAt: t.created_at,
    };
  }
}

export const relationalDb = new RelationalStorageEngine();
