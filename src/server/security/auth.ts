import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { relationalDb } from '../db/storageEngine';
import { UserEntity } from '../db/schema';

const JWT_SECRET = process.env.JWT_SECRET || 'gov_taskflow_ultra_secure_jwt_secret_key_2026_!@#$';
const REFRESH_SECRET = process.env.REFRESH_SECRET || 'gov_taskflow_refresh_token_secret_key_2026_@#$%';

export interface TokenPayload {
  userId: string;
  username: string;
  role: 'ADMIN' | 'MEMBER';
  name: string;
  email: string;
}

export interface AuthResult {
  success: boolean;
  message: string;
  user?: UserEntity;
  accessToken?: string;
  refreshToken?: string;
  isLocked?: boolean;
}

// Memory rate limit tracker for IP addresses
interface RateLimitRecord {
  attempts: number;
  firstAttemptAt: number;
  blockedUntil?: number;
}
const ipRateLimits = new Map<string, RateLimitRecord>();

export const authService = {
  // Hash password with salt
  hashPassword(password: string): string {
    const salt = bcrypt.genSaltSync(10);
    return bcrypt.hashSync(password, salt);
  },

  // Verify plain password against bcrypt hash
  verifyPassword(passwordPlain: string, passwordHash: string): boolean {
    if (!passwordHash) return false;
    // Standard bcrypt check
    if (passwordHash.startsWith('$2')) {
      return bcrypt.compareSync(passwordPlain, passwordHash);
    }
    // Fallback if legacy plaintext (will auto-upgrade upon login)
    return passwordPlain === passwordHash;
  },

  // Generate Access Token (15 minutes lifespan)
  generateAccessToken(user: UserEntity): string {
    const payload: TokenPayload = {
      userId: user.id,
      username: user.username,
      role: user.role,
      name: user.name,
      email: user.email,
    };
    return jwt.sign(payload, JWT_SECRET, { expiresIn: '15m' });
  },

  // Generate Refresh Token (7 days lifespan)
  generateRefreshToken(user: UserEntity, ipAddress?: string): string {
    const token = jwt.sign({ userId: user.id, tokenType: 'refresh' }, REFRESH_SECRET, {
      expiresIn: '7d',
    });

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    relationalDb.saveRefreshToken({
      id: `rt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      user_id: user.id,
      token_hash: tokenHash,
      expires_at: expiresAt,
      revoked: false,
      created_at: new Date().toISOString(),
      created_ip: ipAddress,
    });

    return token;
  },

  // Verify Access Token
  verifyAccessToken(token: string): TokenPayload | null {
    try {
      const decoded = jwt.verify(token, JWT_SECRET) as TokenPayload;
      return decoded;
    } catch (err) {
      return null;
    }
  },

  // Check IP rate limit (max 10 attempts per minute)
  checkIpRateLimit(ip: string): { allowed: boolean; waitSeconds?: number } {
    const now = Date.now();
    const record = ipRateLimits.get(ip);

    if (!record) {
      ipRateLimits.set(ip, { attempts: 1, firstAttemptAt: now });
      return { allowed: true };
    }

    if (record.blockedUntil && record.blockedUntil > now) {
      const waitSeconds = Math.ceil((record.blockedUntil - now) / 1000);
      return { allowed: false, waitSeconds };
    }

    if (now - record.firstAttemptAt > 60000) {
      // Reset window
      ipRateLimits.set(ip, { attempts: 1, firstAttemptAt: now });
      return { allowed: true };
    }

    record.attempts += 1;
    if (record.attempts > 10) {
      record.blockedUntil = now + 5 * 60 * 1000; // Block IP for 5 minutes
      return { allowed: false, waitSeconds: 300 };
    }

    return { allowed: true };
  },

  // Authenticate user credentials
  async login(
    identifier: string,
    passwordPlain: string,
    ipAddress: string = '127.0.0.1'
  ): Promise<AuthResult> {
    // 1. IP Rate Limiting Check
    const ipCheck = this.checkIpRateLimit(ipAddress);
    if (!ipCheck.allowed) {
      return {
        success: false,
        message: `Quá nhiều yêu cầu đăng nhập từ địa chỉ mạng của bạn. Vui lòng chờ ${ipCheck.waitSeconds} giây trước khi thử lại.`,
      };
    }

    const trimmedInput = (identifier || '').trim();
    const trimmedPass = (passwordPlain || '').trim();

    if (!trimmedInput || !trimmedPass) {
      return { success: false, message: 'Vui lòng cung cấp đầy đủ tên đăng nhập và mật khẩu.' };
    }

    // 2. Query User from PostgreSQL Schema
    const user = relationalDb.getUserByUsernameOrEmail(trimmedInput);

    if (!user) {
      relationalDb.addAuditLog({
        userId: 'anonymous',
        userName: trimmedInput,
        action: 'LOGIN_FAILED',
        details: `Đăng nhập thất bại: Tài khoản '${trimmedInput}' không tồn tại.`,
        ipAddress,
      });
      return { success: false, message: 'Tên đăng nhập hoặc mật khẩu không chính xác.' };
    }

    // 3. Check Account Lock Status
    if (user.locked_until) {
      const lockDate = new Date(user.locked_until).getTime();
      if (lockDate > Date.now()) {
        const remainingMins = Math.ceil((lockDate - Date.now()) / (60 * 1000));
        return {
          success: false,
          isLocked: true,
          message: `Tài khoản tạm thời bị khóa do nhập sai mật khẩu nhiều lần. Vui lòng thử lại sau ${remainingMins} phút hoặc liên hệ Quản trị viên.`,
        };
      } else {
        // Lock expired, reset
        relationalDb.resetFailedLogin(user.id);
      }
    }

    // 4. Verify Password Hash
    const isPasswordValid = this.verifyPassword(trimmedPass, user.password_hash);

    if (!isPasswordValid) {
      const { locked, attempts } = relationalDb.incrementFailedLogin(user.id);

      relationalDb.addAuditLog({
        userId: user.id,
        userName: user.name,
        action: 'LOGIN_FAILED',
        details: `Đăng nhập thất bại: Sai mật khẩu (Lần thử: ${attempts}/5).`,
        ipAddress,
      });

      if (locked) {
        return {
          success: false,
          isLocked: true,
          message: 'Tài khoản đã bị tạm khóa 15 phút do nhập sai mật khẩu quá 5 lần liên tiếp.',
        };
      }

      return {
        success: false,
        message: `Mật khẩu không chính xác. Bạn còn ${5 - attempts} lần thử trước khi tài khoản bị tạm khóa.`,
      };
    }

    // 5. Successful login -> Reset failed attempts
    relationalDb.resetFailedLogin(user.id);

    // Auto-upgrade password to Bcrypt if legacy
    if (!user.password_hash.startsWith('$2')) {
      relationalDb.updateUserPassword(user.id, trimmedPass);
    }

    // 6. Generate Tokens
    const accessToken = this.generateAccessToken(user);
    const refreshToken = this.generateRefreshToken(user, ipAddress);

    // 7. Audit log
    relationalDb.addAuditLog({
      userId: user.id,
      userName: user.name,
      action: 'LOGIN_SUCCESS',
      details: `Đăng nhập thành công với vai trò ${user.role === 'ADMIN' ? 'Quản trị viên' : 'Chuyên viên'} (${user.role_title}).`,
      ipAddress,
    });

    return {
      success: true,
      message: 'Đăng nhập thành công',
      user,
      accessToken,
      refreshToken,
    };
  },

  // Refresh Access Token using Refresh Token
  refreshToken(token: string, ipAddress?: string): { success: boolean; accessToken?: string; message: string } {
    try {
      const decoded = jwt.verify(token, REFRESH_SECRET) as { userId: string };
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

      const storedToken = relationalDb.getRefreshToken(tokenHash);
      if (!storedToken || storedToken.revoked) {
        return { success: false, message: 'Refresh token đã bị thu hồi hoặc không hợp lệ.' };
      }

      if (new Date(storedToken.expires_at).getTime() < Date.now()) {
        return { success: false, message: 'Refresh token đã hết hạn. Vui lòng đăng nhập lại.' };
      }

      const user = relationalDb.getUserById(decoded.userId);
      if (!user || !user.is_active) {
        return { success: false, message: 'Tài khoản không tồn tại hoặc đã bị vô hiệu hóa.' };
      }

      const newAccessToken = this.generateAccessToken(user);
      return { success: true, accessToken: newAccessToken, message: 'Làm mới phiên làm việc thành công.' };
    } catch (err) {
      return { success: false, message: 'Refresh token không hợp lệ.' };
    }
  },

  // Logout and Revoke Token
  logout(token?: string, userId?: string, ipAddress?: string): void {
    if (token) {
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      relationalDb.revokeRefreshToken(tokenHash);
    }
    if (userId) {
      const user = relationalDb.getUserById(userId);
      relationalDb.addAuditLog({
        userId,
        userName: user?.name || 'Cán bộ',
        action: 'LOGOUT',
        details: 'Cán bộ đăng xuất khỏi hệ thống an toàn.',
        ipAddress: ipAddress || '127.0.0.1',
      });
    }
  },
};
