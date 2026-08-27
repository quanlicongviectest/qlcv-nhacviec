import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  AccountUser,
  Task,
  NotificationLog,
  AdminReminderMessage,
  SecurityAuditLog,
  SystemStorageConfig,
} from '../types';
import { INITIAL_USERS, DEFAULT_DUTY_OPTIONS, getInitialTasks } from '../mockData';

export interface CentralizedDatabase {
  users: AccountUser[];
  tasks: Task[];
  dutyOptions: string[];
  notifications: NotificationLog[];
  adminReminders: AdminReminderMessage[];
  auditLogs: SecurityAuditLog[];
  storageConfig: SystemStorageConfig;
  lastUpdated: string;
}

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'gov_central_database.json');

const DEFAULT_STORAGE_CONFIG: SystemStorageConfig = {
  storagePath: '/var/data/gov_central_database/db_v1',
  autoSync: true,
  lastSyncedAt: new Date().toISOString(),
  storageDriver: 'LOCAL_PERSISTENT',
  customEndpointUri: 'https://hethong.donvi.gov.vn/api/storage/v1',
};

class DatabaseManager {
  private db: CentralizedDatabase | null = null;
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
          // Check if we need to migrate or ensure the 8 official personnel exist
          const hasNewPersonnel = parsed.users.some(
            (u: AccountUser) => u.name === 'Trần Văn Khoa' || u.name === 'Khoàng Văn Thoả' || u.name === 'Hạng A Súa'
          );

          if (!hasNewPersonnel) {
            parsed.users = INITIAL_USERS;
          }

          this.db = {
            users: parsed.users || INITIAL_USERS,
            tasks: Array.isArray(parsed.tasks) ? parsed.tasks : getInitialTasks(),
            dutyOptions: Array.isArray(parsed.dutyOptions) ? parsed.dutyOptions : DEFAULT_DUTY_OPTIONS,
            notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
            adminReminders: Array.isArray(parsed.adminReminders) ? parsed.adminReminders : [],
            auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
            storageConfig: parsed.storageConfig || DEFAULT_STORAGE_CONFIG,
            lastUpdated: parsed.lastUpdated || new Date().toISOString(),
          };
          return;
        }
      }
    } catch (err) {
      console.error('Error initializing server database:', err);
    }

    // Default seed
    this.db = {
      users: INITIAL_USERS,
      tasks: getInitialTasks(),
      dutyOptions: DEFAULT_DUTY_OPTIONS,
      notifications: [],
      adminReminders: [],
      auditLogs: [
        {
          id: `audit-init-${Date.now()}`,
          timestamp: new Date().toISOString(),
          userId: 'system',
          userName: 'Hệ thống Máy chủ Trung tâm',
          action: 'STORAGE_SYNC',
          details: 'Khởi tạo Cơ sở Dữ liệu Tập trung Máy chủ (Server Central Database) thành công.',
          ipAddress: '127.0.0.1 (Máy chủ)',
        },
      ],
      storageConfig: DEFAULT_STORAGE_CONFIG,
      lastUpdated: new Date().toISOString(),
    };

    this.saveToFile();
  }

  private saveToFile() {
    if (!this.db) return;
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      this.db.lastUpdated = new Date().toISOString();
      const content = JSON.stringify(this.db, null, 2);
      fs.writeFileSync(DB_FILE, content, 'utf-8');
    } catch (err) {
      console.error('Failed to write to database file:', err);
    }
  }

  public getData(): CentralizedDatabase {
    if (!this.db) {
      this.init();
    }
    return this.db!;
  }

  public syncAll(partial: Partial<CentralizedDatabase>): CentralizedDatabase {
    const current = this.getData();

    if (Array.isArray(partial.users)) {
      current.users = partial.users;
    }
    if (Array.isArray(partial.tasks)) {
      current.tasks = partial.tasks;
    }
    if (Array.isArray(partial.dutyOptions)) {
      current.dutyOptions = partial.dutyOptions;
    }
    if (Array.isArray(partial.notifications)) {
      current.notifications = partial.notifications.slice(0, 200);
    }
    if (Array.isArray(partial.adminReminders)) {
      current.adminReminders = partial.adminReminders;
    }
    if (Array.isArray(partial.auditLogs)) {
      current.auditLogs = partial.auditLogs.slice(0, 200);
    }
    if (partial.storageConfig) {
      current.storageConfig = {
        ...current.storageConfig,
        ...partial.storageConfig,
        lastSyncedAt: new Date().toISOString(),
      };
    }

    this.saveToFile();
    return current;
  }

  // Users CRUD
  public getUsers(): AccountUser[] {
    return this.getData().users;
  }

  public getUserById(id: string): AccountUser | undefined {
    return this.getData().users.find((u) => u.id === id);
  }

  public getUserByUsernameOrEmail(identifier: string): AccountUser | undefined {
    const q = identifier.toLowerCase().trim();
    return this.getData().users.find(
      (u) =>
        (u.username && u.username.toLowerCase().trim() === q) ||
        (u.email && u.email.toLowerCase().trim() === q) ||
        (u.name && u.name.toLowerCase().trim() === q) ||
        (u.id === 'admin-1' && (q === 'admin' || q === 'admin.bao')) ||
        (u.id === 'member-1' && (q === 'member' || q === 'khoa.tv' || q === 'trankhoa'))
    );
  }

  public saveUser(user: AccountUser): AccountUser {
    const db = this.getData();
    const index = db.users.findIndex((u) => u.id === user.id);
    if (index >= 0) {
      db.users[index] = { ...db.users[index], ...user };
    } else {
      db.users.push(user);
    }
    this.saveToFile();
    return index >= 0 ? db.users[index] : user;
  }

  public deleteUser(userId: string): boolean {
    const db = this.getData();
    const initialLen = db.users.length;
    db.users = db.users.filter((u) => u.id !== userId);
    const deleted = db.users.length < initialLen;
    if (deleted) {
      this.saveToFile();
    }
    return deleted;
  }

  // Tasks CRUD
  public getTasks(): Task[] {
    return this.getData().tasks;
  }

  public saveTask(task: Task): Task {
    const db = this.getData();
    const index = db.tasks.findIndex((t) => t.id === task.id);
    if (index >= 0) {
      db.tasks[index] = { ...db.tasks[index], ...task };
    } else {
      db.tasks.unshift(task);
    }
    this.saveToFile();
    return task;
  }

  public saveAllTasks(tasks: Task[]): Task[] {
    const db = this.getData();
    db.tasks = tasks;
    this.saveToFile();
    return db.tasks;
  }

  public deleteTask(taskId: string): boolean {
    const db = this.getData();
    const initialLen = db.tasks.length;
    db.tasks = db.tasks.filter((t) => t.id !== taskId);
    const deleted = db.tasks.length < initialLen;
    if (deleted) {
      this.saveToFile();
    }
    return deleted;
  }

  // Duty Options
  public getDutyOptions(): string[] {
    return this.getData().dutyOptions;
  }

  public saveDutyOptions(options: string[]): string[] {
    const db = this.getData();
    db.dutyOptions = options;
    this.saveToFile();
    return db.dutyOptions;
  }

  // Notifications
  public getNotifications(): NotificationLog[] {
    return this.getData().notifications;
  }

  public saveNotifications(notifs: NotificationLog[]): NotificationLog[] {
    const db = this.getData();
    db.notifications = notifs.slice(0, 200);
    this.saveToFile();
    return db.notifications;
  }

  // Admin Reminders
  public getAdminReminders(): AdminReminderMessage[] {
    return this.getData().adminReminders;
  }

  public saveAdminReminders(reminders: AdminReminderMessage[]): AdminReminderMessage[] {
    const db = this.getData();
    db.adminReminders = reminders;
    this.saveToFile();
    return db.adminReminders;
  }

  // Audit Logs
  public getAuditLogs(): SecurityAuditLog[] {
    return this.getData().auditLogs;
  }

  public addAuditLog(log: SecurityAuditLog) {
    const db = this.getData();
    db.auditLogs.unshift(log);
    if (db.auditLogs.length > 200) {
      db.auditLogs = db.auditLogs.slice(0, 200);
    }
    this.saveToFile();
  }

  // Backup & Restore
  public exportBackup(): string {
    return JSON.stringify(this.getData(), null, 2);
  }

  public restoreBackup(jsonContent: string): { success: boolean; message: string } {
    try {
      const parsed = JSON.parse(jsonContent);
      if (!parsed || typeof parsed !== 'object') {
        return { success: false, message: 'Tệp sao lưu không đúng định dạng JSON.' };
      }
      this.syncAll(parsed);
      return { success: true, message: 'Khôi phục CSDL máy chủ thành công!' };
    } catch (e: any) {
      return { success: false, message: `Lỗi đọc tệp: ${e?.message || 'Không xác định'}` };
    }
  }
}

export const serverDb = new DatabaseManager();
