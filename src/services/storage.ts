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
  USERS: 'gov_taskflow_users_v10',
  TASKS: 'gov_taskflow_tasks_v10',
  NOTIFICATIONS: 'gov_taskflow_notifs_v10',
  AUDIT_LOGS: 'gov_taskflow_audit_logs_v10',
  ADMIN_REMINDERS: 'gov_taskflow_admin_reminders_v10',
  STORAGE_CONFIG: 'gov_taskflow_storage_config_v10',
  DUTY_OPTIONS: 'gov_taskflow_duty_options_v10',
  AUTH_USER: 'gov_taskflow_auth_current_user_v10',
  AUTH_STATUS: 'gov_taskflow_auth_status_v10',
  ACCESS_TOKEN: 'gov_taskflow_access_token_v10',
  REFRESH_TOKEN: 'gov_taskflow_refresh_token_v10',
};

export const DEFAULT_STORAGE_CONFIG: SystemStorageConfig = {
  storagePath: '/var/data/gov_central_database/db_v2_postgres',
  autoSync: true,
  lastSyncedAt: new Date().toISOString(),
  storageDriver: 'CENTRAL_SERVER_DATABASE',
  customEndpointUri: '/api/realtime/events',
};

// In-memory runtime cache
let cachedUsers: AccountUser[] = [];
let cachedTasks: Task[] = [];
let cachedDutyOptions: string[] = [];
let cachedNotifications: NotificationLog[] = [];
let cachedAdminReminders: AdminReminderMessage[] = [];
let cachedAuditLogs: SecurityAuditLog[] = [];
let cachedStorageConfig: SystemStorageConfig = DEFAULT_STORAGE_CONFIG;

// Realtime Event Stream Manager
type RealtimeCallback = (event: { type: string; data: any; timestamp: string }) => void;
const realtimeListeners = new Set<RealtimeCallback>();
let eventSource: EventSource | null = null;
let reconnectTimer: any = null;

// Authenticated fetch wrapper with automatic JWT Access Token refresh
async function apiFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const accessToken = sessionStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN) || localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);

  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> || {}),
  };

  if (accessToken && !headers['Authorization']) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  }

  // Do not set Content-Type if uploading FormData
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  let res = await fetch(url, { ...options, headers });

  // If 401 Unauthorized -> Attempt token refresh
  if (res.status === 401) {
    const refreshToken = localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN) || sessionStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
    if (refreshToken) {
      try {
        const refreshRes = await fetch('/api/auth/refresh', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });
        if (refreshRes.ok) {
          const refreshData = await refreshRes.json();
          if (refreshData.success && refreshData.accessToken) {
            sessionStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, refreshData.accessToken);
            headers['Authorization'] = `Bearer ${refreshData.accessToken}`;
            // Retry original request
            res = await fetch(url, { ...options, headers });
          }
        }
      } catch (err) {
        console.warn('Token refresh error:', err);
      }
    }
  }

  return res;
}

export const storageService = {
  // =========================================================================
  // 1. REALTIME SERVER-SENT EVENTS (SSE)
  // =========================================================================
  subscribeRealtimeEvents(callback: RealtimeCallback): () => void {
    realtimeListeners.add(callback);
    this.ensureRealtimeConnected();
    return () => {
      realtimeListeners.delete(callback);
      if (realtimeListeners.size === 0 && eventSource) {
        eventSource.close();
        eventSource = null;
      }
    };
  },

  ensureRealtimeConnected() {
    if (eventSource && eventSource.readyState === EventSource.OPEN) return;
    const token = sessionStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN) || localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
    if (!token) return;

    try {
      if (eventSource) {
        eventSource.close();
      }

      eventSource = new EventSource(`/api/realtime/events?token=${encodeURIComponent(token)}`);

      const handleEvent = (type: string) => (event: MessageEvent) => {
        try {
          const parsed = JSON.parse(event.data);
          realtimeListeners.forEach((cb) => cb(parsed));
        } catch (e) {
          // heartbeat
        }
      };

      ['TASK_CREATED', 'TASK_UPDATED', 'TASK_DELETED', 'REMINDER_SENT', 'NOTIFICATION_NEW', 'USER_UPDATED', 'DATABASE_SYNC'].forEach((ev) => {
        eventSource?.addEventListener(ev, handleEvent(ev));
      });

      eventSource.onerror = () => {
        if (eventSource) {
          eventSource.close();
          eventSource = null;
        }
        // Auto-reconnect after 4s
        clearTimeout(reconnectTimer);
        reconnectTimer = setTimeout(() => {
          this.ensureRealtimeConnected();
        }, 4000);
      };
    } catch (err) {
      console.warn('Failed to start Realtime SSE stream:', err);
    }
  },

  // =========================================================================
  // 2. AUTHENTICATION (Bcrypt + Dual Token + Lockout Handling)
  // =========================================================================
  async loginOnServer(
    identifier: string,
    passwordPlain: string
  ): Promise<{ success: boolean; message: string; user?: AccountUser; isLocked?: boolean }> {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password: passwordPlain }),
      });

      const data = await res.json();
      if (res.ok && data.success && data.user) {
        if (data.accessToken) {
          sessionStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, data.accessToken);
        }
        if (data.refreshToken) {
          localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, data.refreshToken);
        }
        this.setAuthSession(data.user);
        this.ensureRealtimeConnected();
        return { success: true, message: data.message, user: data.user };
      } else {
        return {
          success: false,
          isLocked: data.isLocked,
          message: data.message || 'Tên đăng nhập hoặc mật khẩu không chính xác.',
        };
      }
    } catch (err) {
      console.error('Server login network error:', err);
      return { success: false, message: 'Lỗi kết nối máy chủ xác thực.' };
    }
  },

  async logout(): Promise<void> {
    const refreshToken = localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
    try {
      await apiFetch('/api/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
      });
    } catch (err) {
      // ignore
    } finally {
      this.setAuthSession(null);
      if (eventSource) {
        eventSource.close();
        eventSource = null;
      }
    }
  },

  // =========================================================================
  // 3. TASKS MANAGEMENT (Scoped REST APIs)
  // =========================================================================
  async fetchTasksFromServer(): Promise<Task[]> {
    try {
      const res = await apiFetch('/api/tasks');
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.tasks)) {
          cachedTasks = json.tasks;
          localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(json.tasks));
          return json.tasks;
        }
      }
    } catch (err) {
      console.warn('Could not fetch tasks from server, using local cache:', err);
    }
    return this.getTasks();
  },

  async createTaskOnServer(task: Task): Promise<{ success: boolean; task?: Task; message?: string }> {
    try {
      const res = await apiFetch('/api/tasks', {
        method: 'POST',
        body: JSON.stringify(task),
      });
      const data = await res.json();
      if (res.ok && data.success && data.task) {
        const current = this.getTasks();
        const next = [data.task, ...current.filter((t) => t.id !== data.task.id)];
        this.saveTasksLocal(next);
        return { success: true, task: data.task };
      }
      return { success: false, message: data.message || 'Không thể tạo nhiệm vụ.' };
    } catch (err) {
      return { success: false, message: 'Lỗi kết nối máy chủ.' };
    }
  },

  async updateTaskOnServer(task: Task): Promise<{ success: boolean; task?: Task; message?: string }> {
    try {
      const res = await apiFetch(`/api/tasks/${task.id}`, {
        method: 'PUT',
        body: JSON.stringify(task),
      });
      const data = await res.json();
      if (res.ok && data.success && data.task) {
        const current = this.getTasks();
        const next = current.map((t) => (t.id === data.task.id ? data.task : t));
        this.saveTasksLocal(next);
        return { success: true, task: data.task };
      }
      return { success: false, message: data.message || 'Không thể cập nhật nhiệm vụ.' };
    } catch (err) {
      return { success: false, message: 'Lỗi kết nối máy chủ.' };
    }
  },

  async deleteTaskOnServer(taskId: string): Promise<{ success: boolean; message?: string }> {
    try {
      const res = await apiFetch(`/api/tasks/${taskId}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const current = this.getTasks();
        const next = current.filter((t) => t.id !== taskId);
        this.saveTasksLocal(next);
        return { success: true };
      }
      return { success: false, message: data.message || 'Không có quyền xóa nhiệm vụ này.' };
    } catch (err) {
      return { success: false, message: 'Lỗi kết nối máy chủ.' };
    }
  },

  // =========================================================================
  // 4. USERS MANAGEMENT (Admin Role Enforced)
  // =========================================================================
  async fetchUsersFromServer(): Promise<AccountUser[]> {
    try {
      const res = await apiFetch('/api/users');
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.users)) {
          cachedUsers = json.users;
          localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(json.users));
          return json.users;
        }
      }
    } catch (err) {
      console.warn('Could not fetch users from server:', err);
    }
    return this.getUsers();
  },

  async createUserOnServer(user: AccountUser): Promise<{ success: boolean; user?: AccountUser; message?: string }> {
    try {
      const res = await apiFetch('/api/users', {
        method: 'POST',
        body: JSON.stringify(user),
      });
      const data = await res.json();
      if (res.ok && data.success && data.user) {
        const current = this.getUsers();
        const next = [...current, data.user];
        cachedUsers = next;
        localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(next));
        return { success: true, user: data.user };
      }
      return { success: false, message: data.message || 'Không thể tạo tài khoản.' };
    } catch (err) {
      return { success: false, message: 'Lỗi kết nối máy chủ.' };
    }
  },

  async updateUserOnServer(user: AccountUser): Promise<{ success: boolean; user?: AccountUser; message?: string }> {
    try {
      const res = await apiFetch(`/api/users/${user.id}`, {
        method: 'PUT',
        body: JSON.stringify(user),
      });
      const data = await res.json();
      if (res.ok && data.success && data.user) {
        const current = this.getUsers();
        const next = current.map((u) => (u.id === data.user.id ? data.user : u));
        cachedUsers = next;
        localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(next));
        return { success: true, user: data.user };
      }
      return { success: false, message: data.message || 'Không thể cập nhật tài khoản.' };
    } catch (err) {
      return { success: false, message: 'Lỗi kết nối máy chủ.' };
    }
  },

  async deleteUserOnServer(userId: string): Promise<{ success: boolean; message?: string }> {
    try {
      const res = await apiFetch(`/api/users/${userId}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const current = this.getUsers();
        const next = current.filter((u) => u.id !== userId);
        cachedUsers = next;
        localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(next));
        return { success: true };
      }
      return { success: false, message: data.message || 'Không thể xóa tài khoản.' };
    } catch (err) {
      return { success: false, message: 'Lỗi kết nối máy chủ.' };
    }
  },

  // =========================================================================
  // 5. SECURE FILE UPLOADS & ATTACHMENTS (Layer 6)
  // =========================================================================
  async uploadFiles(
    files: File[],
    category: 'attachment' | 'proof' | 'document' = 'attachment',
    taskId?: string
  ): Promise<{ success: boolean; message?: string; attachments?: any[] }> {
    try {
      const formData = new FormData();
      files.forEach((f) => formData.append('files', f));
      formData.append('category', category);
      if (taskId) formData.append('taskId', taskId);

      const res = await apiFetch('/api/files/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (res.ok && data.success) {
        return { success: true, message: data.message, attachments: data.attachments };
      }
      return { success: false, message: data.message || 'Lỗi tải lên tệp tin.' };
    } catch (err: any) {
      return { success: false, message: `Lỗi kết nối tải tệp: ${err?.message || 'Không xác định'}` };
    }
  },

  getFileDownloadUrl(attachmentId: string): string {
    const token = sessionStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN) || localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN) || '';
    return `/api/files/${attachmentId}?token=${encodeURIComponent(token)}`;
  },

  // =========================================================================
  // 6. NOTIFICATIONS & ADMIN DIRECTIVES
  // =========================================================================
  async fetchNotificationsFromServer(): Promise<NotificationLog[]> {
    try {
      const res = await apiFetch('/api/notifications');
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.notifications)) {
          cachedNotifications = json.notifications;
          localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(json.notifications));
          return json.notifications;
        }
      }
    } catch (err) {
      console.warn('Notification fetch error:', err);
    }
    return this.getNotifications();
  },

  async markAllNotificationsReadOnServer(): Promise<void> {
    try {
      await apiFetch('/api/notifications/read-all', { method: 'POST' });
      cachedNotifications.forEach((n) => (n.isRead = true));
      localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(cachedNotifications));
    } catch (err) {
      // ignore
    }
  },

  async sendAdminReminder(data: {
    task_id?: string;
    task_title: string;
    recipient_id: string;
    recipient_name: string;
    content: string;
  }): Promise<{ success: boolean; message?: string }> {
    try {
      const res = await apiFetch('/api/admin-reminders', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      const result = await res.json();
      return { success: res.ok && result.success, message: result.message };
    } catch (err) {
      return { success: false, message: 'Lỗi gửi chỉ đạo nhắc việc.' };
    }
  },

  async fetchAdminRemindersFromServer(): Promise<AdminReminderMessage[]> {
    try {
      const res = await apiFetch('/api/admin-reminders');
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.adminReminders)) {
          cachedAdminReminders = json.adminReminders;
          localStorage.setItem(STORAGE_KEYS.ADMIN_REMINDERS, JSON.stringify(json.adminReminders));
          return json.adminReminders;
        }
      }
    } catch (err) {
      console.warn('Admin reminders fetch error:', err);
    }
    return this.getAdminReminders();
  },

  // =========================================================================
  // 7. AUDIT LOGS (Layer 7 - Admin Only)
  // =========================================================================
  async fetchAuditLogsFromServer(): Promise<SecurityAuditLog[]> {
    try {
      const res = await apiFetch('/api/audit-logs');
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.auditLogs)) {
          cachedAuditLogs = json.auditLogs;
          localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(json.auditLogs));
          return json.auditLogs;
        }
      }
    } catch (err) {
      console.warn('Audit logs fetch error:', err);
    }
    return this.getAuditLogs();
  },

  // =========================================================================
  // 8. LOCAL CACHE HELPERS
  // =========================================================================
  getUsers(): AccountUser[] {
    if (cachedUsers.length > 0) return cachedUsers;
    try {
      const data = localStorage.getItem(STORAGE_KEYS.USERS);
      if (data) {
        const parsed: AccountUser[] = JSON.parse(data);
        if (Array.isArray(parsed) && parsed.length > 0) {
          cachedUsers = parsed;
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Could not read users from local storage:', e);
    }
    cachedUsers = INITIAL_USERS;
    return INITIAL_USERS;
  },

  saveUsers(users: AccountUser[]): void {
    cachedUsers = users;
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
  },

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
    this.saveTasksLocal(tasks);
  },

  saveTasksLocal(tasks: Task[]): void {
    cachedTasks = tasks;
    localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(tasks));
    this.touchLastSync();
  },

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
    return DEFAULT_DUTY_OPTIONS;
  },

  saveDutyOptions(options: string[]): void {
    cachedDutyOptions = options;
    localStorage.setItem(STORAGE_KEYS.DUTY_OPTIONS, JSON.stringify(options));
  },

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
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(notifs));
  },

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
    localStorage.setItem(STORAGE_KEYS.ADMIN_REMINDERS, JSON.stringify(reminders));
  },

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
    return [];
  },

  saveAuditLogs(logs: SecurityAuditLog[]): void {
    cachedAuditLogs = logs;
    localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(logs));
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
      ipAddress: '127.0.0.1 (PostgreSQL Secured Engine)',
    };
    this.saveAuditLogs([newLog, ...current]);
  },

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
    localStorage.setItem(STORAGE_KEYS.STORAGE_CONFIG, JSON.stringify(config));
  },

  touchLastSync(): void {
    const config = this.getStorageConfig();
    config.lastSyncedAt = new Date().toISOString();
    this.saveStorageConfig(config);
  },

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
      sessionStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
      sessionStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
      localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
    }
  },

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

  exportFullBackup(): string {
    const backup = {
      version: 'v10.0-postgres-relational-architecture',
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
      const res = await apiFetch('/api/system/restore', {
        method: 'POST',
        body: JSON.stringify({ jsonContent }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        await this.fetchTasksFromServer();
        await this.fetchUsersFromServer();
        return { success: true, message: 'Khôi phục CSDL quan hệ máy chủ thành công!' };
      }
    } catch (err) {
      console.warn('Server restore error:', err);
    }

    return { success: false, message: 'Không thể kết nối máy chủ để khôi phục CSDL.' };
  },
};
