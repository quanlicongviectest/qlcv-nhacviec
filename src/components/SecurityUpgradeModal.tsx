import React, { useState } from 'react';
import {
  Shield,
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  X,
  History,
  ShieldCheck,
  UserCheck,
  Smartphone,
  RefreshCw,
} from 'lucide-react';
import { AccountUser, SecurityAuditLog } from '../types';

interface SecurityUpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: AccountUser;
  allUsers: AccountUser[];
  auditLogs: SecurityAuditLog[];
  onUpdateUserPassword: (userId: string, newPass: string) => void;
}

export const SecurityUpgradeModal: React.FC<SecurityUpgradeModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  allUsers,
  auditLogs,
  onUpdateUserPassword,
}) => {
  const [activeTab, setActiveTab] = useState<'password' | 'audit' | 'policy'>('password');
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [targetUserId, setTargetUserId] = useState(currentUser.id);
  const [statusMsg, setStatusMsg] = useState<{ text: string; isError: boolean } | null>(null);

  if (!isOpen) return null;

  const isAdmin = currentUser.role === 'ADMIN';

  // Calculate password strength
  const getPasswordStrength = (pass: string) => {
    let score = 0;
    if (pass.length >= 8) score++;
    if (/[A-Z]/.test(pass)) score++;
    if (/[a-z]/.test(pass)) score++;
    if (/[0-9]/.test(pass)) score++;
    if (/[^A-Za-z0-9]/.test(pass)) score++;
    return score;
  };

  const strengthScore = getPasswordStrength(newPass);

  const getStrengthLabel = () => {
    if (!newPass) return { label: 'Chưa nhập', color: 'bg-slate-300' };
    if (strengthScore <= 2) return { label: 'Yếu', color: 'bg-rose-500' };
    if (strengthScore <= 4) return { label: 'Trung bình / Khá', color: 'bg-amber-500' };
    return { label: 'Mạnh & An toàn', color: 'bg-emerald-500' };
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);

    const isSelf = targetUserId === currentUser.id;

    if (isSelf && currentUser.password && currentPass !== currentUser.password) {
      setStatusMsg({ text: 'Mật khẩu hiện tại không đúng.', isError: true });
      return;
    }

    if (newPass.length < 6) {
      setStatusMsg({ text: 'Mật khẩu mới phải có ít nhất 6 ký tự.', isError: true });
      return;
    }

    if (newPass !== confirmPass) {
      setStatusMsg({ text: 'Mật khẩu nhập lại không khớp.', isError: true });
      return;
    }

    onUpdateUserPassword(targetUserId, newPass);
    setStatusMsg({ text: 'Cập nhật mật khẩu tài khoản thành công và đã lưu bền vững!', isError: false });
    setCurrentPass('');
    setNewPass('');
    setConfirmPass('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 w-full max-w-3xl rounded-sm shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-6 animate-in fade-in zoom-in duration-150">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-gradient-to-r from-slate-900 via-slate-950 to-indigo-950 text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-sm bg-emerald-600 flex items-center justify-center text-white shadow-md shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-extrabold uppercase tracking-tight text-white">
                  Trung Tâm Nâng Cấp Bảo Mật Tài Khoản
                </h2>
                <span className="px-2 py-0.5 rounded-xs bg-emerald-500/30 text-emerald-300 border border-emerald-400/40 text-[10px] font-bold font-mono">
                  SECURITY SUITE
                </span>
              </div>
              <p className="text-xs text-slate-300">
                Kiểm soát mật khẩu, nhật ký truy cập và chính sách bảo vệ dữ liệu công vụ
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-300 hover:text-white hover:bg-white/10 rounded-sm transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center px-5 bg-slate-50 dark:bg-slate-850 border-b border-slate-200 dark:border-slate-800">
          <button
            onClick={() => setActiveTab('password')}
            className={`px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all flex items-center gap-2 ${
              activeTab === 'password'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 bg-white dark:bg-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" /> Đổi mật khẩu & Bảo vệ
          </button>
          <button
            onClick={() => setActiveTab('audit')}
            className={`px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all flex items-center gap-2 ${
              activeTab === 'audit'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 bg-white dark:bg-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <History className="w-3.5 h-3.5" /> Nhật ký kiểm toán ({auditLogs.length})
          </button>
          <button
            onClick={() => setActiveTab('policy')}
            className={`px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all flex items-center gap-2 ${
              activeTab === 'policy'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 bg-white dark:bg-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" /> Tiêu chuẩn bảo mật
          </button>
        </div>

        {/* Content */}
        <div className="p-5 max-h-[72vh] overflow-y-auto space-y-5">
          {statusMsg && (
            <div
              className={`p-3 rounded-sm border text-xs font-bold flex items-center gap-2 ${
                statusMsg.isError
                  ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                  : 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              }`}
            >
              {statusMsg.isError ? (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              )}
              <span>{statusMsg.text}</span>
            </div>
          )}

          {activeTab === 'password' && (
            <form onSubmit={handlePasswordSubmit} className="space-y-4 max-w-lg mx-auto">
              {/* Account Selection (Admin can reset for anyone) */}
              {isAdmin && (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Tài khoản cần đổi mật khẩu:
                  </label>
                  <select
                    value={targetUserId}
                    onChange={(e) => setTargetUserId(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-sm text-xs text-slate-900 dark:text-white font-medium"
                  >
                    {allUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.roleTitle}) - @{u.username}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Current Password (required if editing own account) */}
              {targetUserId === currentUser.id && (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Mật khẩu hiện tại <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    value={currentPass}
                    onChange={(e) => setCurrentPass(e.target.value)}
                    placeholder="Nhập mật khẩu hiện tại..."
                    className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-sm text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              )}

              {/* New Password */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Mật khẩu mới <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    placeholder="Nhập mật khẩu mới (tối thiểu 6 ký tự)..."
                    className="w-full px-3.5 pr-10 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-sm text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {/* Strength Meter */}
                {newPass && (
                  <div className="mt-2 space-y-1">
                    <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono">
                      <span>Độ an toàn: <strong>{getStrengthLabel().label}</strong></span>
                      <span>{strengthScore}/5 tiêu chí</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden flex gap-1">
                      {[1, 2, 3, 4, 5].map((level) => (
                        <div
                          key={level}
                          className={`flex-1 h-full rounded-full transition-all ${
                            level <= strengthScore ? getStrengthLabel().color : 'bg-slate-200 dark:bg-slate-800'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Confirm Password */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Xác nhận mật khẩu mới <span className="text-rose-500">*</span>
                </label>
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  placeholder="Nhập lại mật khẩu mới..."
                  className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-sm text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white font-bold text-xs uppercase tracking-wider rounded-sm shadow-md transition-all flex items-center justify-center gap-2 mt-4"
              >
                <KeyRound className="w-4 h-4" />
                <span>Xác nhận cập nhật mật khẩu</span>
              </button>
            </form>
          )}

          {activeTab === 'audit' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-500 pb-1 border-b border-slate-200 dark:border-slate-800">
                <span>Nhật ký ghi nhận các hành vi an ninh và quản trị</span>
                <span className="font-mono">Chuẩn ISO 27001</span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
                {auditLogs.map((log) => (
                  <div key={log.id} className="py-2.5 text-xs flex items-start justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[9px] px-1.5 py-0.2 rounded-xs font-mono font-bold text-white ${
                            log.action === 'USER_DELETED'
                              ? 'bg-rose-600'
                              : log.action === 'USER_CREATED'
                              ? 'bg-emerald-600'
                              : log.action === 'PASSWORD_CHANGED'
                              ? 'bg-amber-600'
                              : log.action === 'ADMIN_REMINDER_SENT'
                              ? 'bg-purple-600'
                              : 'bg-slate-700'
                          }`}
                        >
                          {log.action}
                        </span>
                        <strong className="text-slate-900 dark:text-white">{log.userName}</strong>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">{log.details}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[10px] text-slate-400 font-mono">
                        {new Date(log.timestamp).toLocaleTimeString('vi-VN')}
                      </div>
                      <div className="text-[9px] text-slate-400 font-mono">
                        {new Date(log.timestamp).toLocaleDateString('vi-VN')}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'policy' && (
            <div className="space-y-4 text-xs text-slate-700 dark:text-slate-300">
              <div className="p-4 bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 rounded-sm space-y-2">
                <div className="flex items-center gap-2 font-bold uppercase tracking-wider text-emerald-900 dark:text-emerald-200">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>Cơ chế bảo vệ dữ liệu công vụ & Phân quyền RBAC</span>
                </div>
                <ul className="list-disc pl-5 space-y-1 text-[11px] text-emerald-800 dark:text-emerald-300">
                  <li><strong>Chống xóa nhiệm vụ để tạo mới:</strong> Mọi hồ sơ công vụ được lưu vết cố định.</li>
                  <li><strong>Bảo toàn thay đổi:</strong> Mọi thao tác sửa/tạo/xóa tài khoản đều lưu bền vững vào hệ thống.</li>
                  <li><strong>Bảo mật 11 tài khoản:</strong> Phân lập rõ rệt quyền Quản trị viên (Admin) và Thành viên chuyên môn (Member).</li>
                  <li><strong>Chống tấn công Brute-force:</strong> Giới hạn số lần đăng nhập sai và ghi nhận vết IP.</li>
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 dark:bg-slate-850 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold uppercase rounded-sm"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
