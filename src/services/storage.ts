import { Task, AccountUser, NotificationLog, SecurityAuditLog, AdminReminderMessage, SystemStorageConfig } from '../types';
import { INITIAL_USERS, DEFAULT_DUTY_OPTIONS } from '../mockData';

const STORAGE_KEYS = {
  USERS: 'gov_taskflow_users_v8',
  TASKS: 'gov_taskflow_tasks_v8',
  NOTIFICATIONS: 'gov_taskflow_notifs_v8',
  AUDIT_LOGS: 'gov_taskflow_audit_logs_v8',
  ADMIN_REMINDERS: 'gov_taskflow_admin_reminders_v8',
  STORAGE_CONFIG: 'gov_taskflow_storage_config_v8',
  DUTY_OPTIONS: 'gov_taskflow_duty_options_v8',
  AUTH_USER: 'gov_taskflow_auth_current_user_v8',
  AUTH_STATUS: 'gov_taskflow_auth_status_v8',
};

export const DEFAULT_STORAGE_CONFIG: SystemStorageConfig = {
  storagePath: '/var/data/gov_taskflow_storage/db_v1',
  autoSync: true,
  lastSyncedAt: new Date().toISOString(),
  storageDriver: 'LOCAL_PERSISTENT',
  customEndpointUri: 'https://hethong.donvi.gov.vn/api/storage/v1',
};

export const storageService = {
  // Config
  getStorageConfig(): SystemStorageConfig {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.STORAGE_CONFIG);
      if (data) return JSON.parse(data);
    } catch (e) {
      console.warn('Could not read storage config:', e);
    }
    return DEFAULT_STORAGE_CONFIG;
  },

  saveStorageConfig(config: SystemStorageConfig): void {
    try {
      localStorage.setItem(STORAGE_KEYS.STORAGE_CONFIG, JSON.stringify(config));
    } catch (e) {
      console.error('Error saving storage config:', e);
    }
  },

  // Users Persistence
  getUsers(): AccountUser[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.USERS);
      if (data) {
        const parsed: AccountUser[] = JSON.parse(data);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Verify if it contains the updated personnel (e.g. Trần Văn Khoa)
          const hasNewPersonnel = parsed.some(
            (u) => u.name === 'Trần Văn Khoa' || u.name === 'Khoàng Văn Thoả' || u.name === 'Hạng A Súa'
          );
          if (hasNewPersonnel) {
            return parsed;
          }
        }
      }
    } catch (e) {
      console.warn('Could not read users from storage, using initial users:', e);
    }
    // Initialize with default users
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(INITIAL_USERS));
    return INITIAL_USERS;
  },

  saveUsers(users: AccountUser[]): void {
    try {
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
      this.touchLastSync();
    } catch (e) {
      console.error('Error saving users:', e);
    }
  },

  updateUser(updatedUser: AccountUser): AccountUser[] {
    const current = this.getUsers();
    const next = current.map((u) => (u.id === updatedUser.id ? updatedUser : u));
    this.saveUsers(next);
    return next;
  },

  addUser(newUser: AccountUser): AccountUser[] {
    const current = this.getUsers();
    const next = [...current, newUser];
    this.saveUsers(next);
    return next;
  },

  // Duty Options Persistence
  getDutyOptions(): string[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.DUTY_OPTIONS);
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Could not read duty options from storage:', e);
    }
    return DEFAULT_DUTY_OPTIONS;
  },

  saveDutyOptions(options: string[]): void {
    try {
      localStorage.setItem(STORAGE_KEYS.DUTY_OPTIONS, JSON.stringify(options));
    } catch (e) {
      console.error('Error saving duty options:', e);
    }
  },

  // Tasks Persistence
  getTasks(): Task[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.TASKS);
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Could not read tasks from storage:', e);
    }
    return [];
  },

  saveTasks(tasks: Task[]): void {
    try {
      localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(tasks));
      this.touchLastSync();
    } catch (e) {
      console.error('Error saving tasks:', e);
    }
  },

  // Notifications Persistence
  getNotifications(): NotificationLog[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS);
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.warn('Could not read notifications:', e);
    }
    return [];
  },

  saveNotifications(notifs: NotificationLog[]): void {
    try {
      localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(notifs));
    } catch (e) {
      console.error('Error saving notifications:', e);
    }
  },

  // Admin Reminders Persistence
  getAdminReminders(): AdminReminderMessage[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.ADMIN_REMINDERS);
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.warn('Could not read admin reminders:', e);
    }
    return [];
  },

  saveAdminReminders(reminders: AdminReminderMessage[]): void {
    try {
      localStorage.setItem(STORAGE_KEYS.ADMIN_REMINDERS, JSON.stringify(reminders));
      this.touchLastSync();
    } catch (e) {
      console.error('Error saving admin reminders:', e);
    }
  },

  // Security Audit Logs
  getAuditLogs(): SecurityAuditLog[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.AUDIT_LOGS);
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.warn('Could not read audit logs:', e);
    }
    return [
      {
        id: 'audit-init',
        timestamp: new Date().toISOString(),
        userId: 'system',
        userName: 'Hệ thống Quản trị',
        action: 'STORAGE_SYNC',
        details: 'Khởi tạo hệ thống lưu trữ an toàn đường dẫn /var/data/gov_taskflow_storage',
        ipAddress: '127.0.0.1 (Nội bộ)',
      },
    ];
  },

  saveAuditLogs(logs: SecurityAuditLog[]): void {
    try {
      // Keep last 150 logs to prevent unbounded growth
      const capped = logs.slice(0, 150);
      localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(capped));
    } catch (e) {
      console.error('Error saving audit logs:', e);
    }
  },

  addAuditLog(action: SecurityAuditLog['action'], details: string, user?: AccountUser): void {
    const current = this.getAuditLogs();
    const newLog: SecurityAuditLog = {
      id: `audit-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      timestamp: new Date().toISOString(),
      userId: user?.id || 'system',
      userName: user?.name || 'Hệ thống',
      action,
      details,
      ipAddress: '192.168.1.10 (Mạng cơ quan)',
    };
    this.saveAuditLogs([newLog, ...current]);
  },

  // Session Authentication Persistence
  getAuthSession(): { isAuthenticated: boolean; currentUser: AccountUser | null } {
    try {
      const status = sessionStorage.getItem(STORAGE_KEYS.AUTH_STATUS);
      const userRaw = sessionStorage.getItem(STORAGE_KEYS.AUTH_USER);
      if (status === 'authenticated' && userRaw) {
        return {
          isAuthenticated: true,
          currentUser: JSON.parse(userRaw),
        };
      }
    } catch (e) {
      console.warn('Could not read auth session:', e);
    }
    return { isAuthenticated: false, currentUser: null };
  },

  setAuthSession(user: AccountUser | null): void {
    if (user) {
      sessionStorage.setItem(STORAGE_KEYS.AUTH_STATUS, 'authenticated');
      sessionStorage.setItem(STORAGE_KEYS.AUTH_USER, JSON.stringify(user));
    } else {
      sessionStorage.removeItem(STORAGE_KEYS.AUTH_STATUS);
      sessionStorage.removeItem(STORAGE_KEYS.AUTH_USER);
    }
  },

  touchLastSync(): void {
    const config = this.getStorageConfig();
    config.lastSyncedAt = new Date().toISOString();
    this.saveStorageConfig(config);
  },

  // Calculate Storage Stats
  getStorageStats() {
    let totalBytes = 0;
    for (const key of Object.values(STORAGE_KEYS)) {
      const val = localStorage.getItem(key) || '';
      totalBytes += key.length + val.length;
    }
    const users = this.getUsers();
    const tasks = this.getTasks();
    const reminders = this.getAdminReminders();
    const logs = this.getAuditLogs();

    return {
      sizeKB: (totalBytes / 1024).toFixed(2),
      userCount: users.length,
      taskCount: tasks.length,
      reminderCount: reminders.length,
      auditLogCount: logs.length,
      path: this.getStorageConfig().storagePath,
      lastSync: this.getStorageConfig().lastSyncedAt,
    };
  },

  // Export full JSON backup
  exportFullBackup(): string {
    const backup = {
      version: 'v7.0',
      exportedAt: new Date().toISOString(),
      storageConfig: this.getStorageConfig(),
      users: this.getUsers(),
      tasks: this.getTasks(),
      notifications: this.getNotifications(),
      adminReminders: this.getAdminReminders(),
      auditLogs: this.getAuditLogs(),
    };
    return JSON.stringify(backup, null, 2);
  },

  // Import full JSON backup
  importFullBackup(jsonContent: string): { success: boolean; message: string } {
    try {
      const data = JSON.parse(jsonContent);
      if (!data || typeof data !== 'object') {
        return { success: false, message: 'Tệp sao lưu không đúng cấu trúc JSON hợp lệ.' };
      }
      if (Array.isArray(data.users)) {
        this.saveUsers(data.users);
      }
      if (Array.isArray(data.tasks)) {
        this.saveTasks(data.tasks);
      }
      if (Array.isArray(data.adminReminders)) {
        this.saveAdminReminders(data.adminReminders);
      }
      if (data.storageConfig) {
        this.saveStorageConfig(data.storageConfig);
      }
      this.addAuditLog('BACKUP_RESTORED', 'Khôi phục thành công toàn bộ dữ liệu từ tệp sao lưu hệ thống.');
      return { success: true, message: 'Khôi phục dữ liệu hệ thống thành công!' };
    } catch (e: any) {
      return { success: false, message: `Lỗi phân tích tệp: ${e?.message || 'Không xác định'}` };
    }
  },
};
