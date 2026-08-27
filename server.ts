import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { serverDb } from './src/server/database';

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  // =========================================================================
  // CENTRALIZED SERVER-SIDE REST APIS
  // =========================================================================

  // 1. Health Check
  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'Gov TaskFlow Central Database Engine',
      storageDriver: 'CENTRAL_SERVER_DATABASE',
      usersCount: serverDb.getUsers().length,
      tasksCount: serverDb.getTasks().length,
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    });
  });

  // 2. Centralized Authentication Login API
  app.post('/api/auth/login', (req, res) => {
    const { username, email, password, identifier } = req.body;
    const loginInput = (identifier || username || email || '').trim();
    const loginPassword = (password || '').trim();

    if (!loginInput) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập tên đăng nhập hoặc email.' });
    }

    const matchedUser = serverDb.getUserByUsernameOrEmail(loginInput);

    if (!matchedUser) {
      return res.status(401).json({
        success: false,
        message: 'Tài khoản cán bộ không tồn tại trên hệ thống máy chủ.',
      });
    }

    const expectedPass =
      matchedUser.password || (matchedUser.role === 'ADMIN' ? 'Admin@123' : 'Member@123');

    // Case-insensitive pass check or standard check
    if (loginPassword !== expectedPass && loginPassword.toLowerCase() !== expectedPass.toLowerCase()) {
      return res.status(401).json({
        success: false,
        message: 'Mật khẩu xác thực không chính xác.',
      });
    }

    // Generate a simple auth token
    const token = `gov_token_${matchedUser.id}_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

    // Add audit log
    serverDb.addAuditLog({
      id: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userId: matchedUser.id,
      userName: matchedUser.name,
      action: 'LOGIN_SUCCESS',
      details: `Cán bộ ${matchedUser.name} (${matchedUser.roleTitle}) đăng nhập máy chủ thành công.`,
      ipAddress: req.ip || '127.0.0.1',
    });

    return res.json({
      success: true,
      message: 'Đăng nhập thành công',
      token,
      user: matchedUser,
    });
  });

  // 3. Central System Synchronization API (Full snapshot for all devices/browsers)
  app.get('/api/system/sync', (req, res) => {
    const data = serverDb.getData();
    res.json({
      success: true,
      data,
    });
  });

  // 4. Batch Save / Sync All from Client to Central Server
  app.post('/api/system/sync-all', (req, res) => {
    try {
      const updated = serverDb.syncAll(req.body);
      res.json({
        success: true,
        message: 'Đồng bộ toàn bộ dữ liệu lên máy chủ thành công',
        data: updated,
      });
    } catch (e: any) {
      res.status(500).json({ success: false, message: e?.message || 'Lỗi đồng bộ máy chủ' });
    }
  });

  // 5. Users APIs
  app.get('/api/users', (req, res) => {
    res.json({ success: true, users: serverDb.getUsers() });
  });

  app.post('/api/users', (req, res) => {
    const user = req.body;
    if (!user || !user.name || !user.username) {
      return res.status(400).json({ success: false, message: 'Thiếu thông tin người dùng bắt buộc' });
    }
    const saved = serverDb.saveUser(user);
    res.json({ success: true, message: 'Đã lưu tài khoản vào CSDL máy chủ', user: saved });
  });

  app.put('/api/users/:id', (req, res) => {
    const user = { ...req.body, id: req.params.id };
    const saved = serverDb.saveUser(user);
    res.json({ success: true, message: 'Đã cập nhật tài khoản trên CSDL máy chủ', user: saved });
  });

  app.delete('/api/users/:id', (req, res) => {
    const deleted = serverDb.deleteUser(req.params.id);
    res.json({ success: deleted, message: deleted ? 'Đã xóa tài khoản' : 'Không tìm thấy tài khoản' });
  });

  // Profile API for current user
  app.get('/api/user/profile', (req, res) => {
    const userId = req.headers['x-user-id'] as string;
    if (!userId) {
      return res.status(400).json({ success: false, message: 'Thiếu x-user-id' });
    }
    const user = serverDb.getUserById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy thông tin cán bộ' });
    }
    res.json({ success: true, user });
  });

  app.put('/api/user/profile', (req, res) => {
    const userId = (req.headers['x-user-id'] as string) || req.body.id;
    if (!userId) {
      return res.status(400).json({ success: false, message: 'Thiếu ID người dùng' });
    }
    const existing = serverDb.getUserById(userId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy thông tin cán bộ' });
    }
    const updated = serverDb.saveUser({ ...existing, ...req.body, id: userId });
    res.json({ success: true, message: 'Cập nhật thông tin cán bộ thành công', user: updated });
  });

  // 6. Tasks APIs
  app.get('/api/tasks', (req, res) => {
    res.json({ success: true, tasks: serverDb.getTasks() });
  });

  app.post('/api/tasks', (req, res) => {
    const task = req.body;
    if (!task || !task.id || !task.title) {
      return res.status(400).json({ success: false, message: 'Thiếu thông tin công việc' });
    }
    const saved = serverDb.saveTask(task);
    res.json({ success: true, message: 'Đã lưu công việc vào máy chủ', task: saved });
  });

  app.put('/api/tasks/:id', (req, res) => {
    const task = { ...req.body, id: req.params.id };
    const saved = serverDb.saveTask(task);
    res.json({ success: true, message: 'Đã cập nhật công việc trên máy chủ', task: saved });
  });

  app.delete('/api/tasks/:id', (req, res) => {
    const deleted = serverDb.deleteTask(req.params.id);
    res.json({ success: deleted, message: deleted ? 'Đã xóa công việc' : 'Không tìm thấy' });
  });

  app.post('/api/tasks/bulk', (req, res) => {
    const tasks = req.body;
    if (Array.isArray(tasks)) {
      serverDb.saveAllTasks(tasks);
      return res.json({ success: true, message: 'Đã lưu tất cả công việc lên CSDL máy chủ', count: tasks.length });
    }
    res.status(400).json({ success: false, message: 'Dữ liệu không hợp lệ' });
  });

  // 7. Duty Options APIs
  app.get('/api/duty-options', (req, res) => {
    res.json({ success: true, dutyOptions: serverDb.getDutyOptions() });
  });

  app.post('/api/duty-options', (req, res) => {
    const { dutyOptions } = req.body;
    if (Array.isArray(dutyOptions)) {
      serverDb.saveDutyOptions(dutyOptions);
      return res.json({ success: true, dutyOptions: serverDb.getDutyOptions() });
    }
    res.status(400).json({ success: false, message: 'Danh sách mảng công việc không hợp lệ' });
  });

  // 8. Notifications APIs
  app.get('/api/notifications', (req, res) => {
    res.json({ success: true, notifications: serverDb.getNotifications() });
  });

  app.post('/api/notifications', (req, res) => {
    const { notifications } = req.body;
    if (Array.isArray(notifications)) {
      serverDb.saveNotifications(notifications);
      return res.json({ success: true, notifications: serverDb.getNotifications() });
    }
    res.status(400).json({ success: false, message: 'Dữ liệu thông báo không hợp lệ' });
  });

  // 9. Admin Reminders APIs
  app.get('/api/admin-reminders', (req, res) => {
    res.json({ success: true, adminReminders: serverDb.getAdminReminders() });
  });

  app.post('/api/admin-reminders', (req, res) => {
    const { adminReminders } = req.body;
    if (Array.isArray(adminReminders)) {
      serverDb.saveAdminReminders(adminReminders);
      return res.json({ success: true, adminReminders: serverDb.getAdminReminders() });
    }
    res.status(400).json({ success: false, message: 'Dữ liệu chỉ đạo nhắc việc không hợp lệ' });
  });

  // 10. Audit Logs APIs
  app.get('/api/audit-logs', (req, res) => {
    res.json({ success: true, auditLogs: serverDb.getAuditLogs() });
  });

  app.post('/api/audit-logs', (req, res) => {
    const log = req.body;
    if (log && log.action) {
      serverDb.addAuditLog(log);
      return res.json({ success: true, auditLogs: serverDb.getAuditLogs() });
    }
    res.status(400).json({ success: false, message: 'Dữ liệu nhật ký không hợp lệ' });
  });

  // 11. Central Backup & Restore APIs
  app.get('/api/system/backup', (req, res) => {
    const backupJson = serverDb.exportBackup();
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="gov_backup_${Date.now()}.json"`);
    res.send(backupJson);
  });

  app.post('/api/system/restore', (req, res) => {
    const { jsonContent } = req.body;
    if (!jsonContent) {
      return res.status(400).json({ success: false, message: 'Thiếu nội dung JSON sao lưu' });
    }
    const result = serverDb.restoreBackup(jsonContent);
    res.json(result);
  });

  // Vite middleware for development vs static for production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Centralized Server] TaskFlow Server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
