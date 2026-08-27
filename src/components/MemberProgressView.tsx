import React, { useState, useMemo } from 'react';
import {
  Users,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Zap,
  TrendingUp,
  Search,
  Filter,
  ArrowUpDown,
  Mail,
  Phone,
  Building2,
  Calendar,
  ChevronRight,
  Plus,
  ShieldCheck,
  Award,
} from 'lucide-react';
import { Task, AccountUser } from '../types';
import { INITIAL_USERS } from '../mockData';
import { isOverdue } from '../utils/dateUtils';

interface MemberProgressViewProps {
  tasks: Task[];
  currentUser: AccountUser;
  users?: AccountUser[];
  onSelectTask: (task: Task) => void;
  onOpenUrgentDispatchForMember?: (memberId: string) => void;
  onFilterByMember: (memberId: string) => void;
  onOpenNewTaskForMember?: (memberId: string) => void;
}

export const MemberProgressView: React.FC<MemberProgressViewProps> = ({
  tasks = [],
  currentUser,
  users = INITIAL_USERS,
  onSelectTask,
  onOpenUrgentDispatchForMember,
  onFilterByMember,
  onOpenNewTaskForMember,
}) => {
  const safeTasks = tasks || [];
  const safeUsers = users || [];
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRoleFilter, setSelectedRoleFilter] = useState<'ALL' | 'ADMIN' | 'MEMBER'>('ALL');
  const [selectedDepartment, setSelectedDepartment] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'name' | 'completion' | 'overdue' | 'tasks'>('tasks');
  const [expandedMemberId, setExpandedMemberId] = useState<string | null>(null);

  const departments = useMemo(() => {
    const deps = new Set(safeUsers.map((u) => u.department));
    return Array.from(deps);
  }, [safeUsers]);

  const adminCount = safeUsers.filter((u) => u.role === 'ADMIN').length;
  const memberCount = safeUsers.filter((u) => u.role === 'MEMBER').length;

  // Compute stats for every user dynamically
  const memberStats = useMemo(() => {
    return safeUsers.map((user) => {
      // Find tasks assigned to this user
      const userTasks = safeTasks.filter((t) => (t.assignees || []).some((a) => a.id === user.id));
      const total = userTasks.length;
      
      const isTaskDoneForThisUser = (t: Task) => {
        if (t.completedMemberIds && t.completedMemberIds.includes(user.id)) return true;
        if (t.memberProgress?.[user.id]?.status === 'DONE') return true;
        if (t.status === 'DONE' && (t.completedBy?.id === user.id || (t.assignees || []).length <= 1)) return true;
        return false;
      };

      const done = userTasks.filter(isTaskDoneForThisUser).length;
      const inProgress = userTasks.filter((t) => !isTaskDoneForThisUser(t) && (t.status === 'IN_PROGRESS' || t.receivedMemberIds?.includes(user.id))).length;
      const review = userTasks.filter((t) => !isTaskDoneForThisUser(t) && t.status === 'REVIEW').length;
      const todo = userTasks.filter((t) => !isTaskDoneForThisUser(t) && !t.receivedMemberIds?.includes(user.id) && t.status === 'TODO').length;
      const overdue = userTasks.filter((t) => !isTaskDoneForThisUser(t) && isOverdue(t.dueDate, t.dueTime)).length;
      const urgent = userTasks.filter((t) => t.priority === 'HIGH' || t.isUrgentDispatch).length;
      const completionRate = total > 0 ? Math.round((done / total) * 100) : 0;

      // Workload assessment
      let workloadStatus: { label: string; color: string } = { label: 'Ổn định', color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200' };
      if (total >= 4 || overdue > 0) {
        workloadStatus = { label: 'Cần đôn đốc', color: 'text-rose-600 bg-rose-50 dark:bg-rose-950/60 border-rose-200' };
      } else if (total === 0) {
        workloadStatus = { label: 'Sẵn sàng nhận việc', color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/60 border-blue-200' };
      }

      return {
        user,
        tasks: userTasks,
        total,
        done,
        inProgress,
        review,
        todo,
        overdue,
        urgent,
        completionRate,
        workloadStatus,
      };
    });
  }, [safeTasks, safeUsers]);

  // Filter & Sort
  const filteredMembers = useMemo(() => {
    return memberStats
      .filter(({ user }) => {
        if (selectedRoleFilter !== 'ALL' && user.role !== selectedRoleFilter) {
          return false;
        }
        if (selectedDepartment !== 'ALL' && user.department !== selectedDepartment) {
          return false;
        }
        if (searchQuery) {
          const q = searchQuery.toLowerCase();
          const matchesName = user.name.toLowerCase().includes(q);
          const matchesEmail = user.email.toLowerCase().includes(q);
          const matchesDept = user.department.toLowerCase().includes(q);
          const matchesRole = user.roleTitle.toLowerCase().includes(q);
          if (!matchesName && !matchesEmail && !matchesDept && !matchesRole) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'completion') return b.completionRate - a.completionRate;
        if (sortBy === 'overdue') return b.overdue - a.overdue;
        if (sortBy === 'tasks') return b.total - a.total;
        return a.user.name.localeCompare(b.user.name);
      });
  }, [memberStats, selectedRoleFilter, selectedDepartment, searchQuery, sortBy]);

  // Summary Metrics
  const totalOrgTasks = safeTasks.length;
  const totalCompletedOrg = safeTasks.filter((t) => t.status === 'DONE').length;
  const totalOverdueOrg = safeTasks.filter((t) => t.status !== 'DONE' && isOverdue(t.dueDate, t.dueTime)).length;
  const totalUrgentOrg = safeTasks.filter((t) => t.isUrgentDispatch || t.priority === 'HIGH').length;

  return (
    <div className="space-y-6 pb-12">
      {/* Executive Header Banner */}
      <div className="rounded-sm bg-slate-900 border border-slate-800 p-6 text-white shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-xs text-[10px] uppercase font-bold tracking-wider bg-indigo-600 text-white flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> BẢNG GIÁM SÁT TIẾN ĐỘ THÀNH VIÊN ({users.length} TÀI KHOẢN)
              </span>
              <span className="text-xs font-mono text-slate-400">
                {adminCount} Quản trị chung · {memberCount} Thành viên thực thi
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold uppercase tracking-tight">
              Theo Dõi Tiến Độ Toàn Bộ Thành Viên & Phân Bổ Nhiệm Vụ
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 font-normal">
              Giám sát tải công việc, tỷ lệ hoàn thành đúng hạn, phát hiện điểm nghẽn và giao việc khẩn cấp kịp thời.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {currentUser.role === 'ADMIN' && (
              <button
                onClick={() => onOpenUrgentDispatchForMember && onOpenUrgentDispatchForMember('ALL')}
                className="flex items-center gap-2 px-4 py-2 rounded-sm bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs active:scale-95 transition-all shadow-md uppercase tracking-wider animate-pulse"
              >
                <Zap className="w-4 h-4" />
                <span>Giao nhiệm vụ khẩn cấp</span>
              </button>
            )}
          </div>
        </div>

        {/* Global Progress Stats Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-5 border-t border-slate-800 text-slate-200 text-xs">
          <div className="bg-slate-800/80 p-3 rounded-sm border border-slate-700">
            <span className="text-[11px] uppercase tracking-wider text-slate-400 font-bold block">Tổng khối lượng</span>
            <span className="text-xl font-mono font-extrabold text-white mt-0.5 block">{totalOrgTasks} công việc</span>
          </div>
          <div className="bg-slate-800/80 p-3 rounded-sm border border-slate-700">
            <span className="text-[11px] uppercase tracking-wider text-emerald-400 font-bold block">Tỷ lệ xong toàn cơ quan</span>
            <span className="text-xl font-mono font-extrabold text-emerald-400 mt-0.5 block">
              {totalOrgTasks > 0 ? Math.round((totalCompletedOrg / totalOrgTasks) * 100) : 0}% ({totalCompletedOrg} việc)
            </span>
          </div>
          <div className="bg-slate-800/80 p-3 rounded-sm border border-slate-700">
            <span className="text-[11px] uppercase tracking-wider text-rose-400 font-bold block">Tổng số việc trễ hạn</span>
            <span className="text-xl font-mono font-extrabold text-rose-400 mt-0.5 block">{totalOverdueOrg} việc</span>
          </div>
          <div className="bg-slate-800/80 p-3 rounded-sm border border-slate-700">
            <span className="text-[11px] uppercase tracking-wider text-amber-400 font-bold block">Nhiệm vụ đột xuất / khẩn</span>
            <span className="text-xl font-mono font-extrabold text-amber-400 mt-0.5 block">{totalUrgentOrg} nhiệm vụ</span>
          </div>
        </div>
      </div>

      {/* Control Bar: Filters & Search */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3 rounded-sm border border-slate-200 dark:border-slate-800 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          {/* Search */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Tìm theo tên thành viên, phòng ban, email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-indigo-600"
            />
          </div>

          {/* Role Filter */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-sm border border-slate-200 dark:border-slate-700 text-xs">
            <button
              onClick={() => setSelectedRoleFilter('ALL')}
              className={`px-2.5 py-1 rounded-xs font-semibold ${
                selectedRoleFilter === 'ALL'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Tất cả (11)
            </button>
            <button
              onClick={() => setSelectedRoleFilter('ADMIN')}
              className={`px-2.5 py-1 rounded-xs font-semibold ${
                selectedRoleFilter === 'ADMIN'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Quản trị chung (2)
            </button>
            <button
              onClick={() => setSelectedRoleFilter('MEMBER')}
              className={`px-2.5 py-1 rounded-xs font-semibold ${
                selectedRoleFilter === 'MEMBER'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Thành viên (9)
            </button>
          </div>

          {/* Department Filter */}
          <select
            value={selectedDepartment}
            onChange={(e) => setSelectedDepartment(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-sm text-slate-800 dark:text-slate-200 font-medium"
          >
            <option value="ALL">Tất cả phòng ban</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        {/* Sort */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs text-slate-500 font-medium flex items-center gap-1">
            <ArrowUpDown className="w-3 h-3" /> Sắp xếp:
          </span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-sm text-slate-800 dark:text-slate-200 font-semibold"
          >
            <option value="tasks">Nhiều công việc nhất</option>
            <option value="overdue">Nhiều việc trễ hạn nhất</option>
            <option value="completion">Tỷ lệ hoàn thành cao nhất</option>
            <option value="name">Tên A-Z</option>
          </select>
        </div>
      </div>

      {/* Member Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredMembers.map(({ user, tasks: userTasks, total, done, inProgress, todo, overdue, urgent, completionRate, workloadStatus }) => {
          const isExpanded = expandedMemberId === user.id;

          return (
            <div
              key={user.id}
              className={`bg-white dark:bg-slate-900 rounded-sm border transition-all duration-200 shadow-2xs ${
                user.role === 'ADMIN'
                  ? 'border-indigo-300 dark:border-indigo-900 ring-1 ring-indigo-200 dark:ring-indigo-900/50'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-400'
              }`}
            >
              {/* Card Header: Avatar, Name, Role & Department */}
              <div className="p-4 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="relative">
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
                        title={user.isOnline ? 'Đang hoạt động' : 'Ngoại tuyến'}
                      />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
                          {user.name}
                        </h3>
                        {user.role === 'ADMIN' && (
                          <span className="px-1.5 py-0.2 rounded-xs text-[9px] font-extrabold uppercase bg-indigo-600 text-white tracking-wider">
                            QUẢN TRỊ CHUNG
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                        {user.roleTitle}
                      </p>
                      <p className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                        <Building2 className="w-2.5 h-2.5" /> {user.department}
                      </p>
                    </div>
                  </div>

                  <span className={`px-2 py-0.5 rounded-xs border text-[10px] font-bold ${workloadStatus.color}`}>
                    {workloadStatus.label}
                  </span>
                </div>

                {/* Contact info strip */}
                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 font-mono">
                  <span className="flex items-center gap-1 truncate max-w-[170px]" title={user.email}>
                    <Mail className="w-3 h-3 text-slate-400" /> {user.email}
                  </span>
                  <span className="flex items-center gap-1">
                    <Phone className="w-3 h-3 text-slate-400" /> {user.phone}
                  </span>
                </div>
              </div>

              {/* Card Body: Progress Bar & Detailed Counts */}
              <div className="p-4 space-y-3">
                {/* Progress bar */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-bold text-slate-700 dark:text-slate-300">Tiến độ hoàn thành</span>
                    <span className="font-mono font-extrabold text-indigo-600 dark:text-indigo-400">{completionRate}%</span>
                  </div>
                  <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-xs overflow-hidden">
                    <div
                      className={`h-2 rounded-xs transition-all duration-500 ${
                        completionRate >= 80 ? 'bg-emerald-500' : completionRate >= 40 ? 'bg-indigo-600' : 'bg-amber-500'
                      }`}
                      style={{ width: `${completionRate}%` }}
                    />
                  </div>
                </div>

                {/* 4-cell Metric Snapshot */}
                <div className="grid grid-cols-4 gap-1.5 text-center text-xs">
                  <div className="p-2 rounded-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    <div className="font-mono font-extrabold text-slate-900 dark:text-slate-100">{total}</div>
                    <div className="text-[10px] text-slate-400 font-medium">Tổng việc</div>
                  </div>
                  <div className="p-2 rounded-xs bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900">
                    <div className="font-mono font-extrabold text-emerald-600 dark:text-emerald-400">{done}</div>
                    <div className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium">Đã xong</div>
                  </div>
                  <div className="p-2 rounded-xs bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900">
                    <div className="font-mono font-extrabold text-blue-600 dark:text-blue-400">{inProgress}</div>
                    <div className="text-[10px] text-blue-700 dark:text-blue-400 font-medium">Đang làm</div>
                  </div>
                  <div className="p-2 rounded-xs bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900">
                    <div className="font-mono font-extrabold text-rose-600 dark:text-rose-400">{overdue}</div>
                    <div className="text-[10px] text-rose-700 dark:text-rose-400 font-medium">Trễ hạn</div>
                  </div>
                </div>

                {/* Urgent indicator if applicable */}
                {urgent > 0 && (
                  <div className="p-2 rounded-xs bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 flex items-center justify-between text-xs text-rose-800 dark:text-rose-300">
                    <span className="flex items-center gap-1 font-bold">
                      <Zap className="w-3.5 h-3.5 text-rose-600" /> {urgent} nhiệm vụ khẩn cấp
                    </span>
                    <span className="text-[10px] font-mono uppercase font-bold">Ưu tiên số 1</span>
                  </div>
                )}
              </div>

              {/* Card Footer: Action Buttons */}
              <div className="p-3 bg-slate-50 dark:bg-slate-850 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                <button
                  onClick={() => setExpandedMemberId(isExpanded ? null : user.id)}
                  className="text-xs text-indigo-600 dark:text-indigo-400 font-semibold hover:underline flex items-center gap-0.5"
                >
                  {isExpanded ? 'Thu gọn' : `Xem việc (${userTasks.length})`}
                  <ChevronRight className={`w-3.5 h-3.5 transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
                </button>

                <div className="flex items-center gap-1.5">
                  {currentUser.role === 'ADMIN' && (
                    <button
                      onClick={() => onOpenUrgentDispatchForMember && onOpenUrgentDispatchForMember(user.id)}
                      className="px-2 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-xs text-[11px] font-bold flex items-center gap-1 transition-colors uppercase tracking-wider"
                      title="Giao nhiệm vụ khẩn cấp cho thành viên này"
                    >
                      <Zap className="w-3 h-3" /> Giao khẩn
                    </button>
                  )}
                  <button
                    onClick={() => onFilterByMember(user.id)}
                    className="px-2 py-1 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-xs text-[11px] font-medium"
                    title="Lọc danh sách công việc theo thành viên này"
                  >
                    Lọc bảng
                  </button>
                </div>
              </div>

              {/* Expandable Task Preview */}
              {isExpanded && (
                <div className="p-3 bg-slate-100 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 space-y-1.5 max-h-56 overflow-y-auto">
                  {userTasks.length === 0 ? (
                    <div className="text-center py-4 text-slate-400 text-xs">
                      Chưa có công việc nào được phân công cho thành viên này.
                    </div>
                  ) : (
                    userTasks.map((t) => (
                      <div
                        key={t.id}
                        onClick={() => onSelectTask(t)}
                        className="p-2 bg-white dark:bg-slate-900 rounded-xs border border-slate-200 dark:border-slate-800 hover:border-indigo-400 text-xs cursor-pointer transition-all flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-slate-900 dark:text-white truncate">
                            {t.title}
                          </div>
                          <div className="text-[10px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                            <span>{t.category}</span> · <span>Hạn: {t.dueDate} {t.dueTime || ''}</span>
                          </div>
                        </div>
                        <span
                          className={`px-1.5 py-0.2 rounded-xs text-[9px] font-bold uppercase font-mono ${
                            t.status === 'DONE'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                              : t.status === 'IN_PROGRESS'
                              ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                              : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {t.status}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
