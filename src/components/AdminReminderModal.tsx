import React, { useState } from 'react';
import {
  BellRing,
  Send,
  Users,
  User,
  AlertTriangle,
  Clock,
  CheckCircle2,
  X,
  FileText,
  Radio,
  Zap,
  Sparkles,
  ShieldCheck,
  History,
  Check,
} from 'lucide-react';
import { AccountUser, Task, AdminReminderMessage } from '../types';
import { soundManager } from '../utils/audio';
import { triggerBrowserNotification } from '../utils/notifications';

interface AdminReminderModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: AccountUser;
  allUsers?: AccountUser[];
  tasks?: Task[];
  reminders?: AdminReminderMessage[];
  onSendReminder: (reminder: Omit<AdminReminderMessage, 'id' | 'createdAt' | 'isAcknowledgedBy'>) => void;
}

export const AdminReminderModal: React.FC<AdminReminderModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  allUsers = [],
  tasks = [],
  reminders = [],
  onSendReminder,
}) => {
  const [activeTab, setActiveTab] = useState<'create' | 'history'>('create');
  const [targetType, setTargetType] = useState<'ALL' | 'SPECIFIC'>('ALL');
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [priority, setPriority] = useState<'URGENT' | 'HIGH' | 'NORMAL'>('HIGH');
  const [relatedTaskId, setRelatedTaskId] = useState('');
  const [sendSuccessNotice, setSendSuccessNotice] = useState(false);

  if (!isOpen) return null;

  const safeUsers = allUsers || [];
  const memberUsers = safeUsers.filter((u) => u.id !== currentUser.id);

  const quickTemplates = [
    {
      title: 'Đôn đốc báo cáo tiến độ định kỳ tuần',
      content:
        'Yêu cầu các đồng chí chuyên viên khẩn trương rà soát kết quả các đầu việc trong tuần, cập nhật tỷ lệ hoàn thành và nộp hồ sơ minh chứng trước 16h30 hôm nay để phục vụ họp giao ban Lãnh đạo.',
      priority: 'HIGH' as const,
    },
    {
      title: 'HỎA TỐC: Xử lý hồ sơ công văn đến hạn trong ngày',
      content:
        'Đề nghị đồng chí phụ trách xử lý dứt điểm các hồ sơ tồn đọng đến hạn trả kết quả, không để phát sinh tình trạng chậm muộn gây ảnh hưởng đến chỉ số CCHC của cơ quan.',
      priority: 'URGENT' as const,
    },
    {
      title: 'Đôn đốc triển khai nhiệm vụ Đề án 06 và Chuyển đổi số',
      content:
        'Nhắc nhở bộ phận chuyên trách tập trung hoàn thành các chỉ tiêu số hóa dữ liệu công dân và tích hợp dữ liệu chuyên ngành theo đúng tiến độ kế hoạch.',
      priority: 'NORMAL' as const,
    },
    {
      title: 'Triệu tập họp đột xuất rà soát nhiệm vụ trọng tâm',
      content:
        'Ban Lãnh đạo triệu tập cuộc họp ngắn vào lúc 14h00 tại Phòng Họp số 1 để nghe báo cáo tiến độ giải quyết các nhiệm vụ trọng tâm được giao.',
      priority: 'URGENT' as const,
    },
  ];

  const handleApplyTemplate = (tmpl: (typeof quickTemplates)[0]) => {
    setTitle(tmpl.title);
    setContent(tmpl.content);
    setPriority(tmpl.priority);
  };

  const handleToggleUserSelection = (userId: string) => {
    setSelectedUserIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleSelectAllMembers = () => {
    if (selectedUserIds.length === memberUsers.length) {
      setSelectedUserIds([]);
    } else {
      setSelectedUserIds(memberUsers.map((u) => u.id));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;

    if (targetType === 'SPECIFIC' && selectedUserIds.length === 0) {
      alert('Vui lòng chọn ít nhất 1 thành viên nhận lời nhắc nhở.');
      return;
    }

    const targetUserNames =
      targetType === 'ALL'
        ? ['Toàn thể thành viên cơ quan']
        : memberUsers
            .filter((u) => selectedUserIds.includes(u.id))
            .map((u) => u.name);

    const relatedTask = tasks.find((t) => t.id === relatedTaskId);

    onSendReminder({
      senderId: currentUser.id,
      senderName: currentUser.name,
      senderRoleTitle: currentUser.roleTitle,
      targetType,
      targetUserIds: targetType === 'ALL' ? ['ALL'] : selectedUserIds,
      targetUserNames,
      title: title.trim(),
      content: content.trim(),
      priority,
      relatedTaskId: relatedTaskId || undefined,
      relatedTaskTitle: relatedTask?.title,
    });

    // Play chime sound
    soundManager.playUrgentAlert();
    triggerBrowserNotification(`🔔 CHỈ ĐẠO BAN QUẢN TRỊ: ${title.trim()}`, {
      body: content.trim(),
    });

    setSendSuccessNotice(true);
    setTimeout(() => {
      setSendSuccessNotice(false);
      setTitle('');
      setContent('');
      setSelectedUserIds([]);
      setRelatedTaskId('');
      setActiveTab('history');
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 w-full max-w-4xl rounded-sm shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-6 animate-in fade-in zoom-in duration-150">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-gradient-to-r from-slate-900 to-indigo-950 text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-sm bg-rose-600 flex items-center justify-center text-white shadow-md shrink-0">
              <BellRing className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-extrabold uppercase tracking-tight text-white">
                  Phát Lời Nhắc Nhở & Chỉ Đạo Công Vụ (Ban Quản Trị)
                </h2>
                <span className="px-2 py-0.5 rounded-xs bg-rose-500/30 text-rose-300 border border-rose-400/40 text-[10px] font-bold font-mono">
                  DIRECTIVE DISPATCH
                </span>
              </div>
              <p className="text-xs text-indigo-200">
                Xuất phát trực tiếp từ tài khoản Lãnh đạo/Admin đến tài khoản các thành viên chuyên môn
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

        {/* Tab Selection */}
        <div className="flex items-center justify-between px-5 bg-slate-50 dark:bg-slate-850 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('create')}
              className={`px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all flex items-center gap-2 ${
                activeTab === 'create'
                  ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 bg-white dark:bg-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Send className="w-3.5 h-3.5" /> Soạn & Phát thông báo nhắc nhở
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all flex items-center gap-2 ${
                activeTab === 'history'
                  ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 bg-white dark:bg-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <History className="w-3.5 h-3.5" /> Lịch sử chỉ đạo đã phát ({reminders.length})
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-5 max-h-[72vh] overflow-y-auto space-y-5">
          {sendSuccessNotice && (
            <div className="p-4 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 rounded-sm text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center gap-2 animate-in fade-in">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>Lời nhắc nhở và thông báo chỉ đạo đã được phát thành công tới các tài khoản thành viên!</span>
            </div>
          )}

          {activeTab === 'create' ? (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Quick Template Selector */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Mẫu chỉ đạo & Đôn đốc chuẩn (Bấm để điền nhanh)</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {quickTemplates.map((tmpl, idx) => (
                    <button
                      type="button"
                      key={idx}
                      onClick={() => handleApplyTemplate(tmpl)}
                      className="p-2.5 text-left border border-slate-200 dark:border-slate-750 bg-slate-50/80 dark:bg-slate-800/80 hover:border-indigo-400 dark:hover:border-indigo-500 rounded-sm text-xs group transition-all"
                    >
                      <div className="font-bold text-slate-800 dark:text-slate-200 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 flex items-center justify-between">
                        <span className="truncate">{tmpl.title}</span>
                        <span
                          className={`text-[9px] px-1.5 py-0.2 rounded-xs font-mono font-bold ${
                            tmpl.priority === 'URGENT'
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                              : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
                          }`}
                        >
                          {tmpl.priority === 'URGENT' ? 'HỎA TỐC' : 'QUAN TRỌNG'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 line-clamp-2 mt-1">{tmpl.content}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Priority & Target Audience */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Priority Selection */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Mức độ ưu tiên / Cấp độ chỉ đạo <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setPriority('NORMAL')}
                      className={`p-2 rounded-sm border text-xs font-bold uppercase tracking-wide transition-all ${
                        priority === 'NORMAL'
                          ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      Thường nhật
                    </button>
                    <button
                      type="button"
                      onClick={() => setPriority('HIGH')}
                      className={`p-2 rounded-sm border text-xs font-bold uppercase tracking-wide transition-all ${
                        priority === 'HIGH'
                          ? 'border-amber-500 bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      Quan trọng
                    </button>
                    <button
                      type="button"
                      onClick={() => setPriority('URGENT')}
                      className={`p-2 rounded-sm border text-xs font-bold uppercase tracking-wide transition-all ${
                        priority === 'URGENT'
                          ? 'border-rose-600 bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300 ring-2 ring-rose-500'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      🔥 Hỏa tốc
                    </button>
                  </div>
                </div>

                {/* Target Scope */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Phạm vi gửi thông báo <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setTargetType('ALL')}
                      className={`p-2 rounded-sm border text-xs font-bold uppercase tracking-wide transition-all flex items-center justify-center gap-1.5 ${
                        targetType === 'ALL'
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Users className="w-3.5 h-3.5" /> Toàn thể thành viên
                    </button>
                    <button
                      type="button"
                      onClick={() => setTargetType('SPECIFIC')}
                      className={`p-2 rounded-sm border text-xs font-bold uppercase tracking-wide transition-all flex items-center justify-center gap-1.5 ${
                        targetType === 'SPECIFIC'
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <User className="w-3.5 h-3.5" /> Chọn từng cán bộ ({selectedUserIds.length})
                    </button>
                  </div>
                </div>
              </div>

              {/* Specific Member Selector Grid (if targetType === 'SPECIFIC') */}
              {targetType === 'SPECIFIC' && (
                <div className="p-3 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 rounded-sm space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-800 dark:text-slate-200">
                      Chọn các thành viên nhận lời nhắc ({selectedUserIds.length}/{memberUsers.length}):
                    </span>
                    <button
                      type="button"
                      onClick={handleSelectAllMembers}
                      className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      {selectedUserIds.length === memberUsers.length ? 'Bỏ chọn tất cả' : 'Chọn tất cả cán bộ'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-48 overflow-y-auto">
                    {memberUsers.map((user) => {
                      const isSelected = selectedUserIds.includes(user.id);
                      return (
                        <div
                          key={user.id}
                          onClick={() => handleToggleUserSelection(user.id)}
                          className={`p-2 rounded-sm border cursor-pointer flex items-center gap-2 text-xs transition-all ${
                            isSelected
                              ? 'bg-indigo-50/80 dark:bg-indigo-950/60 border-indigo-500 text-indigo-900 dark:text-indigo-200'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                          }`}
                        >
                          <div
                            className={`w-4 h-4 rounded-xs border flex items-center justify-center shrink-0 ${
                              isSelected
                                ? 'bg-indigo-600 border-indigo-600 text-white'
                                : 'border-slate-400'
                            }`}
                          >
                            {isSelected && <Check className="w-3 h-3" />}
                          </div>
                          <img
                            src={user.avatar}
                            alt={user.name}
                            referrerPolicy="no-referrer"
                            className="w-6 h-6 rounded-full object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-bold truncate text-[11px]">{user.name}</div>
                            <div className="text-[10px] text-slate-400 truncate">{user.specialty}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Title */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Tiêu đề lời nhắc nhở / Chỉ đạo <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="VD: Đôn đốc nộp báo cáo tuần, Hỏa tốc xử lý hồ sơ thủ tục Một cửa..."
                  className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-sm text-sm text-slate-900 dark:text-white font-medium focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              {/* Content / Directive Text */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Nội dung chỉ đạo chi tiết <span className="text-rose-500">*</span>
                </label>
                <textarea
                  required
                  rows={4}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Ghi rõ nội dung chỉ đạo, thời hạn yêu cầu hoàn thành, trách nhiệm của các đồng chí..."
                  className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-sm text-xs text-slate-900 dark:text-white leading-relaxed focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              {/* Attach related task if any */}
              {tasks.length > 0 && (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Gắn kèm hồ sơ nhiệm vụ liên quan (Tùy chọn)
                  </label>
                  <select
                    value={relatedTaskId}
                    onChange={(e) => setRelatedTaskId(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-sm text-xs text-slate-800 dark:text-slate-200"
                  >
                    <option value="">-- Không gắn kèm nhiệm vụ --</option>
                    {tasks.map((task) => (
                      <option key={task.id} value={task.id}>
                        [{task.category}] {task.title} (Hạn: {task.dueDate})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Footer Buttons */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>Phát từ tài khoản Quản trị viên: {currentUser.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-sm"
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white text-xs font-extrabold uppercase tracking-wider rounded-sm shadow-md transition-all flex items-center gap-2"
                  >
                    <Send className="w-4 h-4" />
                    <span>Phát lệnh nhắc nhở ngay</span>
                  </button>
                </div>
              </div>
            </form>
          ) : (
            /* History Tab */
            <div className="space-y-3">
              {reminders.length === 0 ? (
                <div className="p-12 text-center text-slate-400 text-xs border border-dashed border-slate-200 dark:border-slate-800 rounded-sm space-y-2">
                  <BellRing className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
                  <p className="font-bold">Chưa có lời nhắc nhở nào được phát ra từ Ban Quản trị</p>
                  <p className="text-[11px] text-slate-500">
                    Bấm tab "Soạn & Phát thông báo nhắc nhở" để gửi chỉ đạo tới các thành viên.
                  </p>
                </div>
              ) : (
                reminders.map((r) => (
                  <div
                    key={r.id}
                    className="p-4 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 rounded-sm space-y-2"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-xs font-mono uppercase text-white ${
                            r.priority === 'URGENT'
                              ? 'bg-rose-600'
                              : r.priority === 'HIGH'
                              ? 'bg-amber-600'
                              : 'bg-blue-600'
                          }`}
                        >
                          {r.priority === 'URGENT' ? 'HỎA TỐC' : r.priority === 'HIGH' ? 'QUAN TRỌNG' : 'THƯỜNG NHẬT'}
                        </span>
                        <h4 className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white">
                          {r.title}
                        </h4>
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(r.createdAt).toLocaleString('vi-VN')}
                      </div>
                    </div>

                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed pl-2 border-l-2 border-indigo-500">
                      {r.content}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-750 text-[11px] text-slate-500">
                      <div className="flex items-center gap-2">
                        <span>
                          Người phát: <strong>{r.senderName}</strong> ({r.senderRoleTitle})
                        </span>
                        <span>•</span>
                        <span>
                          Gửi tới:{' '}
                          <strong className="text-indigo-600 dark:text-indigo-400">
                            {r.targetType === 'ALL'
                              ? 'Toàn thể thành viên cơ quan'
                              : r.targetUserNames?.join(', ') || 'Thành viên được chỉ định'}
                          </strong>
                        </span>
                      </div>

                      {r.isAcknowledgedBy && r.isAcknowledgedBy.length > 0 && (
                        <div className="flex items-center gap-1 text-emerald-600 font-bold text-[10px]">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Đã có {r.isAcknowledgedBy.length} cán bộ xác nhận tiếp nhận</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
