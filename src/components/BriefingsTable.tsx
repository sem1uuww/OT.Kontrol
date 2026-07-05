import React, { useState } from "react";
import { Employee, OSHGroup, SOUTCard, RiskMap, Employee2464Status } from "../types";
import { calculateEmployeeOSHStatus, isPositionInDirectory } from "../utils/oshEngine";
import { 
  Search, UserCheck, AlertCircle, Award, ShieldAlert, Heart, Filter, UserPlus, Info, 
  Clipboard, Download, FileSpreadsheet, FileText, ChevronDown, ChevronUp, ChevronRight, 
  Eye, EyeOff, Columns, Minimize2, Maximize2, Layers 
} from "lucide-react";
import * as XLSX from "xlsx";

interface BriefingsTableProps {
  employees: Employee[];
  soutCards: Record<string, SOUTCard>;
  riskMaps: Record<string, RiskMap>;
  availableFields: string[];
  onSelectEmployee: (id: string) => void;
  onAddEmployee: (employee: Employee) => void;
  onToggleImport?: () => void;
}

export default function BriefingsTable({
  employees,
  soutCards,
  riskMaps,
  availableFields,
  onSelectEmployee,
  onAddEmployee,
  onToggleImport
}: BriefingsTableProps) {
  // Поиск и Фильтрация
  const [search, setSearch] = useState("");
  const [selectedDept, setSelectedDepartment] = useState("");
  const [selectedGroup, setSelectedGroup] = useState("");
  const [selectedStatusFilter, setSelectedStatusFilter] = useState(""); // "overdue", "ok", "exempt", "sout_missing"
  const [activeSubTab, setActiveSubTab] = useState<"active" | "dismissed">("active");

  // Добавление сотрудника вручную
  const [showAddForm, setShowAddForm] = useState(false);
  const [newFullName, setNewFullName] = useState("");
  const [newDept, setNewDept] = useState("Цех сборки");
  const [newPosition, setNewPosition] = useState("");
  const [newBirth, setNewBirth] = useState("");
  const [newHire, setNewHire] = useState(() => new Date().toISOString().split("T")[0]);
  const [newGender, setNewGender] = useState<"М" | "Ж">("М");
  const [newGroup, setNewGroup] = useState<OSHGroup>(OSHGroup.WORKER);

  // Сворачивание и кастомизация отображения (поддержка "свернуть для удобства")
  const [isFiltersCollapsed, setIsFiltersCollapsed] = useState(() => {
    const saved = localStorage.getItem("osh_filters_collapsed");
    return saved === "true";
  });
  const [groupByDept, setGroupByDept] = useState(() => {
    const saved = localStorage.getItem("osh_group_by_dept");
    return saved === "true";
  });
  const [collapsedDepts, setCollapsedDepts] = useState<Record<string, boolean>>(() => {
    const saved = localStorage.getItem("osh_collapsed_depts");
    return saved ? JSON.parse(saved) : {};
  });
  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>(() => {
    const saved = localStorage.getItem("osh_visible_columns");
    return saved ? JSON.parse(saved) : { soutRisk: true, briefings: true, trainings: true };
  });

  const toggleFilterCollapse = () => {
    setIsFiltersCollapsed(prev => {
      localStorage.setItem("osh_filters_collapsed", String(!prev));
      return !prev;
    });
  };

  const toggleGroupByDept = () => {
    setGroupByDept(prev => {
      localStorage.setItem("osh_group_by_dept", String(!prev));
      return !prev;
    });
  };

  const toggleDeptCollapsed = (dept: string) => {
    setCollapsedDepts(prev => {
      const updated = { ...prev, [dept]: !prev[dept] };
      localStorage.setItem("osh_collapsed_depts", JSON.stringify(updated));
      return updated;
    });
  };

  const toggleColumnVisible = (col: string) => {
    setVisibleColumns(prev => {
      const updated = { ...prev, [col]: !prev[col] };
      localStorage.setItem("osh_visible_columns", JSON.stringify(updated));
      return updated;
    });
  };

  const collapseAllDepts = (allDepts: string[], value: boolean) => {
    const updated: Record<string, boolean> = {};
    allDepts.forEach(d => {
      updated[d] = value;
    });
    setCollapsedDepts(updated);
    localStorage.setItem("osh_collapsed_depts", JSON.stringify(updated));
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFullName || !newPosition) return;

    const newEmp: Employee = {
      id: `emp_manual_${Date.now()}`,
      fullName: newFullName,
      department: newDept,
      position: newPosition,
      birthDate: newBirth || undefined,
      hireDate: newHire || undefined,
      gender: newGender,
      group: newGroup,
      status: "active"
    };

    onAddEmployee(newEmp);
    // Сброс
    setNewFullName("");
    setNewPosition("");
    setShowAddForm(false);
  };

  // Все уникальные подразделения
  const departments = Array.from(new Set(employees.map(e => e.department)));

  // Фильтрация данных
  const filteredEmployees = employees.filter(emp => {
    // 0. Фильтр активный/уволенный
    if ((emp.status || "active") !== activeSubTab) return false;

    const status: Employee2464Status = calculateEmployeeOSHStatus(emp, soutCards, riskMaps);
    
    // 1. Поиск по тексту
    const matchSearch = emp.fullName.toLowerCase().includes(search.toLowerCase()) || 
                          emp.position.toLowerCase().includes(search.toLowerCase()) ||
                          emp.department.toLowerCase().includes(search.toLowerCase());

    // 2. Отдел
    const matchDept = selectedDept ? emp.department === selectedDept : true;

    // 3. Группа ОТ
    const matchGroup = selectedGroup ? emp.group === selectedGroup : true;

    // 4. Фильтр статуса
    let matchStatus = true;
    const isSoutMissing = !emp.soutCardId || !soutCards[emp.soutCardId];
    
    const hasAnyOverdue = 
      (status.introductory.required && status.introductory.isOverdue) ||
      (status.workplace.required && status.workplace.isOverdue) ||
      (status.programA.required && status.programA.isOverdue) ||
      (status.programB.required && status.programB.isOverdue) ||
      (status.programC.required && status.programC.isOverdue) ||
      (status.medical.required && status.medical.isOverdue);

    if (selectedStatusFilter === "overdue") {
      matchStatus = hasAnyOverdue;
    } else if (selectedStatusFilter === "ok") {
      matchStatus = !hasAnyOverdue && !isSoutMissing;
    } else if (selectedStatusFilter === "exempt") {
      matchStatus = status.workplace.isExempt;
    } else if (selectedStatusFilter === "sout_missing") {
      matchStatus = isSoutMissing;
    }

    return matchSearch && matchDept && matchGroup && matchStatus;
  });

  const handleExportToExcel = () => {
    const exportData = filteredEmployees.map((emp) => {
      const status: Employee2464Status = calculateEmployeeOSHStatus(emp, soutCards, riskMaps);
      const isSoutMissing = !emp.soutCardId || !soutCards[emp.soutCardId];
      const hasAnyOverdue = 
        (status.introductory.required && status.introductory.isOverdue) ||
        (status.workplace.required && status.workplace.isOverdue) ||
        (status.programA.required && status.programA.isOverdue) ||
        (status.programB.required && status.programB.isOverdue) ||
        (status.programC.required && status.programC.isOverdue) ||
        (status.medical?.required && status.medical?.isOverdue);

      return {
        "ФИО сотрудника": emp.fullName,
        "Подразделение": emp.department,
        "Должность": emp.position,
        "Группа персонала": emp.group,
        "Дата приема": emp.hireDate,
        "Класс СОУТ": emp.soutCardId && soutCards[emp.soutCardId] ? soutCards[emp.soutCardId].soutClass : "Не привязана",
        "Карта СОУТ №": emp.soutCardId && soutCards[emp.soutCardId] ? soutCards[emp.soutCardId].soutNumber : "",
        "Вводный инструктаж": status.introductory.lastDate || "Не проводился",
        "Инструктаж на раб. месте": status.workplace.lastDate || "Не проводился",
        "Программа А": status.programA.lastDate || "Не проводилось",
        "Программа Б": status.programB.lastDate || "Не проводилось",
        "Программа В": status.programC.lastDate || "Не проводилось",
        "Первая помощь (ПМП)": status.firstAid?.lastDate || "Не проводилось",
        "Использование СИЗ": status.ppe?.lastDate || "Не проводилось",
        "Медосмотр": status.medical?.lastDate || "Не проводился",
        "Статус по охране труда": hasAnyOverdue ? "🔴 ПРОСРОЧЕНО" : isSoutMissing ? "⚠️ БЕЗ СОУТ" : "🟢 НОРМА"
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Реестр сотрудников");
    
    // Auto column sizing
    const max_len = exportData.reduce((prev: any, next: any) => {
      Object.keys(next).forEach((key: any, idx: number) => {
        const val_str = String(next[key] || "");
        prev[idx] = Math.max(prev[idx] || 10, val_str.length + 3);
      });
      return prev;
    }, []);
    worksheet["!cols"] = max_len.map((len: number) => ({ wch: len }));

    XLSX.writeFile(workbook, `ecosafe_reestr_сотрудников_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const handleExportToWord = () => {
    const todayStr = new Date().toLocaleDateString("ru-RU");
    
    const htmlContent = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="utf-8">
        <title>Реестр Охраны Труда</title>
        <style>
          body {
            font-family: 'Calibri', 'Arial', sans-serif;
            font-size: 11pt;
            line-height: 1.35;
            color: #333333;
            margin: 1.25in 1.0in 1.25in 1.0in;
          }
          h1 {
            font-size: 16pt;
            color: #1e3a8a;
            font-weight: bold;
            text-align: center;
            margin-bottom: 5px;
          }
          .subtitle {
            font-size: 10pt;
            color: #666666;
            text-align: center;
            margin-bottom: 25px;
            font-style: italic;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 15px;
            font-size: 9.5pt;
          }
          th {
            background-color: #f3f4f6;
            border: 1px solid #9ca3af;
            padding: 8px 6px;
            text-align: left;
            font-weight: bold;
            color: #111827;
          }
          td {
            border: 1px solid #d1d5db;
            padding: 7px 6px;
          }
          .status-overdue {
            color: #b91c1c;
            font-weight: bold;
          }
          .status-ok {
            color: #15803d;
            font-weight: bold;
          }
          .footer-sign {
            margin-top: 50px;
            width: 100%;
          }
          .sign-line {
            border-bottom: 1px solid #333333;
            width: 180px;
            display: inline-block;
          }
        </style>
      </head>
      <body>
        <h1>ВЕДОМОСТЬ РЕЕСТРА ИНСТРУКТАЖЕЙ И ОБУЧЕНИЯ СОТРУДНИКОВ</h1>
        <div class="subtitle">Сгенерировано в ОТ.Контроль • Дата выгрузки: ${todayStr}</div>
        
        <p>Настоящий реестр содержит актуальные сведения о прохождении сотрудниками инструктажей, обучения и проверок знаний требований охраны труда в соответствии с Постановлением Правительства РФ № 2464.</p>
        
        <table>
          <thead>
            <tr>
              <th style="width: 25%">ФИО сотрудника</th>
              <th style="width: 25%">Должность / Отдел</th>
              <th style="width: 15%">Группа персонала</th>
              <th style="width: 12%">Вводный инстр.</th>
              <th style="width: 12%">Инстр. на РМ</th>
              <th style="width: 11%">Статус ОТ</th>
            </tr>
          </thead>
          <tbody>
            ${filteredEmployees.map((emp) => {
              const status = calculateEmployeeOSHStatus(emp, soutCards, riskMaps);
              const hasAnyOverdue = 
                (status.introductory.required && status.introductory.isOverdue) ||
                (status.workplace.required && status.workplace.isOverdue) ||
                (status.programA.required && status.programA.isOverdue) ||
                (status.programB.required && status.programB.isOverdue) ||
                (status.programC.required && status.programC.isOverdue);
                
              const statusStr = hasAnyOverdue ? "ПРОСРОЧЕНО" : "НОРМА";
              const statusClass = hasAnyOverdue ? "status-overdue" : "status-ok";
              
              return `
                <tr>
                  <td><b>${emp.fullName}</b></td>
                  <td>${emp.position}<br/><span style="color:#666666;font-size:8pt">${emp.department}</span></td>
                  <td>${emp.group}</td>
                  <td>${status.introductory.lastDate || "Не пройдено"}</td>
                  <td>${status.workplace.lastDate || "Не пройдено"}</td>
                  <td class="${statusClass}">${statusStr}</td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
        
        <br/><br/>
        <table class="footer-sign" style="border: none;">
          <tr style="border: none;">
            <td style="border: none; width: 50%;">
              Специалист по охране труда:<br/><br/><br/>
              <span class="sign-line"></span> / Смирнова О.В.
            </td>
            <td style="border: none; width: 50%; text-align: right;">
              Руководитель подразделения:<br/><br/><br/>
              <span class="sign-line"></span> / ______________
            </td>
          </tr>
        </table>
      </body>
      </html>
    `;

    const blob = new Blob(['\ufeff' + htmlContent], {
      type: "application/msword;charset=utf-8"
    });
    
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `eco_safe_ведомость_инструктажей_${todayStr.replace(/\./g, "_")}.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Группировка сотрудников по подразделениям для collapsible списков ("свернуть для удобства")
  const groupedByDept: Record<string, Employee[]> = {};
  if (groupByDept) {
    filteredEmployees.forEach(emp => {
      const dept = emp.department || "Без отдела";
      if (!groupedByDept[dept]) {
        groupedByDept[dept] = [];
      }
      groupedByDept[dept].push(emp);
    });
  }

  const totalCols = 3 + 
    (visibleColumns.soutRisk ? 1 : 0) + 
    (visibleColumns.briefings ? 1 : 0) + 
    (visibleColumns.trainings ? 1 : 0);

  const renderEmployeeRow = (emp: Employee, idx: number) => {
    const status: Employee2464Status = calculateEmployeeOSHStatus(emp, soutCards, riskMaps);
    const sout = emp.soutCardId ? soutCards[emp.soutCardId] : null;
    const risk = emp.riskMapId ? riskMaps[emp.riskMapId] : null;
    
    const hasSout = !!sout;
    const hasRisk = !!risk;

    return (
      <tr key={`${emp.id}-${idx}`} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/10 transition-colors">
        {/* ФИО и Должность */}
        <td className="p-4">
          <div className="font-semibold text-slate-800 dark:text-slate-100 mb-0.5 flex items-center gap-1.5 flex-wrap">
            <span>{emp.fullName}</span>
            {emp.isExternal && (
              <span className="text-[9px] bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400 px-1.5 py-0.5 rounded font-medium border border-indigo-100 dark:border-indigo-900/40">
                Внешний совместитель
              </span>
            )}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {emp.position} • <span className="italic">{emp.department}</span>
          </div>
        </td>

        {/* Группа по 2464 */}
        <td className="p-4">
          <span className="px-2.5 py-1 rounded-full bg-blue-500/5 text-blue-600 dark:text-blue-400 font-medium text-[10px]">
            {emp.group}
          </span>
        </td>

        {/* СОУТ / Риски */}
        {visibleColumns.soutRisk && (
          <td className="p-4 space-y-1">
            <div className="flex items-center gap-1">
              <Award className="w-3.5 h-3.5 text-slate-400" />
              {hasSout ? (
                <span className="text-slate-600 dark:text-slate-300 font-medium">
                  Класс {sout.soutClass.split(" ")[0]}
                </span>
              ) : (
                isPositionInDirectory(emp.position) ? (
                  <span className="text-red-500 font-bold flex items-center gap-0.5" title="Должность есть в справочнике, но карта СОУТ не загружена">
                    <ShieldAlert className="w-3 h-3" /> НЕТ СОУТ
                  </span>
                ) : (
                  <span className="text-red-600 font-extrabold flex items-center gap-0.5 text-[11px]" title="Должности нет в справочнике">
                    <ShieldAlert className="w-3 h-3 text-red-600 animate-pulse" /> Требуется карта СОУТ
                  </span>
                )
              )}
            </div>
            <div className="flex items-center gap-1 text-[11px]">
              <UserCheck className="w-3.5 h-3.5 text-slate-400" />
              {hasRisk ? (
                <span className="text-slate-500 dark:text-slate-400">Риск: {risk.riskLevel}</span>
              ) : (
                <span className="text-amber-500 font-medium">НЕТ карты рисков</span>
              )}
            </div>
          </td>
        )}

        {/* Инструктажи */}
        {visibleColumns.briefings && (
          <td className="p-4 space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-500 dark:text-slate-400 w-16">Вводный:</span>
              <span className={`w-2.5 h-2.5 rounded-full ${
                status.introductory.isOverdue ? "bg-red-500" : "bg-emerald-500"
              }`} title={status.introductory.isOverdue ? "Просрочен вводный инструктаж!" : "Пройден"} />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-500 dark:text-slate-400 w-16">На месте:</span>
              {status.workplace.isExempt ? (
                <span className="text-[10px] text-slate-500 dark:text-slate-400 italic">Освобожден</span>
              ) : (
                <span className={`w-2.5 h-2.5 rounded-full ${
                  status.workplace.isOverdue ? "bg-red-500" : "bg-emerald-500"
                }`} title={status.workplace.isOverdue ? "Просрочен или не пройден инструктаж на рабочем месте!" : `Следующий: ${status.workplace.nextDate}`} />
              )}
            </div>
          </td>
        )}

        {/* Обучение / Медосмотры */}
        {visibleColumns.trainings && (
          <td className="p-4">
            <div className="flex items-center gap-2 flex-wrap">
              {status.programA.required && (
                <span className={`px-1.5 py-0.5 rounded font-mono text-[9px] ${
                  status.programA.isOverdue ? "bg-red-100 text-red-700 dark:bg-red-950/30 dark:text-red-400" : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400"
                }`} title="Программа А">
                  А
                </span>
              )}
              {status.programB.required && (
                <span className={`px-1.5 py-0.5 rounded font-mono text-[9px] ${
                  status.programB.isOverdue ? "bg-red-100 text-red-700 dark:bg-red-950/30 dark:text-red-400" : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400"
                }`} title="Программа Б">
                  Б
                </span>
              )}
              {status.programC.required && (
                <span className={`px-1.5 py-0.5 rounded font-mono text-[9px] ${
                  status.programC.isOverdue ? "bg-red-100 text-red-700 dark:bg-red-950/30 dark:text-red-400" : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400"
                }`} title="Программа В">
                  В
                </span>
              )}
              {status.firstAid.required && (
                <span className={`px-1.5 py-0.5 rounded text-[9px] ${
                  status.firstAid.isOverdue ? "bg-amber-100 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400" : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400"
                }`} title="Первая помощь">
                  ПМ
                </span>
              )}
              {status.medical.required && (
                <span className={`px-1.5 py-0.5 rounded text-[9px] flex items-center gap-0.5 ${
                  status.medical.isOverdue ? "bg-rose-100 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400" : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400"
                }`} title="Медосмотр">
                  <Heart className="w-2.5 h-2.5" /> МО
                </span>
              )}
            </div>
          </td>
        )}

        {/* Кнопка Профиля */}
        <td className="p-4 text-center">
          <button
            onClick={() => onSelectEmployee(emp.id)}
            className="px-3 py-1.5 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/40 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
          >
            Открыть
          </button>
        </td>
      </tr>
    );
  };

  return (
    <div id="briefings_table_root" className="space-y-6">
      
      {/* Шапка таблицы и кнопка добавления */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Каталог сотрудников и требования ОТ
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Оценка привязки СОУТ, профрисков и сроков обучения по каждому сотруднику.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleExportToExcel}
            className="bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 font-medium px-4.5 py-2.5 rounded-xl text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm"
            title="Выгрузить отфильтрованную таблицу в Excel"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            Экспорт в Excel
          </button>
          <button
            onClick={handleExportToWord}
            className="bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 font-medium px-4.5 py-2.5 rounded-xl text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm"
            title="Выгрузить официальную ведомость по охране труда в формате Word (.doc)"
          >
            <FileText className="w-4 h-4 text-blue-500" />
            Экспорт в Word
          </button>
          {onToggleImport && (
            <button
              onClick={onToggleImport}
              className="bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 font-medium px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Clipboard className="w-4 h-4 text-emerald-500" />
              Импортировать из Excel
            </button>
          )}
          <button
            id="toggle_add_form_btn"
            onClick={() => setShowAddForm(!showAddForm)}
            className="bg-blue-600 hover:bg-blue-700 text-white font-medium px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-md shadow-blue-600/10"
          >
            <UserPlus className="w-4 h-4" />
            Добавить вручную
          </button>
        </div>
      </div>

      {/* Переключатель: Активные / Уволенные */}
      <div className="flex border-b border-slate-150 dark:border-slate-800 gap-6 text-xs font-semibold">
        <button
          onClick={() => setActiveSubTab("active")}
          className={`pb-2.5 px-1 cursor-pointer transition-all border-b-2 ${
            activeSubTab === "active"
              ? "border-blue-600 text-blue-600 font-bold"
              : "border-transparent text-slate-500 hover:text-slate-700"
          }`}
        >
          Штат (активные) ({employees.filter(e => (e.status || "active") === "active").length})
        </button>
        <button
          onClick={() => setActiveSubTab("dismissed")}
          className={`pb-2.5 px-1 cursor-pointer transition-all border-b-2 ${
            activeSubTab === "dismissed"
              ? "border-blue-600 text-blue-600 font-bold"
              : "border-transparent text-slate-500 hover:text-slate-700"
          }`}
        >
          Архив (уволенные) ({employees.filter(e => e.status === "dismissed").length})
        </button>
      </div>

      {/* Выдвижная форма добавления */}
      {showAddForm && (
        <form onSubmit={handleAddSubmit} className="bg-slate-50 dark:bg-slate-900/40 p-5 rounded-2xl border border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-4 gap-4 animate-fade-in">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">ФИО сотрудника</label>
            <input
              type="text"
              required
              placeholder="Смирнов Павел Валерьевич"
              value={newFullName}
              onChange={(e) => setNewFullName(e.target.value)}
              className="w-full text-xs px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 rounded-lg text-slate-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">Должность</label>
            <input
              type="text"
              required
              placeholder="Слесарь-ремонтник"
              value={newPosition}
              onChange={(e) => setNewPosition(e.target.value)}
              className="w-full text-xs px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 rounded-lg text-slate-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">Отдел</label>
            <input
              type="text"
              required
              placeholder="Ремонтная служба"
              value={newDept}
              onChange={(e) => setNewDept(e.target.value)}
              className="w-full text-xs px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 rounded-lg text-slate-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">Группа ТК РФ / 2464</label>
            <select
              value={newGroup}
              onChange={(e) => setNewGroup(e.target.value as OSHGroup)}
              className="w-full text-xs px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 rounded-lg text-slate-800 dark:text-slate-100"
            >
              {Object.values(OSHGroup).map(g => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>

          {availableFields.includes("birthDate") && (
            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">Дата рождения</label>
              <input
                type="date"
                value={newBirth}
                onChange={(e) => setNewBirth(e.target.value)}
                className="w-full text-xs px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 rounded-lg text-slate-800 dark:text-slate-100"
              />
            </div>
          )}

          {availableFields.includes("hireDate") && (
            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">Дата приема</label>
              <input
                type="date"
                value={newHire}
                onChange={(e) => setNewHire(e.target.value)}
                className="w-full text-xs px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 rounded-lg text-slate-800 dark:text-slate-100"
              />
            </div>
          )}

          {availableFields.includes("gender") && (
            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">Пол</label>
              <select
                value={newGender}
                onChange={(e) => setNewGender(e.target.value as "М" | "Ж")}
                className="w-full text-xs px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 rounded-lg text-slate-800 dark:text-slate-100"
              >
                <option value="М">Мужской (М)</option>
                <option value="Ж">Женский (Ж)</option>
              </select>
            </div>
          )}

          <div className="flex items-end justify-end">
            <button
              type="submit"
              className="w-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-2 rounded-lg cursor-pointer transition-colors"
            >
              Создать сотрудника
            </button>
          </div>
        </form>
      )}

      {/* Сворачиваемая панель поиска и фильтров */}
      <div className="bg-slate-50 dark:bg-slate-900/40 p-3 rounded-2xl border border-slate-150 dark:border-slate-800/80 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 text-xs">
        <button
          type="button"
          onClick={toggleFilterCollapse}
          className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer text-left"
        >
          <Filter className="w-4 h-4 text-slate-400" />
          <span>Поиск и фильтры базы сотрудников</span>
          {isFiltersCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
        </button>
        {search || selectedDept || selectedGroup || selectedStatusFilter ? (
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-blue-600 dark:text-blue-400 font-bold bg-blue-50 dark:bg-blue-950/40 px-2.5 py-1 rounded-full border border-blue-100 dark:border-blue-900/30">
              Активны фильтры (найдено: {filteredEmployees.length} чел.)
            </span>
            <button
              onClick={() => {
                setSearch("");
                setSelectedDepartment("");
                setSelectedGroup("");
                setSelectedStatusFilter("");
              }}
              className="text-[10px] text-red-500 hover:text-red-600 font-bold cursor-pointer underline decoration-dotted"
            >
              Сбросить
            </button>
          </div>
        ) : (
          <span className="text-[10px] text-slate-400">
            Всего в штате: {filteredEmployees.length} чел.
          </span>
        )}
      </div>

      {!isFiltersCollapsed && (
        <div className="bg-white dark:bg-slate-900/40 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-4 gap-3 items-center animate-fade-in">
          {/* Поиск */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="catalog_search_input"
              type="text"
              placeholder="Поиск по ФИО, должности..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full text-xs pl-9 pr-3 py-2.5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500 placeholder-slate-400"
            />
          </div>

          {/* Отдел */}
          <div className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDepartment(e.target.value)}
              className="w-full text-xs p-2.5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none"
            >
              <option value="">Все отделы</option>
              {departments.map(dept => (
                <option key={dept} value={dept}>{dept}</option>
              ))}
            </select>
          </div>

          {/* Группа ОТ */}
          <div className="flex items-center gap-1.5">
            <select
              value={selectedGroup}
              onChange={(e) => setSelectedGroup(e.target.value)}
              className="w-full text-xs p-2.5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none"
            >
              <option value="">Все группы ОТ</option>
              {Object.values(OSHGroup).map(g => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>

          {/* Статус ОТ */}
          <div className="flex items-center gap-1.5">
            <select
              value={selectedStatusFilter}
              onChange={(e) => setSelectedStatusFilter(e.target.value)}
              className="w-full text-xs p-2.5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none"
            >
              <option value="">Любой статус ОТ</option>
              <option value="overdue">🔴 Просрочено обучение</option>
              <option value="ok">🟢 Требования выполнены</option>
              <option value="exempt">⚪ Освобожденные</option>
              <option value="sout_missing">⚠️ Отсутствует СОУТ</option>
            </select>
          </div>
        </div>
      )}

      {/* Панель управления отображением таблицы (Свернуть/Группировать/Колонки) */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-slate-50 dark:bg-slate-900/20 p-3.5 rounded-2xl border border-slate-100 dark:border-slate-800/60 text-xs">
        <div className="flex items-center gap-4 flex-wrap">
          <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={groupByDept}
              onChange={toggleGroupByDept}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-3.5 h-3.5"
            />
            <Layers className="w-4 h-4 text-slate-400" />
            <span className="font-semibold text-slate-800 dark:text-slate-200">Группировать по подразделениям</span>
          </label>

          {groupByDept && (
            <div className="flex items-center gap-1.5 border-l pl-3 border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => collapseAllDepts(departments, true)}
                className="text-[10px] font-bold text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 cursor-pointer transition-colors"
                title="Свернуть все группы подразделений"
              >
                Свернуть всё
              </button>
              <button
                type="button"
                onClick={() => collapseAllDepts(departments, false)}
                className="text-[10px] font-bold text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 cursor-pointer transition-colors"
                title="Развернуть все группы подразделений"
              >
                Развернуть всё
              </button>
            </div>
          )}
        </div>

        {/* Управление отображением колонок для ультракомпактности */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
            <Columns className="w-3.5 h-3.5" />
            Скрыть/показать разделы:
          </span>
          <button
            type="button"
            onClick={() => toggleColumnVisible("soutRisk")}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold border transition-all cursor-pointer ${
              visibleColumns.soutRisk 
                ? "bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-900/40 text-blue-600 dark:text-blue-400" 
                : "bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-400 line-through"
            }`}
          >
            СОУТ / Риски
          </button>
          <button
            type="button"
            onClick={() => toggleColumnVisible("briefings")}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold border transition-all cursor-pointer ${
              visibleColumns.briefings 
                ? "bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-900/40 text-blue-600 dark:text-blue-400" 
                : "bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-400 line-through"
            }`}
          >
            Инструктажи
          </button>
          <button
            type="button"
            onClick={() => toggleColumnVisible("trainings")}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold border transition-all cursor-pointer ${
              visibleColumns.trainings 
                ? "bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-900/40 text-blue-600 dark:text-blue-400" 
                : "bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-400 line-through"
            }`}
          >
            Обучение / МО
          </button>
        </div>
      </div>

      {/* Список сотрудников */}
      <div className="bg-white dark:bg-slate-900/30 rounded-2xl border border-slate-100 dark:border-slate-800 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table id="employees_catalog_table" className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-100 dark:border-slate-800 text-slate-500 font-semibold">
                <th className="p-4">ФИО сотрудника</th>
                <th className="p-4">Группа ОТ</th>
                {visibleColumns.soutRisk && <th className="p-4">СОУТ / Риски</th>}
                {visibleColumns.briefings && <th className="p-4">Инструктажи</th>}
                {visibleColumns.trainings && <th className="p-4">Обучение / Медосмотры</th>}
                <th className="p-4 text-center">Профиль</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {employees.length === 0 ? (
                <tr>
                  <td colSpan={totalCols} className="text-center py-16 px-4 space-y-3">
                    <div className="text-4xl">👥</div>
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">База сотрудников пока пуста</p>
                    <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                      Вы можете добавить первого сотрудника вручную, нажав на кнопку <strong className="text-blue-500">"Добавить сотрудника вручную"</strong> выше, или воспользоваться кнопкой <strong className="text-blue-500">"Импортировать из Excel"</strong>, чтобы скопировать и вставить данные сотрудников из таблицы.
                    </p>
                  </td>
                </tr>
              ) : filteredEmployees.length === 0 ? (
                <tr>
                  <td colSpan={totalCols} className="text-center py-12 text-slate-400">
                    Сотрудники, соответствующие выбранным фильтрам, не найдены.
                  </td>
                </tr>
              ) : groupByDept ? (
                // Группировка сотрудников по подразделениям для возможности сворачивания групп (collapsible)
                Object.entries(groupedByDept).map(([deptName, deptEmployees]) => {
                  const isCollapsed = !!collapsedDepts[deptName];
                  return (
                    <React.Fragment key={deptName}>
                      {/* Интерактивный заголовок подразделения */}
                      <tr 
                        onClick={() => toggleDeptCollapsed(deptName)}
                        className="bg-slate-50/80 dark:bg-slate-900/40 border-y border-slate-150 dark:border-slate-800 cursor-pointer select-none hover:bg-slate-100/50 dark:hover:bg-slate-800/30 transition-colors"
                      >
                        <td colSpan={totalCols} className="p-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="p-1 rounded bg-slate-200/60 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                {isCollapsed ? (
                                  <ChevronRight className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                )}
                              </span>
                              <span className="font-bold text-slate-800 dark:text-slate-200 text-xs">
                                {deptName}
                              </span>
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-200/50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 font-bold">
                                {deptEmployees.length} чел.
                              </span>
                            </div>
                            <span className="text-[10px] text-slate-400 dark:text-slate-500 italic">
                              {isCollapsed ? "Нажмите, чтобы развернуть список" : "Нажмите, чтобы свернуть список"}
                            </span>
                          </div>
                        </td>
                      </tr>

                      {/* Список сотрудников данного подразделения */}
                      {!isCollapsed && deptEmployees.map((emp, idx) => {
                        return renderEmployeeRow(emp, idx);
                      })}
                    </React.Fragment>
                  );
                })
              ) : (
                // Обычный плоский список
                filteredEmployees.map((emp, idx) => {
                  return renderEmployeeRow(emp, idx);
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
