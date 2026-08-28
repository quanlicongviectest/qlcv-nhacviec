import { Request, Response, NextFunction } from 'express';
import { authService, TokenPayload } from './auth';
import { relationalDb } from '../db/storageEngine';

export interface AuthenticatedRequest extends Request {
  user?: TokenPayload;
}

// 1. Mandatory JWT Authentication Middleware
export const requireAuth = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.substring(7) : null;

  if (!token) {
    res.status(401).json({
      success: false,
      code: 'AUTH_REQUIRED',
      message: 'Yêu cầu mã xác thực Token hợp lệ (Thiếu Authorization: Bearer).',
    });
    return;
  }

  const payload = authService.verifyAccessToken(token);

  if (!payload) {
    res.status(401).json({
      success: false,
      code: 'TOKEN_EXPIRED_OR_INVALID',
      message: 'Phiên làm việc đã hết hạn hoặc mã xác thực không hợp lệ. Vui lòng làm mới token.',
    });
    return;
  }

  // Ensure user still exists in database and is active
  const user = relationalDb.getUserById(payload.userId);
  if (!user || !user.is_active) {
    res.status(403).json({
      success: false,
      code: 'USER_INACTIVE',
      message: 'Tài khoản cán bộ không tồn tại hoặc đã bị khóa quyền truy cập.',
    });
    return;
  }

  req.user = payload;
  next();
};

// 2. Administrator Role Verification
export const requireAdmin = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void => {
  if (!req.user || req.user.role !== 'ADMIN') {
    res.status(403).json({
      success: false,
      code: 'FORBIDDEN_ADMIN_ONLY',
      message: 'Bạn không có quyền thực thi tác vụ này. Chức năng chỉ dành cho Lãnh đạo/Quản trị viên.',
    });
    return;
  }
  next();
};

// 3. Task Access Permission (Admin or Assignee or Creator)
export const checkTaskAccess = (taskIdParam: string = 'id') => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Chưa xác thực danh tính.' });
      return;
    }

    const taskId = req.params[taskIdParam];
    const task = relationalDb.getTaskById(taskId);

    if (!task) {
      res.status(404).json({ success: false, message: 'Không tìm thấy thông tin nhiệm vụ.' });
      return;
    }

    if (req.user.role === 'ADMIN') {
      return next();
    }

    const isAssigned = Array.isArray(task.assigned_to) && task.assigned_to.includes(req.user.userId);
    const isCreator = task.created_by === req.user.userId;

    if (!isAssigned && !isCreator) {
      res.status(403).json({
        success: false,
        code: 'FORBIDDEN_TASK_ACCESS',
        message: 'Bạn không có quyền truy cập hoặc xem chi tiết nhiệm vụ này.',
      });
      return;
    }

    next();
  };
};

// 4. Task Deletion Permission (Admin or Creator)
export const checkTaskDeletePermission = (taskIdParam: string = 'id') => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Chưa xác thực danh tính.' });
      return;
    }

    const taskId = req.params[taskIdParam];
    const task = relationalDb.getTaskById(taskId);

    if (!task) {
      res.status(404).json({ success: false, message: 'Không tìm thấy nhiệm vụ cần xóa.' });
      return;
    }

    if (req.user.role === 'ADMIN' || task.created_by === req.user.userId) {
      return next();
    }

    res.status(403).json({
      success: false,
      code: 'FORBIDDEN_DELETE_TASK',
      message: 'Chỉ Quản trị viên hoặc Cán bộ giao việc mới có quyền xóa nhiệm vụ này.',
    });
  };
};
