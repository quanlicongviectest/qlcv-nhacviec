import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import { Request } from 'express';
import { relationalDb } from '../db/storageEngine';
import { AttachmentEntity } from '../db/schema';
import { AuthenticatedRequest } from '../security/rbac';

const STORAGE_ROOT = path.join(process.cwd(), 'storage');
const ATTACHMENTS_DIR = path.join(STORAGE_ROOT, 'attachments');
const PROOF_DIR = path.join(STORAGE_ROOT, 'proof');
const DOCUMENTS_DIR = path.join(STORAGE_ROOT, 'documents');

// Ensure storage folders exist
[STORAGE_ROOT, ATTACHMENTS_DIR, PROOF_DIR, DOCUMENTS_DIR].forEach((dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Banned executable & script extensions (Layer 6 File Security)
const BANNED_EXTENSIONS = new Set([
  '.exe', '.bat', '.cmd', '.sh', '.bash', '.php', '.phtml', '.js', '.jsx', '.ts', '.tsx',
  '.vbs', '.msi', '.jar', '.py', '.ps1', '.cgi', '.pl', '.jsp', '.asp', '.aspx', '.scr'
]);

// Allowed safe MIME types
const ALLOWED_EXTENSIONS = new Set([
  '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
  '.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg',
  '.zip', '.rar', '.7z', '.tar', '.gz',
  '.txt', '.csv', '.rtf', '.json'
]);

// Multer Disk Storage Configuration
const storage = multer.diskStorage({
  destination: (req: Request, file: Express.Multer.File, cb) => {
    const category = (req.body.category || 'attachment') as 'attachment' | 'proof' | 'document';
    let targetDir = ATTACHMENTS_DIR;
    if (category === 'proof') targetDir = PROOF_DIR;
    if (category === 'document') targetDir = DOCUMENTS_DIR;
    cb(null, targetDir);
  },
  filename: (req: Request, file: Express.Multer.File, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeBase = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_\-\u00C0-\u024F\u1EA0-\u1EF9]/g, '_');
    const uniqueSuffix = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    cb(null, `${safeBase}_${uniqueSuffix}${ext}`);
  },
});

// File Filter for Multer
const fileFilter = (req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const ext = path.extname(file.originalname).toLowerCase();

  // 1. Check for banned dangerous files
  if (BANNED_EXTENSIONS.has(ext)) {
    return cb(new Error(`Tệp định dạng '${ext}' bị từ chối vì lý do an toàn hệ thống (Chống mã độc/thực thi).`));
  }

  // 2. Check allowed list
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return cb(new Error(`Định dạng tệp '${ext}' không được hỗ trợ. Chỉ chấp nhận tài liệu Văn phòng, PDF, Hình ảnh hoặc Tệp nén.`));
  }

  cb(null, true);
};

export const uploadMiddleware = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 25 * 1024 * 1024, // 25 MB max per file
    files: 10,
  },
});

export const fileManager = {
  // Save file metadata to database
  registerUploadedFile(
    file: Express.Multer.File,
    category: 'attachment' | 'proof' | 'document',
    user: { userId: string; name: string },
    taskId?: string
  ): AttachmentEntity {
    const ext = path.extname(file.originalname).toLowerCase();
    const attachment: AttachmentEntity = {
      id: `att-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      task_id: taskId,
      file_name: Buffer.from(file.originalname, 'latin1').toString('utf8'), // fix unicode filename
      stored_name: file.filename,
      file_path: file.path,
      file_size: file.size,
      mime_type: file.mimetype || 'application/octet-stream',
      file_category: category,
      uploaded_by: user.userId,
      uploaded_by_name: user.name,
      uploaded_at: new Date().toISOString(),
    };

    relationalDb.saveAttachment(attachment);

    relationalDb.addAuditLog({
      userId: user.userId,
      userName: user.name,
      action: 'TASK_UPDATED',
      details: `Tải lên tệp '${attachment.file_name}' (${(file.size / 1024).toFixed(1)} KB) phân loại: ${category}.`,
    });

    return attachment;
  },

  // Get physical file absolute path
  getFilePath(storedName: string, category: 'attachment' | 'proof' | 'document' = 'attachment'): string | null {
    let dir = ATTACHMENTS_DIR;
    if (category === 'proof') dir = PROOF_DIR;
    if (category === 'document') dir = DOCUMENTS_DIR;

    const fullPath = path.join(dir, storedName);
    // Path traversal check
    if (!fullPath.startsWith(STORAGE_ROOT)) {
      return null;
    }
    if (fs.existsSync(fullPath)) {
      return fullPath;
    }
    // Check other directories as fallback
    for (const d of [ATTACHMENTS_DIR, PROOF_DIR, DOCUMENTS_DIR]) {
      const p = path.join(d, storedName);
      if (fs.existsSync(p)) return p;
    }
    return null;
  },

  deleteFile(attachmentId: string): boolean {
    const att = relationalDb.getAttachmentById(attachmentId);
    if (!att) return false;

    if (fs.existsSync(att.file_path)) {
      try {
        fs.unlinkSync(att.file_path);
      } catch (err) {
        console.warn('Could not delete physical file:', err);
      }
    }

    return relationalDb.deleteAttachment(attachmentId);
  },
};
