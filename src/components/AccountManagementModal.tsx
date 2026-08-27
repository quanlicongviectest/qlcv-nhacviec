import React, { useState } from 'react';
import {
  Users,
  ShieldCheck,
  UserCheck,
  X,
  Search,
  Building2,
  Mail,
  Phone,
  CheckCircle,
  LogIn,
  Plus,
  KeyRound,
  Shield,
  User,
  Edit2,
  Trash2,
  Eye,
  EyeOff,
  Save,
  RotateCcw,
  Check,
} from 'lucide-react';
import { AccountUser, UserRole } from '../types';

interface AccountManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  users: AccountUser[];
  currentUser: AccountUser;
  dutyOptions?: string[];
  onSwitchUser: (user: AccountUser) => void;
  onAddUser?: (newUser: AccountUser) => void;
  onUpdateUser?: (updatedUser: AccountUser) => void;
  onDeleteUser?: (userId: string) => void;
  onAddDutyOption?: (duty: string) => void;
  onDeleteDutyOption?: (duty: string) => void;
}

export const AccountManagementModal: React.FC<AccountManagementModalProps> = ({
  isOpen,
  onClose,
  users,
  currentUser,
  dutyOptions = [],
  onSwitchUser,
  onAddUser,
  onUpdateUser,
  onDeleteUser,
  onAddDutyOption,
  onDeleteDutyOption,
}) => {
  const [search, setSearch] = useState('');
  const [roleTab, setRoleTab] = useState<'ALL' | 'ADMIN' | 'MEMBER'>('ALL');
  const [showPasswords, setShowPasswords] = useState<{ [key: string]: boolean }>({});
  
  // State for Add / Edit form
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  
  const [formData, setFormData] = useState({
    name: '',
    username: '',
    password: '',
    email: '',
    role: 'MEMBER' as UserRole,
    roleTitle: '',
    department: '',
    phone: '',
    dutyAssignments: [] as string[],
  });

  const [newDutyInput, setNewDutyInput] = useState('');
  const [notification, setNotification] = useState<string | null>(null);

  if (!isOpen) return null;

  if (currentUser.role !== 'ADMIN') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
        <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-md p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 mx-auto flex items-center justify-center">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="font-bold text-base text-slate-900 dark:text-white uppercase">
              Truy cập bị giới hạn
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Chức năng quản lý danh mục tài khoản, thay đổi mật khẩu thành viên và phân quyền chỉ dành riêng cho Ban Quản trị chung.
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold uppercase rounded-sm"
          >
            Đóng cửa sổ
          </button>
        </div>
      </div>
    );
  }

  const filteredUsers = users.filter((u) => {
    if (roleTab !== 'ALL' && u.role !== roleTab) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        u.name.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.department.toLowerCase().includes(q) ||
        u.roleTitle.toLowerCase().includes(q) ||
        (u.dutyAssignments && u.dutyAssignments.some((d) => d.toLowerCase().includes(q)))
      );
    }
    return true;
  });

  const toggleShowPassword = (userId: string) => {
    setShowPasswords((prev) => ({ ...prev, [userId]: !prev[userId] }));
  };

  const handleOpenAddForm = () => {
    setEditingUserId(null);
    setFormData({
      name: '',
      username: `user.${Date.now().toString().slice(-4)}`,
      password: 'Member@123',
      email: '',
      role: 'MEMBER',
      roleTitle: 'Chuyên viên nghiệp vụ',
      department: 'Phòng Kỹ thuật & Nghiệp vụ',
      phone: '0901 000 000',
      dutyAssignments: [dutyOptions[0] || 'Tiếp nhận xử lý Thủ tục hành chính'],
    });
    setIsFormOpen(true);
  };

  const handleOpenEditForm = (user: AccountUser) => {
    setEditingUserId(user.id);
    setFormData({
      name: user.name,
      username: user.username,
      password: user.password || 'Member@123',
      email: user.email,
      role: user.role,
      roleTitle: user.roleTitle,
      department: user.department,
      phone: user.phone,
      dutyAssignments: user.dutyAssignments || [],
    });
    setIsFormOpen(true);
  };

  const handleToggleDutyAssignment = (duty: string) => {
    setFormData((prev) => {
      const exists = prev.dutyAssignments.includes(duty);
      return {
        ...prev,
        dutyAssignments: exists
          ? prev.dutyAssignments.filter((d) => d !== duty)
          : [...prev.dutyAssignments, duty],
      };
    });
  };

  const handleAddNewDuty = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDutyInput.trim()) return;
    const dutyName = newDutyInput.trim();
    if (onAddDutyOption) {
      onAddDutyOption(dutyName);
    }
    setFormData((prev) => ({
      ...prev,
      dutyAssignments: prev.dutyAssignments.includes(dutyName)
        ? prev.dutyAssignments
        : [...prev.dutyAssignments, dutyName],
    }));
    setNewDutyInput('');
    setNotification(`Đã thêm mảng công việc mới: "${dutyName}"`);
    setTimeout(() => setNotification(null), 3000);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.username.trim()) return;

    if (editingUserId) {
      // Update existing user
      const existing = users.find((u) => u.id === editingUserId);
      if (existing && onUpdateUser) {
        const updated: AccountUser = {
          ...existing,
          name: formData.name.trim(),
          username: formData.username.trim().toLowerCase(),
          password: formData.password.trim(),
          email: formData.email.trim() || `${formData.username.trim().toLowerCase()}@donvi.gov.vn`,
          role: formData.role,
          roleTitle: formData.roleTitle.trim(),
          department: formData.department.trim(),
          phone: formData.phone.trim(),
          dutyAssignments: formData.dutyAssignments,
        };
        onUpdateUser(updated);
        setNotification(`Đã cập nhật thông tin tài khoản "${updated.name}" thành công.`);
        setTimeout(() => setNotification(null), 3000);
      }
    } else {
      // Create new user - immediately ready in the assignees list
      const created: AccountUser = {
        id: `user-${Date.now()}`,
        name: formData.name.trim(),
        username: formData.username.trim().toLowerCase(),
        password: formData.password.trim() || 'Member@123',
        email: formData.email.trim() || `${formData.username.trim().toLowerCase()}@donvi.gov.vn`,
        role: formData.role,
        roleTitle: formData.roleTitle.trim() || (formData.role === 'ADMIN' ? 'Quản trị viên chung' : 'Chuyên viên nghiệp vụ'),
        department: formData.department.trim() || 'Văn phòng nghiệp vụ',
        phone: formData.phone.trim() || '0900 000 000',
        dutyAssignments: formData.dutyAssignments,
        avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
        isOnline: true,
      };
      if (onAddUser) {
        onAddUser(created);
        setNotification(`Đã tạo mới tài khoản "${created.name}" (User: ${created.username}) - Đã thêm vào danh sách phân công!`);
        setTimeout(() => setNotification(null), 3000);
      }
    }

    setIsFormOpen(false);
  };

  const handleResetPassword = (user: AccountUser) => {
    const defaultPass = user.role === 'ADMIN' ? 'Admin@123' : 'Member@123';
    if (onUpdateUser) {
      onUpdateUser({ ...user, password: defaultPass });
      setNotification(`Đã đặt lại mật khẩu của ${user.name} về "${defaultPass}".`);
      setTimeout(() => setNotification(null), 3000);
    }
  };

  const handleDelete = (userId: string, userName: string) => {
    if (users.length <= 2) {
      alert('Không thể xóa thêm tài khoản (Cần tối thiểu 2 tài khoản quản trị).');
      return;
    }
    if (confirm(`Bạn có chắc chắn muốn xóa tài khoản "${userName}"?`)) {
      if (onDeleteUser) {
        onDeleteUser(userId);
        setNotification(`Đã xóa tài khoản "${userName}".`);
        setTimeout(() => setNotification(null), 3000);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-5xl bg-white dark:bg-slate-900 rounded-sm border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-6">
        {/* Modal Header */}
        <div className="bg-slate-900 text-white p-4 sm:p-5 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-sm bg-indigo-600 flex items-center justify-center text-white border border-indigo-400">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase font-bold tracking-widest px-1.5 py-0.2 rounded-xs bg-indigo-500 text-white font-mono">
                  THIẾT LẬP HỆ THỐNG
                </span>
                <span className="text-xs text-slate-300">Tổng số: {users.length} tài khoản</span>
              </div>
              <h2 className="text-base sm:text-lg font-extrabold uppercase tracking-tight text-white mt-0.5">
                Thiết Lập Tài Khoản Thành Viên & Quản Trị Website
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-sm text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Notification Toast inside Modal */}
        {notification && (
          <div className="p-3 bg-emerald-600 text-white text-xs font-semibold flex items-center gap-2 animate-in fade-in duration-150">
            <Check className="w-4 h-4" />
            <span>{notification}</span>
          </div>
        )}

        {/* Current Active Account Banner */}
        <div className="bg-indigo-50 dark:bg-indigo-950/50 p-4 border-b border-indigo-100 dark:border-indigo-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src={currentUser.avatar}
              alt={currentUser.name}
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-sm object-cover border-2 border-indigo-500"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-indigo-900 dark:text-indigo-200 font-semibold">
                  Tài khoản phiên đăng nhập hiện tại:
                </span>
                <span className="font-extrabold text-xs text-indigo-700 dark:text-indigo-300">
                  {currentUser.name}
                </span>
                <span
                  className={`px-1.5 py-0.2 rounded-xs text-[9px] font-extrabold uppercase font-mono ${
                    currentUser.role === 'ADMIN'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-emerald-600 text-white'
                  }`}
                >
                  {currentUser.role === 'ADMIN' ? 'QUẢN TRỊ VIÊN' : 'THÀNH VIÊN'}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                User: <strong className="font-mono text-slate-800 dark:text-slate-200">{currentUser.username}</strong> · {currentUser.roleTitle} · {currentUser.department}
              </p>
            </div>
          </div>
          <button
            onClick={handleOpenAddForm}
            className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-sm text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-2xs self-start sm:self-center"
          >
            <Plus className="w-4 h-4" /> Thêm tài khoản mới
          </button>
        </div>

        {/* Form Drawer / Area for Add/Edit User */}
        {isFormOpen && (
          <div className="p-5 bg-slate-50 dark:bg-slate-850 border-b border-slate-200 dark:border-slate-750 animate-in slide-in-from-top-2 duration-150">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                {editingUserId ? 'Chỉnh sửa tài khoản & Đổi mật khẩu' : 'Tạo tài khoản mới'}
              </h3>
              <button
                onClick={() => setIsFormOpen(false)}
                className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-semibold"
              >
                Đóng form
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                  Họ và tên <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="VD: Trần Văn A"
                  className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-sm text-slate-900 dark:text-white font-medium"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                  Tên đăng nhập (Username) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  placeholder="VD: vana.tran"
                  className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-sm text-slate-900 dark:text-white font-mono font-bold"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                  Mật khẩu đăng nhập <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  placeholder="VD: Member@123"
                  className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-sm text-slate-900 dark:text-white font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                  Phân quyền vai trò <span className="text-rose-500">*</span>
                </label>
                <select
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value as UserRole })}
                  className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-sm text-slate-900 dark:text-white font-semibold"
                >
                  <option value="MEMBER">Thành viên thực thi</option>
                  <option value="ADMIN">Quản trị viên chung (Ban Lãnh Đạo)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                  Chức danh / Vị trí
                </label>
                <input
                  type="text"
                  value={formData.roleTitle}
                  onChange={(e) => setFormData({ ...formData, roleTitle: e.target.value })}
                  placeholder="VD: Chuyên viên Kỹ thuật"
                  className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-sm text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                  Phòng ban / Đơn vị
                </label>
                <input
                  type="text"
                  value={formData.department}
                  onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                  placeholder="VD: Phòng Kế hoạch"
                  className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-sm text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="vana.tran@donvi.gov.vn"
                  className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-sm text-slate-900 dark:text-white font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                  Số điện thoại
                </label>
                <input
                  type="text"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="0901 234 567"
                  className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-sm text-slate-900 dark:text-white font-mono"
                />
              </div>

              {/* Những công việc đảm nhiệm (Phân công nhiệm vụ thực thi) */}
              <div className="sm:col-span-2 md:col-span-4 p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-sm space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                      Những công việc đảm nhiệm
                    </label>
                    <p className="text-[11px] text-slate-500">
                      Chọn các mảng công việc mà tài khoản này chịu trách nhiệm thực thi. Admin có thể thêm hoặc xóa mảng công việc.
                    </p>
                  </div>

                  {/* Inline Add New Duty */}
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={newDutyInput}
                      onChange={(e) => setNewDutyInput(e.target.value)}
                      placeholder="Thêm loại công việc mới..."
                      className="px-2 py-1 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-sm text-slate-900 dark:text-white placeholder-slate-400 w-48"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddNewDuty(e);
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={handleAddNewDuty}
                      className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-sm text-xs font-bold flex items-center gap-1 shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" /> Thêm mảng
                    </button>
                  </div>
                </div>

                {/* Duty Choices Chips */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {dutyOptions.map((duty) => {
                    const isSelected = formData.dutyAssignments.includes(duty);
                    return (
                      <div
                        key={duty}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm text-xs font-medium border transition-all ${
                          isSelected
                            ? 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border-indigo-300 dark:border-indigo-700 font-bold'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleToggleDutyAssignment(duty)}
                          className="flex items-center gap-1.5"
                        >
                          <span
                            className={`w-3.5 h-3.5 rounded-xs flex items-center justify-center border text-[10px] ${
                              isSelected
                                ? 'bg-indigo-600 border-indigo-600 text-white'
                                : 'border-slate-300 dark:border-slate-600'
                            }`}
                          >
                            {isSelected && '✓'}
                          </span>
                          <span>{duty}</span>
                        </button>

                        {/* Admin Delete Duty Type */}
                        {onDeleteDutyOption && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (confirm(`Bạn có chắc chắn muốn xóa mảng công việc "${duty}" khỏi danh mục hệ thống?`)) {
                                onDeleteDutyOption(duty);
                                setFormData((prev) => ({
                                  ...prev,
                                  dutyAssignments: prev.dutyAssignments.filter((d) => d !== duty),
                                }));
                              }
                            }}
                            className="text-slate-400 hover:text-rose-500 pl-1 border-l border-slate-200 dark:border-slate-700"
                            title="Xóa loại công việc này khỏi danh sách chọn"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="sm:col-span-2 md:col-span-4 flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                {editingUserId && editingUserId !== currentUser.id && onDeleteUser ? (
                  <button
                    type="button"
                    onClick={() => {
                      handleDelete(editingUserId, formData.name);
                      setIsFormOpen(false);
                    }}
                    className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-900/80 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-800 rounded-sm text-xs font-bold uppercase tracking-wider flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Xóa tài khoản này</span>
                  </button>
                ) : (
                  <div />
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsFormOpen(false)}
                    className="px-3 py-1.5 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 font-bold uppercase tracking-wider"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-sm uppercase tracking-wider flex items-center gap-1.5 shadow-2xs"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {editingUserId ? 'Lưu cập nhật' : 'Tạo tài khoản'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}

        {/* Role Statistics & Filters Bar */}
        <div className="p-4 bg-slate-50 dark:bg-slate-850 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Filter Tabs */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setRoleTab('ALL')}
              className={`px-3 py-1.5 rounded-sm text-xs font-bold transition-all ${
                roleTab === 'ALL'
                  ? 'bg-slate-900 dark:bg-indigo-600 text-white shadow-2xs'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
              }`}
            >
              Tất cả ({users.length})
            </button>
            <button
              onClick={() => setRoleTab('ADMIN')}
              className={`px-3 py-1.5 rounded-sm text-xs font-bold transition-all flex items-center gap-1 ${
                roleTab === 'ADMIN'
                  ? 'bg-slate-900 dark:bg-indigo-600 text-white shadow-2xs'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-400" />
              2 Quản trị chung
            </button>
            <button
              onClick={() => setRoleTab('MEMBER')}
              className={`px-3 py-1.5 rounded-sm text-xs font-bold transition-all flex items-center gap-1 ${
                roleTab === 'MEMBER'
                  ? 'bg-slate-900 dark:bg-indigo-600 text-white shadow-2xs'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5 text-emerald-500" />
              9 Thành viên
            </button>
          </div>

          {/* Search Box */}
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Tìm user, tên, chức vụ, email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-indigo-600"
            />
          </div>
        </div>

        {/* Account List Grid */}
        <div className="p-4 sm:p-5 max-h-[52vh] overflow-y-auto space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredUsers.map((user) => {
              const isActiveUser = currentUser.id === user.id;
              const isAdmin = user.role === 'ADMIN';
              const isShowingPass = showPasswords[user.id];

              return (
                <div
                  key={user.id}
                  className={`p-3.5 rounded-sm border transition-all ${
                    isActiveUser
                      ? 'bg-indigo-50/60 dark:bg-indigo-950/40 border-indigo-500 ring-1 ring-indigo-500 shadow-2xs'
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative shrink-0">
                        <img
                          src={user.avatar}
                          alt={user.name}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-sm object-cover border border-slate-200 dark:border-slate-700"
                        />
                        <span
                          className={`absolute -bottom-1 -right-1 w-3 h-3 rounded-full border-2 border-white dark:border-slate-900 ${
                            user.isOnline ? 'bg-emerald-500' : 'bg-slate-400'
                          }`}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-extrabold text-sm text-slate-900 dark:text-white truncate">
                            {user.name}
                          </span>
                          <span
                            className={`px-1.5 py-0.2 rounded-xs text-[9px] font-extrabold uppercase font-mono tracking-wider shrink-0 ${
                              isAdmin
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {isAdmin ? 'QUẢN TRỊ VIÊN' : 'THÀNH VIÊN'}
                          </span>
                        </div>
                        <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 truncate">
                          {user.roleTitle}
                        </p>
                        <p className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5 truncate">
                          <Building2 className="w-3 h-3 shrink-0" /> {user.department}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenEditForm(user)}
                        className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-sm transition-colors"
                        title="Chỉnh sửa tài khoản & Mật khẩu"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>

                      {!isActiveUser && onDeleteUser && (
                        <button
                          type="button"
                          onClick={() => handleDelete(user.id, user.name)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-sm transition-colors"
                          title={`Xóa tài khoản "${user.name}"`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {isActiveUser ? (
                        <span className="px-2 py-1 bg-indigo-600 text-white text-[10px] font-bold rounded-xs flex items-center gap-1 font-mono uppercase tracking-wider">
                          <CheckCircle className="w-3 h-3" /> ĐANG DÙNG
                        </span>
                      ) : (
                        <button
                          onClick={() => {
                            onSwitchUser(user);
                            onClose();
                          }}
                          className="px-2.5 py-1 bg-slate-900 dark:bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold rounded-xs flex items-center gap-1 transition-all active:scale-95 uppercase tracking-wider shadow-2xs"
                        >
                          <LogIn className="w-3 h-3" /> Đổi sang
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Credentials row: Username & Password with Toggle & Quick Reset */}
                  <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-700/60 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-850/60 p-2 rounded-xs text-[11px]">
                    <div className="flex items-center gap-3 font-mono">
                      <span>
                        User: <strong className="text-indigo-600 dark:text-indigo-400 font-bold">{user.username}</strong>
                      </span>
                      <span>·</span>
                      <span className="flex items-center gap-1">
                        Pass: <strong className="text-emerald-600 dark:text-emerald-400 font-bold">{isShowingPass ? user.password || 'Member@123' : '••••••••'}</strong>
                        <button
                          type="button"
                          onClick={() => toggleShowPassword(user.id)}
                          className="text-slate-400 hover:text-slate-600 ml-0.5"
                          title={isShowingPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                        >
                          {isShowingPass ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                        </button>
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleResetPassword(user)}
                      className="text-[10px] font-bold uppercase text-slate-400 hover:text-indigo-600 flex items-center gap-1"
                      title="Đặt lại mật khẩu mặc định"
                    >
                      <RotateCcw className="w-3 h-3" /> Reset pass
                    </button>
                  </div>

                  {/* Contact details */}
                  <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400 font-mono">
                    <span className="truncate max-w-[170px]">{user.email}</span>
                    <span>{user.phone}</span>
                  </div>

                  {/* Assigned Duties Tags */}
                  {(user.dutyAssignments && user.dutyAssignments.length > 0) && (
                    <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-1">
                      <span className="text-[10px] font-bold text-slate-400 uppercase mr-1">Đảm nhiệm:</span>
                      {user.dutyAssignments.map((duty) => (
                        <span
                          key={duty}
                          className="px-1.5 py-0.5 rounded-xs text-[9px] font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 truncate max-w-[180px]"
                        >
                          {duty}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-slate-50 dark:bg-slate-850 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="text-xs text-slate-500 font-medium hidden sm:block">
            Mỗi tài khoản có tên đăng nhập và mật khẩu riêng biệt. Quản trị viên có toàn quyền thêm, đổi mật khẩu hoặc phân công nhiệm vụ.
          </div>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-sm uppercase tracking-wider ml-auto"
          >
            Đóng bảng thiết lập
          </button>
        </div>
      </div>
    </div>
  );
};
