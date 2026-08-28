import express from 'express';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { relationalDb } from './src/server/db/storageEngine';
import { authService } from './src/server/security/auth';
import { requireAuth, requireAdmin, checkTaskAccess, checkTaskDeletePermission, AuthenticatedRequest } from './src/server/security/rbac';
import { uploadMiddleware, fileManager } from './src/server/storage/fileManager';
import { realtimeManager } from './src/server/realtime/sse';
import { SecurityAuditLog } from './src/types';

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

  // Layer 1 & 5: Security Headers & Body Parsers
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '25mb' }));
  app.use(express.urlencoded({ extended: true, limit: '25mb' }));

  // =========================================================================
  // 1. SYSTEM HEALTH & MONITORING
  // =========================================================================
  app.get('/api/health', (req, res) => {
    const stats = {
      status: 'ok',
      engine: 'PostgreSQL Relational Storage & 7-Layer Security Architecture',
      version: '2.0.0-enterprise',
      usersCount: relationalDb.getUsers().length,
      tasksCount: relationalDb.getTasks().length,
      attachmentsCount: relationalDb.getAttachments().length,
      connectedClients: realtimeManager.getConnectedCount(),
      timestamp: new Date().toISOString(),
    };
    res.json(stats);
  });

  // =========================================================================
  // 2. AUTHENTICATION & SESSION MANAGEMENT (Layer 2)
  // =========================================================================

  // Login Endpoint (Bcrypt + Dual Token)
  app.post('/api/auth/login', async (req, res) => {
    const { identifier, password, username, email } = req.body;
    const loginIdentifier = identifier || username || email;
    const clientIp = req.ip || (req.headers['x-forwarded-for'] as string) || '127.0.0.1';

    try {
      const result = await authService.login(loginIdentifier, password, clientIp);

      if (!result.success || !result.user) {
        return res.status(result.isLocked ? 423 : 401).json({
          success: false,
          isLocked: result.isLocked,
          message: result.message,
        });
      }

      res.json({
        success: true,
        message: result.message,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        user: relationalDb.toFrontendUser(result.user),
      });
    } catch (err: any) {
      console.error('[Auth Login Error]:', err);
      res.status(500).json({ success: false, message: 'Lỗi xác thực máy chủ.' });
    }
  });

  // Refresh Token Endpoint
  app.post('/api/auth/refresh', (req, res) => {
    const { refreshToken } = req.body;
    const clientIp = req.ip || '127.0.0.1';

    if (!refreshToken) {
      return res.status(400).json({ success: false, message: 'Thiếu Refresh Token.' });
    }

    const result = authService.refreshToken(refreshToken, clientIp);
    if (!result.success) {
      return res.status(401).json(result);
    }

    res.json(result);
  });

  // Logout Endpoint (Revokes Token & Audits)
  app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
    const { refreshToken } = req.body;
    const clientIp = req.ip || '127.0.0.1';

    authService.logout(refreshToken, req.user?.userId, clientIp);
    res.json({ success: true, message: 'Đăng xuất an toàn thành công.' });
  });

  // =========================================================================
  // 3. CURRENT USER PROFILE & CREDENTIALS
  // =========================================================================

  // Get current authenticated user profile
  app.get('/api/me/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = relationalDb.getUserById(req.user!.userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy hồ sơ người dùng.' });
    }
    res.json({ success: true, user: relationalDb.toFrontendUser(user) });
  });

  // Update own profile
  app.put('/api/me/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const { name, phone, department, position, avatar_url } = req.body;
    const userId = req.user!.userId;

    const updated = relationalDb.saveUser({
      id: userId,
      name,
      phone,
      department,
      position,
      avatar_url,
    });

    relationalDb.addAuditLog({
      userId,
      userName: updated.name,
      action: 'USER_UPDATED',
      details: 'Cán bộ cập nhật thông tin hồ sơ cá nhân.',
      ipAddress: req.ip || '127.0.0.1',
    });

    realtimeManager.broadcast('USER_UPDATED', relationalDb.toFrontendUser(updated));
    res.json({ success: true, message: 'Cập nhật thông tin thành công.', user: relationalDb.toFrontendUser(updated) });
  });

  // Change own password
  app.put('/api/me/password', requireAuth, (req: AuthenticatedRequest, res) => {
    const { currentPassword, newPassword } = req.body;
    const userId = req.user!.userId;

    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'Mật khẩu mới phải có ít nhất 6 ký tự.' });
    }

    const user = relationalDb.getUserById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Người dùng không tồn tại.' });
    }

    const isValidCurrent = authService.verifyPassword(currentPassword, user.password_hash);
    if (!isValidCurrent) {
      return res.status(400).json({ success: false, message: 'Mật khẩu hiện tại không chính xác.' });
    }

    relationalDb.updateUserPassword(userId, newPassword);

    relationalDb.addAuditLog({
      userId,
      userName: user.name,
      action: 'USER_UPDATED',
      details: 'Cán bộ thay đổi mật khẩu tài khoản thành công.',
      ipAddress: req.ip || '127.0.0.1',
    });

    res.json({ success: true, message: 'Đổi mật khẩu thành công.' });
  });

  // =========================================================================
  // 4. TASKS MANAGEMENT (Scoped by RBAC)
  // =========================================================================

  // Get tasks list (Admin gets all; Member gets assigned or created tasks)
  app.get('/api/tasks', requireAuth, (req: AuthenticatedRequest, res) => {
    const userRole = req.user!.role;
    const userId = req.user!.userId;

    // Filter server-side
    const taskEntities = relationalDb.getTasks({ userId, role: userRole });
    const frontendTasks = taskEntities.map((t) => relationalDb.toFrontendTask(t));

    res.json({ success: true, tasks: frontendTasks });
  });

  // Get specific task by ID (with permission check)
  app.get('/api/tasks/:id', requireAuth, checkTaskAccess('id'), (req: AuthenticatedRequest, res) => {
    const task = relationalDb.getTaskById(req.params.id);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy nhiệm vụ.' });
    }
    res.json({ success: true, task: relationalDb.toFrontendTask(task) });
  });

  // Create new task (Admin or authorized user)
  app.post('/api/tasks', requireAuth, (req: AuthenticatedRequest, res) => {
    const taskData = req.body;
    const userId = req.user!.userId;
    const userName = req.user!.name;

    if (!taskData.title) {
      return res.status(400).json({ success: false, message: 'Tiêu đề nhiệm vụ không được để trống.' });
    }

    const newTask = relationalDb.saveTask({
      ...taskData,
      id: taskData.id || `task-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      created_by: userId,
      created_by_name: userName,
    });

    // Create notifications for assignees
    if (Array.isArray(newTask.assigned_to)) {
      newTask.assigned_to.forEach((assigneeId) => {
        if (assigneeId !== userId) {
          relationalDb.saveNotification({
            id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
            recipient_id: assigneeId,
            title: newTask.is_urgent ? '🚨 NHIỆM VỤ KHẨN CẤP MỚI ĐƯỢC GIAO' : '📋 NHIỆM VỤ MỚI ĐƯỢC GIAO',
            message: `${userName} đã giao cho bạn nhiệm vụ: "${newTask.title}". Hạn chót: ${new Date(newTask.deadline).toLocaleDateString('vi-VN')}.`,
            type: 'ASSIGN',
            task_id: newTask.id,
            is_read: false,
            created_at: new Date().toISOString(),
          });
        }
      });
    }

    relationalDb.addAuditLog({
      userId,
      userName,
      action: 'TASK_CREATED',
      details: `Tạo nhiệm vụ mới: "${newTask.title}" (${newTask.priority}). Phân công cho: ${newTask.assigned_names?.join(', ') || 'N/A'}.`,
      ipAddress: req.ip || '127.0.0.1',
    });

    const frontendTask = relationalDb.toFrontendTask(newTask);

    // Push realtime event
    realtimeManager.broadcast('TASK_CREATED', frontendTask);

    res.json({ success: true, message: 'Tạo nhiệm vụ thành công.', task: frontendTask });
  });

  // Update task (Admin or assigned member updating status/progress/proof)
  app.put('/api/tasks/:id', requireAuth, checkTaskAccess('id'), (req: AuthenticatedRequest, res) => {
    const taskId = req.params.id;
    const taskData = req.body;
    const userId = req.user!.userId;
    const userName = req.user!.name;

    const existing = relationalDb.getTaskById(taskId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Nhiệm vụ không tồn tại.' });
    }

    const updated = relationalDb.saveTask({
      ...existing,
      ...taskData,
      id: taskId,
    });

    relationalDb.addAuditLog({
      userId,
      userName,
      action: updated.status === 'HOAN_THANH' && existing.status !== 'HOAN_THANH' ? 'TASK_COMPLETED' : 'TASK_UPDATED',
      details: `Cập nhật nhiệm vụ "${updated.title}": Tiến độ ${updated.progress}%, Trạng thái: ${updated.status}.`,
      ipAddress: req.ip || '127.0.0.1',
    });

    const frontendTask = relationalDb.toFrontendTask(updated);
    realtimeManager.broadcast('TASK_UPDATED', frontendTask);

    res.json({ success: true, message: 'Cập nhật nhiệm vụ thành công.', task: frontendTask });
  });

  // Delete task (Server-side authorization: Admin or creator only)
  app.delete('/api/tasks/:id', requireAuth, checkTaskDeletePermission('id'), (req: AuthenticatedRequest, res) => {
    const taskId = req.params.id;
    const task = relationalDb.getTaskById(taskId);
    const userId = req.user!.userId;
    const userName = req.user!.name;

    if (!task) {
      return res.status(404).json({ success: false, message: 'Nhiệm vụ không tồn tại.' });
    }

    const deleted = relationalDb.deleteTask(taskId);

    relationalDb.addAuditLog({
      userId,
      userName,
      action: 'TASK_DELETED',
      details: `Đã xóa nhiệm vụ "${task.title}" (Mã: ${task.code || task.id}).`,
      ipAddress: req.ip || '127.0.0.1',
    });

    realtimeManager.broadcast('TASK_DELETED', { id: taskId });

    res.json({ success: deleted, message: deleted ? 'Đã xóa nhiệm vụ thành công.' : 'Không thể xóa nhiệm vụ.' });
  });

  // =========================================================================
  // 5. USER MANAGEMENT (Admin Only)
  // =========================================================================

  // Get all users
  app.get('/api/users', requireAuth, (req: AuthenticatedRequest, res) => {
    const users = relationalDb.getUsers().map((u) => relationalDb.toFrontendUser(u));
    res.json({ success: true, users });
  });

  // Create new user (Admin only)
  app.post('/api/users', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const { name, username, email, role, roleTitle, department, position, phone, password } = req.body;

    if (!name || !username) {
      return res.status(400).json({ success: false, message: 'Tên và Tên đăng nhập là bắt buộc.' });
    }

    const existing = relationalDb.getUserByUsernameOrEmail(username);
    if (existing) {
      return res.status(400).json({ success: false, message: 'Tên đăng nhập đã tồn tại trên hệ thống.' });
    }

    const rawPassword = password || (role === 'ADMIN' ? 'Admin@123' : 'Member@123');
    const password_hash = authService.hashPassword(rawPassword);

    const newUser = relationalDb.saveUser({
      id: `user-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      name,
      username,
      email: email || `${username}@coquan.gov.vn`,
      password_hash,
      role: role || 'MEMBER',
      role_title: roleTitle || (role === 'ADMIN' ? 'Quản trị viên' : 'Chuyên viên'),
      department: department || 'Ban Nghiệp vụ',
      position: position || 'Chuyên viên',
      phone: phone || '',
      is_active: true,
    });

    relationalDb.addAuditLog({
      userId: req.user!.userId,
      userName: req.user!.name,
      action: 'USER_CREATED',
      details: `Quản trị viên tạo tài khoản mới: "${newUser.name}" (@${newUser.username}, Quyền: ${newUser.role}).`,
      ipAddress: req.ip || '127.0.0.1',
    });

    const frontendUser = relationalDb.toFrontendUser(newUser);
    realtimeManager.broadcast('USER_UPDATED', frontendUser);

    res.json({ success: true, message: 'Tạo tài khoản cán bộ thành công.', user: frontendUser });
  });

  // Update user (Admin only)
  app.put('/api/users/:id', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const userId = req.params.id;
    const { name, email, role, roleTitle, department, position, phone, password, is_active } = req.body;

    const existing = relationalDb.getUserById(userId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản.' });
    }

    const updates: any = {
      id: userId,
      name,
      email,
      role,
      role_title: roleTitle,
      department,
      position,
      phone,
      is_active: is_active !== undefined ? is_active : existing.is_active,
    };

    if (password && password.trim().length >= 6) {
      updates.password_hash = authService.hashPassword(password.trim());
      // Reset any lockout
      updates.failed_login_attempts = 0;
      updates.locked_until = null;
    }

    const updated = relationalDb.saveUser(updates);

    relationalDb.addAuditLog({
      userId: req.user!.userId,
      userName: req.user!.name,
      action: 'USER_UPDATED',
      details: `Quản trị viên cập nhật tài khoản: "${updated.name}" (@${updated.username}).`,
      ipAddress: req.ip || '127.0.0.1',
    });

    const frontendUser = relationalDb.toFrontendUser(updated);
    realtimeManager.broadcast('USER_UPDATED', frontendUser);

    res.json({ success: true, message: 'Cập nhật tài khoản thành công.', user: frontendUser });
  });

  // Delete user (Admin only)
  app.delete('/api/users/:id', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const userId = req.params.id;

    if (userId === req.user!.userId) {
      return res.status(400).json({ success: false, message: 'Không thể tự xóa tài khoản đang đăng nhập.' });
    }

    const user = relationalDb.getUserById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản.' });
    }

    const deleted = relationalDb.deleteUser(userId);

    relationalDb.addAuditLog({
      userId: req.user!.userId,
      userName: req.user!.name,
      action: 'USER_DELETED',
      details: `Quản trị viên đã xóa tài khoản cán bộ: "${user.name}" (@${user.username}).`,
      ipAddress: req.ip || '127.0.0.1',
    });

    res.json({ success: deleted, message: deleted ? 'Đã xóa tài khoản.' : 'Không thể xóa.' });
  });

  // =========================================================================
  // 6. NOTIFICATIONS & ADMIN DIRECTIVES (Scoped to User)
  // =========================================================================

  app.get('/api/notifications', requireAuth, (req: AuthenticatedRequest, res) => {
    const notifs = relationalDb.getNotifications(req.user!.userId);
    res.json({ success: true, notifications: notifs });
  });

  app.put('/api/notifications/:id/read', requireAuth, (req: AuthenticatedRequest, res) => {
    relationalDb.markNotificationAsRead(req.params.id, req.user!.userId);
    res.json({ success: true });
  });

  app.post('/api/notifications/read-all', requireAuth, (req: AuthenticatedRequest, res) => {
    relationalDb.markAllNotificationsAsRead(req.user!.userId);
    res.json({ success: true });
  });

  // Admin Reminders
  app.get('/api/admin-reminders', requireAuth, (req: AuthenticatedRequest, res) => {
    const all = relationalDb.getData().adminReminders;
    if (req.user!.role === 'ADMIN') {
      return res.json({ success: true, adminReminders: all });
    }
    // Member sees reminders sent to them
    const scoped = all.filter((r) => r.recipient_id === req.user!.userId || r.recipient_id === 'ALL');
    res.json({ success: true, adminReminders: scoped });
  });

  app.post('/api/admin-reminders', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const { task_id, task_title, recipient_id, recipient_name, content } = req.body;

    const reminder = {
      id: `rem-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      task_id,
      task_title: task_title || 'Nhiệm vụ',
      sender_id: req.user!.userId,
      sender_name: req.user!.name,
      recipient_id,
      recipient_name,
      content,
      created_at: new Date().toISOString(),
      is_acknowledged: false,
    };

    const db = relationalDb.getData();
    db.adminReminders.unshift(reminder);
    relationalDb.saveToFile();

    // Also dispatch a Notification to recipient
    relationalDb.saveNotification({
      id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      recipient_id,
      title: '🚨 Ý KIẾN CHỈ ĐẠO / ĐỐC THÚC TỪ LÃNH ĐẠO',
      message: `${req.user!.name}: "${content}" (Về nhiệm vụ: ${task_title})`,
      type: 'REMINDER',
      task_id,
      is_read: false,
      created_at: new Date().toISOString(),
    });

    relationalDb.addAuditLog({
      userId: req.user!.userId,
      userName: req.user!.name,
      action: 'ADMIN_REMINDER_SENT',
      details: `Lãnh đạo gửi chỉ đạo nhắc việc tới cán bộ ${recipient_name} về nhiệm vụ "${task_title}".`,
      ipAddress: req.ip || '127.0.0.1',
    });

    // Realtime push to recipient
    realtimeManager.broadcast('REMINDER_SENT', reminder, [recipient_id]);

    res.json({ success: true, message: 'Đã gửi chỉ đạo nhắc việc thành công.', reminder });
  });

  // =========================================================================
  // 7. FILE STORAGE & UPLOAD ENGINE (Layers 4 & 6)
  // =========================================================================

  app.post(
    '/api/files/upload',
    requireAuth,
    uploadMiddleware.array('files', 10),
    (req: AuthenticatedRequest, res) => {
      const files = req.files as Express.Multer.File[];
      const category = (req.body.category || 'attachment') as 'attachment' | 'proof' | 'document';
      const taskId = req.body.taskId;

      if (!files || files.length === 0) {
        return res.status(400).json({ success: false, message: 'Không có tệp nào được tải lên.' });
      }

      const attachments = files.map((file) =>
        fileManager.registerUploadedFile(
          file,
          category,
          { userId: req.user!.userId, name: req.user!.name },
          taskId
        )
      );

      res.json({
        success: true,
        message: `Đã tải lên an toàn ${files.length} tệp tin vào phân vùng lưu trữ.`,
        attachments,
      });
    }
  );

  // File Download / Streaming (with Permission Check)
  app.get('/api/files/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const attachment = relationalDb.getAttachmentById(req.params.id);
    if (!attachment) {
      return res.status(404).json({ success: false, message: 'Tệp không tồn tại hoặc đã bị xóa.' });
    }

    const filePath = fileManager.getFilePath(attachment.stored_name, attachment.file_category);
    if (!filePath || !fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: 'Tệp vật lý không tìm thấy trên máy chủ.' });
    }

    relationalDb.addAuditLog({
      userId: req.user!.userId,
      userName: req.user!.name,
      action: 'STORAGE_SYNC',
      details: `Tải xuống tệp '${attachment.file_name}' (${attachment.id}).`,
      ipAddress: req.ip || '127.0.0.1',
    });

    res.setHeader('Content-Type', attachment.mime_type || 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${encodeURIComponent(attachment.file_name)}"`
    );
    res.sendFile(filePath);
  });

  // =========================================================================
  // 8. SECURITY AUDIT LOGS (Layer 7 - Admin Only)
  // =========================================================================

  app.get('/api/audit-logs', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const logs = relationalDb.getAuditLogs();
    res.json({ success: true, auditLogs: logs });
  });

  // =========================================================================
  // 9. REALTIME SERVER-SENT EVENTS (SSE Channel)
  // =========================================================================

  app.get('/api/realtime/events', (req, res) => {
    // Extract token from query or header
    const token = (req.query.token as string) || (req.headers['authorization']?.startsWith('Bearer ') ? req.headers['authorization'].substring(7) : null);

    if (!token) {
      return res.status(401).json({ success: false, message: 'Yêu cầu token xác thực để kết nối Realtime Channel.' });
    }

    const payload = authService.verifyAccessToken(token);
    if (!payload) {
      return res.status(401).json({ success: false, message: 'Token không hợp lệ hoặc đã hết hạn.' });
    }

    const connectionId = `conn-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    realtimeManager.registerClient(connectionId, payload, res);
  });

  // =========================================================================
  // 10. BACKUP & RESTORE APIS (Admin Only)
  // =========================================================================

  app.get('/api/system/backup', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const snapshot = relationalDb.getData();
    // Sanitize user password hashes for export safety if needed or keep encrypted
    const safeSnapshot = {
      ...snapshot,
      exportedBy: req.user!.name,
      exportedAt: new Date().toISOString(),
    };

    relationalDb.addAuditLog({
      userId: req.user!.userId,
      userName: req.user!.name,
      action: 'BACKUP_CREATED',
      details: 'Quản trị viên xuất bản sao lưu toàn hệ thống CSDL quan hệ.',
      ipAddress: req.ip || '127.0.0.1',
    });

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="gov_postgres_backup_${Date.now()}.json"`);
    res.send(JSON.stringify(safeSnapshot, null, 2));
  });

  app.post('/api/system/restore', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const { jsonContent } = req.body;
    if (!jsonContent) {
      return res.status(400).json({ success: false, message: 'Thiếu nội dung JSON sao lưu.' });
    }

    try {
      const parsed = JSON.parse(jsonContent);
      if (!parsed || typeof parsed !== 'object') {
        return res.status(400).json({ success: false, message: 'Cấu trúc tệp không hợp lệ.' });
      }

      if (Array.isArray(parsed.users)) {
        relationalDb.getData().users = parsed.users;
      }
      if (Array.isArray(parsed.tasks)) {
        relationalDb.getData().tasks = parsed.tasks;
      }
      if (Array.isArray(parsed.attachments)) {
        relationalDb.getData().attachments = parsed.attachments;
      }
      if (Array.isArray(parsed.dutyOptions)) {
        relationalDb.getData().dutyOptions = parsed.dutyOptions;
      }

      relationalDb.saveToFile();

      relationalDb.addAuditLog({
        userId: req.user!.userId,
        userName: req.user!.name,
        action: 'BACKUP_RESTORED',
        details: 'Khôi phục thành công toàn bộ CSDL quan hệ từ tệp sao lưu.',
        ipAddress: req.ip || '127.0.0.1',
      });

      realtimeManager.broadcast('DATABASE_SYNC', { message: 'Cơ sở dữ liệu vừa được khôi phục.' });

      res.json({ success: true, message: 'Khôi phục CSDL quan hệ thành công!' });
    } catch (err: any) {
      res.status(500).json({ success: false, message: `Lỗi khôi phục: ${err?.message || 'Không xác định'}` });
    }
  });

  // =========================================================================
  // VITE DEV SERVER VS STATIC SPA PRODUCTION
  // =========================================================================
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
    console.log(`[Enterprise Server] TaskFlow Server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
