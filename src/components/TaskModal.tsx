import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Calendar,
  Clock,
  Bell,
  Trash2,
  Plus,
  CheckCircle2,
  Tag,
  Folder,
  Users,
  AlertCircle,
  Zap,
  ShieldCheck,
  UserCheck,
  Paperclip,
  Upload,
  FileText,
  Image as ImageIcon,
  Download,
  Eye,
  Lock,
  FileCheck,
  AlertTriangle,
  Bookmark,
  Repeat,
  Send,
  Sparkles,
  Check,
  Info,
} from 'lucide-react';
import {
  Task,
  TaskPriority,
  TaskStatus,
  Assignee,
  TaskReminder,
  NotificationChannel,
  AccountUser,
  TaskAttachment,
  CompletedByInfo,
  TaskFrequency,
  MemberExecutionStatus,
} from '../types';
import { CATEGORIES, AVAILABLE_TAGS, INITIAL_ASSIGNEES, INITIAL_USERS } from '../mockData';
import { formatISODate, formatDateVietnamese } from '../utils/dateUtils';
import {
  MAX_FILE_SIZE_BYTES,
  MAX_FILE_SIZE_MB,
  formatBytes,
  validateFileSize,
  processUploadedFile,
  downloadAttachment,
} from '../utils/fileUpload';
import confetti from 'canvas-confetti';
import { soundManager } from '../utils/audio';

interface TaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (taskData: Partial<Task>) => void;
  onDelete?: (taskId: string) => void;
  onSendNudge?: (taskId: string, targetUserId: string, targetUserName: string, nudgeNote?: string) => void;
  onAcceptTask?: (taskId: string) => void;
  onCompleteMemberTask?: (taskId: string, note?: string, proofs?: TaskAttachment[]) => void;
  initialTask?: Task | null;
  initialDate?: string;
  defaultAssigneeId?: string;
  currentUser?: AccountUser;
  allUsers?: AccountUser[];
}

export const TaskModal: React.FC<TaskModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onDelete,
  onSendNudge,
  onAcceptTask,
  onCompleteMemberTask,
  initialTask,
  initialDate,
  defaultAssigneeId,
  currentUser,
  allUsers = INITIAL_USERS,
}) => {
  const isAdmin = currentUser?.role === 'ADMIN';
  const isExistingTask = !!initialTask;

  // Derive assignees list from dynamic allUsers
  const availableAssignees: Assignee[] = allUsers.map((u) => ({
    id: u.id,
    name: u.name,
    avatar: u.avatar,
    email: u.email,
    role: u.roleTitle,
    userRole: u.role,
    department: u.department,
    phone: u.phone,
    specialty: u.specialty,
    dutyAssignments: u.dutyAssignments || [],
  }));

  // Form State for Creating / Editing
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('MEDIUM');
  const [category, setCategory] = useState(CATEGORIES[0].name);
  const [tags, setTags] = useState<string[]>(['Nhiệm vụ trọng tâm']);
  const [startDate, setStartDate] = useState(formatISODate(new Date()));
  const [dueDate, setDueDate] = useState(initialDate || formatISODate(new Date()));
  const [dueTime, setDueTime] = useState('17:00'); // 24h format Vietnam clock
  const [assigneeIds, setAssigneeIds] = useState<string[]>([]);
  const [frequencyType, setFrequencyType] = useState<TaskFrequency>('ADHOC');
  const [repeatEndDate, setRepeatEndDate] = useState(`${new Date().getFullYear()}-12-31`);
  const [isUrgentDispatch, setIsUrgentDispatch] = useState(false);
  const [dispatchedBy, setDispatchedBy] = useState('');
  const [isCoreTask, setIsCoreTask] = useState(false);
  const [reminders, setReminders] = useState<TaskReminder[]>([]);
  // Ngày chỉ định nhắc việc cụ thể (Tách bạch với việc thực hiện định kỳ)
  const [hasSpecificReminder, setHasSpecificReminder] = useState(false);
  const [specificReminderDate, setSpecificReminderDate] = useState('');
  const [specificReminderTime, setSpecificReminderTime] = useState('08:30');
  const [specificReminderNote, setSpecificReminderNote] = useState('');

  // Attachments State
  const [dispatchAttachments, setDispatchAttachments] = useState<TaskAttachment[]>([]);
  const [proofAttachments, setProofAttachments] = useState<TaskAttachment[]>([]);
  const [memberCompletionNote, setMemberCompletionNote] = useState('');
  const [fileUploadError, setFileUploadError] = useState<string | null>(null);

  // Admin Nudge Box
  const [showNudgeInput, setShowNudgeInput] = useState(false);
  const [nudgeTargetId, setNudgeTargetId] = useState<string>('');
  const [nudgeCustomNote, setNudgeCustomNote] = useState('');
  const [nudgeSentSuccess, setNudgeSentSuccess] = useState(false);

  // Auto-close with Hover Check State
  const [autoCloseTimer, setAutoCloseTimer] = useState<number | null>(null);
  const [autoCloseSecondsLeft, setAutoCloseSecondsLeft] = useState<number>(3);
  const [isHovered, setIsHovered] = useState(false);
  const isHoveredRef = useRef(false);

  // File Inputs Ref
  const dispatchFileInputRef = useRef<HTMLInputElement>(null);
  const proofFileInputRef = useRef<HTMLInputElement>(null);

  // Vietnam 24-hour time preset buttons
  const VIETNAM_TIME_PRESETS = [
    { label: '07:30 (Đầu ca sáng)', value: '07:30' },
    { label: '11:30 (Hết ca sáng)', value: '11:30' },
    { label: '14:00 (Đầu ca chiều)', value: '14:00' },
    { label: '17:00 (Hết giờ hành chính)', value: '17:00' },
    { label: '21:00 (Hết ca tối)', value: '21:00' },
    { label: '23:59 (Cuối ngày)', value: '23:59' },
  ];

  useEffect(() => {
    isHoveredRef.current = isHovered;
  }, [isHovered]);

  useEffect(() => {
    if (autoCloseTimer === null) return;
    const interval = setInterval(() => {
      if (isHoveredRef.current) return;
      setAutoCloseSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setAutoCloseTimer(null);
          onClose();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [autoCloseTimer, onClose]);

  // Sync state on open / task change
  useEffect(() => {
    setFileUploadError(null);
    setShowNudgeInput(false);
    setNudgeSentSuccess(false);
    setAutoCloseTimer(null);

    if (initialTask) {
      setTitle(initialTask.title);
      setDescription(initialTask.description || '');
      setPriority(initialTask.priority);
      setCategory(initialTask.category || CATEGORIES[0].name);
      setTags(initialTask.tags || []);
      setStartDate(initialTask.startDate || formatISODate(new Date()));
      setDueDate(initialTask.dueDate || formatISODate(new Date()));
      setDueTime(initialTask.dueTime || '17:00');
      setAssigneeIds(initialTask.assignees?.map((a) => a.id) || []);
      setFrequencyType(initialTask.frequencyType || 'ADHOC');
      setRepeatEndDate(initialTask.repeatEndDate || `${new Date().getFullYear()}-12-31`);
      setIsUrgentDispatch(!!initialTask.isUrgentDispatch);
      setDispatchedBy(initialTask.dispatchedBy || '');
      setIsCoreTask(!!initialTask.isCoreTask);
      setReminders(initialTask.reminders || []);
      setDispatchAttachments(initialTask.attachments || []);
      setProofAttachments(initialTask.proofAttachments || []);
      
      // Sync specific reminder
      const specificRem = initialTask.reminders?.find((r) => r.type === 'SPECIFIC_DATE');
      setHasSpecificReminder(!!initialTask.hasSpecificReminder || !!specificRem);
      setSpecificReminderDate(
        initialTask.specificReminderDate ||
        specificRem?.specificDate ||
        initialTask.dueDate ||
        formatISODate(new Date())
      );
      setSpecificReminderTime(
        initialTask.specificReminderTime ||
        specificRem?.specificTime ||
        '08:30'
      );
      setSpecificReminderNote(
        initialTask.specificReminderNote ||
        specificRem?.note ||
        ''
      );
      
      const currentMemberProg = currentUser?.id ? initialTask.memberProgress?.[currentUser.id] : undefined;
      setMemberCompletionNote(currentMemberProg?.completionNote || initialTask.completionNote || '');
    } else {
      setTitle('');
      setDescription('');
      setPriority('MEDIUM');
      setCategory(CATEGORIES[0].name);
      setTags(['Nhiệm vụ trọng tâm']);
      setStartDate(formatISODate(new Date()));
      setDueDate(initialDate || formatISODate(new Date()));
      setDueTime('17:00');

      setHasSpecificReminder(false);
      setSpecificReminderDate(initialDate || formatISODate(new Date()));
      setSpecificReminderTime('08:30');
      setSpecificReminderNote('');

      const defaultMember = defaultAssigneeId
        ? availableAssignees.find((a) => a.id === defaultAssigneeId)
        : availableAssignees.find((a) => a.userRole === 'MEMBER') || availableAssignees[0];

      setAssigneeIds(defaultMember ? [defaultMember.id] : []);
      setFrequencyType('ADHOC');
      setRepeatEndDate(`${new Date().getFullYear()}-12-31`);
      setIsUrgentDispatch(false);
      setDispatchedBy(currentUser?.name ? `${currentUser.name} (${currentUser.roleTitle})` : '');
      setIsCoreTask(false);
      setDispatchAttachments([]);
      setProofAttachments([]);
      setMemberCompletionNote('');
      setReminders([
        {
          id: `rem-${Date.now()}`,
          taskId: '',
          remindAt: new Date(Date.now() + 1000 * 60 * 60).toISOString(),
          isSent: false,
          channel: 'WEB_PUSH',
          offsetMinutes: 60,
          label: 'Trước 1 giờ',
        },
      ]);
    }
  }, [initialTask, initialDate, isOpen, defaultAssigneeId, currentUser]);

  if (!isOpen) return null;

  // Determine current user's execution status on this existing task
  const taskAssignees = initialTask?.assignees || [];
  const isAssignedToCurrentUser = currentUser ? taskAssignees.some((a) => a.id === currentUser.id) : false;
  
  const completedMemberIds = initialTask?.completedMemberIds || (initialTask?.status === 'DONE' && initialTask.completedBy ? [initialTask.completedBy.id] : []);
  const receivedMemberIds = initialTask?.receivedMemberIds || [];
  
  const hasCurrentUserCompleted = currentUser ? completedMemberIds.includes(currentUser.id) : false;
  const hasCurrentUserReceived = currentUser ? receivedMemberIds.includes(currentUser.id) : false;

  const isTaskEntirelyDone = initialTask?.status === 'DONE' || (taskAssignees.length > 0 && taskAssignees.every((a) => completedMemberIds.includes(a.id)));
  
  // "Các công việc đã hoàn thành thì không được cập nhật và thao tác chỉ đóng mở và theo dõi."
  const isReadOnlyMode = isExistingTask && (
    (!isAdmin && hasCurrentUserCompleted) ||
    isTaskEntirelyDone
  );

  // File Upload Handlers
  const handleDispatchFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setFileUploadError(null);

    const uploaderName = currentUser?.name || 'Ban Quản trị';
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

    setDispatchAttachments((prev) => [...prev, ...newAtts]);
    if (dispatchFileInputRef.current) dispatchFileInputRef.current.value = '';
  };

  const handleProofFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setFileUploadError(null);

    const uploaderName = currentUser?.name || 'Thành viên thực hiện';
    const newAtts: TaskAttachment[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const res = await processUploadedFile(file, uploaderName, 'RESULT_PROOF');
      if (res.error) {
        setFileUploadError(res.error);
        return;
      }
      if (res.attachment) {
        newAtts.push(res.attachment);
      }
    }

    setProofAttachments((prev) => [...prev, ...newAtts]);
    if (proofFileInputRef.current) proofFileInputRef.current.value = '';
  };

  const handleToggleAssignee = (id: string) => {
    setAssigneeIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllMembers = () => {
    const memberIds = availableAssignees.filter((a) => a.userRole === 'MEMBER').map((a) => a.id);
    if (memberIds.every((id) => assigneeIds.includes(id))) {
      setAssigneeIds([]);
    } else {
      setAssigneeIds(memberIds);
    }
  };

  // Member Action 1: "Tiếp nhận vụ việc"
  const handleMemberAccept = () => {
    if (!initialTask || !currentUser) return;
    if (onAcceptTask) {
      onAcceptTask(initialTask.id);
    } else {
      // Fallback local update
      const updatedReceived = [...receivedMemberIds, currentUser.id];
      const updatedProgress = {
        ...(initialTask.memberProgress || {}),
        [currentUser.id]: {
          status: 'RECEIVED' as MemberExecutionStatus,
          receivedAt: new Date().toISOString(),
        },
      };
      onSave({
        id: initialTask.id,
        receivedMemberIds: updatedReceived,
        memberProgress: updatedProgress,
        status: initialTask.status === 'TODO' ? 'IN_PROGRESS' : initialTask.status,
      });
    }
    soundManager.playNotification();
  };

  // Member Action 2: "Hoàn thành nhiệm vụ"
  const handleMemberComplete = () => {
    if (!initialTask || !currentUser) return;
    if (onCompleteMemberTask) {
      onCompleteMemberTask(initialTask.id, memberCompletionNote.trim(), proofAttachments);
    } else {
      const updatedCompleted = Array.from(new Set([...completedMemberIds, currentUser.id]));
      const allDone = taskAssignees.every((a) => updatedCompleted.includes(a.id));
      const updatedProgress = {
        ...(initialTask.memberProgress || {}),
        [currentUser.id]: {
          status: 'DONE' as MemberExecutionStatus,
          completedAt: new Date().toISOString(),
          completionNote: memberCompletionNote.trim(),
        },
      };
      
      const compInfo: CompletedByInfo = {
        id: currentUser.id,
        name: currentUser.name,
        avatar: currentUser.avatar,
        roleTitle: currentUser.roleTitle,
        department: currentUser.department,
        completedAt: new Date().toISOString(),
        note: memberCompletionNote.trim() || 'Đã hoàn thành phần việc được phân công.',
      };

      onSave({
        id: initialTask.id,
        completedMemberIds: updatedCompleted,
        memberProgress: updatedProgress,
        status: allDone ? 'DONE' : 'IN_PROGRESS',
        completedAt: allDone ? compInfo.completedAt : initialTask.completedAt,
        completedBy: compInfo,
        proofAttachments: [...(initialTask.proofAttachments || []), ...proofAttachments],
      });
    }

    confetti({ particleCount: 50 });
    soundManager.playSuccessChime();
    setAutoCloseSecondsLeft(2);
    setAutoCloseTimer(Date.now());
  };

  // Admin Action: Nudge pending member
  const handleTriggerNudge = (targetMember?: Assignee) => {
    if (!initialTask || !onSendNudge) return;
    const target = targetMember || taskAssignees.find((a) => a.id === nudgeTargetId) || taskAssignees[0];
    if (!target) return;

    onSendNudge(
      initialTask.id,
      target.id,
      target.name,
      nudgeCustomNote.trim() || 'Lãnh đạo cơ quan đôn đốc: Đề nghị đồng chí khẩn trương hoàn thành nhiệm vụ này đúng thời hạn.'
    );

    setNudgeSentSuccess(true);
    setTimeout(() => {
      setShowNudgeInput(false);
      setNudgeSentSuccess(false);
      setNudgeCustomNote('');
    }, 2500);
  };

  // Save new task
  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const selectedAssignees = !isAdmin && currentUser
      ? [availableAssignees.find((a) => a.id === currentUser.id) || {
          id: currentUser.id,
          name: currentUser.name,
          avatar: currentUser.avatar,
          email: currentUser.email,
          role: currentUser.roleTitle,
          userRole: currentUser.role,
          department: currentUser.department,
          phone: currentUser.phone,
          specialty: currentUser.specialty,
          dutyAssignments: currentUser.dutyAssignments || [],
        }]
      : availableAssignees.filter((a) => assigneeIds.includes(a.id));

    if (selectedAssignees.length === 0) {
      alert('Vui lòng chọn ít nhất 1 thành viên nhận nhiệm vụ!');
      return;
    }

    let finalReminders = [...reminders];
    if (hasSpecificReminder && specificReminderDate) {
      const specificIso = `${specificReminderDate}T${specificReminderTime || '08:30'}:00`;
      const filtered = finalReminders.filter((r) => r.type !== 'SPECIFIC_DATE');
      const specificRem: TaskReminder = {
        id: `rem-spec-${Date.now()}`,
        taskId: initialTask?.id || '',
        type: 'SPECIFIC_DATE',
        specificDate: specificReminderDate,
        specificTime: specificReminderTime || '08:30',
        remindAt: new Date(specificIso).toISOString(),
        isSent: false,
        channel: 'WEB_PUSH',
        label: `Ngày chỉ định: ${formatDateVietnamese(specificReminderDate)} (${specificReminderTime || '08:30'})`,
        note: specificReminderNote || 'Nhắc nhở công việc theo ngày chỉ định cụ thể',
      };
      finalReminders = [specificRem, ...filtered];
    } else {
      finalReminders = finalReminders.filter((r) => r.type !== 'SPECIFIC_DATE');
    }

    onSave({
      title: title.trim(),
      description: description.trim(),
      status: 'TODO',
      priority,
      category,
      tags,
      startDate,
      dueDate,
      dueTime,
      assignees: selectedAssignees,
      userId: currentUser?.id,
      createdById: currentUser?.id,
      createdByName: currentUser?.name,
      completedMemberIds: [],
      receivedMemberIds: [],
      memberProgress: {},
      reminders: finalReminders,
      hasSpecificReminder,
      specificReminderDate: hasSpecificReminder ? specificReminderDate : undefined,
      specificReminderTime: hasSpecificReminder ? specificReminderTime : undefined,
      specificReminderNote: hasSpecificReminder ? specificReminderNote : undefined,
      isCoreTask,
      frequencyType,
      repeatEndDate: frequencyType !== 'ADHOC' ? repeatEndDate : undefined,
      isUrgentDispatch,
      dispatchedBy: isUrgentDispatch
        ? dispatchedBy || `${currentUser?.name} (${currentUser?.roleTitle})`
        : (isAdmin ? `${currentUser?.name} (${currentUser?.roleTitle})` : undefined),
      attachments: dispatchAttachments,
      proofAttachments: [],
      createdAt: new Date().toISOString(),
      isLocked: true,
    });

    setAutoCloseSecondsLeft(2);
    setAutoCloseTimer(Date.now());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto">
      <div
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className="bg-white dark:bg-slate-900 w-full max-w-3xl rounded-md shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-4 sm:my-6 animate-in fade-in zoom-in duration-150 relative"
      >
        {/* Auto-Close with Hover Pause Banner */}
        {autoCloseTimer !== null && (
          <div className="bg-indigo-600 text-white px-4 py-2 text-xs font-semibold flex items-center justify-between shadow-md transition-all">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 animate-spin text-amber-300" />
              <span>
                {isHovered ? (
                  <span className="text-amber-200">
                    ⏸ Đang giữ cửa sổ vì con trỏ chuột ở bên trong. (Rời chuột để tự đóng)
                  </span>
                ) : (
                  <span>
                    ✓ Đã ghi nhận! Cửa sổ sẽ tự đóng sau{' '}
                    <strong className="font-mono text-amber-300 underline">{autoCloseSecondsLeft}s</strong>
                  </span>
                )}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAutoCloseTimer(null)}
                className="px-2 py-0.5 rounded bg-indigo-700 hover:bg-indigo-800 text-[11px]"
              >
                Giữ cửa sổ
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-2 py-0.5 rounded bg-white text-indigo-700 font-bold hover:bg-indigo-50 text-[11px]"
              >
                Đóng ngay
              </button>
            </div>
          </div>
        )}

        {/* Modal Header */}
        <div className="p-3.5 sm:p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/80 dark:bg-slate-850">
          <div className="flex items-center gap-2.5">
            <div className={`p-1.5 rounded-sm ${
              isExistingTask
                ? isTaskEntirelyDone
                  ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-600'
                  : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400'
                : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400'
            }`}>
              {isExistingTask ? <FileText className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
                {isExistingTask
                  ? (isReadOnlyMode ? 'Hồ sơ nhiệm vụ đã hoàn thành' : 'Chi tiết nhiệm vụ & Xử lý công việc')
                  : 'Tạo mới nhiệm vụ & Phân công công việc'}
                {isExistingTask && (
                  <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded-xs font-bold flex items-center gap-1 ${
                    isTaskEntirelyDone
                      ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                      : 'bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300'
                  }`}>
                    {isTaskEntirelyDone ? '✓ ĐÃ HOÀN TẤT' : 'ĐANG XỬ LÝ'}
                  </span>
                )}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isExistingTask
                  ? (isReadOnlyMode
                      ? 'Nhiệm vụ đã hoàn thành. Hệ thống khóa cập nhật, chỉ cho phép mở theo dõi hồ sơ.'
                      : 'Cán bộ tiếp nhận vụ việc, báo cáo tiến độ và nộp kết quả thực hiện.')
                  : 'Thiết lập nội dung chỉ đạo, chọn cán bộ thực hiện, hạn giờ 24h và đính kèm văn bản.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-sm hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* ========================================================================= */}
        {/* VIEW 1: CREATE NEW TASK FORM (CLEANED UP PER USER SPEC)                  */}
        {/* ========================================================================= */}
        {!isExistingTask ? (
          <form onSubmit={handleCreateSubmit}>
            <div className="p-4 sm:p-5 space-y-4 max-h-[72vh] overflow-y-auto">
              {/* File Upload Error Banner */}
              {fileUploadError && (
                <div className="p-3 rounded-sm bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-900 flex items-center gap-2 text-xs text-rose-700 dark:text-rose-300 font-semibold">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{fileUploadError}</span>
                </div>
              )}

              {/* Title */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 mb-1">
                  Tên nhiệm vụ / công việc chỉ đạo <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="VD: Kiểm tra xử lý vi phạm trật tự an toàn giao thông trên địa bàn"
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-sm text-slate-900 dark:text-white font-semibold focus:outline-none focus:border-indigo-600"
                />
              </div>

              {/* Assignee Selection: Admin can assign to specific accounts, Member only creates for self */}
              {isAdmin ? (
                <div className="p-3 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 rounded-sm space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                      Phân công người thực hiện ({assigneeIds.length} người được chọn) <span className="text-rose-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={handleSelectAllMembers}
                      className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      {availableAssignees.filter((a) => a.userRole === 'MEMBER').every((a) => assigneeIds.includes(a.id))
                        ? 'Bỏ chọn tất cả'
                        : 'Chọn tất cả cán bộ'}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Chỉ định cán bộ nhận nhiệm vụ. Nhiệm vụ sẽ chỉ được hiển thị trên tài khoản của cán bộ được phân công.
                  </p>

                  {/* Assignees Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 pt-1 max-h-48 overflow-y-auto">
                    {availableAssignees.map((user) => {
                      const isSelected = assigneeIds.includes(user.id);
                      return (
                        <div
                          key={user.id}
                          onClick={() => handleToggleAssignee(user.id)}
                          className={`p-2 rounded-sm border cursor-pointer flex items-center gap-2 transition-all ${
                            isSelected
                              ? 'bg-indigo-50/80 dark:bg-indigo-950/70 border-indigo-500 ring-1 ring-indigo-500'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                          }`}
                        >
                          <img
                            src={user.avatar}
                            alt={user.name}
                            referrerPolicy="no-referrer"
                            className="w-7 h-7 rounded-sm object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between">
                              <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {user.name}
                              </div>
                              <span
                                className={`w-3.5 h-3.5 rounded-xs flex items-center justify-center border text-[9px] ${
                                  isSelected
                                    ? 'bg-indigo-600 border-indigo-600 text-white font-bold'
                                    : 'border-slate-300 dark:border-slate-600'
                                }`}
                              >
                                {isSelected && '✓'}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-500 truncate">
                              {user.role}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="p-3 bg-indigo-50/60 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 rounded-sm flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <img
                      src={currentUser?.avatar}
                      alt={currentUser?.name}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-sm object-cover border border-indigo-300 dark:border-indigo-700"
                    />
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 font-mono">
                        Người thực hiện (Công việc cá nhân)
                      </span>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {currentUser?.name} ({currentUser?.roleTitle})
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                        Công việc này được lưu trữ và thao tác trực tiếp trên tài khoản cá nhân của bạn.
                      </div>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-xs bg-indigo-600 text-white text-[10px] font-bold font-mono">
                    CHÍNH CHỦ
                  </span>
                </div>
              )}

              {/* CARD 1: PRIORITY & CORE TASK */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Priority */}
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                    Mức độ ưu tiên
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                    className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-sm text-slate-900 dark:text-white font-semibold"
                  >
                    <option value="LOW">Thấp (Bình thường)</option>
                    <option value="MEDIUM">Trung bình (Ưu tiên chuẩn)</option>
                    <option value="HIGH">Cao (Khẩn trương xử lý)</option>
                  </select>
                </div>

                {/* Urgent Dispatch Checkbox */}
                <div className="flex items-center pt-5">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-rose-600 dark:text-rose-400">
                    <input
                      type="checkbox"
                      checked={isUrgentDispatch}
                      onChange={(e) => setIsUrgentDispatch(e.target.checked)}
                      className="w-4 h-4 rounded text-rose-600 border-rose-300 focus:ring-rose-500"
                    />
                    <Zap className="w-3.5 h-3.5" /> Lệnh công vụ hỏa tốc / khẩn
                  </label>
                </div>
              </div>

              {/* CARD 2: TẦN SUẤT THỰC HIỆN NHIỆM VỤ (Định kỳ / Đột xuất - Tách biệt) */}
              <div className="p-3.5 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 rounded-sm space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                    <Repeat className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span>1. Tần suất thực hiện công việc (Định kỳ / Đột xuất)</span>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-xs bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-mono font-bold">
                    {frequencyType === 'ADHOC' ? 'Thực hiện 1 lần' : 'Chu kỳ lặp tự động'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                      Tần suất thực hiện
                    </label>
                    <select
                      value={frequencyType}
                      onChange={(e) => setFrequencyType(e.target.value as TaskFrequency)}
                      className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-sm text-slate-900 dark:text-white font-semibold"
                    >
                      <option value="ADHOC">Đột xuất (Một lần theo vụ việc)</option>
                      <option value="ONGOING">Thường xuyên, xuyên suốt</option>
                      <option value="DAILY">Định kỳ Hằng ngày (Tự động lặp theo ngày)</option>
                      <option value="WEEKLY">Định kỳ Hằng tuần (Lặp lại theo tuần)</option>
                      <option value="MONTHLY">Định kỳ Hằng tháng (Lặp lại theo tháng)</option>
                    </select>
                  </div>

                  {frequencyType !== 'ADHOC' && (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                        Hạn chót chu kỳ lặp lại
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="date"
                          value={repeatEndDate}
                          onChange={(e) => setRepeatEndDate(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-sm font-medium"
                        />
                        <button
                          type="button"
                          onClick={() => setRepeatEndDate(`${new Date().getFullYear()}-12-31`)}
                          className="px-2 py-1.5 text-[10px] font-bold bg-slate-200 dark:bg-slate-700 rounded-sm whitespace-nowrap"
                        >
                          Hết năm {new Date().getFullYear()}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* CARD 3: NGÀY CHỈ ĐỊNH NHẮC VIỆC CỤ THỂ (TÁCH BIỆT VỚI ĐỊNH KỲ) */}
              <div className="p-3.5 bg-amber-50/70 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-900 rounded-sm space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-200">
                    <Bell className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    <span>2. Ngày chỉ định nhắc việc cụ thể (Lịch nhắc hẹn)</span>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-amber-900 dark:text-amber-300">
                    <input
                      type="checkbox"
                      checked={hasSpecificReminder}
                      onChange={(e) => setHasSpecificReminder(e.target.checked)}
                      className="w-4 h-4 rounded text-amber-600 border-amber-300 focus:ring-amber-500"
                    />
                    <span>Bật hẹn ngày nhắc cụ thể</span>
                  </label>
                </div>

                <p className="text-[11px] text-amber-800 dark:text-amber-300 leading-relaxed">
                  Thiết lập ngày và giờ cụ thể để hệ thống tự động phát chuông cảnh báo và gửi thông báo nhắc việc đến cán bộ (tách biệt riêng với việc thực hiện định kỳ).
                </p>

                {hasSpecificReminder && (
                  <div className="p-3 bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800/60 rounded-sm space-y-3 animate-in fade-in duration-150">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                          📅 Ngày chỉ định nhắc việc <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="date"
                          required={hasSpecificReminder}
                          value={specificReminderDate}
                          onChange={(e) => setSpecificReminderDate(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-sm font-semibold"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                          ⏰ Giờ phát thông báo nhắc (24h)
                        </label>
                        <input
                          type="text"
                          pattern="^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$"
                          value={specificReminderTime}
                          onChange={(e) => setSpecificReminderTime(e.target.value)}
                          placeholder="08:30"
                          className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-sm font-mono font-bold"
                        />
                      </div>
                    </div>

                    {/* Presets for Reminder Hour */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <span className="text-[10px] font-bold text-slate-500 uppercase">Khung giờ nhắc:</span>
                      {[
                        { label: '07:30 (Đầu ca sáng)', value: '07:30' },
                        { label: '08:30 (Giờ làm việc)', value: '08:30' },
                        { label: '11:00 (Trước trưa)', value: '11:00' },
                        { label: '14:00 (Đầu ca chiều)', value: '14:00' },
                        { label: '16:30 (Cuối chiều)', value: '16:30' },
                      ].map((p) => (
                        <button
                          key={p.value}
                          type="button"
                          onClick={() => setSpecificReminderTime(p.value)}
                          className={`px-2 py-0.5 text-[10px] rounded-xs font-mono font-semibold border ${
                            specificReminderTime === p.value
                              ? 'bg-amber-600 text-white border-amber-600'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Ghi chú nội dung khi đến ngày nhắc việc (Tùy chọn)
                      </label>
                      <input
                        type="text"
                        value={specificReminderNote}
                        onChange={(e) => setSpecificReminderNote(e.target.value)}
                        placeholder="VD: Kiểm tra số liệu thẩm định, đôn đốc đơn vị cơ sở gửi báo cáo..."
                        className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-sm text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* CARD 4: VIETNAM 24-HOUR CLOCK & DUE DATES */}
              <div className="p-3.5 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 rounded-sm space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                    <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span>3. Thời hạn hoàn thành & Đồng hồ 24 giờ (Việt Nam)</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Start Date */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                      Ngày bắt đầu
                    </label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-sm text-slate-900 dark:text-white font-medium"
                    />
                  </div>

                  {/* Due Date */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                      Hạn hoàn thành (Ngày chót)
                    </label>
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-sm text-slate-900 dark:text-white font-medium"
                    />
                  </div>

                  {/* 24-Hour Vietnam Time Input */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                      Giờ hết hạn (Đồng hồ 24h: 00:00 - 23:59)
                    </label>
                    <input
                      type="text"
                      pattern="^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$"
                      value={dueTime}
                      onChange={(e) => setDueTime(e.target.value)}
                      placeholder="17:00"
                      className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-sm text-slate-900 dark:text-white font-mono font-bold"
                    />
                  </div>
                </div>

                {/* 24h Shift Presets */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[10px] font-bold text-slate-500 uppercase mr-1">Khung giờ chuẩn:</span>
                  {VIETNAM_TIME_PRESETS.map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => setDueTime(preset.value)}
                      className={`px-2 py-0.5 rounded-xs text-[10px] font-mono font-semibold border transition-all ${
                        dueTime === preset.value
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Description / Instructions */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 mb-1">
                  Nội dung chỉ đạo & Yêu cầu cụ thể
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ghi rõ nội dung giao việc, mục tiêu cần đạt, địa điểm thực hiện hoặc đầu mối phối hợp..."
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-sm text-slate-900 dark:text-white"
                />
              </div>

              {/* Dispatch Attachments (Max 50MB) */}
              <div className="p-3 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 rounded-sm space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                    <Paperclip className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                    <span>Đính kèm văn bản chỉ đạo / tài liệu giao việc (Tối đa 50MB/tệp)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => dispatchFileInputRef.current?.click()}
                    className="px-2.5 py-1 text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-sm hover:bg-slate-100 flex items-center gap-1"
                  >
                    <Upload className="w-3 h-3" /> Chọn tệp đính kèm
                  </button>
                </div>

                <input
                  type="file"
                  ref={dispatchFileInputRef}
                  onChange={handleDispatchFileUpload}
                  multiple
                  className="hidden"
                />

                {dispatchAttachments.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {dispatchAttachments.map((file) => (
                      <div
                        key={file.id}
                        className="p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-sm flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="w-4 h-4 text-indigo-500 shrink-0" />
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-white truncate">
                              {file.name}
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono">
                              {formatBytes(file.size)}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setDispatchAttachments((prev) => prev.filter((a) => a.id !== file.id))}
                          className="text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-400 italic">
                    Chưa có tệp văn bản đính kèm. Bạn có thể tải lên tài liệu Word, PDF, Excel hoặc ảnh hồ sơ.
                  </p>
                )}
              </div>
            </div>

            {/* Modal Footer for Create */}
            <div className="p-4 bg-slate-50 dark:bg-slate-850 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-slate-900 uppercase"
              >
                Hủy bỏ
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold uppercase rounded-sm flex items-center gap-1.5 shadow-md active:scale-95 transition-all"
              >
                <Check className="w-4 h-4" /> Ban hành & Giao nhiệm vụ
              </button>
            </div>
          </form>
        ) : (
          /* ========================================================================= */
          /* VIEW 2: ASSIGNED TASK VIEW / WORKFLOW VIEW FOR EXISTING TASKS             */
          /* ========================================================================= */
          <div className="p-4 sm:p-5 space-y-4 max-h-[74vh] overflow-y-auto">
            {/* File Upload Error Banner */}
            {fileUploadError && (
              <div className="p-3 rounded-sm bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-900 flex items-center gap-2 text-xs text-rose-700 dark:text-rose-300 font-semibold">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{fileUploadError}</span>
              </div>
            )}

            {/* Read-Only Archive Alert Banner */}
            {isReadOnlyMode && (
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-900 rounded-sm flex items-center gap-2 text-xs text-emerald-800 dark:text-emerald-300 font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Hồ sơ công việc đã hoàn thành và lưu trữ theo dõi. Chế độ xem khóa chỉnh sửa.</span>
              </div>
            )}

            {/* Main Task Title & Badges */}
            <div className="space-y-1.5 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-1.5">
                {initialTask.isUrgentDispatch && (
                  <span className="px-1.5 py-0.2 rounded-xs text-[9px] font-extrabold uppercase bg-rose-600 text-white font-mono flex items-center gap-0.5">
                    <Zap className="w-2.5 h-2.5" /> HỎA TỐC
                  </span>
                )}
                <span className="px-1.5 py-0.2 rounded-sm text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                  {initialTask.category}
                </span>
                <span className="px-1.5 py-0.2 rounded-sm text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 font-mono">
                  {initialTask.frequencyType === 'DAILY' ? 'HẰNG NGÀY' : initialTask.frequencyType === 'WEEKLY' ? 'HẰNG TUẦN' : initialTask.frequencyType === 'MONTHLY' ? 'HẰNG THÁNG' : initialTask.frequencyType === 'ONGOING' ? 'XUYÊN SUỐT' : 'ĐỘT XUẤT'}
                </span>
                {initialTask.hasSpecificReminder && initialTask.specificReminderDate && (
                  <span className="px-1.5 py-0.2 rounded-sm text-[10px] font-bold bg-amber-50 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-850 font-mono flex items-center gap-1">
                    <Bell className="w-3 h-3 text-amber-600" />
                    Nhắc ngày: {formatDateVietnamese(initialTask.specificReminderDate)} {initialTask.specificReminderTime && `(${initialTask.specificReminderTime})`}
                  </span>
                )}
                <span className="px-1.5 py-0.2 rounded-sm text-[10px] font-mono text-slate-500">
                  Hạn chót: <strong className="text-slate-800 dark:text-slate-200">{formatDateVietnamese(initialTask.dueDate)} {initialTask.dueTime && `(${initialTask.dueTime})`}</strong>
                </span>
              </div>

              <h1 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-tight">
                {initialTask.title}
              </h1>

              {initialTask.description && (
                <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed pt-1">
                  {initialTask.description}
                </p>
              )}
            </div>

            {/* MULTI-MEMBER COMPLETION & PROGRESS MATRIX */}
            <div className="p-3.5 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 rounded-sm space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                  <Users className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>Tiến độ thực hiện của các thành viên được giao ({completedMemberIds.length}/{taskAssignees.length} đã xong)</span>
                </div>
              </div>

              {/* Assignee Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {taskAssignees.map((assignee) => {
                  const isDone = completedMemberIds.includes(assignee.id);
                  const isReceived = receivedMemberIds.includes(assignee.id);
                  const progInfo = initialTask.memberProgress?.[assignee.id];

                  return (
                    <div
                      key={assignee.id}
                      className={`p-2.5 rounded-sm border transition-all flex items-start justify-between gap-2.5 ${
                        isDone
                          ? 'bg-emerald-50/60 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800'
                          : isReceived
                          ? 'bg-blue-50/60 dark:bg-blue-950/40 border-blue-300 dark:border-blue-800'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="relative shrink-0">
                          <img
                            src={assignee.avatar}
                            alt={assignee.name}
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 rounded-sm object-cover border border-slate-200 dark:border-slate-700"
                          />
                          {isDone ? (
                            <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px] font-bold border-2 border-white dark:border-slate-900">
                              ✓
                            </span>
                          ) : isReceived ? (
                            <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-blue-500 border-2 border-white dark:border-slate-900" />
                          ) : (
                            <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-amber-400 border-2 border-white dark:border-slate-900" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {assignee.name}
                          </div>
                          <div className="text-[10px] text-slate-500 truncate">
                            {assignee.role}
                          </div>
                          <div className="text-[10px] font-semibold mt-0.5">
                            {isDone ? (
                              <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                                ✓ Đã thực hiện xong
                              </span>
                            ) : isReceived ? (
                              <span className="text-blue-700 dark:text-blue-400 font-semibold">
                                🔵 Đã tiếp nhận vụ việc
                              </span>
                            ) : (
                              <span className="text-amber-600 dark:text-amber-400">
                                ⏳ Chưa tiếp nhận
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Admin Nudge Button for individual pending member */}
                      {isAdmin && !isDone && onSendNudge && (
                        <button
                          type="button"
                          onClick={() => handleTriggerNudge(assignee)}
                          className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider bg-amber-50 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800 rounded-xs hover:bg-amber-100 shrink-0 flex items-center gap-1"
                          title={`Gửi lệnh nhắc nhở khẩn đến đồng chí ${assignee.name}`}
                        >
                          <Send className="w-2.5 h-2.5" /> Đôn đốc
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {nudgeSentSuccess && (
                <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 pt-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Đã phát lệnh đôn đốc công vụ thành công đến thành viên!
                </div>
              )}
            </div>

            {/* Attached Dispatch Documents */}
            {(initialTask.attachments && initialTask.attachments.length > 0) && (
              <div className="p-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-sm space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                  <Paperclip className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Văn bản & Tài liệu giao việc đính kèm</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {initialTask.attachments.map((file) => (
                    <div
                      key={file.id}
                      className="p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-sm flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="w-4 h-4 text-indigo-500 shrink-0" />
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-white truncate">
                            {file.name}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {formatBytes(file.size)}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => downloadAttachment(file)}
                        className="px-2 py-1 text-[11px] font-semibold text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950 rounded-xs flex items-center gap-1"
                      >
                        <Download className="w-3 h-3" /> Tải về
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* MEMBER WORKFLOW EXECUTION SECTION (IF CURRENT USER IS AN ASSIGNEE AND NOT DONE) */}
            {isAssignedToCurrentUser && !hasCurrentUserCompleted && (
              <div className="p-4 bg-indigo-50/50 dark:bg-indigo-950/30 border-2 border-indigo-200 dark:border-indigo-800 rounded-sm space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-indigo-600" />
                    <span>Thao tác xử lý nhiệm vụ của đồng chí ({currentUser?.name})</span>
                  </div>

                  {!hasCurrentUserReceived ? (
                    <button
                      type="button"
                      onClick={handleMemberAccept}
                      className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-sm text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-2xs transition-all active:scale-95"
                    >
                      <Check className="w-3.5 h-3.5" /> Xác nhận tiếp nhận vụ việc
                    </button>
                  ) : (
                    <span className="px-2.5 py-1 rounded-xs bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 text-xs font-bold font-mono">
                      ✓ ĐÃ TIẾP NHẬN XỬ LÝ
                    </span>
                  )}
                </div>

                {/* Completion Submission Form */}
                <div className="space-y-2 pt-2 border-t border-indigo-200/60 dark:border-indigo-800/60">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                    Báo cáo kết quả thực hiện & Minh chứng
                  </label>
                  <textarea
                    rows={2}
                    value={memberCompletionNote}
                    onChange={(e) => setMemberCompletionNote(e.target.value)}
                    placeholder="Ghi chú tóm tắt kết quả công việc đã hoàn thành..."
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-sm text-slate-900 dark:text-white"
                  />

                  {/* Upload proof files */}
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => proofFileInputRef.current?.click()}
                      className="px-2.5 py-1 text-xs font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-sm hover:bg-slate-100 flex items-center gap-1"
                    >
                      <Upload className="w-3 h-3 text-indigo-500" /> Nộp tệp / hình ảnh minh chứng (Tối đa 50MB)
                    </button>
                    <input
                      type="file"
                      ref={proofFileInputRef}
                      onChange={handleProofFileUpload}
                      multiple
                      className="hidden"
                    />
                  </div>

                  {proofAttachments.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      {proofAttachments.map((file) => (
                        <div
                          key={file.id}
                          className="p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-sm flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <FileCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 dark:text-white truncate">
                                {file.name}
                              </div>
                              <div className="text-[10px] text-slate-400 font-mono">
                                {formatBytes(file.size)}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setProofAttachments((prev) => prev.filter((a) => a.id !== file.id))}
                            className="text-slate-400 hover:text-rose-500"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Complete Button */}
                  <div className="pt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={handleMemberComplete}
                      className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-sm text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-md active:scale-95 transition-all"
                    >
                      <CheckCircle2 className="w-4 h-4" /> Đã thực hiện xong (Hoàn thành nhiệm vụ)
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Submitted Proof Attachments Display */}
            {(initialTask.proofAttachments && initialTask.proofAttachments.length > 0) && (
              <div className="p-3 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 rounded-sm space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                  <FileCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Hồ sơ / Minh chứng kết quả đã nộp</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {initialTask.proofAttachments.map((file) => (
                    <div
                      key={file.id}
                      className="p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-sm flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FileCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-white truncate">
                            {file.name}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {formatBytes(file.size)} · Người nộp: {file.uploadedBy}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => downloadAttachment(file)}
                        className="px-2 py-1 text-[11px] font-semibold text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950 rounded-xs flex items-center gap-1"
                      >
                        <Download className="w-3 h-3" /> Tải về
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Footer Buttons for Existing Task View */}
            <div className="p-4 bg-slate-50 dark:bg-slate-850 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
              {isAdmin && onDelete && (
                <button
                  type="button"
                  onClick={() => {
                    if (confirm('Ban Quản trị có chắc chắn muốn xóa hồ sơ nhiệm vụ này khỏi hệ thống?')) {
                      onDelete(initialTask.id);
                      onClose();
                    }
                  }}
                  className="px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950 rounded-sm uppercase tracking-wider flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Xóa nhiệm vụ (Admin)
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold uppercase rounded-sm ml-auto"
              >
                Đóng cửa sổ
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
