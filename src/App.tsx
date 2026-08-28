import React, { useState, useEffect, useMemo } from 'react';
import {
  ViewMode,
  FilterState,
  Task,
  NotificationLog,
  TaskStatus,
  AccountUser,
  TaskFrequency,
  AdminReminderMessage,
  SecurityAuditLog,
  SystemStorageConfig,
} from './types';
import { getInitialTasks, INITIAL_USERS, INITIAL_ASSIGNEES } from './mockData';
import { storageService } from './services/storage';
import { Navbar } from './components/Navbar';
import { CalendarView } from './components/CalendarView';
import { KanbanView } from './components/KanbanView';
import { TaskListView } from './components/TaskListView';
import { DashboardView } from './components/DashboardView';
import { MemberProgressView } from './components/MemberProgressView';
import { CompletedSummaryView } from './components/CompletedSummaryView';
import { TaskModal } from './components/TaskModal';
import { UrgentDispatchModal } from './components/UrgentDispatchModal';
import { AccountManagementModal } from './components/AccountManagementModal';
import { ReminderCenterModal } from './components/ReminderCenterModal';
import { NotificationToast } from './components/NotificationToast';
import { LoginPendingTaskReminderModal } from './components/LoginPendingTaskReminderModal';
import { AdminReminderModal } from './components/AdminReminderModal';
import { MemberReminderPopupModal } from './components/MemberReminderPopupModal';
import { SystemStorageModal } from './components/SystemStorageModal';
import { SecurityUpgradeModal } from './components/SecurityUpgradeModal';
import { LoginScreen } from './components/LoginScreen';
import { soundManager } from './utils/audio';
import { triggerBrowserNotification } from './utils/notifications';
import { isSameDay, isOverdue } from './utils/dateUtils';
import confetti from 'canvas-confetti';

const CURRENT_USER_KEY = 'taskflow_pro_current_user_v7';
const AUTH_KEY = 'taskflow_pro_auth_status_v7';

export default function App() {
  // Helper to check task ownership / assignment per user
  const isTaskForUser = (task: Task, user: AccountUser): boolean => {
    if (!user || !task) return false;
    const isAssigned = (task.assignees || []).some((a) => a.id === user.id);
    if (isAssigned) return true;
    if (task.userId === user.id || task.createdById === user.id) return true;
    return false;
  };

  // Authentication status - session-based
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    try {
      const saved = sessionStorage.getItem(AUTH_KEY);
      if (saved !== null) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.warn('Could not load session auth state:', e);
    }
    return false;
  });

  // Load Accounts through storageService (persists across sessions)
  const [users, setUsers] = useState<AccountUser[]>(() => {
    return storageService.getUsers();
  });

  // Current active logged in user
  const [currentUser, setCurrentUser] = useState<AccountUser>(() => {
    try {
      const saved = sessionStorage.getItem(CURRENT_USER_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        const fresh = storageService.getUsers().find((u) => u.id === parsed.id);
        return fresh || parsed;
      }
    } catch (e) {
      console.warn('Could not load current user from session:', e);
    }
    return storageService.getUsers()[0] || INITIAL_USERS[0];
  });

  // Duty options
  const [dutyOptions, setDutyOptions] = useState<string[]>(() => {
    return storageService.getDutyOptions();
  });

  // Load tasks through storageService (persists across sessions)
  const [tasks, setTasks] = useState<Task[]>(() => {
    return storageService.getTasks();
  });

  // Notification logs
  const [notifications, setNotifications] = useState<NotificationLog[]>(() => {
    return storageService.getNotifications();
  });

  // Admin Direct Reminders
  const [adminReminders, setAdminReminders] = useState<AdminReminderMessage[]>(() => {
    return storageService.getAdminReminders();
  });

  // Security Audit Logs
  const [auditLogs, setAuditLogs] = useState<SecurityAuditLog[]>(() => {
    return storageService.getAuditLogs();
  });

  // System Storage Configuration
  const [storageConfig, setStorageConfig] = useState<SystemStorageConfig>(() => {
    return storageService.getStorageConfig();
  });

  // Active floating toast
  const [activeToast, setActiveToast] = useState<NotificationLog | null>(null);

  // Navigation & Modals state
  const [currentView, setCurrentView] = useState<ViewMode>('dashboard');
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [isUrgentDispatchModalOpen, setIsUrgentDispatchModalOpen] = useState(false);
  const [isAccountManagementModalOpen, setIsAccountManagementModalOpen] = useState(false);
  const [isLoginReminderOpen, setIsLoginReminderOpen] = useState(true);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [modalInitialDate, setModalInitialDate] = useState<string | undefined>(undefined);
  const [modalDefaultAssigneeId, setModalDefaultAssigneeId] = useState<string | undefined>(undefined);
  const [isReminderCenterOpen, setIsReminderCenterOpen] = useState(false);

  // New Modals State
  const [isAdminReminderModalOpen, setIsAdminReminderModalOpen] = useState(false);
  const [isSystemStorageModalOpen, setIsSystemStorageModalOpen] = useState(false);
  const [isSecurityUpgradeModalOpen, setIsSecurityUpgradeModalOpen] = useState(false);

  // Search Filter
  const [filter, setFilter] = useState<FilterState>({
    search: '',
  });

  // Enterprise Relational Data Loader & Realtime Push Event Stream
  useEffect(() => {
    let isMounted = true;

    const loadAllServerData = async () => {
      try {
        const [fetchedTasks, fetchedUsers, fetchedNotifs, fetchedReminders, fetchedAudits] = await Promise.all([
          storageService.fetchTasksFromServer(),
          storageService.fetchUsersFromServer(),
          storageService.fetchNotificationsFromServer(),
          storageService.fetchAdminRemindersFromServer(),
          storageService.fetchAuditLogsFromServer(),
        ]);

        if (!isMounted) return;

        if (Array.isArray(fetchedUsers) && fetchedUsers.length > 0) {
          setUsers(fetchedUsers);
          setCurrentUser((prev) => {
            if (!prev) return fetchedUsers[0];
            const found = fetchedUsers.find((u) => u.id === prev.id);
            return found || prev;
          });
        }
        if (Array.isArray(fetchedTasks)) {
          setTasks(fetchedTasks);
        }
        if (Array.isArray(fetchedNotifs)) {
          setNotifications(fetchedNotifs);
        }
        if (Array.isArray(fetchedReminders)) {
          setAdminReminders(fetchedReminders);
        }
        if (Array.isArray(fetchedAudits)) {
          setAuditLogs(fetchedAudits);
        }
      } catch (err) {
        console.warn('[Realtime Stream] Initial data fetch error:', err);
      }
    };

    // Load initial data
    loadAllServerData();

    // Subscribe to instant Realtime SSE Push Events (No 10s heavy polling needed!)
    const unsubscribe = storageService.subscribeRealtimeEvents((event) => {
      if (!isMounted) return;

      switch (event.type) {
        case 'TASK_CREATED': {
          const newTask: Task = event.data;
          setTasks((prev) => [newTask, ...prev.filter((t) => t.id !== newTask.id)]);
          soundManager.playSuccessChime();

          const isAssigned =
            Array.isArray(newTask.assignees) &&
            currentUser &&
            newTask.assignees.some((a) => a.id === currentUser.id);

          if (isAssigned || newTask.isUrgentDispatch) {
            const notif: NotificationLog = {
              id: `notif-realtime-${Date.now()}`,
              taskId: newTask.id,
              taskTitle: newTask.title,
              priority: newTask.isUrgentDispatch ? 'HIGH' : 'MEDIUM',
              message: `📋 [NHIỆM VỤ MỚI] Đã nhận nhiệm vụ: "${newTask.title}".`,
              timestamp: new Date().toISOString(),
              isRead: false,
              channel: 'WEB_PUSH',
            };
            setNotifications((prev) => [notif, ...prev]);
            setActiveToast(notif);
          }
          break;
        }

        case 'TASK_UPDATED': {
          const updated: Task = event.data;
          setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
          break;
        }

        case 'TASK_DELETED': {
          const { id } = event.data;
          setTasks((prev) => prev.filter((t) => t.id !== id));
          break;
        }

        case 'REMINDER_SENT': {
          const rem: any = event.data;
          setAdminReminders((prev) => [rem, ...prev.filter((r) => r.id !== rem.id)]);
          soundManager.playNotification();

          const notif: NotificationLog = {
            id: `notif-rem-realtime-${Date.now()}`,
            taskId: rem.task_id || 'directive',
            taskTitle: rem.task_title || 'Chỉ đạo',
            priority: 'HIGH',
            message: `🚨 [Ý KIẾN CHỈ ĐẠO LÃNH ĐẠO] ${rem.sender_name}: "${rem.content}"`,
            timestamp: new Date().toISOString(),
            isRead: false,
            channel: 'WEB_PUSH',
          };
          setNotifications((prev) => [notif, ...prev]);
          setActiveToast(notif);
          break;
        }

        case 'USER_UPDATED': {
          const u: AccountUser = event.data;
          setUsers((prev) => prev.map((item) => (item.id === u.id ? u : item)));
          if (currentUser && currentUser.id === u.id) {
            setCurrentUser(u);
          }
          break;
        }

        case 'DATABASE_SYNC': {
          loadAllServerData();
          break;
        }
      }
    });

    // Refresh when user returns to window tab
    const handleWindowFocus = () => {
      loadAllServerData();
    };
    window.addEventListener('focus', handleWindowFocus);

    return () => {
      isMounted = false;
      unsubscribe();
      window.removeEventListener('focus', handleWindowFocus);
    };
  }, [currentUser?.id]);

  // Local cache synchronizers
  useEffect(() => {
    storageService.saveTasksLocal(tasks);
  }, [tasks]);

  useEffect(() => {
    storageService.saveUsers(users);
  }, [users]);

  useEffect(() => {
    storageService.saveNotifications(notifications);
  }, [notifications]);

  useEffect(() => {
    storageService.saveAdminReminders(adminReminders);
  }, [adminReminders]);

  useEffect(() => {
    storageService.saveAuditLogs(auditLogs);
  }, [auditLogs]);

  useEffect(() => {
    storageService.saveDutyOptions(dutyOptions);
  }, [dutyOptions]);

  useEffect(() => {
    storageService.saveStorageConfig(storageConfig);
  }, [storageConfig]);

  // Real-time Reminder Engine
  useEffect(() => {
    if (!isAuthenticated) return;

    const interval = setInterval(() => {
      const now = Date.now();

      setTasks((prevTasks) => {
        let hasChanges = false;
        const newNotifications: NotificationLog[] = [];

        const updatedTasks = prevTasks.map((task) => {
          const isTaskDone =
            task.status === 'DONE' ||
            (task.completedMemberIds || []).includes(currentUser.id);
          if (!task.reminders || task.reminders.length === 0 || isTaskDone) {
            return task;
          }

          if (currentUser.role === 'MEMBER') {
            const isAssigned = isTaskForUser(task, currentUser);
            if (!isAssigned) return task;
          }

          let taskRemindersChanged = false;
          const updatedReminders = task.reminders.map((rem) => {
            if (!rem.isSent && new Date(rem.remindAt).getTime() <= now) {
              taskRemindersChanged = true;
              hasChanges = true;

              const isSpecific = rem.type === 'SPECIFIC_DATE';
              const logMsg = isSpecific
                ? `📅 Đến ngày chỉ định nhắc việc: "${task.title}". ${rem.note ? `Nội dung: ${rem.note}` : `Hạn hoàn thành: ${task.dueDate} (${task.dueTime || '24h'})`}`
                : `Đến hạn công việc: "${task.title}". Hạn chót: ${task.dueDate} ${task.dueTime || ''} (24h)`;

              const notifLog: NotificationLog = {
                id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
                taskId: task.id,
                taskTitle: task.title,
                priority: task.priority,
                targetUserId: currentUser.id,
                message: logMsg,
                timestamp: new Date().toISOString(),
                isRead: false,
                channel: rem.channel,
              };

              newNotifications.push(notifLog);

              triggerBrowserNotification(
                isSpecific ? `📅 Đến ngày hẹn nhắc việc: ${task.title}` : `🔔 Nhắc nhở hạn chót: ${task.title}`,
                {
                  body: isSpecific && rem.note
                    ? `${rem.note} (Hạn hoàn thành: ${task.dueDate} ${task.dueTime || ''})`
                    : `Hạn chót công việc: ${task.dueDate} ${task.dueTime || ''}. Hãy kiểm tra và xử lý ngay!`,
                }
              );

              return { ...rem, isSent: true };
            }
            return rem;
          });

          return taskRemindersChanged ? { ...task, reminders: updatedReminders } : task;
        });

        if (newNotifications.length > 0) {
          setNotifications((prev) => [...newNotifications, ...prev]);
          setActiveToast(newNotifications[0]);
        }

        return hasChanges ? updatedTasks : prevTasks;
      });
    }, 4000);

    return () => clearInterval(interval);
  }, [isAuthenticated, currentUser]);

  // Filtered Tasks for Calendar & Kanban (Strict Isolation for Members)
  const filteredTasks = useMemo(() => {
    return (tasks || []).filter((t) => {
      if (currentUser?.role !== 'ADMIN') {
        if (!isTaskForUser(t, currentUser)) return false;
      }

      if (filter.search) {
        const query = filter.search.toLowerCase();
        const matchesTitle = t.title.toLowerCase().includes(query);
        const matchesDesc = t.description?.toLowerCase().includes(query);
        const matchesCat = t.category?.toLowerCase().includes(query);
        if (!matchesTitle && !matchesDesc && !matchesCat) return false;
      }
      return true;
    });
  }, [tasks, filter.search, currentUser]);

  // Overdue count strictly for currentUser's work
  const overdueCount = useMemo(() => {
    const safeTasks = tasks || [];
    const relevant =
      currentUser?.role === 'ADMIN'
        ? safeTasks
        : safeTasks.filter((t) => isTaskForUser(t, currentUser));

    return relevant.filter((t) => {
      const isDone =
        (t.completedMemberIds && t.completedMemberIds.includes(currentUser?.id)) ||
        (t.status === 'DONE' &&
          (t.completedBy?.id === currentUser?.id || (t.assignees || []).length <= 1));
      return !isDone && isOverdue(t.dueDate, t.dueTime);
    }).length;
  }, [tasks, currentUser]);

  // Notifications scoped strictly to currentUser
  const currentUserNotifications = useMemo(() => {
    const safeNotifs = notifications || [];
    if (currentUser?.role === 'ADMIN') {
      return safeNotifs;
    }
    return safeNotifs.filter(
      (n) => !n.targetUserId || n.targetUserId === currentUser?.id
    );
  }, [notifications, currentUser]);

  // Login handler
  const handleLoginSuccess = (user: AccountUser) => {
    setCurrentUser(user);
    setIsAuthenticated(true);
    setIsLoginReminderOpen(true);
    soundManager.playSuccessChime();

    // Record login audit log
    const loginLog: SecurityAuditLog = {
      id: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userId: user.id,
      userName: user.name,
      action: 'LOGIN_SUCCESS',
      details: `Đăng nhập thành công vào phiên làm việc (Vai trò: ${user.role})`,
    };
    setAuditLogs((prev) => [loginLog, ...prev]);
  };

  // Switch user handler
  const handleSwitchUser = (user: AccountUser) => {
    setCurrentUser(user);
    setIsLoginReminderOpen(true);
    soundManager.playNotification();

    const switchLog: SecurityAuditLog = {
      id: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userId: user.id,
      userName: user.name,
      action: 'ACCOUNT_SWITCHED',
      details: `Chuyển đổi sang hồ sơ tài khoản: ${user.name} (${user.roleTitle})`,
    };
    setAuditLogs((prev) => [switchLog, ...prev]);
  };

  // Logout handler
  const handleLogout = async () => {
    setIsAuthenticated(false);
    try {
      await storageService.logout();
      sessionStorage.removeItem(AUTH_KEY);
      sessionStorage.removeItem(CURRENT_USER_KEY);
    } catch (e) {
      console.warn('Error clearing session:', e);
    }
  };

  // Account Management handlers (Authenticated Server APIs)
  const handleAddUser = async (newUser: AccountUser) => {
    setUsers((prev) => [...prev, newUser]);
    const res = await storageService.createUserOnServer(newUser);
    if (!res.success) {
      console.warn('User creation server sync note:', res.message);
    }
    const audit: SecurityAuditLog = {
      id: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userId: currentUser.id,
      userName: currentUser.name,
      action: 'USER_CREATED',
      details: `Tạo mới tài khoản cán bộ: ${newUser.name} (@${newUser.username}, vai trò ${newUser.role})`,
    };
    setAuditLogs((prev) => [audit, ...prev]);
  };

  const handleUpdateUser = async (updatedUser: AccountUser) => {
    setUsers((prev) =>
      prev.map((u) => (u.id === updatedUser.id ? updatedUser : u))
    );
    if (currentUser.id === updatedUser.id) {
      setCurrentUser(updatedUser);
    }
    await storageService.updateUserOnServer(updatedUser);
    const audit: SecurityAuditLog = {
      id: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userId: currentUser.id,
      userName: currentUser.name,
      action: 'PASSWORD_CHANGED',
      details: `Cập nhật thông tin/mật khẩu tài khoản: ${updatedUser.name}`,
    };
    setAuditLogs((prev) => [audit, ...prev]);
  };

  const handleDeleteUser = async (userId: string) => {
    const targetUser = users.find((u) => u.id === userId);
    setUsers((prev) => prev.filter((u) => u.id !== userId));

    await storageService.deleteUserOnServer(userId);

    const audit: SecurityAuditLog = {
      id: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userId: currentUser.id,
      userName: currentUser.name,
      action: 'USER_DELETED',
      details: `Xóa vĩnh viễn tài khoản cán bộ: ${targetUser?.name || userId}`,
    };
    setAuditLogs((prev) => [audit, ...prev]);

    if (currentUser.id === userId) {
      const remaining = users.filter((u) => u.id !== userId);
      if (remaining.length > 0) {
        setCurrentUser(remaining[0]);
      }
    }
  };

  const handleAddDutyOption = (duty: string) => {
    if (!dutyOptions.includes(duty)) {
      setDutyOptions((prev) => [...prev, duty]);
    }
  };

  const handleDeleteDutyOption = (duty: string) => {
    setDutyOptions((prev) => prev.filter((d) => d !== duty));
  };

  // Task Actions (Authenticated Server APIs)
  const handleSaveTask = async (taskData: Partial<Task>) => {
    if (editingTask) {
      const updatedTask = { ...editingTask, ...taskData } as Task;
      setTasks((prev) =>
        prev.map((t) => (t.id === editingTask.id ? updatedTask : t))
      );
      await storageService.updateTaskOnServer(updatedTask);
      soundManager.playSuccessChime();
    } else {
      const assignedAssignees =
        currentUser.role === 'MEMBER'
          ? [
              {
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
              },
            ]
          : taskData.assignees && taskData.assignees.length > 0
          ? taskData.assignees
          : [INITIAL_ASSIGNEES[0]];

      const newTask: Task = {
        id: `task-${Date.now()}`,
        title: taskData.title || 'Công việc mới',
        description: taskData.description || '',
        status: 'TODO',
        priority: taskData.priority || 'MEDIUM',
        frequencyType: taskData.frequencyType || 'ADHOC',
        category: taskData.category || 'Báo cáo thường xuyên',
        tags: taskData.tags || ['Báo cáo'],
        assignees: assignedAssignees,
        userId: currentUser.id,
        createdById: currentUser.id,
        createdByName: currentUser.name,
        startDate: taskData.startDate || new Date().toISOString().split('T')[0],
        dueDate: taskData.dueDate || new Date().toISOString().split('T')[0],
        dueTime: taskData.dueTime || '17:00',
        createdAt: new Date().toISOString(),
        subtasks: [],
        reminders: taskData.reminders || [],
        estimatedHours: taskData.estimatedHours || 4,
        isUrgentDispatch: taskData.isUrgentDispatch,
        dispatchedBy:
          taskData.dispatchedBy ||
          (currentUser.role === 'ADMIN'
            ? `${currentUser.name} (${currentUser.roleTitle})`
            : undefined),
        completedMemberIds: [],
        receivedMemberIds: [],
        memberProgress: {},
      };
      setTasks((prev) => [newTask, ...prev]);
      await storageService.createTaskOnServer(newTask);
      soundManager.playSuccessChime();
    }
    setIsTaskModalOpen(false);
    setEditingTask(null);
  };

  // Urgent Task Dispatching by Admin
  const handleDispatchUrgentTask = async (taskData: Partial<Task>) => {
    const newUrgentTask: Task = {
      id: `task-urg-${Date.now()}`,
      title: taskData.title || '⚡ [KHẨN CẤP] Nhiệm vụ đột xuất chỉ đạo',
      description: taskData.description || 'Chỉ đạo trực tiếp từ Quản trị chung.',
      status: 'TODO',
      priority: 'HIGH',
      frequencyType: 'ADHOC',
      category: taskData.category || 'Giao nhiệm vụ đột xuất',
      tags: ['Hỏa tốc', 'Khẩn cấp', 'Ban Giám Đốc'],
      assignees: taskData.assignees || [INITIAL_ASSIGNEES[0]],
      startDate: new Date().toISOString().split('T')[0],
      dueDate: taskData.dueDate || new Date().toISOString().split('T')[0],
      dueTime: taskData.dueTime || '17:00',
      createdAt: new Date().toISOString(),
      isUrgentDispatch: true,
      dispatchedBy:
        taskData.dispatchedBy ||
        `${currentUser.name} (${currentUser.roleTitle})`,
      subtasks: [],
      reminders: taskData.reminders || [],
      estimatedHours: taskData.estimatedHours || 2,
      completedMemberIds: [],
      receivedMemberIds: [],
      memberProgress: {},
    };

    setTasks((prev) => [newUrgentTask, ...prev]);
    await storageService.createTaskOnServer(newUrgentTask);

    const notifLog: NotificationLog = {
      id: `log-urg-${Date.now()}`,
      taskId: newUrgentTask.id,
      taskTitle: newUrgentTask.title,
      priority: 'HIGH',
      message: `⚡ [PHÁT LỆNH KHẨN CẤP] ${newUrgentTask.dispatchedBy} đã giao việc hỏa tốc: "${newUrgentTask.title}". Hạn chót: ${newUrgentTask.dueTime || ''} hôm nay.`,
      timestamp: new Date().toISOString(),
      isRead: false,
      channel: 'WEB_PUSH',
    };

    setNotifications((prev) => [notifLog, ...prev]);
    setActiveToast(notifLog);

    triggerBrowserNotification(`⚡ LỆNH KHẨN CẤP: ${newUrgentTask.title}`, {
      body: `Giao bởi: ${newUrgentTask.dispatchedBy}. Hạn chót: ${newUrgentTask.dueTime || ''}. Xử lý ngay!`,
    });
  };

  // Restrict task deletion: Server-side enforced
  const handleDeleteTask = async (taskId: string) => {
    if (currentUser.role !== 'ADMIN') {
      alert('Chỉ Ban Quản trị mới có thẩm quyền xóa nhiệm vụ công vụ!');
      return;
    }
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    await storageService.deleteTaskOnServer(taskId);
    setIsTaskModalOpen(false);
    setEditingTask(null);

    const audit: SecurityAuditLog = {
      id: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userId: currentUser.id,
      userName: currentUser.name,
      action: 'TASK_DELETED',
      details: `Ban Quản trị đã xóa nhiệm vụ mã: ${taskId}`,
    };
    setAuditLogs((prev) => [audit, ...prev]);
  };

  // Admin Reminder Sender
  const handleSendAdminReminder = async (
    reminderData: Omit<
      AdminReminderMessage,
      'id' | 'createdAt' | 'isAcknowledgedBy' | 'senderId' | 'senderName' | 'senderRoleTitle'
    >
  ) => {
    const newReminder: AdminReminderMessage = {
      id: `rem-admin-${Date.now()}`,
      senderId: currentUser.id,
      senderName: currentUser.name,
      senderRoleTitle: currentUser.roleTitle,
      createdAt: new Date().toISOString(),
      isAcknowledgedBy: [],
      ...reminderData,
    };

    setAdminReminders((prev) => [newReminder, ...prev]);

    // Send to backend API so it broadcasts via SSE to all connected browsers instantly
    const targetUserId = reminderData.targetType === 'SPECIFIC' && reminderData.targetUserIds?.length
      ? reminderData.targetUserIds[0]
      : 'ALL';
    const targetUserName = targetUserId === 'ALL'
      ? 'Tất cả cán bộ'
      : (users.find(u => u.id === targetUserId)?.name || 'Cán bộ');

    await storageService.sendAdminReminder({
      task_id: reminderData.relatedTaskId,
      task_title: reminderData.title,
      recipient_id: targetUserId,
      recipient_name: targetUserName,
      content: reminderData.content || reminderData.title,
    });

    // Create immediate notifications for target users
    const targetNames =
      newReminder.targetType === 'ALL'
        ? 'Tất cả cán bộ'
        : users
            .filter((u) => newReminder.targetUserIds.includes(u.id))
            .map((u) => u.name)
            .join(', ');

    const notifLog: NotificationLog = {
      id: `notif-rem-${Date.now()}`,
      taskId: newReminder.relatedTaskId || 'directive',
      taskTitle: newReminder.title,
      priority:
        newReminder.priority === 'URGENT'
          ? 'HIGH'
          : newReminder.priority === 'HIGH'
          ? 'HIGH'
          : 'MEDIUM',
      message: `📢 [CHỈ ĐẠO BAN QUẢN TRỊ] ${currentUser.name}: "${newReminder.title}" - Gửi đến: ${targetNames}`,
      timestamp: new Date().toISOString(),
      isRead: false,
      channel: 'WEB_PUSH',
    };

    setNotifications((prev) => [notifLog, ...prev]);
    setActiveToast(notifLog);
    soundManager.playNotification();

    const audit: SecurityAuditLog = {
      id: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userId: currentUser.id,
      userName: currentUser.name,
      action: 'ADMIN_REMINDER_SENT',
      details: `Phát chỉ đạo nhắc nhở: "${newReminder.title}" tới ${targetNames}`,
    };
    setAuditLogs((prev) => [audit, ...prev]);
  };

  // Member Acknowledge Reminder
  const handleAcknowledgeReminder = (reminderId: string) => {
    setAdminReminders((prev) =>
      prev.map((r) => {
        if (r.id !== reminderId) return r;
        const currentAck = r.isAcknowledgedBy || [];
        if (!currentAck.includes(currentUser.id)) {
          return { ...r, isAcknowledgedBy: [...currentAck, currentUser.id] };
        }
        return r;
      })
    );
    soundManager.playSuccessChime();

    const audit: SecurityAuditLog = {
      id: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userId: currentUser.id,
      userName: currentUser.name,
      action: 'DIRECTIVE_ACKNOWLEDGED',
      details: `Cán bộ ${currentUser.name} đã tiếp nhận chỉ đạo nhắc nhở mã: ${reminderId}`,
    };
    setAuditLogs((prev) => [audit, ...prev]);
  };

  // Storage Config Update
  const handleUpdateStorageConfig = (config: SystemStorageConfig) => {
    setStorageConfig(config);
    const audit: SecurityAuditLog = {
      id: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userId: currentUser.id,
      userName: currentUser.name,
      action: 'STORAGE_CONFIG_UPDATED',
      details: `Cập nhật cấu hình đường dẫn lưu trữ hệ thống: ${config.storagePath}`,
    };
    setAuditLogs((prev) => [audit, ...prev]);
  };

  // Manual Storage Sync
  const handleManualStorageSync = () => {
    storageService.saveTasks(tasks);
    storageService.saveUsers(users);
    storageService.saveNotifications(notifications);
    storageService.saveAdminReminders(adminReminders);
    storageService.saveAuditLogs(auditLogs);
    storageService.saveStorageConfig({
      ...storageConfig,
      lastSyncedAt: new Date().toISOString(),
    });
    soundManager.playSuccessChime();
  };

  // Restore Database from JSON file
  const handleRestoreData = async (jsonContent: string) => {
    const result = await storageService.importFullBackup(jsonContent);
    if (result.success) {
      setTasks(storageService.getTasks());
      setUsers(storageService.getUsers());
      setNotifications(storageService.getNotifications());
      setAdminReminders(storageService.getAdminReminders());
      setAuditLogs(storageService.getAuditLogs());
      setStorageConfig(storageService.getStorageConfig());
      soundManager.playSuccessChime();
    }
    return result;
  };

  // Password Update
  const handleUpdateUserPassword = (userId: string, newPass: string) => {
    const targetUser = users.find((u) => u.id === userId);
    if (targetUser) {
      const updated = { ...targetUser, password: newPass };
      handleUpdateUser(updated);
    }
  };

  // Admin Nudge action
  const handleSendNudge = (
    taskId: string,
    targetUserId: string,
    targetUserName: string,
    nudgeNote?: string
  ) => {
    const targetTask = tasks.find((t) => t.id === taskId);
    const taskTitle = targetTask?.title || 'Nhiệm vụ';

    const notifLog: NotificationLog = {
      id: `nudge-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      taskId,
      taskTitle,
      priority: 'HIGH',
      targetUserId,
      senderName: currentUser.name,
      isDirectNudge: true,
      nudgeNote,
      message: `⚡ [ĐÔN ĐỐC CÔNG VỤ TỪ LÃNH ĐẠO] ${currentUser.name} (${currentUser.roleTitle}): "${
        nudgeNote || 'Đề nghị đồng chí khẩn trương xử lý hoàn thành nhiệm vụ được giao.'
      }" - Công việc: ${taskTitle}`,
      timestamp: new Date().toISOString(),
      isRead: false,
      channel: 'WEB_PUSH',
    };

    setNotifications((prev) => [notifLog, ...prev]);
    if (currentUser.id === targetUserId || currentUser.role === 'ADMIN') {
      setActiveToast(notifLog);
    }
    soundManager.playAlarm();

    triggerBrowserNotification(`⚡ Đôn đốc công vụ: ${taskTitle}`, {
      body: `Lãnh đạo ${currentUser.name} đôn đốc: ${
        nudgeNote || 'Khẩn trương hoàn thành công việc!'
      }`,
    });
  };

  // Multi-assignee toggle complete
  const handleToggleTaskComplete = (taskId: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t;

        const assignees = t.assignees || [];
        const currentCompletedIds =
          t.completedMemberIds ||
          (t.status === 'DONE' && t.completedBy ? [t.completedBy.id] : []);

        if (currentUser.role === 'ADMIN') {
          const nextStatus: TaskStatus = t.status === 'DONE' ? 'TODO' : 'DONE';
          if (nextStatus === 'DONE') {
            soundManager.playSuccessChime();
            confetti({ particleCount: 50, spread: 60, origin: { y: 0.8 } });
          }
          return {
            ...t,
            status: nextStatus,
            completedAt: nextStatus === 'DONE' ? new Date().toISOString() : undefined,
            completedMemberIds:
              nextStatus === 'DONE' ? assignees.map((a) => a.id) : [],
          };
        } else {
          const isDone = currentCompletedIds.includes(currentUser.id);
          const nextCompletedIds = isDone
            ? currentCompletedIds.filter((id) => id !== currentUser.id)
            : [...currentCompletedIds, currentUser.id];

          if (!isDone) {
            soundManager.playSuccessChime();
            confetti({ particleCount: 50, spread: 60, origin: { y: 0.8 } });
          }

          const allDone =
            assignees.length > 0 &&
            assignees.every((a) => nextCompletedIds.includes(a.id));

          return {
            ...t,
            completedMemberIds: nextCompletedIds,
            status: allDone ? ('DONE' as TaskStatus) : ('IN_PROGRESS' as TaskStatus),
            completedAt: allDone ? new Date().toISOString() : undefined,
            memberProgress: {
              ...(t.memberProgress || {}),
              [currentUser.id]: {
                memberId: currentUser.id,
                memberName: currentUser.name,
                status: isDone ? 'TODO' : 'DONE',
                completedAt: isDone ? undefined : new Date().toISOString(),
              },
            },
          };
        }
      })
    );
  };

  const handleUpdateTaskStatus = (taskId: string, newStatus: TaskStatus) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: newStatus } : t))
    );
  };

  const handleUpdateTaskDate = (taskId: string, newDueDateISO: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, dueDate: newDueDateISO } : t))
    );
  };

  const handleBulkUpdateStatus = (taskIds: string[], status: TaskStatus) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (!taskIds.includes(t.id)) return t;
        const assignees = t.assignees || [];
        return {
          ...t,
          status,
          completedMemberIds:
            status === 'DONE' ? assignees.map((a) => a.id) : [],
          completedAt: status === 'DONE' ? new Date().toISOString() : undefined,
        };
      })
    );
  };

  const handleBulkDelete = (taskIds: string[]) => {
    if (currentUser.role !== 'ADMIN') {
      alert('Chỉ Ban Quản trị mới có thẩm quyền xóa các nhiệm vụ đã chọn!');
      return;
    }
    setTasks((prev) => prev.filter((t) => !taskIds.includes(t.id)));
  };

  const handleSnoozeTask = (taskId: string, minutes: number) => {
    const remindAt = new Date(Date.now() + minutes * 60 * 1000).toISOString();
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === taskId) {
          const newReminder = {
            id: `rem-snooze-${Date.now()}`,
            taskId,
            remindAt,
            isSent: false,
            channel: 'WEB_PUSH' as const,
            offsetMinutes: minutes,
            label: `Báo lại sau ${minutes}p`,
          };
          return {
            ...t,
            reminders: [...(t.reminders || []), newReminder],
          };
        }
        return t;
      })
    );
    setActiveToast(null);
  };

  const handleCompleteToastTask = (taskId: string) => {
    handleToggleTaskComplete(taskId);
    setActiveToast(null);
  };

  const handleFilterByMember = (memberId: string) => {
    setFilter((prev) => ({ ...prev, assigneeId: memberId }));
    setCurrentView('list');
  };

  const handleOpenUrgentDispatchForMember = (memberId: string) => {
    setIsUrgentDispatchModalOpen(true);
  };

  if (!isAuthenticated) {
    return <LoginScreen users={users} onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans antialiased">
      {/* Top Navigation */}
      <Navbar
        currentView={currentView}
        onViewChange={(view) => {
          if (view === 'reminders') {
            setIsReminderCenterOpen(true);
          } else {
            setCurrentView(view);
          }
        }}
        onOpenNewTaskModal={() => {
          setEditingTask(null);
          setModalInitialDate(undefined);
          setModalDefaultAssigneeId(undefined);
          setIsTaskModalOpen(true);
        }}
        onOpenUrgentDispatchModal={() => setIsUrgentDispatchModalOpen(true)}
        onOpenAccountManagementModal={() => setIsAccountManagementModalOpen(true)}
        onOpenAdminReminderModal={() => setIsAdminReminderModalOpen(true)}
        onOpenSystemStorageModal={() => setIsSystemStorageModalOpen(true)}
        onOpenSecurityUpgradeModal={() => setIsSecurityUpgradeModalOpen(true)}
        onOpenReminderCenter={() => setIsReminderCenterOpen(true)}
        searchQuery={filter.search}
        onSearchChange={(q) => setFilter({ ...filter, search: q })}
        notifications={currentUserNotifications}
        onMarkNotificationRead={(id) =>
          setNotifications((prev) =>
            prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
          )
        }
        onClearAllNotifications={() => setNotifications([])}
        overdueCount={overdueCount}
        currentUser={currentUser}
        allUsers={users}
        onSwitchUser={handleSwitchUser}
        onLogout={handleLogout}
      />

      {/* Main Workspace */}
      <div className="flex-1 flex w-full max-w-[1680px] mx-auto p-3 sm:p-5 gap-4 overflow-hidden">
        <main className="flex-1 flex flex-col min-w-0 overflow-y-auto transition-all duration-300">
          {currentView === 'dashboard' && (
            <DashboardView
              tasks={tasks}
              currentUser={currentUser}
              allUsers={users}
              onViewChange={setCurrentView}
              onSelectTask={(task) => {
                setEditingTask(task);
                setIsTaskModalOpen(true);
              }}
              onOpenNewTaskModal={() => {
                setEditingTask(null);
                setModalInitialDate(undefined);
                setModalDefaultAssigneeId(undefined);
                setIsTaskModalOpen(true);
              }}
              onOpenUrgentDispatchModal={() => {
                if (currentUser.role === 'ADMIN') {
                  setIsUrgentDispatchModalOpen(true);
                }
              }}
              onFilterByMember={handleFilterByMember}
              onToggleTaskComplete={handleToggleTaskComplete}
              onSendNudge={handleSendNudge}
            />
          )}

          {currentView === 'members' && (
            <MemberProgressView
              tasks={tasks}
              currentUser={currentUser}
              users={users}
              onSelectTask={(task) => {
                setEditingTask(task);
                setIsTaskModalOpen(true);
              }}
              onOpenUrgentDispatchForMember={handleOpenUrgentDispatchForMember}
              onFilterByMember={handleFilterByMember}
              onOpenNewTaskForMember={(memberId) => {
                setEditingTask(null);
                setModalInitialDate(undefined);
                setModalDefaultAssigneeId(memberId);
                setIsTaskModalOpen(true);
              }}
            />
          )}

          {currentView === 'completed-summary' && (
            <CompletedSummaryView
              tasks={tasks}
              currentUser={currentUser}
              allUsers={users}
              onOpenTask={(task) => {
                setEditingTask(task);
                setIsTaskModalOpen(true);
              }}
            />
          )}

          {currentView === 'calendar' && (
            <CalendarView
              tasks={filteredTasks}
              onSelectTask={(task) => {
                setEditingTask(task);
                setIsTaskModalOpen(true);
              }}
              onAddTaskOnDate={(dateISO) => {
                setEditingTask(null);
                setModalInitialDate(dateISO);
                setModalDefaultAssigneeId(undefined);
                setIsTaskModalOpen(true);
              }}
              onUpdateTaskDate={handleUpdateTaskDate}
              onToggleTaskComplete={handleToggleTaskComplete}
            />
          )}

          {currentView === 'kanban' && (
            <KanbanView
              tasks={filteredTasks}
              onSelectTask={(task) => {
                setEditingTask(task);
                setIsTaskModalOpen(true);
              }}
              onUpdateTaskStatus={handleUpdateTaskStatus}
              onOpenNewTaskModal={() => {
                setEditingTask(null);
                setModalInitialDate(undefined);
                setModalDefaultAssigneeId(undefined);
                setIsTaskModalOpen(true);
              }}
            />
          )}

          {currentView === 'list' && (
            <TaskListView
              tasks={tasks}
              currentUser={currentUser}
              onSelectTask={(task) => {
                setEditingTask(task);
                setIsTaskModalOpen(true);
              }}
              onToggleTaskComplete={handleToggleTaskComplete}
              onDeleteTask={handleDeleteTask}
              onBulkUpdateStatus={handleBulkUpdateStatus}
              onBulkDelete={handleBulkDelete}
              onOpenNewTaskModal={() => {
                setEditingTask(null);
                setModalInitialDate(undefined);
                setModalDefaultAssigneeId(undefined);
                setIsTaskModalOpen(true);
              }}
            />
          )}
        </main>
      </div>

      {/* Task Creation & Edit Modal */}
      <TaskModal
        isOpen={isTaskModalOpen}
        onClose={() => setIsTaskModalOpen(false)}
        onSave={handleSaveTask}
        onDelete={handleDeleteTask}
        onSendNudge={handleSendNudge}
        initialTask={editingTask}
        initialDate={modalInitialDate}
        defaultAssigneeId={modalDefaultAssigneeId}
        currentUser={currentUser}
        allUsers={users}
      />

      {/* Urgent Dispatch Modal for Admins */}
      <UrgentDispatchModal
        isOpen={isUrgentDispatchModalOpen}
        onClose={() => setIsUrgentDispatchModalOpen(false)}
        currentUser={currentUser}
        allUsers={users}
        onDispatchUrgentTask={handleDispatchUrgentTask}
      />

      {/* Account Management Modal with Delete Option */}
      <AccountManagementModal
        isOpen={isAccountManagementModalOpen}
        onClose={() => setIsAccountManagementModalOpen(false)}
        users={users}
        currentUser={currentUser}
        onSwitchUser={handleSwitchUser}
        onAddUser={handleAddUser}
        onUpdateUser={handleUpdateUser}
        onDeleteUser={handleDeleteUser}
        dutyOptions={dutyOptions}
        onAddDutyOption={handleAddDutyOption}
        onDeleteDutyOption={handleDeleteDutyOption}
      />

      {/* Admin Directive & Reminder Modal (Admin only) */}
      <AdminReminderModal
        isOpen={isAdminReminderModalOpen}
        onClose={() => setIsAdminReminderModalOpen(false)}
        allUsers={users}
        tasks={tasks}
        reminders={adminReminders}
        currentUser={currentUser}
        onSendReminder={handleSendAdminReminder}
      />

      {/* Member Direct Reminder Popup Alert (Upon directive reception) */}
      <MemberReminderPopupModal
        reminders={adminReminders}
        currentUser={currentUser}
        onAcknowledge={handleAcknowledgeReminder}
        onOpenTaskDetail={(taskId) => {
          const task = tasks.find((t) => t.id === taskId);
          if (task) {
            setEditingTask(task);
            setIsTaskModalOpen(true);
          }
        }}
      />

      {/* System Storage Path & Persistence Management Modal */}
      <SystemStorageModal
        isOpen={isSystemStorageModalOpen}
        onClose={() => setIsSystemStorageModalOpen(false)}
        storageConfig={storageConfig}
        onUpdateStorageConfig={handleUpdateStorageConfig}
        onSyncNow={handleManualStorageSync}
        onRestoreData={handleRestoreData}
        currentUser={currentUser}
      />

      {/* Account Security Upgrade Modal */}
      <SecurityUpgradeModal
        isOpen={isSecurityUpgradeModalOpen}
        onClose={() => setIsSecurityUpgradeModalOpen(false)}
        currentUser={currentUser}
        allUsers={users}
        auditLogs={auditLogs}
        onUpdateUserPassword={handleUpdateUserPassword}
      />

      {/* Login & Session Start Pending Tasks Reminder Modal */}
      <LoginPendingTaskReminderModal
        isOpen={isLoginReminderOpen}
        onClose={() => setIsLoginReminderOpen(false)}
        currentUser={currentUser}
        tasks={tasks}
        onSelectTask={(task) => {
          setIsLoginReminderOpen(false);
          setEditingTask(task);
          setIsTaskModalOpen(true);
        }}
        onViewAllPending={() => {
          setIsLoginReminderOpen(false);
          setCurrentView('list');
        }}
      />

      {/* Reminder Queue & Architecture Modal */}
      <ReminderCenterModal
        isOpen={isReminderCenterOpen}
        onClose={() => setIsReminderCenterOpen(false)}
        tasks={tasks}
        notifications={currentUserNotifications}
        currentUser={currentUser}
        onTriggerTestReminder={(title) => {
          const testNotif: NotificationLog = {
            id: `test-${Date.now()}`,
            taskId: 'test-task',
            taskTitle: title,
            priority: 'HIGH',
            message:
              'Thông báo kiểm thử hệ thống gửi thành công qua Web Push & Web Audio Chime.',
            timestamp: new Date().toISOString(),
            isRead: false,
            channel: 'WEB_PUSH',
          };
          setNotifications((prev) => [testNotif, ...prev]);
          setActiveToast(testNotif);
        }}
        onClearLogs={() => setNotifications([])}
      />

      {/* Floating Active Reminder Toast */}
      <NotificationToast
        activeToast={activeToast}
        onDismiss={() => setActiveToast(null)}
        onCompleteTask={handleCompleteToastTask}
        onSnoozeTask={handleSnoozeTask}
      />
    </div>
  );
}
