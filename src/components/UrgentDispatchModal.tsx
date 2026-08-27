import React, { useState, useRef } from 'react';
import {
  Zap,
  X,
  AlertTriangle,
  Clock,
  Calendar,
  Users,
  CheckCircle2,
  Bell,
  Volume2,
  FileText,
  Tag,
  Send,
  Sparkles,
  Paperclip,
  Upload,
  Download,
  Trash2,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import { Task, Assignee, AccountUser, TaskPriority, TaskAttachment } from '../types';
import { INITIAL_USERS, CATEGORIES } from '../mockData';
import { soundManager } from '../utils/audio';
import {
  MAX_FILE_SIZE_BYTES,
  MAX_FILE_SIZE_MB,
  formatBytes,
  validateFileSize,
  processUploadedFile,
  downloadAttachment,
} from '../utils/fileUpload';

interface UrgentDispatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: AccountUser;
  onDispatchUrgentTask: (taskData: Partial<Task>) => void;
}

export const UrgentDispatchModal: React.FC<UrgentDispatchModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onDispatchUrgentTask,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Giao nhiệm vụ đột xuất');
  const [selectedAssigneeIds, setSelectedAssigneeIds] = useState<string[]>([]);
  const [dueHoursOffset, setDueHoursOffset] = useState<number>(2); // 2 hours by default
  const [customDueTime, setCustomDueTime] = useState('17:00');
  const [customDueDate, setCustomDueDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [urgentChecklist, setUrgentChecklist] = useState<string[]>([
    'Tiếp nhận yêu cầu chỉ đạo khẩn cấp',
    'Triển khai thực hiện & xử lý ngay',
    'Báo cáo kết quả trực tiếp cho Quản trị viên',
  ]);
  const [newCheckItem, setNewCheckItem] = useState('');
  const [autoReminder15m, setAutoReminder15m] = useState(true);
  const [autoReminderAtDue, setAutoReminderAtDue] = useState(true);

  // Attachments (50MB Limit)
  const [attachments, setAttachments] = useState<TaskAttachment[]>([]);
  const [fileUploadError, setFileUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
              Quyền hạn chỉ đạo khẩn cấp
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Chức năng phát lệnh chỉ đạo khẩn cấp và giao việc trực tiếp hỏa tốc chỉ dành cho Ban Quản trị chung.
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

  // Preset urgent quick templates
  const applyTemplate = (tpl: { title: string; desc: string; cat: string; hours: number }) => {
    setTitle(tpl.title);
    setDescription(tpl.desc);
    setCategory(tpl.cat);
    setDueHoursOffset(tpl.hours);
  };

  const handleToggleAssignee = (id: string) => {
    if (selectedAssigneeIds.includes(id)) {
      setSelectedAssigneeIds(selectedAssigneeIds.filter((item) => item !== id));
    } else {
      setSelectedAssigneeIds([...selectedAssigneeIds, id]);
    }
  };

  const handleSelectAllMembers = () => {
    const memberIds = INITIAL_USERS.filter((u) => u.role === 'MEMBER').map((u) => u.id);
    if (selectedAssigneeIds.length === memberIds.length) {
      setSelectedAssigneeIds([]);
    } else {
      setSelectedAssigneeIds(memberIds);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setFileUploadError(null);

    const uploaderName = `${currentUser.name} (${currentUser.roleTitle})`;
    const newAtts: TaskAttachment[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const res = await processUploadedFile(file, uploaderName, 'DISPATCH_DOC');
      if (res.error) {
        setFileUploadError(res.error);
        return;
      }
      if (res.attachment) {
        newAtts.push(res.attachment);
      }
    }

    setAttachments((prev) => [...prev, ...newAtts]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleRemoveAttachment = (id: string) => {
    setAttachments(attachments.filter((a) => a.id !== id));
  };

  const handleAddChecklist = () => {
    if (newCheckItem.trim()) {
      setUrgentChecklist([...urgentChecklist, newCheckItem.trim()]);
      setNewCheckItem('');
    }
  };

  const handleRemoveChecklist = (index: number) => {
    setUrgentChecklist(urgentChecklist.filter((_, i) => i !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    // Selected assignees
    const assignedUsers = INITIAL_USERS.filter((u) => selectedAssigneeIds.includes(u.id)).map((u) => ({
      id: u.id,
      name: u.name,
      avatar: u.avatar,
      email: u.email,
      role: u.roleTitle,
      userRole: u.role,
      department: u.department,
      phone: u.phone,
    }));

    // Setup reminders
    const reminders: any[] = [];
    if (autoReminder15m) {
      reminders.push({
        id: `rem-urg-15m-${Date.now()}`,
        taskId: '',
        remindAt: new Date(Date.now() + 1000 * 60 * 15).toISOString(),
        isSent: false,
        channel: 'WEB_PUSH',
        offsetMinutes: 15,
        label: 'Cảnh báo khẩn cấp trước 15 phút',
      });
    }
    if (autoReminderAtDue) {
      reminders.push({
        id: `rem-urg-due-${Date.now()}`,
        taskId: '',
        remindAt: new Date(Date.now() + 1000 * 60 * 60 * dueHoursOffset).toISOString(),
        isSent: false,
        channel: 'WEB_PUSH',
        offsetMinutes: 0,
        label: 'Hạn chót nhiệm vụ khẩn cấp',
      });
    }

    const newTaskData: Partial<Task> = {
      title: title.startsWith('⚡ [KHẨN CẤP]') ? title : `⚡ [KHẨN CẤP] ${title}`,
      description: description || 'Nhiệm vụ đột xuất được chỉ đạo khẩn cấp từ Quản trị chung.',
      status: 'TODO',
      priority: 'HIGH',
      category,
      tags: ['Hỏa tốc', 'Khẩn cấp', 'Ban Giám Đốc'],
      assignees: assignedUsers.length > 0 ? assignedUsers : [currentUser as unknown as Assignee],
      startDate: new Date().toISOString().split('T')[0],
      dueDate: customDueDate,
      dueTime: customDueTime,
      isUrgentDispatch: true,
      dispatchedBy: `${currentUser.name} (${currentUser.roleTitle})`,
      attachments: attachments,
      proofAttachments: [],
      subtasks: urgentChecklist.map((item, idx) => ({
        id: `sub-urg-${Date.now()}-${idx}`,
        title: item,
        completed: false,
      })),
      reminders,
      estimatedHours: dueHoursOffset,
      createdAt: new Date().toISOString(),
      isLocked: true,
    };

    onDispatchUrgentTask(newTaskData);
    soundManager.playAlarm();
    onClose();
  };

  const memberUsers = INITIAL_USERS.filter((u) => u.role === 'MEMBER');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-3xl bg-white dark:bg-slate-900 rounded-sm border-2 border-rose-600 shadow-2xl overflow-hidden my-6">
        {/* Header with High-Contrast Emergency Badge */}
        <div className="bg-gradient-to-r from-rose-600 to-rose-700 p-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xs bg-white/20 text-white animate-pulse">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono uppercase px-1.5 py-0.2 bg-white text-rose-700 font-extrabold rounded-xs tracking-wider">
                  BAN QUẢN TRỊ CHỈ ĐẠO
                </span>
                <span className="text-xs text-rose-100 font-medium">Hỏa tốc & Ưu tiên cao nhất</span>
              </div>
              <h2 className="text-base sm:text-lg font-black tracking-tight uppercase mt-0.5">
                Giao Nhiệm Vụ Khẩn Cấp Kèm Hồ Sơ Chỉ Đạo
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-sm text-rose-100 hover:text-white hover:bg-rose-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Template Presets */}
        <div className="bg-rose-50 dark:bg-rose-950/40 p-3 border-b border-rose-200 dark:border-rose-900">
          <div className="text-[11px] font-bold uppercase tracking-wider text-rose-800 dark:text-rose-300 mb-1.5 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5" /> Mẫu chỉ đạo nhanh (1 chạm):
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              {
                title: 'Báo cáo đột xuất số liệu cho Ban Lãnh Đạo',
                desc: 'Yêu cầu trích xuất toàn bộ số liệu thống kê trong ngày, tổng hợp và nộp lại trước giờ giao ban.',
                cat: 'Báo cáo đột xuất',
                hours: 2,
              },
              {
                title: 'Xử lý công văn hỏa tốc cấp trên chuyển về',
                desc: 'Nghiên cứu văn bản chỉ đạo khẩn cấp, soạn thảo phương án phản hồi và trình ký duyệt ngay.',
                cat: 'Công văn',
                hours: 3,
              },
              {
                title: 'Nhiệm vụ đột xuất: Phối hợp kiểm tra hiện trường',
                desc: 'Thành lập tổ công tác kiểm tra thực địa, lập biên bản ghi nhận hiện trạng và báo cáo trực tiếp.',
                cat: 'Giao nhiệm vụ đột xuất',
                hours: 4,
              },
            ].map((tpl, i) => (
              <button
                key={i}
                type="button"
                onClick={() => applyTemplate(tpl)}
                className="text-[11px] bg-white dark:bg-slate-800 text-rose-700 dark:text-rose-300 px-2.5 py-1 rounded-sm border border-rose-200 dark:border-rose-800 hover:border-rose-500 font-medium transition-colors text-left"
              >
                + {tpl.title}
              </button>
            ))}
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* File Upload Error */}
          {fileUploadError && (
            <div className="p-3 rounded-sm bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-900 flex items-center gap-2 text-xs text-rose-700 dark:text-rose-300 font-semibold">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{fileUploadError}</span>
            </div>
          )}

          {/* Title */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Tiêu đề nhiệm vụ khẩn cấp <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Báo cáo đột xuất tiến độ giải ngân / Xử lý công văn hỏa tốc..."
              className="w-full px-3 py-2 text-sm font-semibold bg-white dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-700 rounded-sm text-slate-900 dark:text-white focus:outline-none focus:border-rose-600 focus:ring-1 focus:ring-rose-600"
            />
          </div>

          {/* Assign to 9 Members Selection Grid */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                Chỉ định thành viên nhận lệnh ({selectedAssigneeIds.length}/9 thành viên)
              </label>
              <button
                type="button"
                onClick={handleSelectAllMembers}
                className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                {selectedAssigneeIds.length === memberUsers.length ? 'Bỏ chọn tất cả' : 'Chọn toàn bộ 9 thành viên'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-slate-50 dark:bg-slate-850 p-2.5 rounded-sm border border-slate-200 dark:border-slate-750 max-h-48 overflow-y-auto">
              {memberUsers.map((member) => {
                const isSelected = selectedAssigneeIds.includes(member.id);
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => handleToggleAssignee(member.id)}
                    className={`flex items-center gap-2 p-2 rounded-sm border text-left transition-all ${
                      isSelected
                        ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-500 ring-1 ring-indigo-500 text-indigo-950 dark:text-indigo-200 font-bold'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-400'
                    }`}
                  >
                    <img
                      src={member.avatar}
                      alt={member.name}
                      referrerPolicy="no-referrer"
                      className="w-6 h-6 rounded-xs object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs truncate font-semibold">{member.name}</div>
                      <div className="text-[10px] text-slate-400 truncate">{member.department}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Description / Specific Directives */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Chỉ đạo chi tiết & Yêu cầu thực hiện
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ghi rõ yêu cầu cụ thể, mốc báo cáo, tài liệu đính kèm và người phối hợp..."
              className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-sm text-slate-900 dark:text-white focus:outline-none focus:border-rose-600"
            />
          </div>

          {/* Category & Deadlines */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Phân loại nhiệm vụ
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-sm text-slate-900 dark:text-white focus:outline-none focus:border-rose-600 font-semibold"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Hạn chót ngày
              </label>
              <input
                type="date"
                value={customDueDate}
                onChange={(e) => setCustomDueDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-sm text-slate-900 dark:text-white focus:outline-none focus:border-rose-600 font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Giờ hoàn thành khẩn
              </label>
              <input
                type="time"
                value={customDueTime}
                onChange={(e) => setCustomDueTime(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-sm text-slate-900 dark:text-white focus:outline-none focus:border-rose-600 font-semibold"
              />
            </div>
          </div>

          {/* ĐÍNH KÈM VĂN BẢN, HỒ SƠ CHỈ ĐẠO (TỐI ĐA 50MB) */}
          <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Paperclip className="w-3.5 h-3.5 text-rose-600" />
                Văn bản, hồ sơ đính kèm ({attachments.length} tệp)
              </label>
              <span className="text-[10px] text-slate-400 font-mono">Tối đa 50MB / tệp</span>
            </div>

            {attachments.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="p-2.5 rounded-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-rose-600 shrink-0" />
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 dark:text-white truncate" title={att.name}>
                          {att.name}
                        </p>
                        <p className="text-[10px] text-slate-400 font-mono">{formatBytes(att.size)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => downloadAttachment(att)}
                        title="Tải về"
                        className="p-1 text-slate-500 hover:text-slate-800"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveAttachment(att.id)}
                        title="Xóa"
                        className="p-1 text-rose-500 hover:text-rose-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                multiple
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-2 px-3 border border-dashed border-rose-300 dark:border-rose-800 hover:border-rose-500 rounded-sm text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50/50 dark:bg-rose-950/20 flex items-center justify-center gap-2 transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>+ Đính kèm công văn, văn bản hỏa tốc, tài liệu hồ sơ (Tối đa 50MB)</span>
              </button>
            </div>
          </div>

          {/* Urgent Checklist Steps */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
              Các bước đầu mục công việc bắt buộc ({urgentChecklist.length})
            </label>
            <div className="space-y-1.5 mb-2">
              {urgentChecklist.map((step, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-2 p-2 rounded-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-xs bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 font-mono font-bold flex items-center justify-center text-[10px]">
                      {idx + 1}
                    </span>
                    <span className="font-medium text-slate-800 dark:text-slate-200">{step}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveChecklist(idx)}
                    className="text-slate-400 hover:text-rose-600 p-0.5"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Thêm đầu mục kiểm tra tiến độ..."
                value={newCheckItem}
                onChange={(e) => setNewCheckItem(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddChecklist();
                  }
                }}
                className="flex-1 px-3 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-sm text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={handleAddChecklist}
                className="px-3 py-1.5 bg-slate-800 text-white rounded-sm text-xs font-semibold hover:bg-slate-700"
              >
                + Thêm
              </button>
            </div>
          </div>

          {/* High-frequency Automated Alerts */}
          <div className="p-3 rounded-sm bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-amber-600" /> Tự động kích hoạt chuông & Thông báo Web Push:
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700 dark:text-slate-300">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoReminder15m}
                  onChange={(e) => setAutoReminder15m(e.target.checked)}
                  className="rounded-xs text-rose-600 focus:ring-rose-500"
                />
                <span>Cảnh báo hỏa tốc sau 15 phút</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoReminderAtDue}
                  onChange={(e) => setAutoReminderAtDue(e.target.checked)}
                  className="rounded-xs text-rose-600 focus:ring-rose-500"
                />
                <span>Báo động tại đúng thời điểm hết hạn</span>
              </label>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold rounded-sm bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors uppercase tracking-wider"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              className="flex items-center gap-2 px-5 py-2 text-xs font-extrabold rounded-sm bg-rose-600 hover:bg-rose-700 text-white shadow-lg active:scale-95 transition-all uppercase tracking-wider"
            >
              <Zap className="w-4 h-4" />
              <span>Phát lệnh giao nhiệm vụ khẩn cấp</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
