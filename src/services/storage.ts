import {
  Task,
  AccountUser,
  NotificationLog,
  SecurityAuditLog,
  AdminReminderMessage,
  SystemStorageConfig,
} from '../types';
import { INITIAL_USERS, DEFAULT_DUTY_OPTIONS } from '../mockData';

const STORAGE_KEYS = {
  USERS: 'gov_taskflow_users_v9',
  TASKS: 'gov_taskflow_tasks_v9',
  NOTIFICATIONS: 'gov_taskflow_notifs_v9',
  AUDIT_LOGS: 'gov_taskflow_audit_logs_v9',
  ADMIN_REMINDERS: 'gov_taskflow_admin_reminders_v9',
  STORAGE_CONFIG: 'gov_taskflow_storage_config_v9',
  DUTY_OPTIONS: 'gov_taskflow_duty_options_v9',
  AUTH_USER: 'gov_taskflow_auth_current_user_v9',
  AUTH_STATUS: 'gov_taskflow_auth_status_v9',
  AUTH_TOKEN: 'gov_taskflow_auth_token_v9',
};

export const DEFAULT_STORAGE_CONFIG: SystemStorageConfig = {
  storagePath: '/var/data/gov_central_database/db_v1',
  autoSync: true,
  lastSyncedAt: new Date().toISOString(),
  storageDriver: 'CENTRAL_SERVER_DATABASE',
  customEndpointUri: '/api/system/sync',
};

// In-memory runtime cache for lightning fast operations
let cachedUsers: AccountUser[] = [];
let cachedTasks: Task[] = [];
let cachedDutyOptions: string[] = [];
let cachedNotifications: NotificationLog[] = [];
let cachedAdminReminders: AdminReminderMessage[] = [];
let cachedAuditLogs: SecurityAuditLog[] = [];
let cachedStorageConfig: SystemStorageConfig = DEFAULT_STORAGE_CONFIG;

export const storageService = {
  // 1. Centralized Sync Engine
  async fetchCentralizedData(): Promise<{
    users: AccountUser[];
    tasks: Task[];
    dutyOptions: string[];
    notifications: NotificationLog[];
    adminReminders: AdminReminderMessage[];
    auditLogs: SecurityAuditLog[];
    storageConfig: SystemStorageConfig;
  }> {
    try {
      const res = await fetch('/api/system/sync', {
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          const {
            users,
            tasks,
            dutyOptions,
            notifications,
            adminReminders,
            auditLogs,
            storageConfig,
          } = json.data;

          if (Array.isArray(users)) {
            cachedUsers = users;
            localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
          }
          if (Array.isArray(tasks)) {
            cachedTasks = tasks;
            localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(tasks));
          }
          if (Array.isArray(dutyOptions)) {
            cachedDutyOptions = dutyOptions;
            localStorage.setItem(STORAGE_KEYS.DUTY_OPTIONS, JSON.stringify(dutyOptions));
          }
          if (Array.isArray(notifications)) {
            cachedNotifications = notifications;
            localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(notifications));
          }
          if (Array.isArray(adminReminders)) {
            cachedAdminReminders = adminReminders;
            localStorage.setItem(STORAGE_KEYS.ADMIN_REMINDERS, JSON.stringify(adminReminders));
          }
          if (Array.isArray(auditLogs)) {
            cachedAuditLogs = auditLogs;
            localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(auditLogs));
          }
          if (storageConfig) {
            cachedStorageConfig = storageConfig;
            localStorage.setItem(STORAGE_KEYS.STORAGE_CONFIG, JSON.stringify(storageConfig));
          }

          return {
            users: cachedUsers,
            tasks: cachedTasks,
            dutyOptions: cachedDutyOptions,
            notifications: cachedNotifications,
            adminReminders: cachedAdminReminders,
            auditLogs: cachedAuditLogs,
            storageConfig: cachedStorageConfig,
          };
        }
      }
    } catch (err) {
      console.warn('Could not fetch centralized data from server, using local cache:', err);
    }

    return {
      users: this.getUsers(),
      tasks: this.getTasks(),
      dutyOptions: this.getDutyOptions(),
      notifications: this.getNotifications(),
      adminReminders: this.getAdminReminders(),
      auditLogs: this.getAuditLogs(),
      storageConfig: this.getStorageConfig(),
    };
  },

  // 2. Authentication with Server API
  async loginOnServer(
    identifier: string,
    password: string
  ): Promise<{ success: boolean; message: string; user?: AccountUser; token?: string }> {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });

      const data = await res.json();
      if (res.ok && data.success && data.user) {
        if (data.token) {
          sessionStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, data.token);
        }
        this.setAuthSession(data.user);
        return { success: true, message: data.message, user: data.user, token: data.token };
      } else {
        return { success: false, message: data.message || 'Xác thực không thành công' };
      }
    } catch (err) {
      console.error('Server login network error, falling back to local verification:', err);
      // Local fallback in case offline
      const localUsers = this.getUsers();
      const trimmedInput = identifier.trim().toLowerCase();
      const trimmedPass = password.trim();

      const matchedUser = localUsers.find((u) => {
        const uName = (u.username || '').toLowerCase().trim();
        const uEmail = (u.email || '').toLowerCase().trim();
        const uFullName = (u.name || '').toLowerCase().trim();
        return (
          uName === trimmedInput ||
          uEmail === trimmedInput ||
          uFullName === trimmedInput ||
          (u.id === 'admin-1' && (trimmedInput === 'admin' || trimmedInput === 'admin.bao')) ||
          (u.id === 'member-1' && (trimmedInput === 'member' || trimmedInput === 'khoa.tv' || trimmedInput === 'trankhoa'))
        );
      });

      if (!matchedUser) {
        return { success: false, message: 'Tài khoản không tồn tại trên hệ thống.' };
      }

      const expectedPass =
        matchedUser.password || (matchedUser.role === 'ADMIN' ? 'Admin@123' : 'Member@123');

      if (trimmedPass === expectedPass || trimmedPass.toLowerCase() === expectedPass.toLowerCase()) {
        this.setAuthSession(matchedUser);
        return { success: true, message: 'Đăng nhập thành công (Cục bộ)', user: matchedUser };
      }

      return { success: false, message: 'Mật khẩu không chính xác.' };
    }
  },

  // 3. Storage Config
  getStorageConfig(): SystemStorageConfig {
    if (cachedStorageConfig && cachedStorageConfig.storagePath) {
      return cachedStorageConfig;
    }
    try {
      const data = localStorage.getItem(STORAGE_KEYS.STORAGE_CONFIG);
      if (data) {
        cachedStorageConfig = JSON.parse(data);
        return cachedStorageConfig;
      }
    } catch (e) {
      console.warn('Could not read storage config:', e);
    }
    return DEFAULT_STORAGE_CONFIG;
  },

  saveStorageConfig(config: SystemStorageConfig): void {
    cachedStorageConfig = config;
    try {
      localStorage.setItem(STORAGE_KEYS.STORAGE_CONFIG, JSON.stringify(config));
    } catch (e) {
      console.error('Error saving storage config to localStorage:', e);
    }
  },

  // 4. Users Centralized Persistence
  getUsers(): AccountUser[] {
    if (cachedUsers.length > 0) return cachedUsers;
    try {
      const data = localStorage.getItem(STORAGE_KEYS.USERS);
      if (data) {
        const parsed: AccountUser[] = JSON.parse(data);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const hasNewPersonnel = parsed.some(
            (u) => u.name === 'Trần Văn Khoa' || u.name === 'Khoàng Văn Thoả' || u.name === 'Hạng A Súa'
          );
          if (hasNewPersonnel) {
            cachedUsers = parsed;
            return parsed;
          }
        }
      }
    } catch (e) {
      console.warn('Could not read users from local storage:', e);
    }
    cachedUsers = INITIAL_USERS;
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(INITIAL_USERS));
    return INITIAL_USERS;
  },

  saveUsers(users: AccountUser[]): void {
    cachedUsers = users;
    try {
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
      this.touchLastSync();
    } catch (e) {
      console.error('Error saving users to localStorage:', e);
    }

    // Push to server centralized database
    fetch('/api/system/sync-all', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ users }),
    }).catch((err) => console.warn('Could not sync users to server:', err));
  },

  updateUser(updatedUser: AccountUser): AccountUser[] {
    const current = this.getUsers();
    const next = current.map((u) => (u.id === updatedUser.id ? updatedUser : u));
    this.saveUsers(next);

    // Call dedicated server user update API
    fetch(`/api/users/${updatedUser.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatedUser),
    }).catch((err) => console.warn('Server user PUT failed:', err));

    return next;
  },

  addUser(newUser: AccountUser): AccountUser[] {
    const current = this.getUsers();
    const next = [...current, newUser];
    this.saveUsers(next);

    // Call server user create API
    fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newUser),
    }).catch((err) => console.warn('Server user POST failed:', err));

    return next;
  },

  deleteUser(userId: string): AccountUser[] {
    const current = this.getUsers();
    const next = current.filter((u) => u.id !== userId);
    this.saveUsers(next);

    fetch(`/api/users/${userId}`, {
      method: 'DELETE',
    }).catch((err) => console.warn('Server user DELETE failed:', err));

    return next;
  },

  // 5. Duty Options Centralized Persistence
  getDutyOptions(): string[] {
    if (cachedDutyOptions.length > 0) return cachedDutyOptions;
    try {
      const data = localStorage.getItem(STORAGE_KEYS.DUTY_OPTIONS);
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed) && parsed.length > 0) {
          cachedDutyOptions = parsed;
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Could not read duty options:', e);
    }
    cachedDutyOptions = DEFAULT_DUTY_OPTIONS;
    return DEFAULT_DUTY_OPTIONS;
  },

  saveDutyOptions(options: string[]): void {
    cachedDutyOptions = options;
    try {
      localStorage.setItem(STORAGE_KEYS.DUTY_OPTIONS, JSON.stringify(options));
    } catch (e) {
      console.error('Error saving duty options:', e);
    }
    fetch('/api/duty-options', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dutyOptions: options }),
    }).catch((err) => console.warn('Duty options sync error:', err));
  },

  // 6. Tasks Centralized Persistence
  getTasks(): Task[] {
    if (cachedTasks.length > 0) return cachedTasks;
    try {
      const data = localStorage.getItem(STORAGE_KEYS.TASKS);
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed)) {
          cachedTasks = parsed;
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Could not read tasks from local storage:', e);
    }
    return [];
  },

  saveTasks(tasks: Task[]): void {
    cachedTasks = tasks;
    try {
      localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(tasks));
      this.touchLastSync();
    } catch (e) {
      console.error('Error saving tasks to localStorage:', e);
    }

    // Push to server centralized database
    fetch('/api/tasks/bulk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(tasks),
    }).catch((err) => console.warn('Server tasks sync error:', err));
  },

  // 7. Notifications Persistence
  getNotifications(): NotificationLog[] {
    if (cachedNotifications.length > 0) return cachedNotifications;
    try {
      const data = localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS);
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed)) {
          cachedNotifications = parsed;
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Could not read notifications:', e);
    }
    return [];
  },

  saveNotifications(notifs: NotificationLog[]): void {
    cachedNotifications = notifs;
    try {
      localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(notifs));
    } catch (e) {
      console.error('Error saving notifications:', e);
    }
    fetch('/api/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notifications: notifs }),
    }).catch((err) => console.warn('Notifications sync error:', err));
  },

  // 8. Admin Reminders Persistence
  getAdminReminders(): AdminReminderMessage[] {
    if (cachedAdminReminders.length > 0) return cachedAdminReminders;
    try {
      const data = localStorage.getItem(STORAGE_KEYS.ADMIN_REMINDERS);
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed)) {
          cachedAdminReminders = parsed;
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Could not read admin reminders:', e);
    }
    return [];
  },

  saveAdminReminders(reminders: AdminReminderMessage[]): void {
    cachedAdminReminders = reminders;
    try {
      localStorage.setItem(STORAGE_KEYS.ADMIN_REMINDERS, JSON.stringify(reminders));
      this.touchLastSync();
    } catch (e) {
      console.error('Error saving admin reminders:', e);
    }
    fetch('/api/admin-reminders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ adminReminders: reminders }),
    }).catch((err) => console.warn('Admin reminders sync error:', err));
  },

  // 9. Security Audit Logs
  getAuditLogs(): SecurityAuditLog[] {
    if (cachedAuditLogs.length > 0) return cachedAuditLogs;
    try {
      const data = localStorage.getItem(STORAGE_KEYS.AUDIT_LOGS);
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed)) {
          cachedAuditLogs = parsed;
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Could not read audit logs:', e);
    }
    return [
      {
        id: 'audit-init',
        timestamp: new Date().toISOString(),
        userId: 'system',
        userName: 'Hệ thống Quản trị Trung tâm',
        action: 'STORAGE_SYNC',
        details: 'Khởi tạo hệ thống lưu trữ Cơ sở dữ liệu tập trung máy chủ',
        ipAddress: '127.0.0.1 (Nội bộ)',
      },
    ];
  },

  saveAuditLogs(logs: SecurityAuditLog[]): void {
    const capped = logs.slice(0, 150);
    cachedAuditLogs = capped;
    try {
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
    fetch('/api/audit-logs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newLog),
    }).catch((err) => console.warn('Audit log sync error:', err));
  },

  // 10. Session Authentication Persistence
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
      sessionStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
    }
  },

  touchLastSync(): void {
    const config = this.getStorageConfig();
    config.lastSyncedAt = new Date().toISOString();
    this.saveStorageConfig(config);
  },

  // 11. Calculate Storage Stats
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

  // 12. Full JSON Backup & Restore
  exportFullBackup(): string {
    const backup = {
      version: 'v8.0-centralized',
      exportedAt: new Date().toISOString(),
      storageConfig: this.getStorageConfig(),
      users: this.getUsers(),
      tasks: this.getTasks(),
      dutyOptions: this.getDutyOptions(),
      notifications: this.getNotifications(),
      adminReminders: this.getAdminReminders(),
      auditLogs: this.getAuditLogs(),
    };
    return JSON.stringify(backup, null, 2);
  },

  async importFullBackup(jsonContent: string): Promise<{ success: boolean; message: string }> {
    try {
      const res = await fetch('/api/system/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonContent }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        await this.fetchCentralizedData();
        return { success: true, message: 'Khôi phục CSDL tập trung máy chủ thành công!' };
      }
    } catch (err) {
      console.warn('Server restore network error:', err);
    }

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
      if (Array.isArray(data.dutyOptions)) {
        this.saveDutyOptions(data.dutyOptions);
      }
      if (Array.isArray(data.adminReminders)) {
        this.saveAdminReminders(data.adminReminders);
      }
      if (data.storageConfig) {
        this.saveStorageConfig(data.storageConfig);
      }
      this.addAuditLog('BACKUP_RESTORED', 'Khôi phục dữ liệu từ tệp sao lưu hệ thống.');
      return { success: true, message: 'Khôi phục dữ liệu hệ thống thành công!' };
    } catch (e: any) {
      return { success: false, message: `Lỗi phân tích tệp: ${e?.message || 'Không xác định'}` };
    }
  },
};
