import React from 'react';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  Flame,
  TrendingUp,
  Calendar,
  Bell,
  ArrowRight,
  ListTodo,
  Kanban,
  CheckSquare,
  Plus,
  Users,
  ShieldCheck,
  Zap,
  UserCheck,
  Briefcase,
  Sparkles,
} from 'lucide-react';
import { Task, ViewMode, AccountUser } from '../types';
import { INITIAL_USERS } from '../mockData';
import { formatDateVietnamese, getRelativeTimeLabel, isOverdue } from '../utils/dateUtils';
import { MobileTaskFocus } from './MobileTaskFocus';

interface DashboardViewProps {
  tasks: Task[];
  currentUser: AccountUser;
  allUsers?: AccountUser[];
  onViewChange: (view: ViewMode) => void;
  onSelectTask: (task: Task) => void;
  onOpenNewTaskModal: () => void;
  onOpenUrgentDispatchModal: () => void;
  onFilterByMember: (memberId: string) => void;
  onToggleTaskComplete?: (taskId: string) => void;
  onSendNudge?: (taskId: string, targetUserId: string, targetUserName: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  tasks = [],
  currentUser,
  allUsers = INITIAL_USERS,
  onViewChange,
  onSelectTask,
  onOpenNewTaskModal,
  onOpenUrgentDispatchModal,
  onFilterByMember,
  onToggleTaskComplete,
  onSendNudge,
}) => {
  const safeTasks = tasks || [];
  const safeUsers = allUsers || [];
  const isAdmin = currentUser?.role === 'ADMIN';

  // Overall metrics
  const totalTasks = safeTasks.length;
  const completedTasks = safeTasks.filter((t) => t.status === 'DONE').length;
  const inProgressTasks = safeTasks.filter((t) => t.status === 'IN_PROGRESS').length;
  const reviewTasks = safeTasks.filter((t) => t.status === 'REVIEW').length;
  const todoTasks = safeTasks.filter((t) => t.status === 'TODO').length;

  const overdueTasks = safeTasks.filter((t) => {
    if (t.status === 'DONE') return false;
    return isOverdue(t.dueDate, t.dueTime);
  });

  const urgentTasks = safeTasks.filter((t) => (t.priority === 'HIGH' || t.isUrgentDispatch) && t.status !== 'DONE');
  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  // Personal tasks for current user (handling multi-assignee status)
  const isMyTaskDone = (t: Task) => (t.completedMemberIds && t.completedMemberIds.includes(currentUser?.id)) || (t.status === 'DONE' && (t.completedBy?.id === currentUser?.id || (t.assignees || []).length <= 1));
  const myTasks = safeTasks.filter((t) => (t.assignees || []).some((a) => a.id === currentUser?.id));
  const myTotal = myTasks.length;
  const myCompleted = myTasks.filter(isMyTaskDone).length;
  const myInProgress = myTasks.filter((t) => !isMyTaskDone(t) && (t.status === 'IN_PROGRESS' || t.receivedMemberIds?.includes(currentUser?.id))).length;
  const myReview = myTasks.filter((t) => !isMyTaskDone(t) && t.status === 'REVIEW').length;
  const myTodo = myTasks.filter((t) => !isMyTaskDone(t) && !t.receivedMemberIds?.includes(currentUser?.id) && t.status === 'TODO').length;
  const myOverdue = myTasks.filter((t) => !isMyTaskDone(t) && isOverdue(t.dueDate, t.dueTime)).length;
  const myUrgentTasks = myTasks.filter((t) => !isMyTaskDone(t) && (t.priority === 'HIGH' || t.isUrgentDispatch));
  const myCompletionRate = myTotal > 0 ? Math.round((myCompleted / myTotal) * 100) : 0;

  // Display scope: Admin views whole department/agency, Member views only their own tasks
  const displayUrgentTasks = isAdmin ? urgentTasks : myUrgentTasks;
  const relevantTasksForReminders = isAdmin ? safeTasks : myTasks;

  // Active Reminders
  const activeReminders = relevantTasksForReminders.flatMap((t) =>
    (t.reminders || [])
      .filter((r) => !r.isSent)
      .map((r) => ({ ...r, taskTitle: t.title, taskPriority: t.priority, taskDueDate: t.dueDate, taskDueTime: t.dueTime }))
  );

  return (
    <div className="space-y-6 pb-12">
      {/* Mobile-Optimized Incomplete & Pending Task Hub */}
      <MobileTaskFocus
        tasks={tasks}
        currentUser={currentUser}
        onSelectTask={onSelectTask}
        onToggleTaskComplete={onToggleTaskComplete || (() => {})}
        onOpenNewTaskModal={onOpenNewTaskModal}
        onOpenUrgentDispatchModal={onOpenUrgentDispatchModal}
        onSendNudge={onSendNudge}
      />

      {/* Top Executive Banner (Desktop & Tablet) */}
      <div className={`hidden lg:block relative overflow-hidden rounded-sm p-6 text-white shadow-md border ${
        isAdmin ? 'bg-slate-900 border-slate-800' : 'bg-slate-900 border-slate-800'
      }`}>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2">
              <span className={`px-2 py-0.5 rounded-xs text-[10px] uppercase font-bold tracking-wider ${isAdmin ? 'bg-indigo-600' : 'bg-emerald-600'} text-white`}>
                {isAdmin ? '🛡️ CHẾ ĐỘ QUẢN TRỊ CHUNG' : '👤 BẢNG LÀM VIỆC CÁ NHÂN & BÁO CÁO'}
              </span>
              <span className="text-xs font-mono text-slate-300">
                {currentUser.name} · {currentUser.roleTitle} ({currentUser.department})
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight uppercase">
              {isAdmin
                ? `Theo Dõi Tiến Độ Toàn Bộ Thành Viên (${allUsers.length} Tài Khoản)`
                : `Khối Lượng Công Việc & Tiến Độ Của Tôi`}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed font-normal">
              {isAdmin
                ? `Giám sát tổng thể ${allUsers.length} cán bộ trực thuộc các phòng ban, phát lệnh giao nhiệm vụ khẩn cấp và đôn đốc hạn chót.`
                : 'Theo dõi các nhiệm vụ, công văn, chuyên đề được giao, hàng đợi nhắc nhở và cập nhật tiến độ công vụ kịp thời.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Urgent Dispatch Button (ONLY visible to Admin) */}
            {isAdmin && (
              <button
                onClick={onOpenUrgentDispatchModal}
                className="flex items-center gap-2 px-4 py-2 rounded-sm bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs active:scale-95 transition-all shadow-md uppercase tracking-wide animate-pulse"
                title="Quản trị viên phát lệnh giao nhiệm vụ khẩn cấp cho thành viên"
              >
                <Zap className="w-4 h-4" />
                <span>Giao nhiệm vụ khẩn cấp</span>
              </button>
            )}

            {/* Admin only: Matrix of members */}
            {isAdmin ? (
              <button
                onClick={() => onViewChange('members')}
                className="flex items-center gap-2 px-4 py-2 rounded-sm bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs border border-slate-700 active:scale-95 transition-all tracking-wide uppercase"
              >
                <Users className="w-4 h-4 text-indigo-400" />
                <span>Tiến độ thành viên ({allUsers.filter((u) => u.role === 'MEMBER').length})</span>
              </button>
            ) : (
              <button
                onClick={() => {
                  onFilterByMember(currentUser.id);
                  onViewChange('list');
                }}
                className="flex items-center gap-2 px-4 py-2 rounded-sm bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs border border-slate-700 active:scale-95 transition-all tracking-wide uppercase"
              >
                <CheckSquare className="w-4 h-4 text-emerald-400" />
                <span>Danh sách việc của tôi</span>
              </button>
            )}

            <button
              onClick={onOpenNewTaskModal}
              className="flex items-center gap-2 px-4 py-2 rounded-sm bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs active:scale-95 transition-all shadow-2xs uppercase tracking-wide"
            >
              <Plus className="w-4 h-4" />
              <span>Tạo việc mới</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Stats Cards - Personalized for Member / Agency-wide for Admin */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Tasks Card */}
        <div
          onClick={() => {
            if (!isAdmin) onFilterByMember(currentUser.id);
            onViewChange('list');
          }}
          className="p-4 rounded-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs hover:border-slate-400 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {isAdmin ? 'Tổng việc toàn cơ quan' : 'Tổng việc được giao của tôi'}
            </span>
            <div className="p-1.5 rounded-sm bg-slate-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 border border-slate-200 dark:border-slate-700">
              <ListTodo className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-mono font-extrabold text-slate-900 dark:text-white mb-1">
            {isAdmin ? totalTasks : myTotal} <span className="text-xs text-slate-400 font-sans font-normal">nhiệm vụ</span>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium truncate">
            {isAdmin ? (
              <span>{todoTasks} cần làm · {inProgressTasks} đang làm · {reviewTasks} duyệt</span>
            ) : (
              <span>{myTodo} cần làm · {myInProgress} đang làm · {myReview} kiểm tra</span>
            )}
          </div>
        </div>

        {/* Completion Rate Card */}
        <div
          onClick={() => {
            if (isAdmin) {
              onViewChange('members');
            } else {
              onViewChange('completed-summary');
            }
          }}
          className="p-4 rounded-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs hover:border-slate-400 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {isAdmin ? 'Tiến độ toàn cơ quan' : 'Tiến độ hoàn thành của tôi'}
            </span>
            <div className="p-1.5 rounded-sm bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-mono font-extrabold text-emerald-600 dark:text-emerald-400 mb-1">
            {isAdmin ? completionRate : myCompletionRate}%
          </div>
          <div className="text-[11px] text-slate-500">
            {isAdmin ? `${completedTasks}/${totalTasks}` : `${myCompleted}/${myTotal}`} công việc đã hoàn thành
          </div>
        </div>

        {/* Urgent Tasks Card */}
        <div
          onClick={() => {
            if (!isAdmin) onFilterByMember(currentUser.id);
            onViewChange('kanban');
          }}
          className="p-4 rounded-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs hover:border-rose-300 dark:hover:border-rose-900 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
              {isAdmin ? 'Việc khẩn cấp & Hỏa tốc' : 'Việc khẩn cấp của tôi'}
            </span>
            <div className="p-1.5 rounded-sm bg-rose-50 dark:bg-rose-950 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 animate-pulse">
              <Flame className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-mono font-extrabold text-rose-600 dark:text-rose-400 mb-1">
            {isAdmin ? urgentTasks.length : myUrgentTasks.length} <span className="text-xs font-sans font-normal text-rose-400">chưa xong</span>
          </div>
          <div className="text-[11px] text-slate-500">
            {isAdmin ? 'Chỉ đạo trực tiếp từ Ban Quản trị' : 'Nhiệm vụ ưu tiên cao / Lệnh khẩn'}
          </div>
        </div>

        {/* Overdue Card */}
        <div
          onClick={() => {
            if (!isAdmin) onFilterByMember(currentUser.id);
            onViewChange('calendar');
          }}
          className="p-4 rounded-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs hover:border-amber-300 dark:hover:border-amber-900 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              {isAdmin ? 'Cảnh báo trễ hạn cơ quan' : 'Cảnh báo trễ hạn của tôi'}
            </span>
            <div className="p-1.5 rounded-sm bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-mono font-extrabold text-amber-600 dark:text-amber-400 mb-1">
            {isAdmin ? overdueTasks.length : myOverdue} <span className="text-xs font-sans font-normal text-amber-400">việc</span>
          </div>
          <div className="text-[11px] text-slate-500">
            {isAdmin ? 'Cần rà soát và đôn đốc hoàn thành' : 'Cần xử lý và nộp kết quả ngay'}
          </div>
        </div>
      </div>

      {/* Member Progress Section - STRICTLY ADMIN ONLY (Hidden for regular members) */}
      {isAdmin && (
        <div className="bg-white dark:bg-slate-900 rounded-sm border border-slate-200 dark:border-slate-800 p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                Tiến độ các thành viên thực thi trực thuộc ({safeUsers.filter((u) => u.role === 'MEMBER').length} thành viên)
              </h2>
            </div>
            <button
              onClick={() => onViewChange('members')}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
            >
              Xem ma trận chi tiết <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {safeUsers.filter((u) => u.role === 'MEMBER').map((member) => {
              const memberTasks = safeTasks.filter((t) => (t.assignees || []).some((a) => a.id === member.id));
              const isTaskDoneForMember = (t: Task) => (t.completedMemberIds && t.completedMemberIds.includes(member.id)) || (t.status === 'DONE' && (t.completedBy?.id === member.id || (t.assignees || []).length <= 1));
              const done = memberTasks.filter(isTaskDoneForMember).length;
              const rate = memberTasks.length > 0 ? Math.round((done / memberTasks.length) * 100) : 0;

              return (
                <div
                  key={member.id}
                  onClick={() => onFilterByMember(member.id)}
                  className="p-3 bg-slate-50 dark:bg-slate-850 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-sm border border-slate-200 dark:border-slate-750 transition-all cursor-pointer flex items-center justify-between gap-3 group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={member.avatar}
                      alt={member.name}
                      referrerPolicy="no-referrer"
                      className="w-8 h-8 rounded-xs object-cover border border-slate-300 dark:border-slate-700"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-xs text-slate-900 dark:text-white truncate group-hover:text-indigo-600 transition-colors">
                        {member.name}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {member.department}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-xs font-mono font-extrabold text-slate-900 dark:text-white">
                      {done}/{memberTasks.length} việc
                    </div>
                    <div className="text-[10px] font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                      {rate}%
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Grid: Urgent Tasks & Active Reminder Jobs */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Urgent / High-Priority Tasks */}
        <div className="lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-rose-500" />
              {isAdmin ? 'Nhiệm vụ khẩn cấp & Hạn chót sắp tới (Toàn cơ quan)' : 'Nhiệm vụ khẩn cấp & Hạn chót của tôi'}
            </h2>
            <button
              onClick={() => {
                if (!isAdmin) onFilterByMember(currentUser.id);
                onViewChange('calendar');
              }}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
            >
              Mở Lịch xem chi tiết <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="space-y-2">
            {displayUrgentTasks.length === 0 ? (
              <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-sm border border-slate-200 dark:border-slate-800 text-slate-400 text-xs">
                {isAdmin
                  ? 'Tất cả nhiệm vụ khẩn cấp đã được xử lý hoặc chưa có chỉ đạo mới.'
                  : 'Đồng chí không có nhiệm vụ khẩn cấp hoặc quá hạn nào cần xử lý.'}
              </div>
            ) : (
              displayUrgentTasks.slice(0, 5).map((task) => {
                const timeLabel = getRelativeTimeLabel(task.dueDate);
                return (
                  <div
                    key={task.id}
                    onClick={() => onSelectTask(task)}
                    className="p-3.5 bg-white dark:bg-slate-900 rounded-sm border border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600 shadow-2xs transition-all cursor-pointer flex items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        {task.isUrgentDispatch && (
                          <span className="px-1.5 py-0.2 text-[9px] font-extrabold uppercase rounded-xs bg-rose-600 text-white font-mono">
                            ⚡ CHỈ ĐẠO KHẨN CẤP
                          </span>
                        )}
                        <span className="px-1.5 py-0.2 text-[10px] font-bold uppercase rounded-xs bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-200 dark:border-rose-900">
                          {task.category}
                        </span>
                        {task.dispatchedBy && (
                          <span className="text-[10px] text-slate-400">
                            Giao bởi: {task.dispatchedBy}
                          </span>
                        )}
                      </div>
                      <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                        {task.title}
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                        {task.description}
                      </p>
                    </div>

                    <div className="shrink-0 text-right space-y-1">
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
              })
            )}
          </div>
        </div>

        {/* Right Col: Reminder Queue Snapshot */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-indigo-500" />
              {isAdmin ? 'Hàng đợi nhắc nhở toàn cơ quan' : 'Hàng đợi thông báo nhắc nhở của tôi'}
            </h2>
            <button
              onClick={() => onViewChange('reminders')}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Xem tất cả
            </button>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-sm border border-slate-200 dark:border-slate-800 p-4 space-y-3 shadow-2xs">
            {activeReminders.length === 0 ? (
              <div className="p-6 text-center text-slate-400 text-xs">
                Chưa có lịch nhắc nhở nào đang chờ trong hàng đợi.
              </div>
            ) : (
              activeReminders.slice(0, 4).map((r) => (
                <div
                  key={r.id}
                  className="p-3 rounded-sm bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-750 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between font-bold text-slate-900 dark:text-slate-100">
                    <span className="truncate max-w-[170px]">{r.taskTitle}</span>
                    <span className="text-[10px] font-mono uppercase px-1.5 py-0.2 rounded-xs bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 font-bold border border-indigo-200 dark:border-indigo-900">
                      {r.channel}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 flex items-center justify-between gap-1">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-slate-400" />
                      Hạn: {r.taskDueDate}
                    </span>
                    <span className="font-mono text-slate-600 dark:text-slate-400 font-medium">
                      {r.taskDueTime ? `${r.taskDueTime} (24h)` : ''} · {r.label || 'Tự động'}
                    </span>
                  </div>
                </div>
              ))
            )}

            <button
              onClick={() => onViewChange('reminders')}
              className="w-full py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs uppercase rounded-sm transition-colors text-center"
            >
              Mở Trung tâm nhắc nhở & Thiết lập
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
