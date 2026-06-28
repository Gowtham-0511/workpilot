"use client";

import React, { useTransition } from "react";
import { markNotificationRead, markAllNotificationsRead } from "@/actions/employee";
import {
  Bell,
  Clock,
  CalendarDays,
  Receipt,
  CheckCircle2,
  Check,
  CheckCheck,
} from "lucide-react";

interface NotificationData {
  id: string;
  title: string;
  message: string;
  type: string;
  status: string;
  createdAt: string;
  readAt: string | null;
}

interface EmployeeNotificationsClientProps {
  notifications: NotificationData[];
  employeeId: string;
}

export default function EmployeeNotificationsClient({
  notifications,
  employeeId,
}: EmployeeNotificationsClientProps) {
  const [isPending, startTransition] = useTransition();

  const handleMarkRead = (id: string) => {
    startTransition(async () => {
      await markNotificationRead(id);
    });
  };

  const handleMarkAllRead = () => {
    startTransition(async () => {
      await markAllNotificationsRead(employeeId);
    });
  };

  const getIcon = (type: string) => {
    switch (type) {
      case "EMAIL": return <Clock className="h-4 w-4 text-blue-400" />;
      case "IN_APP": return <Bell className="h-4 w-4 text-emerald-400" />;
      case "TEAMS": return <CheckCircle2 className="h-4 w-4 text-violet-400" />;
      default: return <Bell className="h-4 w-4 text-slate-400" />;
    }
  };

  const getRelativeTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  const unreadCount = notifications.filter((n) => n.status !== "READ").length;

  if (notifications.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-900 bg-slate-900/20 p-12 text-center backdrop-blur-md">
        <Bell className="h-12 w-12 text-slate-700 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-slate-400">No Notifications</h3>
        <p className="text-sm text-slate-600 mt-2">You&apos;re all caught up!</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Actions Bar */}
      {unreadCount > 0 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-slate-500">
            <span className="text-emerald-400 font-semibold">{unreadCount}</span> unread notification{unreadCount > 1 ? "s" : ""}
          </p>
          <button
            onClick={handleMarkAllRead}
            disabled={isPending}
            className="flex items-center gap-1.5 text-xs font-medium text-emerald-400 hover:text-emerald-300 disabled:opacity-50 transition-colors"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Mark all as read
          </button>
        </div>
      )}

      {/* Notification List */}
      <div className="space-y-2">
        {notifications.map((notification) => {
          const isRead = notification.status === "READ";

          return (
            <div
              key={notification.id}
              className={`rounded-xl border p-4 backdrop-blur-md transition-all duration-200 ${
                isRead
                  ? "border-slate-900/60 bg-slate-900/10"
                  : "border-slate-800 bg-slate-900/30 hover:border-slate-700"
              }`}
            >
              <div className="flex items-start gap-3">
                <div className={`mt-0.5 shrink-0 ${isRead ? "opacity-40" : ""}`}>
                  {getIcon(notification.type)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h4 className={`text-sm font-medium truncate ${isRead ? "text-slate-500" : "text-white"}`}>
                      {notification.title}
                    </h4>
                    {!isRead && (
                      <span className="h-2 w-2 rounded-full bg-emerald-400 shrink-0" />
                    )}
                  </div>
                  <p className={`text-xs mt-1 ${isRead ? "text-slate-600" : "text-slate-400"}`}>
                    {notification.message}
                  </p>
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-[10px] text-slate-600">{getRelativeTime(notification.createdAt)}</span>
                    {!isRead && (
                      <button
                        onClick={() => handleMarkRead(notification.id)}
                        disabled={isPending}
                        className="flex items-center gap-1 text-[10px] font-medium text-emerald-400 hover:text-emerald-300 disabled:opacity-50 transition-colors"
                      >
                        <Check className="h-3 w-3" />
                        Mark read
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
