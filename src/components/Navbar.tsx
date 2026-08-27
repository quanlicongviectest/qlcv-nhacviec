import React, { useState } from 'react';
import {
  Calendar as CalendarIcon,
  CheckSquare,
  LayoutDashboard,
  Kanban,
  Bell,
  Plus,
  Search,
  Volume2,
  VolumeX,
  Clock,
  Menu,
  X,
  Users,
  ShieldCheck,
  Zap,
  UserCheck,
  ChevronDown,
  User,
  LogOut,
  Settings,
  KeyRound,
  ShieldAlert,
  FolderCheck,
  Megaphone,
  HardDrive,
  Shield,
  Send,
} from 'lucide-react';
import { ViewMode, NotificationLog, AccountUser } from '../types';
import { soundManager } from '../utils/audio';
import { requestNotificationPermission, getNotificationPermission } from '../utils/notifications';

interface NavbarProps {
  currentView: ViewMode;
  onViewChange: (view: ViewMode) => void;
  onOpenNewTaskModal: () => void;
  onOpenUrgentDispatchModal: () => void;
  onOpenAccountManagementModal: () => void;
  onOpenAdminReminderModal?: () => void;
  onOpenSystemStorageModal?: () => void;
  onOpenSecurityUpgradeModal?: () => void;
  onOpenReminderCenter: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  notifications: NotificationLog[];
  onMarkNotificationRead: (id: string) => void;
  onClearAllNotifications: () => void;
  overdueCount: number;
  adminReminderCount?: number;
  currentUser: AccountUser;
  allUsers: AccountUser[];
  onSwitchUser: (user: AccountUser) => void;
  onLogout: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onViewChange,
  onOpenNewTaskModal,
  onOpenUrgentDispatchModal,
  onOpenAccountManagementModal,
  onOpenAdminReminderModal,
  onOpenSystemStorageModal,
  onOpenSecurityUpgradeModal,
  onOpenReminderCenter,
  searchQuery,
  onSearchChange,
  notifications = [],
  onMarkNotificationRead,
  onClearAllNotifications,
  overdueCount = 0,
  adminReminderCount = 0,
  currentUser,
  allUsers = [],
  onSwitchUser,
  onLogout,
}) => {
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission>(getNotificationPermission());

  const unreadNotifs = (notifications || []).filter((n) => !n.isRead);
  const isAdmin = currentUser.role === 'ADMIN';

  const handleRequestNotif = async () => {
    const perm = await requestNotificationPermission();
    setNotifPermission(perm);
  };

  const navItems: { id: ViewMode; label: string; icon: any }[] = [
    { id: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard },
    ...(isAdmin ? [{ id: 'members' as ViewMode, label: 'Tiến độ thành viên', icon: Users }] : []),
    { id: 'completed-summary', label: 'Tổng hợp hoàn thành', icon: FolderCheck },
    { id: 'calendar', label: 'Lịch công tác 24h', icon: CalendarIcon },
    { id: 'kanban', label: 'Bảng Kanban', icon: Kanban },
    { id: 'list', label: 'Danh sách việc', icon: CheckSquare },
  ];

  return (
    <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 transition-colors">
      <div className="w-full max-w-[1720px] mx-auto px-3 sm:px-5 lg:px-6">
        <div className="flex items-center justify-between h-16 gap-3">
          {/* Brand Logo */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={() => onViewChange('dashboard')}
              className="flex items-center gap-2.5 text-left group focus:outline-none"
            >
              <div className="w-9 h-9 rounded-sm bg-indigo-600 flex items-center justify-center text-white border border-indigo-700 shadow-2xs group-hover:bg-indigo-700 transition-colors">
                <CalendarIcon className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-base tracking-tight text-slate-900 dark:text-white uppercase">
                    Quản Lý Công Vụ
                  </span>
                  <span className={`text-[10px] uppercase font-bold tracking-widest px-1.5 py-0.2 rounded-xs text-white font-mono ${
                    isAdmin ? 'bg-indigo-600' : 'bg-emerald-600'
                  }`}>
                    {isAdmin ? 'ADMIN' : 'CÁN BỘ'}
                  </span>
                </div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium tracking-wide hidden sm:block">
                  Hệ thống theo dõi tiến độ & Lịch nhắc nhở 24h
                </p>
              </div>
            </button>
          </div>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-1 bg-slate-100 dark:bg-slate-800/90 p-1 rounded-sm border border-slate-200 dark:border-slate-700">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentView === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onViewChange(item.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xs text-xs font-bold transition-all ${
                    isActive
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 border border-slate-200/80 dark:border-slate-700 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-700/50'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                  {item.id === 'calendar' && overdueCount > 0 && (
                    <span className="ml-0.5 px-1.5 py-0.2 rounded-xs text-[10px] bg-rose-600 text-white font-bold">
                      {overdueCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Actions & Tools */}
          <div className="flex items-center gap-2">
            {/* Admin Direct Reminder Trigger */}
            {isAdmin && onOpenAdminReminderModal && (
              <button
                onClick={onOpenAdminReminderModal}
                className="hidden md:flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-sm bg-purple-600 hover:bg-purple-700 text-white active:scale-95 transition-all shadow-2xs uppercase tracking-wider"
                title="Phát thông báo nhắc nhở & Chỉ đạo từ Ban Quản trị đến thành viên"
              >
                <Megaphone className="w-3.5 h-3.5" />
                <span>Phát chỉ đạo</span>
              </button>
            )}

            {/* Urgent Dispatch Button (STRICTLY Admin Only) */}
            {isAdmin && (
              <button
                onClick={onOpenUrgentDispatchModal}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold rounded-sm bg-rose-600 hover:bg-rose-700 text-white active:scale-95 transition-all shadow-md uppercase tracking-wide animate-pulse"
                title="Quản trị viên phát lệnh giao nhiệm vụ khẩn cấp cho các thành viên"
              >
                <Zap className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Giao việc khẩn</span>
                <span className="sm:hidden">Khẩn</span>
              </button>
            )}

            {/* Create Task Button */}
            <button
              onClick={onOpenNewTaskModal}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-sm bg-indigo-600 hover:bg-indigo-700 text-white active:scale-95 transition-all shadow-2xs uppercase tracking-wider"
              title="Tạo mới nhiệm vụ / công việc"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Giao việc</span>
              <span className="sm:hidden">Tạo việc</span>
            </button>

            {/* Sound Toggle */}
            <button
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                soundManager.setEnabled(next);
                if (next) soundManager.playNotification();
              }}
              className="p-2 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-sm hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title={soundEnabled ? 'Âm thanh thông báo: Bật' : 'Âm thanh thông báo: Tắt'}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
            </button>

            {/* System Storage Path Quick Button */}
            {onOpenSystemStorageModal && (
              <button
                onClick={onOpenSystemStorageModal}
                className="p-2 text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-sm hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                title="Đường dẫn lưu trữ & Đồng bộ hệ thống"
              >
                <HardDrive className="w-4 h-4" />
              </button>
            )}

            {/* Security Upgrade Quick Button */}
            {onOpenSecurityUpgradeModal && (
              <button
                onClick={onOpenSecurityUpgradeModal}
                className="p-2 text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-400 rounded-sm hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                title="Nâng cấp bảo mật tài khoản & Đổi mật khẩu"
              >
                <Shield className="w-4 h-4" />
              </button>
            )}

            {/* Reminder Queue Center Button */}
            <button
              onClick={onOpenReminderCenter}
              className="p-2 text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-sm hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors relative"
              title="Trung tâm nhắc nhở & Lịch công tác 24h"
            >
              <Clock className="w-4 h-4" />
            </button>

            {/* Notification Bell Menu */}
            <div className="relative">
              <button
                onClick={() => setShowNotifMenu(!showNotifMenu)}
                className="p-2 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-sm hover:bg-slate-100 dark:hover:bg-slate-800 relative transition-colors"
                title="Thông báo hệ thống"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifs.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full ring-2 ring-white dark:ring-slate-900 animate-pulse" />
                )}
              </button>

              {showNotifMenu && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-slate-900 rounded-sm shadow-xl border border-slate-200 dark:border-slate-800 py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                  <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Bell className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                      <span className="font-bold text-xs uppercase tracking-wider text-slate-900 dark:text-white">
                        Hàng đợi thông báo ({notifications.length})
                      </span>
                    </div>
                    {notifications.length > 0 && (
                      <button
                        onClick={onClearAllNotifications}
                        className="text-[11px] text-slate-400 hover:text-rose-500 transition-colors"
                      >
                        Xóa tất cả
                      </button>
                    )}
                  </div>

                  {notifPermission !== 'granted' && (
                    <div className="p-2.5 mx-3 my-2 rounded bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-xs flex items-center justify-between gap-2">
                      <span className="text-indigo-900 dark:text-indigo-200 text-[11px]">
                        Bật Web Push để nhận chuông nhắc việc khi đóng tab
                      </span>
                      <button
                        onClick={handleRequestNotif}
                        className="px-2 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-[10px] font-bold shrink-0"
                      >
                        Bật ngay
                      </button>
                    </div>
                  )}

                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-slate-400 text-xs">
                        Không có thông báo nào trong hàng đợi
                      </div>
                    ) : (
                      notifications.map((notif) => (
                        <div
                          key={notif.id}
                          onClick={() => onMarkNotificationRead(notif.id)}
                          className={`p-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer text-xs space-y-1 ${
                            !notif.isRead ? 'bg-indigo-50/40 dark:bg-indigo-950/20' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-900 dark:text-white truncate max-w-[200px]">
                              {notif.taskTitle}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono">
                              {new Date(notif.timestamp).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false })}
                            </span>
                          </div>
                          <p className="text-slate-600 dark:text-slate-300 text-[11px] leading-relaxed">
                            {notif.message}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Active User Menu & Account Switcher */}
            <div className="relative">
              <button
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="flex items-center gap-2 p-1.5 rounded-sm hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors border border-transparent hover:border-slate-200 dark:hover:border-slate-700"
                title="Tài khoản cán bộ & Chuyển đổi hồ sơ"
              >
                <img
                  src={currentUser.avatar}
                  alt={currentUser.name}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover border border-slate-300 dark:border-slate-700"
                />
                <div className="text-left hidden md:block">
                  <div className="text-xs font-bold leading-tight text-slate-900 dark:text-white truncate max-w-[120px]">
                    {currentUser.name}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                    {currentUser.roleTitle}
                  </div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {showUserMenu && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 rounded-sm shadow-2xl border border-slate-200 dark:border-slate-800 py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                  {/* Current Active User Profile Banner */}
                  <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-850">
                    <div className="flex items-center gap-3">
                      <img
                        src={currentUser.avatar}
                        alt={currentUser.name}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-full object-cover border-2 border-indigo-600"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-extrabold text-xs text-slate-900 dark:text-white uppercase truncate">
                          {currentUser.name}
                        </div>
                        <div className="text-[10px] text-slate-500 font-medium truncate">
                          {currentUser.roleTitle} · {currentUser.department}
                        </div>
                        <div className="flex items-center gap-1 mt-1">
                          <span className={`px-1.5 py-0.2 rounded-xs text-[9px] font-extrabold uppercase font-mono text-white ${
                            isAdmin ? 'bg-indigo-600' : 'bg-emerald-600'
                          }`}>
                            {isAdmin ? 'QUẢN TRỊ VIÊN' : 'THÀNH VIÊN'}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            @{currentUser.username}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Actions List */}
                  <div className="p-2 border-b border-slate-100 dark:border-slate-800 space-y-1">
                    {/* Admin Reminder Direct Broadcast */}
                    {isAdmin && onOpenAdminReminderModal && (
                      <button
                        onClick={() => {
                          setShowUserMenu(false);
                          onOpenAdminReminderModal();
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-purple-50 dark:hover:bg-purple-950/50 rounded-xs transition-colors"
                      >
                        <span className="flex items-center gap-2">
                          <Megaphone className="w-3.5 h-3.5 text-purple-600" />
                          Phát chỉ đạo & Nhắc việc tới thành viên
                        </span>
                      </button>
                    )}

                    {/* Account Management (Admin only) */}
                    {isAdmin && (
                      <button
                        onClick={() => {
                          setShowUserMenu(false);
                          onOpenAccountManagementModal();
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-xs transition-colors"
                      >
                        <span className="flex items-center gap-2">
                          <Settings className="w-3.5 h-3.5 text-indigo-600" />
                          Quản lý 11 tài khoản & Phân quyền
                        </span>
                        <span className="text-[10px] font-mono text-indigo-600 font-bold bg-indigo-100 dark:bg-indigo-950 px-1.5 py-0.5 rounded-xs">
                          {allUsers.length}
                        </span>
                      </button>
                    )}

                    {/* Storage Path Config */}
                    {onOpenSystemStorageModal && (
                      <button
                        onClick={() => {
                          setShowUserMenu(false);
                          onOpenSystemStorageModal();
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xs transition-colors"
                      >
                        <span className="flex items-center gap-2">
                          <HardDrive className="w-3.5 h-3.5 text-indigo-500" />
                          Đường dẫn lưu trữ của hệ thống
                        </span>
                      </button>
                    )}

                    {/* Security & Password Upgrade */}
                    {onOpenSecurityUpgradeModal && (
                      <button
                        onClick={() => {
                          setShowUserMenu(false);
                          onOpenSecurityUpgradeModal();
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 rounded-xs transition-colors"
                      >
                        <span className="flex items-center gap-2">
                          <Shield className="w-3.5 h-3.5 text-emerald-600" />
                          Nâng cấp bảo mật & Đổi mật khẩu
                        </span>
                      </button>
                    )}
                  </div>

                  {/* User Actions & Log Out */}
                  <div className="p-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between px-3">
                    <span className="text-[10px] text-slate-400 font-mono">Phiên làm việc bảo mật</span>
                    <button
                      onClick={() => {
                        setShowUserMenu(false);
                        onLogout();
                      }}
                      className="text-xs text-rose-600 hover:text-rose-700 font-bold flex items-center gap-1 hover:underline"
                      title="Đăng xuất khỏi hệ thống"
                    >
                      <LogOut className="w-3.5 h-3.5" /> Đăng xuất
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Mobile Menu Toggle */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 space-y-2">
          <div className="mb-2">
            <input
              type="text"
              placeholder="Tìm công việc..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-sm text-slate-800 dark:text-slate-200 font-medium"
            />
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onViewChange(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between p-2.5 rounded-sm text-xs font-bold ${
                  isActive
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </div>
                {item.id === 'calendar' && overdueCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded-xs text-[10px] bg-rose-500 text-white font-bold">
                    {overdueCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
};

