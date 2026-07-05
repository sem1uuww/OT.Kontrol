import React, { useState } from "react";
import { OSHAlert } from "../types";
import { ShieldAlert, AlertTriangle, AlertCircle, CheckCircle, ChevronDown, ChevronUp } from "lucide-react";

interface AlertPanelProps {
  alerts: OSHAlert[];
  onSelectEmployee: (id: string) => void;
}

interface GroupedEmployeeAlert {
  employeeId: string;
  employeeName: string;
  status: "critical" | "warning" | "info";
  alerts: OSHAlert[];
  dueDate: string;
}

const CURRENT_DATE_STR = "2026-07-02";
const CURRENT_DATE = new Date(CURRENT_DATE_STR);

function getDaysUntil(dateStr?: string): number {
  if (!dateStr) return 999;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return 999;
  const diffTime = d.getTime() - CURRENT_DATE.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays;
}

export default function AlertPanel({ alerts, onSelectEmployee }: AlertPanelProps) {
  const [showAll, setShowAll] = useState(false);

  // Группировка алертов по сотруднику
  const groupsRecord: Record<string, OSHAlert[]> = {};
  alerts.forEach((alert) => {
    if (!groupsRecord[alert.employeeId]) {
      groupsRecord[alert.employeeId] = [];
    }
    groupsRecord[alert.employeeId].push(alert);
  });

  const groupedAlerts: GroupedEmployeeAlert[] = Object.entries(groupsRecord).map(([empId, empAlerts]) => {
    let worstStatus: "critical" | "warning" | "info" = "info";
    if (empAlerts.some((a) => a.status === "critical")) {
      worstStatus = "critical";
    } else if (empAlerts.some((a) => a.status === "warning")) {
      worstStatus = "warning";
    }

    let earliestDueDate = "";
    const dueDates = empAlerts.map((a) => a.dueDate).filter(Boolean) as string[];
    if (dueDates.length > 0) {
      dueDates.sort();
      earliestDueDate = dueDates[0];
    }

    return {
      employeeId: empId,
      employeeName: empAlerts[0].employeeName,
      status: worstStatus,
      alerts: empAlerts,
      dueDate: earliestDueDate,
    };
  });

  // Сортировка групп сотрудников
  groupedAlerts.sort((a, b) => {
    const score = { critical: 3, warning: 2, info: 1 };
    if (score[b.status] !== score[a.status]) {
      return score[b.status] - score[a.status];
    }
    if (a.dueDate && b.dueDate) {
      return a.dueDate.localeCompare(b.dueDate);
    }
    return 0;
  });

  // Показываем максимум 5 сотрудников, если не "показать все"
  const displayedGroups = showAll ? groupedAlerts : groupedAlerts.slice(0, 5);

  const displayedCategorized = {
    overdue: [] as GroupedEmployeeAlert[],
    thisWeek: [] as GroupedEmployeeAlert[],
  };

  displayedGroups.forEach((group) => {
    const hasCriticalOrOverdue = group.alerts.some((a) => {
      const days = getDaysUntil(a.dueDate);
      return (
        a.status === "critical" ||
        days < 0 ||
        a.type === "sout_missing" ||
        a.type === "risk_missing"
      );
    });

    if (hasCriticalOrOverdue) {
      displayedCategorized.overdue.push(group);
    } else {
      displayedCategorized.thisWeek.push(group);
    }
  });

  return (
    <div id="alert_panel_root" className="bg-white dark:bg-slate-900/50 p-6 rounded-2xl border border-slate-100 dark:border-slate-800 flex flex-col h-full space-y-4 shadow-sm">
      
      {/* Сводка алертов */}
      <div className="pb-3 border-b border-slate-100 dark:border-slate-800 space-y-1">
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
          <ShieldAlert className="w-5 h-5 text-amber-500" />
          Сегодня требуют внимания: {alerts.length} задач ({groupedAlerts.length} чел.)
        </h3>
        <p className="text-[11px] text-slate-500">Система оперативных уведомлений по Положению 2464</p>
      </div>

      {/* Список напоминаний с группировкой */}
      <div className="flex-1 space-y-4 overflow-y-auto max-h-[500px] lg:max-h-full pr-1 custom-scrollbar">
        {alerts.length === 0 ? (
          <div className="text-center py-10 space-y-2 text-slate-400">
            <CheckCircle className="w-8 h-8 text-emerald-500 mx-auto" />
            <p className="text-xs font-semibold">Все требования 2464 соблюдены!</p>
            <p className="text-[10px]">Нет просроченных инструктажей и СОУТ.</p>
          </div>
        ) : (
          <>
            {/* Группа 1: Просрочено */}
            {displayedCategorized.overdue.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-[10px] font-bold text-red-500 uppercase tracking-wider flex items-center gap-1.5 bg-red-500/5 dark:bg-red-500/10 px-2.5 py-1 rounded-md">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                  Просрочено ({groupedAlerts.filter(g => g.alerts.some(a => {
                    const days = getDaysUntil(a.dueDate);
                    return a.status === "critical" || days < 0 || a.type === "sout_missing" || a.type === "risk_missing";
                  })).length} чел.)
                </h4>
                <div className="space-y-2">
                  {displayedCategorized.overdue.map((group) => renderGroupItem(group, onSelectEmployee))}
                </div>
              </div>
            )}

            {/* Группа 2: На этой неделе */}
            {displayedCategorized.thisWeek.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-[10px] font-bold text-amber-500 uppercase tracking-wider flex items-center gap-1.5 bg-amber-500/5 dark:bg-amber-500/10 px-2.5 py-1 rounded-md">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                  На этой неделе ({groupedAlerts.filter(g => !g.alerts.some(a => {
                    const days = getDaysUntil(a.dueDate);
                    return a.status === "critical" || days < 0 || a.type === "sout_missing" || a.type === "risk_missing";
                  })).length} чел.)
                </h4>
                <div className="space-y-2">
                  {displayedCategorized.thisWeek.map((group) => renderGroupItem(group, onSelectEmployee))}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Кнопка Показать все */}
      {groupedAlerts.length > 5 && (
        <button
          onClick={() => setShowAll(!showAll)}
          className="w-full py-2.5 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700/80 border border-slate-100 dark:border-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all"
        >
          {showAll ? (
            <>
              Свернуть список <ChevronUp className="w-3.5 h-3.5" />
            </>
          ) : (
            <>
              Показать все {groupedAlerts.length} задач → <ChevronDown className="w-3.5 h-3.5" />
            </>
          )}
        </button>
      )}

      <div className="text-[10px] text-slate-400 bg-slate-50 dark:bg-slate-900/30 p-3 rounded-lg border border-slate-100 dark:border-slate-850">
        📌 Кликните на любого сотрудника для открытия личного профиля и внесения результатов.
      </div>
    </div>
  );
}

function renderGroupItem(group: GroupedEmployeeAlert, onSelectEmployee: (id: string) => void) {
  const isCritical = group.status === "critical";
  const isWarning = group.status === "warning";

  return (
    <div
      key={group.employeeId}
      onClick={() => onSelectEmployee(group.employeeId)}
      className={`p-3.5 rounded-xl border text-xs cursor-pointer transition-all duration-250 hover:scale-[1.01] hover:shadow-md flex flex-col gap-2 ${
        isCritical 
          ? "bg-red-500/5 border-red-500/20 dark:border-red-500/10 text-slate-800 dark:text-slate-200" 
          : isWarning 
            ? "bg-amber-500/5 border-amber-500/20 dark:border-amber-500/10 text-slate-800 dark:text-slate-200" 
            : "bg-slate-50 border-slate-100 dark:bg-slate-900/40 dark:border-slate-800 text-slate-700 dark:text-slate-300"
      }`}
    >
      <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800/60 pb-1.5">
        <span className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
          {isCritical ? (
            <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0" />
          )}
          {group.employeeName}
        </span>
        {group.dueDate && (
          <span className="text-[9px] bg-slate-200/50 dark:bg-slate-800 px-1.5 py-0.5 rounded font-mono text-slate-500">
            срок до {group.dueDate}
          </span>
        )}
      </div>

      <div className="space-y-2 pl-5">
        {group.alerts.map((alert) => (
          <div key={alert.id} className="space-y-0.5">
            <div className="flex items-center gap-1.5">
              <span className={`w-1 h-1 rounded-full ${alert.status === "critical" ? "bg-red-500" : "bg-amber-500"}`} />
              <p className="font-semibold text-[11px] leading-snug">{alert.title}</p>
            </div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-normal pl-2.5">
              {alert.description}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
