import React, { useEffect } from 'react';
import {
  Bell,
  AlertTriangle,
  Flame,
  Clock,
  CheckCircle2,
  ListTodo,
  ArrowRight,
  ShieldCheck,
  UserCheck,
  Calendar,
  X,
  Target,
} from 'lucide-react';
import { Task, AccountUser } from '../types';
import { formatDateVietnamese, getRelativeTimeLabel, isOverdue } from '../utils/dateUtils';
import { soundManager } from '../utils/audio';

interface LoginPendingTaskReminderModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: AccountUser;
  tasks?: Task[];
  onSelectTask: (task: Task) => void;
  onViewAllPending: () => void;
}

export const LoginPendingTaskReminderModal: React.FC<LoginPendingTaskReminderModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  tasks = [],
  onSelectTask,
  onViewAllPending,
}) => {
  const safeTasks = tasks || [];
  const isAdmin = currentUser?.role === 'ADMIN';

  // For regular members: calculate personal tasks. For Admin: calculate personal or agency-wide pending tasks
  const relevantTasks = isAdmin
    ? safeTasks
    : safeTasks.filter((t) => (t.assignees || []).some((a) => a.id === currentUser?.id));

  const incompleteTasks = relevantTasks.filter((t) => t && t.status !== 'DONE');
  const totalIncomplete = incompleteTasks.length;

  const urgentIncomplete = incompleteTasks.filter(
    (t) => t && (t.priority === 'HIGH' || t.isUrgentDispatch)
  );

  const overdueIncomplete = incompleteTasks.filter((t) =>
    isOverdue(t.dueDate, t.dueTime)
  );

  const coreIncomplete = incompleteTasks.filter((t) => t.isCoreTask);
  const inProgressIncomplete = incompleteTasks.filter((t) => t.status === 'IN_PROGRESS');
  const todoIncomplete = incompleteTasks.filter((t) => t.status === 'TODO');

  // Play subtle reminder sound when modal opens
  useEffect(() => {
    if (isOpen) {
      soundManager.playNotification();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      id="login-reminder-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="login-reminder-modal-content"
        className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-sm shadow-2xl border border-slate-300 dark:border-slate-800 overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200"
      >
        {/* Header with official notice styling */}
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-4 sm:p-5 flex items-center justify-between border-b border-indigo-900/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-sm bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center text-indigo-300 shadow-inner">
              <Bell className="w-5 h-5 animate-bounce" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-extrabold uppercase font-mono tracking-widest px-1.5 py-0.2 rounded-xs bg-amber-500 text-slate-950">
                  NHẮC NHỞ ĐẦU PHIÊN
                </span>
                <span className="text-xs text-slate-300 font-mono">
                  {new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false })} (24h)
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight uppercase mt-0.5">
                Báo Cáo Công Việc Chưa Hoàn Thành
              </h2>
            </div>
          </div>

          <button
            id="close-login-reminder-btn"
            onClick={onClose}
            className="p-1.5 rounded-sm text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            title="Đóng thông báo"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* User Info Greeting */}
        <div className="px-4 py-3 bg-slate-50 dark:bg-slate-850 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <div className="p-1 rounded-xs bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
              {isAdmin ? <ShieldCheck className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400">Kính chào đồng chí: </span>
              <span className="font-extrabold text-slate-900 dark:text-white">
                {currentUser.name}
              </span>
              <span className="text-slate-500 dark:text-slate-400 font-medium ml-1">
                ({currentUser.roleTitle} · {currentUser.department})
              </span>
            </div>
          </div>
          <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 font-mono self-start sm:self-auto">
            {isAdmin ? '🛡️ Phân quyền: Ban Quản trị' : '👤 Phân quyền: Thành viên'}
          </span>
        </div>

        {/* Modal Scrollable Content */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-5 flex-1">
          {/* Main Incomplete Task Counter Summary */}
          <div className="p-4 rounded-sm bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/60 flex items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-bold uppercase tracking-wider text-indigo-900 dark:text-indigo-300">
                {isAdmin ? 'Tổng công việc chưa hoàn thành trong hệ thống' : 'Tổng khối lượng công việc của bạn chưa hoàn thành'}
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                Hệ thống tự động rà soát và đôn đốc các mốc thời gian nhiệm vụ công vụ theo giờ Việt Nam 24h.
              </p>
            </div>
            <div className="text-right shrink-0">
              <div className="text-3xl font-extrabold font-mono text-indigo-700 dark:text-indigo-400">
                {totalIncomplete}
              </div>
              <span className="text-[10px] font-bold text-slate-500 uppercase">Nhiệm vụ còn lại</span>
            </div>
          </div>

          {/* Breakdown By Work Category / Urgency Types */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {/* Urgent Dispatch / High Priority */}
            <div className="p-3 bg-rose-50 dark:bg-rose-950/40 rounded-sm border border-rose-200 dark:border-rose-900">
              <div className="flex items-center justify-between text-rose-700 dark:text-rose-400 mb-1">
                <span className="text-[11px] font-bold uppercase tracking-tight flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5" /> Khẩn cấp & Hỏa tốc
                </span>
                <span className="text-base font-extrabold font-mono">{urgentIncomplete.length}</span>
              </div>
              <p className="text-[10px] text-rose-600/80 dark:text-rose-400/80">Ưu tiên xử lý ngay trước</p>
            </div>

            {/* Overdue */}
            <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-sm border border-amber-200 dark:border-amber-900">
              <div className="flex items-center justify-between text-amber-700 dark:text-amber-400 mb-1">
                <span className="text-[11px] font-bold uppercase tracking-tight flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" /> Đã quá hạn
                </span>
                <span className="text-base font-extrabold font-mono">{overdueIncomplete.length}</span>
              </div>
              <p className="text-[10px] text-amber-600/80 dark:text-amber-400/80">Cần nộp kết quả gấp</p>
            </div>

            {/* Core Continuous Tasks */}
            <div className="p-3 bg-purple-50 dark:bg-purple-950/40 rounded-sm border border-purple-200 dark:border-purple-900">
              <div className="flex items-center justify-between text-purple-700 dark:text-purple-400 mb-1">
                <span className="text-[11px] font-bold uppercase tracking-tight flex items-center gap-1">
                  <Target className="w-3.5 h-3.5" /> Việc trọng tâm
                </span>
                <span className="text-base font-extrabold font-mono">{coreIncomplete.length}</span>
              </div>
              <p className="text-[10px] text-purple-600/80 dark:text-purple-400/80">Chuyên đề xuyên suốt</p>
            </div>

            {/* In Progress */}
            <div className="p-3 bg-blue-50 dark:bg-blue-950/40 rounded-sm border border-blue-200 dark:border-blue-900">
              <div className="flex items-center justify-between text-blue-700 dark:text-blue-400 mb-1">
                <span className="text-[11px] font-bold uppercase tracking-tight flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> Đang tiến hành
                </span>
                <span className="text-base font-extrabold font-mono">{inProgressIncomplete.length}</span>
              </div>
              <p className="text-[10px] text-blue-600/80 dark:text-blue-400/80">Đang triển khai xử lý</p>
            </div>

            {/* To Do / Not Started */}
            <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-sm border border-slate-200 dark:border-slate-700 col-span-2 sm:col-span-2">
              <div className="flex items-center justify-between text-slate-700 dark:text-slate-300 mb-1">
                <span className="text-[11px] font-bold uppercase tracking-tight flex items-center gap-1">
                  <ListTodo className="w-3.5 h-3.5" /> Chưa bắt đầu (Cần làm)
                </span>
                <span className="text-base font-extrabold font-mono">{todoIncomplete.length}</span>
              </div>
              <p className="text-[10px] text-slate-500">Các hồ sơ, công văn mới được phân công</p>
            </div>
          </div>

          {/* Urgent / Key Incomplete Tasks Preview List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-rose-600" />
                Các nhiệm vụ cần lưu ý hoàn thành sớm
              </h3>
              <button
                onClick={() => {
                  onClose();
                  onViewAllPending();
                }}
                className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
              >
                Xem tất cả ({totalIncomplete}) <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            {incompleteTasks.length === 0 ? (
              <div className="p-6 text-center bg-emerald-50 dark:bg-emerald-950/30 rounded-sm border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs">
                <CheckCircle2 className="w-6 h-6 mx-auto mb-1 text-emerald-600" />
                <span className="font-bold">Tuyệt vời!</span> Đồng chí hiện tại đã hoàn thành toàn bộ các công việc được giao.
              </div>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {incompleteTasks.slice(0, 4).map((task) => {
                  const timeLabel = getRelativeTimeLabel(task.dueDate);
                  return (
                    <div
                      key={task.id}
                      onClick={() => {
                        onClose();
                        onSelectTask(task);
                      }}
                      className="p-3 bg-slate-50 hover:bg-slate-100 dark:bg-slate-850 dark:hover:bg-slate-800 rounded-sm border border-slate-200 dark:border-slate-750 transition-all cursor-pointer flex items-center justify-between gap-3 group"
                    >
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {task.isUrgentDispatch && (
                            <span className="px-1.5 py-0.2 text-[9px] font-extrabold uppercase rounded-xs bg-rose-600 text-white font-mono">
                              ⚡ KHẨN
                            </span>
                          )}
                          <span className="px-1.5 py-0.2 text-[9px] font-bold uppercase rounded-xs bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                            {task.category}
                          </span>
                          <span className={`text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-xs ${
                            task.status === 'IN_PROGRESS'
                              ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                              : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                          }`}>
                            {task.status === 'IN_PROGRESS' ? 'Đang làm' : 'Chưa làm'}
                          </span>
                        </div>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate group-hover:text-indigo-600 transition-colors">
                          {task.title}
                        </h4>
                      </div>

                      <div className="text-right shrink-0 space-y-1">
                        <div className={`px-2 py-0.5 rounded-sm border text-[10px] font-semibold inline-flex items-center gap-1 ${timeLabel.color}`}>
                          <Calendar className="w-3 h-3" />
                          {formatDateVietnamese(task.dueDate)}
                        </div>
                        {task.dueTime && (
                          <div className="text-[10px] font-mono font-bold text-slate-500">
                            {task.dueTime} (24h)
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-slate-50 dark:bg-slate-850 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
          <button
            id="view-all-pending-btn"
            onClick={() => {
              onClose();
              onViewAllPending();
            }}
            className="w-full sm:w-auto px-4 py-2 bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 font-bold text-xs rounded-sm transition-colors uppercase tracking-wider"
          >
            Xem danh sách nhiệm vụ cần làm
          </button>

          <button
            id="acknowledge-login-reminder-btn"
            onClick={onClose}
            className="w-full sm:w-auto px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs rounded-sm transition-all shadow-md uppercase tracking-wider flex items-center justify-center gap-2 active:scale-95"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Tôi đã nắm rõ · Bắt đầu làm việc</span>
          </button>
        </div>
      </div>
    </div>
  );
};
