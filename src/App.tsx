import React, { useState, useEffect } from "react";
import { 
  Employee, 
  SOUTCard, 
  RiskMap, 
  OSHHistoryLog, 
  OSHGroup, 
  SOUTClass, 
  RiskLevel, 
  OSHAlert,
  Employee2464Status 
} from "./types";

import { 
  initialEmployees, 
  initialSOUTCards, 
  initialRiskMaps, 
  initialHistoryLogs 
} from "./data/mockEmployees";

import { 
  calculateEmployeeOSHStatus, 
  generateEmployeeOSHAlerts,
  daysUntil,
  getPositionsDict
} from "./utils/oshEngine";

// Компоненты
import ThemeToggle from "./components/ThemeToggle";
import DecreeInfo from "./components/DecreeInfo";
import SoutRiskManager from "./components/SoutRiskManager";
import ImportParser from "./components/ImportParser";
import EmployeeModal from "./components/EmployeeModal";
import BriefingsTable from "./components/BriefingsTable";
import AlertPanel from "./components/AlertPanel";

import { 
  Shield, Users, Clipboard, Award, BookOpen, AlertTriangle, 
  TrendingUp, Activity, BadgeAlert, FileCheck, HelpCircle, Heart,
  Settings, Clock, UserCheck, ArrowRight, ChevronDown, ChevronRight, ChevronUp
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

const PRESETS = [
  {
    id: "factory",
    title: "Производственный сектор (Завод)",
    description: "Шаблон машиностроительного предприятия с вредными факторами, механическими станками и высотными работами.",
    icon: "🏭",
    positions: ["Генеральный директор", "Главный бухгалтер", "Электрогазосварщик", "Токарь", "Водитель погрузчика"],
    soutCount: 5,
    riskCount: 5,
    sout: {
      "sout_dir": { id: "sout_dir", positionName: "Генеральный директор", soutClass: SOUTClass.CLASS_2, soutNumber: "СОУТ-АДМ-001", dateAssessment: "2024-05-12", harmfulFactors: ["Электромагнитные поля"] },
      "sout_acc": { id: "sout_acc", positionName: "Главный бухгалтер", soutClass: SOUTClass.CLASS_2, soutNumber: "СОУТ-БУХ-002", dateAssessment: "2024-05-12", harmfulFactors: ["Напряженность зрения"] },
      "sout_weld": { id: "sout_weld", positionName: "Электрогазосварщик", soutClass: SOUTClass.CLASS_3_2, soutNumber: "СОУТ-ПРО-105", dateAssessment: "2023-11-20", harmfulFactors: ["Сварочный аэрозоль", "Ультрафиолетовое излучение", "Шум"] },
      "sout_turner": { id: "sout_turner", positionName: "Токарь", soutClass: SOUTClass.CLASS_3_1, soutNumber: "СОУТ-МЕХ-044", dateAssessment: "2023-11-20", harmfulFactors: ["Шум", "Локальная вибрация"] },
      "sout_driver": { id: "sout_driver", positionName: "Водитель погрузчика", soutClass: SOUTClass.CLASS_2, soutNumber: "СОУТ-СКЛ-012", dateAssessment: "2025-02-15", harmfulFactors: ["Общая вибрация", "Шум"] }
    } as Record<string, SOUTCard>,
    risks: {
      "risk_dir": { id: "risk_dir", positionName: "Генеральный директор", riskLevel: RiskLevel.LOW, hazards: ["Поскальзывание", "Зрительное утомление"], measures: ["Регулярная уборка", "Режим отдыха"] },
      "risk_acc": { id: "risk_acc", positionName: "Главный бухгалтер", riskLevel: RiskLevel.LOW, hazards: ["Спотыкание о кабели", "Переутомление"], measures: ["Кабель-менеджмент", "Режим работы"] },
      "risk_weld": { id: "risk_weld", positionName: "Электрогазосварщик", riskLevel: RiskLevel.HIGH, hazards: ["Ожоги искрами", "Удар током", "Падение с высоты"], measures: ["СИЗ сварщика", "Заземление", "Приточно-вытяжная вентиляция"] },
      "risk_turner": { id: "risk_turner", positionName: "Токарь", riskLevel: RiskLevel.HIGH, hazards: ["Затягивание в шпиндель", "Отлетающая стружка"], measures: ["Запрет перчаток", "Защитный экран станка"] },
      "risk_driver": { id: "risk_driver", positionName: "Водитель погрузчика", riskLevel: RiskLevel.MODERATE, hazards: ["Наезд на пешехода", "Опрокидывание машины"], measures: ["Ограничение скорости 5 км/ч", "Ремни безопасности"] }
    } as Record<string, RiskMap>
  },
  {
    id: "construction",
    title: "Строительная организация (Стройка)",
    description: "Шаблон строительной площадки. Высотные риски, опасные грузы, работы на открытом воздухе и вредные испарения маляра.",
    icon: "🏗️",
    positions: ["Руководитель проекта", "Инженер по ОТ", "Производитель работ (Прораб)", "Монтажник строительных лесов", "Маляр"],
    soutCount: 5,
    riskCount: 5,
    sout: {
      "sout_pm": { id: "sout_pm", positionName: "Руководитель проекта", soutClass: SOUTClass.CLASS_2, soutNumber: "СОУТ-СТР-001", dateAssessment: "2024-06-10", harmfulFactors: [] },
      "sout_safety": { id: "sout_safety", positionName: "Инженер по ОТ", soutClass: SOUTClass.CLASS_2, soutNumber: "СОУТ-СТР-002", dateAssessment: "2024-06-10", harmfulFactors: [] },
      "sout_foreman": { id: "sout_foreman", positionName: "Производитель работ (Прораб)", soutClass: SOUTClass.CLASS_2, soutNumber: "СОУТ-СТР-003", dateAssessment: "2024-06-10", harmfulFactors: ["Шум", "Пыль"] },
      "sout_erector": { id: "sout_erector", positionName: "Монтажник строительных лесов", soutClass: SOUTClass.CLASS_3_2, soutNumber: "СОУТ-СТР-015", dateAssessment: "2023-09-18", harmfulFactors: ["Высота", "Тяжесть труда"] },
      "sout_painter": { id: "sout_painter", positionName: "Маляр", soutClass: SOUTClass.CLASS_3_1, soutNumber: "СОУТ-СТР-022", dateAssessment: "2023-09-18", harmfulFactors: ["Пары растворителей", "Пыль"] }
    } as Record<string, SOUTCard>,
    risks: {
      "risk_pm": { id: "risk_pm", positionName: "Руководитель проекта", riskLevel: RiskLevel.LOW, hazards: ["Падение предметов на голову"], measures: ["Защитная каска на объекте"] },
      "risk_safety": { id: "risk_safety", positionName: "Инженер по ОТ", riskLevel: RiskLevel.LOW, hazards: ["Травмирование при инспекциях"], measures: ["Каска, спецобувь"] },
      "risk_foreman": { id: "risk_foreman", positionName: "Производитель работ (Прораб)", riskLevel: RiskLevel.MODERATE, hazards: ["Падение с высоты", "Обрушение грунта"], measures: ["Ношение СИЗ", "Контроль ограждений"] },
      "risk_erector": { id: "risk_erector", positionName: "Монтажник строительных лесов", riskLevel: RiskLevel.HIGH, hazards: ["Падение с высоты (>5м)", "Падение лесов"], measures: ["Страховочная привязь", "Защитная каска"] },
      "risk_painter": { id: "risk_painter", positionName: "Маляр", riskLevel: RiskLevel.MODERATE, hazards: ["Ингаляционное отравление растворителем", "Пожароопасность"], measures: ["Органолептический респиратор", "Запрет искрения"] }
    } as Record<string, RiskMap>
  },
  {
    id: "office",
    title: "Сфера услуг и IT (Офис)",
    description: "Шаблон классической IT или офисной компании с минимальными вредными факторами. Идеально для быстрой настройки.",
    icon: "💻",
    positions: ["Генеральный директор", "Офис-менеджер", "Системный администратор", "Ведущий разработчик"],
    soutCount: 4,
    riskCount: 4,
    sout: {
      "sout_ceo": { id: "sout_ceo", positionName: "Генеральный директор", soutClass: SOUTClass.CLASS_2, soutNumber: "СОУТ-ОФ-001", dateAssessment: "2025-01-10", harmfulFactors: ["Электромагнитные поля"] },
      "sout_om": { id: "sout_om", positionName: "Офис-менеджер", soutClass: SOUTClass.CLASS_2, soutNumber: "СОУТ-ОФ-002", dateAssessment: "2025-01-10", harmfulFactors: ["Напряженность зрения"] },
      "sout_sys": { id: "sout_sys", positionName: "Системный администратор", soutClass: SOUTClass.CLASS_2, soutNumber: "СОУТ-ОФ-003", dateAssessment: "2025-01-10", harmfulFactors: ["Электромагнитные поля", "Тяжесть труда"] },
      "sout_dev": { id: "sout_dev", positionName: "Ведущий разработчик", soutClass: SOUTClass.CLASS_2, soutNumber: "СОУТ-ОФ-004", dateAssessment: "2025-01-10", harmfulFactors: ["Электромагнитные поля"] }
    } as Record<string, SOUTCard>,
    risks: {
      "risk_ceo": { id: "risk_ceo", positionName: "Генеральный директор", riskLevel: RiskLevel.LOW, hazards: ["Зрительное утомление", "Гиподинамия"], measures: ["Производственная гимнастика"] },
      "risk_om": { id: "risk_om", positionName: "Офис-менеджер", riskLevel: RiskLevel.LOW, hazards: ["Порез бумагой", "Спотыкание"], measures: ["Осторожность при работе с резаком"] },
      "risk_sys": { id: "risk_sys", positionName: "Системный администратор", riskLevel: RiskLevel.MODERATE, hazards: ["Поражение электротоком в серверной", "Травмы при переноске оборудования"], measures: ["Инструктаж по электробезопасности"] },
      "risk_dev": { id: "risk_dev", positionName: "Ведущий разработчик", riskLevel: RiskLevel.LOW, hazards: ["Зрительное напряжение", "Туннельный синдром"], measures: ["Эргономичная мебель"] }
    } as Record<string, RiskMap>
  },
  {
    id: "empty",
    title: "Начать с чистого листа",
    description: "Никаких должностей, спецоценки и рисков. Полностью пустая система ОТ.Контроль готовая для ручного конструирования вашей структуры.",
    icon: "📄",
    positions: [],
    soutCount: 0,
    riskCount: 0,
    sout: {} as Record<string, SOUTCard>,
    risks: {} as Record<string, RiskMap>
  }
];

export default function App() {
  // Флаг первичной настройки
  const [setupCompleted, setSetupCompleted] = useState<boolean>(() => {
    return localStorage.getItem("osh_setup_completed") === "true";
  });

  // Тема оформления
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const saved = localStorage.getItem("osh_theme");
    return (saved as "light" | "dark") || "dark";
  });

  const [resetModalType, setResetModalType] = useState<"employees" | "system" | null>(null);

  // Динамическая схема полей, обнаруженных при импорте (по умолчанию все поля)
  const [availableFields, setAvailableFields] = useState<string[]>(() => {
    const saved = localStorage.getItem("osh_available_fields");
    return saved ? JSON.parse(saved) : ["fullName", "department", "position", "birthDate", "hireDate", "gender", "tabNumber"];
  });

  useEffect(() => {
    localStorage.setItem("osh_available_fields", JSON.stringify(availableFields));
  }, [availableFields]);

  // База данных ОТ.Контроль с персистентностью в localStorage
  const [employees, setEmployees] = useState<Employee[]>(() => {
    const saved = localStorage.getItem("osh_employees");
    return saved ? JSON.parse(saved) : initialEmployees;
  });

  const [soutCards, setSoutCards] = useState<Record<string, SOUTCard>>(() => {
    const saved = localStorage.getItem("osh_sout_cards");
    return saved ? JSON.parse(saved) : {};
  });

  const [riskMaps, setRiskMaps] = useState<Record<string, RiskMap>>(() => {
    const saved = localStorage.getItem("osh_risk_maps");
    return saved ? JSON.parse(saved) : {};
  });

  const [historyLogs, setHistoryLogs] = useState<OSHHistoryLog[]>(() => {
    const saved = sessionStorage.getItem("osh_session_logs");
    return saved ? JSON.parse(saved) : [];
  });

  // Навигация
  const [activeTab, setActiveTab] = useState<"employees" | "sout" | "import">("employees");
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(null);
  const [isLogCollapsed, setIsLogCollapsed] = useState<boolean>(true);

  // Синхронизация с localStorage и темой документа
  useEffect(() => {
    localStorage.setItem("osh_theme", theme);
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [theme]);

  useEffect(() => {
    localStorage.setItem("osh_employees", JSON.stringify(employees));
  }, [employees]);

  useEffect(() => {
    localStorage.setItem("osh_sout_cards", JSON.stringify(soutCards));
  }, [soutCards]);

  useEffect(() => {
    localStorage.setItem("osh_risk_maps", JSON.stringify(riskMaps));
  }, [riskMaps]);

  useEffect(() => {
    sessionStorage.setItem("osh_session_logs", JSON.stringify(historyLogs));
  }, [historyLogs]);

  // Удаление / добавление СОУТ и Рисков
  const handleAddSout = (card: SOUTCard) => {
    setSoutCards(prev => {
      const next = { ...prev, [card.id]: card };
      // Автоматически привязываем новую карту СОУТ сотрудникам с подходящей должностью
      setEmployees(prevEmp => prevEmp.map(emp => {
        if (!emp.soutCardId && emp.position.toLowerCase() === card.positionName.toLowerCase()) {
          return { ...emp, soutCardId: card.id };
        }
        return emp;
      }));
      return next;
    });
    logSystemAction("Система", `Добавлена новая карта СОУТ для позиции "${card.positionName}" (${card.soutNumber}).`);
  };

  const handleDeleteSout = (id: string) => {
    setSoutCards(prev => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
    setEmployees(prev => prev.map(e => e.soutCardId === id ? { ...e, soutCardId: undefined } : e));
    logSystemAction("Система", "Удалена карта СОУТ. Связанные сотрудники переведены в режим предупреждения.");
  };

  const handleAddRisk = (map: RiskMap) => {
    setRiskMaps(prev => {
      const next = { ...prev, [map.id]: map };
      setEmployees(prevEmp => prevEmp.map(emp => {
        if (!emp.riskMapId && emp.position.toLowerCase() === map.positionName.toLowerCase()) {
          return { ...emp, riskMapId: map.id };
        }
        return emp;
      }));
      return next;
    });
    logSystemAction("Система", `Утверждена Карта профессиональных рисков для "${map.positionName}".`);
  };

  const handleDeleteRisk = (id: string) => {
    setRiskMaps(prev => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
    setEmployees(prev => prev.map(e => e.riskMapId === id ? { ...e, riskMapId: undefined } : e));
    logSystemAction("Система", "Удалена Карта рисков. Соответствующие должности требуют переоценки.");
  };

  const handleAddEmployee = (newEmp: Employee) => {
    const dict = getPositionsDict();
    const matchingPos = dict.find(p => p.positionName.toLowerCase().trim() === newEmp.position.toLowerCase().trim());
    
    let finalGroup = newEmp.group;
    if (matchingPos) {
      finalGroup = matchingPos.otGroup;
    }

    let matchingSout = (Object.values(soutCards) as SOUTCard[]).find(c => c.positionName.toLowerCase().trim() === newEmp.position.toLowerCase().trim());
    
    if (!matchingSout && matchingPos) {
      const newCardId = `sout_auto_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const newCard: SOUTCard = {
        id: newCardId,
        positionName: matchingPos.positionName,
        soutClass: matchingPos.soutClass,
        soutNumber: `СОУТ-АВТО-${Math.floor(100 + Math.random() * 900)}`,
        dateAssessment: "2026-07-02",
        harmfulFactors: matchingPos.harmfulFactors
      };
      setSoutCards(prev => ({ ...prev, [newCardId]: newCard }));
      matchingSout = newCard;
    }

    let matchingRisk = (Object.values(riskMaps) as RiskMap[]).find(r => r.positionName.toLowerCase().trim() === newEmp.position.toLowerCase().trim());
    
    if (!matchingRisk && matchingPos) {
      const newRiskId = `risk_auto_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const newRisk: RiskMap = {
        id: newRiskId,
        positionName: matchingPos.positionName,
        riskLevel: matchingPos.soutClass.includes("3") || matchingPos.soutClass.includes("4") ? RiskLevel.HIGH : RiskLevel.LOW,
        hazards: matchingPos.harmfulFactors.length > 0 ? matchingPos.harmfulFactors : ["Офисные факторы"],
        measures: ["Соблюдение инструкций по охране труда"]
      };
      setRiskMaps(prev => ({ ...prev, [newRiskId]: newRisk }));
      matchingRisk = newRisk;
    }

    const finalized: Employee = {
      ...newEmp,
      group: finalGroup,
      soutCardId: matchingSout?.id,
      riskMapId: matchingRisk?.id
    };

    setEmployees(prev => [finalized, ...prev]);
    logSystemAction(finalized.fullName, "Принят на работу. Создан личный профиль по Охране Труда.");
  };

  // Метод массового импорта сотрудников из Excel
  const handleBulkImport = (newList: Employee[], detectedFields?: string[]) => {
    if (detectedFields && detectedFields.length > 0) {
      setAvailableFields(detectedFields);
    }
    const dict = getPositionsDict();
    const updatedSoutCards = { ...soutCards };
    const updatedRiskMaps = { ...riskMaps };

    const finalizedList = newList.map(emp => {
      const matchingPos = dict.find(p => p.positionName.toLowerCase().trim() === emp.position.toLowerCase().trim());
      
      let finalGroup = emp.group;
      if (matchingPos) {
        finalGroup = matchingPos.otGroup;
      }

      let matchingSout = (Object.values(updatedSoutCards) as SOUTCard[]).find(c => c.positionName.toLowerCase().trim() === emp.position.toLowerCase().trim());
      
      if (!matchingSout && matchingPos) {
        const newCardId = `sout_auto_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const newCard: SOUTCard = {
          id: newCardId,
          positionName: matchingPos.positionName,
          soutClass: matchingPos.soutClass,
          soutNumber: `СОУТ-АВТО-${Math.floor(100 + Math.random() * 900)}`,
          dateAssessment: "2026-07-02",
          harmfulFactors: matchingPos.harmfulFactors
        };
        updatedSoutCards[newCardId] = newCard;
        matchingSout = newCard;
      }

      let matchingRisk = (Object.values(updatedRiskMaps) as RiskMap[]).find(r => r.positionName.toLowerCase().trim() === emp.position.toLowerCase().trim());
      
      if (!matchingRisk && matchingPos) {
        const newRiskId = `risk_auto_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const newRisk: RiskMap = {
          id: newRiskId,
          positionName: matchingPos.positionName,
          riskLevel: matchingPos.soutClass.includes("3") || matchingPos.soutClass.includes("4") ? RiskLevel.HIGH : RiskLevel.LOW,
          hazards: matchingPos.harmfulFactors.length > 0 ? matchingPos.harmfulFactors : ["Офисные факторы"],
          measures: ["Соблюдение инструкций по охране труда"]
        };
        updatedRiskMaps[newRiskId] = newRisk;
        matchingRisk = newRisk;
      }

      return {
        ...emp,
        group: finalGroup,
        soutCardId: matchingSout?.id,
        riskMapId: matchingRisk?.id
      };
    });

    setSoutCards(updatedSoutCards);
    setRiskMaps(updatedRiskMaps);
    setEmployees(prev => [...finalizedList, ...prev]);
    logSystemAction("Система", `Массовый импорт: добавлено ${newList.length} сотрудников.`);
  };

  const handleSaveEmployee = (updated: Employee) => {
    setEmployees(prev => prev.map(e => e.id === updated.id ? updated : e));
  };

  const logSystemAction = (empName: string, actionType: string) => {
    const newLog: OSHHistoryLog = {
      id: `log_sys_${Date.now()}`,
      employeeId: "system",
      employeeName: empName,
      actionDate: "2026-07-02",
      actionType,
      specialistName: "Козлов А. П."
    };
    setHistoryLogs(prev => [newLog, ...prev]);
  };

  const handleLogEmployeeAction = (actionType: string, date: string, comment: string) => {
    if (!selectedEmployeeId) return;
    const emp = employees.find(e => e.id === selectedEmployeeId);
    if (!emp) return;

    const newLog: OSHHistoryLog = {
      id: `log_custom_${Date.now()}`,
      employeeId: emp.id,
      employeeName: emp.fullName,
      actionDate: date,
      actionType,
      specialistName: "Козлов А. П.",
      comment
    };
    setHistoryLogs(prev => [newLog, ...prev]);
  };

  // ГЕНЕРАЦИЯ ВСЕХ АЛЕРТОВ ПО ПРЕДПРИЯТИЮ
  const allAlerts: OSHAlert[] = [];
  employees.forEach(emp => {
    const status: Employee2464Status = calculateEmployeeOSHStatus(emp, soutCards, riskMaps);
    const empAlerts = generateEmployeeOSHAlerts(emp, status, soutCards, riskMaps);
    allAlerts.push(...empAlerts);
  });

  const criticalAlertsCount = allAlerts.filter(a => a.status === "critical").length;
  const warningAlertsCount = allAlerts.filter(a => a.status === "warning").length;

  // РАСЧЕТ СТАТИСТИКИ
  const totalEmployeesCount = employees.length;
  const soutCoveragePercent = totalEmployeesCount > 0 
    ? Math.round((employees.filter(e => e.soutCardId).length / totalEmployeesCount) * 100) 
    : 0;

  const riskCoveragePercent = totalEmployeesCount > 0 
    ? Math.round((employees.filter(e => e.riskMapId).length / totalEmployeesCount) * 100) 
    : 0;

  const exemptedCount = employees.filter(e => {
    const status = calculateEmployeeOSHStatus(e, soutCards, riskMaps);
    return status.workplace.isExempt;
  }).length;

  // Расчет блока "Сегодня" по Постановлению 2464
  let todayOverdueCount = 0;
  let todayThisWeekCount = 0;

  employees.forEach(emp => {
    const status = calculateEmployeeOSHStatus(emp, soutCards, riskMaps);
    let hasOverdue = false;
    let hasThisWeek = false;

    Object.entries(status).forEach(([key, val]) => {
      if (val.required && !val.isExempt) {
        if (val.isOverdue) {
          hasOverdue = true;
        } else if (val.nextDate) {
          const days = daysUntil(val.nextDate);
          if (days >= 0 && days <= 7) {
            hasThisWeek = true;
          }
        }
      }
    });

    if (hasOverdue) {
      todayOverdueCount++;
    } else if (hasThisWeek) {
      todayThisWeekCount++;
    }
  });

  const positionsWithoutSout = new Set<string>();
  employees.forEach(emp => {
    if (!emp.soutCardId || !soutCards[emp.soutCardId]) {
      positionsWithoutSout.add(emp.position);
    }
  });
  const todayMissingSoutCount = positionsWithoutSout.size;

  const uniquePositions = Array.from(new Set(employees.map(e => e.position.trim())));
  const totalPositionsCount = uniquePositions.length;
  const positionsWithSoutCount = Array.from(new Set(
    employees.filter(e => e.soutCardId && soutCards[e.soutCardId]).map(e => e.position.trim())
  )).length;

  const activeEmployee = selectedEmployeeId ? employees.find(e => e.id === selectedEmployeeId) : null;

  const handleScroll = (direction: "top" | "bottom") => {
    // 1. If Employee Modal is open and exists, scroll its container
    const modalContainer = document.getElementById("employee_modal_scroll_container");
    if (modalContainer) {
      modalContainer.scrollTo({
        top: direction === "top" ? 0 : modalContainer.scrollHeight,
        behavior: "smooth"
      });
      return;
    }

    // 2. Otherwise scroll the main dashboard stage
    const mainStage = document.getElementById("main_dashboard_stage");
    if (mainStage) {
      mainStage.scrollTo({
        top: direction === "top" ? 0 : mainStage.scrollHeight,
        behavior: "smooth"
      });
    }

    // 3. Fallback to window
    window.scrollTo({
      top: direction === "top" ? 0 : document.documentElement.scrollHeight,
      behavior: "smooth"
    });
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = PRESETS.find(p => p.id === presetId);
    if (!preset) return;

    setEmployees([]);
    setSoutCards(preset.sout);
    setRiskMaps(preset.risks);
    setHistoryLogs([]);

    localStorage.setItem("osh_employees", JSON.stringify([]));
    localStorage.setItem("osh_history_logs", JSON.stringify([]));
    sessionStorage.setItem("osh_session_logs", JSON.stringify([]));
    localStorage.setItem("osh_sout_cards", JSON.stringify(preset.sout));
    localStorage.setItem("osh_risk_maps", JSON.stringify(preset.risks));
    localStorage.setItem("osh_setup_completed", "true");

    setSetupCompleted(true);
    setActiveTab("employees");
  };

  if (!setupCompleted) {
    return (
      <div className={theme === "dark" ? "dark bg-slate-950 min-h-screen text-slate-100" : "light bg-slate-50 min-h-screen text-slate-900"}>
        <div id="preset_selector_screen" className="min-h-screen font-sans transition-colors duration-300 flex items-center justify-center p-6 bg-slate-50 dark:bg-slate-950">
          <div className="max-w-3xl w-full space-y-10 animate-fade-in py-12">
            
            {/* Заголовок */}
            <div className="text-center space-y-3">
              <div className="inline-flex w-20 h-20 rounded-3xl bg-gradient-to-tr from-blue-600 to-indigo-600 items-center justify-center text-white shadow-xl shadow-blue-500/20 mb-2">
                <Shield className="w-10 h-10" />
              </div>
              <h1 className="text-3xl font-extrabold font-display text-slate-900 dark:text-slate-100 tracking-tight">
                ОТ.Контроль
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xl mx-auto">
                Интеллектуальная система автоматизации и контроля требований Постановления Правительства РФ № 2464 по охране труда.
              </p>
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 text-xs font-mono font-medium">
                <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                Готов к запуску • ПП РФ №2464
              </div>
            </div>

            {/* МИНИ-ГИД */}
            <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl p-8 shadow-xl space-y-6">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider text-center">
                Краткое руководство по быстрому старту
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                
                {/* Шаг 1 */}
                <div className="space-y-3">
                  <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold text-xs">
                    1
                  </div>
                  <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Загрузка СОУТ
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Добавьте ваши действующие карты СОУТ и результаты оценки рисков во вкладке контроля СОУТ для автораспределения групп.
                  </p>
                </div>

                {/* Шаг 2 */}
                <div className="space-y-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-xs">
                    2
                  </div>
                  <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Импорт реестра
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Импортируйте Excel-файл со списком сотрудников. Система проведет предварительный анализ заголовков перед стартом.
                  </p>
                </div>

                {/* Шаг 3 */}
                <div className="space-y-3">
                  <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold text-xs">
                    3
                  </div>
                  <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Контроль сроков
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Карточка сотрудника подстроится под импортированные данные. Система выделит просроченные инструктажи красным цветом.
                  </p>
                </div>

              </div>
            </div>

            {/* Кнопка начать */}
            <div className="text-center">
              <button
                onClick={() => {
                  setEmployees([]);
                  setSoutCards({});
                  setRiskMaps({});
                  setHistoryLogs([]);
                  localStorage.setItem("osh_employees", JSON.stringify([]));
                  localStorage.setItem("osh_history_logs", JSON.stringify([]));
                  localStorage.setItem("osh_sout_cards", JSON.stringify({}));
                  localStorage.setItem("osh_risk_maps", JSON.stringify({}));
                  localStorage.setItem("osh_setup_completed", "true");
                  setSetupCompleted(true);
                  setActiveTab("employees");
                }}
                className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm px-10 py-4 rounded-2xl transition-all duration-300 shadow-lg shadow-blue-500/20 cursor-pointer hover:-translate-y-0.5"
              >
                Начать работу
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="text-center text-[11px] text-slate-400">
              Вы всегда сможете очистить систему или загрузить демо-пресеты в настройках боковой панели в любой момент времени.
            </div>

          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={theme === "dark" ? "dark bg-slate-950 min-h-screen text-slate-100" : "light bg-slate-50 min-h-screen text-slate-900"}>
      <div id="osh_app_container" className="min-h-screen font-sans transition-colors duration-300 flex flex-col">
        
        {/* Главный контейнер сетки */}
        <div className="flex flex-1 flex-col lg:flex-row overflow-hidden">
          
          {/* ЛЕВАЯ КОЛОНКА: СВЕРХСОВРЕМЕННАЯ БОКОВАЯ ПАНЕЛЬ */}
          <aside id="sidebar_nav" className="w-full lg:w-72 bg-white dark:bg-slate-900 border-b lg:border-b-0 lg:border-r border-slate-100 dark:border-slate-800 p-6 flex flex-col justify-between shrink-0">
            <div className="space-y-8">
              
              {/* Логотип */}
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <h1 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight">ОТ.Контроль</h1>
                  <p className="text-[10px] text-emerald-500 font-mono font-medium flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    ПП РФ № 2464 АКТИВЕН
                  </p>
                </div>
              </div>

              {/* Меню навигации */}
              <nav className="space-y-1.5">
                <button
                  id="nav_btn_employees"
                  onClick={() => setActiveTab("employees")}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-semibold cursor-pointer transition-all ${
                    activeTab === "employees"
                      ? "bg-blue-600 text-white shadow-md shadow-blue-500/10"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/30"
                  }`}
                >
                  <Users className="w-4 h-4" />
                  Сотрудники и Журналы
                  {criticalAlertsCount > 0 && (
                    <span className="ml-auto bg-red-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full">
                      {criticalAlertsCount}
                    </span>
                  )}
                </button>
                <button
                  id="nav_btn_sout"
                  onClick={() => setActiveTab("sout")}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-semibold cursor-pointer transition-all ${
                    activeTab === "sout"
                      ? "bg-blue-600 text-white shadow-md shadow-blue-500/10"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/30"
                  }`}
                >
                  <Award className="w-4 h-4" />
                  База СОУТ и проф. рисков
                </button>
                <button
                  id="nav_btn_import"
                  onClick={() => setActiveTab("import")}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-semibold cursor-pointer transition-all ${
                    activeTab === "import"
                      ? "bg-blue-600 text-white shadow-md shadow-blue-500/10"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/30"
                  }`}
                >
                  <Clipboard className="w-4 h-4" />
                  Импорт из Excel
                </button>
              </nav>
            </div>

            {/* Инфо-панель в самом низу боковой панели */}
            <div className="space-y-4 pt-6 border-t border-slate-100 dark:border-slate-800">
              <div className="flex justify-between items-center">
                <div className="text-[10px] text-slate-400 uppercase tracking-wider font-bold">Оформление</div>
                <ThemeToggle theme={theme} onToggle={() => setTheme(prev => prev === "light" ? "dark" : "light")} />
              </div>

              <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-100 dark:border-slate-800/60 space-y-2">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center font-bold text-[10px]">
                    КП
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-slate-800 dark:text-slate-200">Козлов А. П.</p>
                    <p className="text-[9px] text-slate-400">Стаж охраны труда: 20 лет</p>
                  </div>
                </div>
                <p className="text-[9px] text-slate-500 dark:text-slate-400 leading-normal">
                  ООО "Каскад-Прибор" • Система СУОТ
                </p>
              </div>

              <div className="space-y-1.5">
                <button
                  onClick={() => setResetModalType("employees")}
                  className="w-full py-2 bg-red-500/5 hover:bg-red-500/10 text-red-600 dark:text-red-400 text-[10px] uppercase tracking-wider font-bold rounded-xl transition-all cursor-pointer border border-red-500/10"
                >
                  🗑️ Очистить штат
                </button>
                <button
                  onClick={() => setResetModalType("system")}
                  className="w-full py-2.5 bg-red-600 hover:bg-red-700 text-white text-[10px] uppercase tracking-wider font-bold rounded-xl transition-all cursor-pointer shadow-md shadow-red-600/10"
                >
                  🔄 Сброс системы
                </button>
              </div>
            </div>
          </aside>

        {/* ЦЕНТРАЛЬНАЯ СЦЕНА: КОНТЕНТНЫЙ БЛОК */}
        <main id="main_dashboard_stage" className="flex-1 overflow-y-auto p-6 lg:p-8 space-y-8 bg-slate-50/50 dark:bg-slate-950/20">
          
          {/* УПРОЩЕННЫЙ ДАШБОРД (БЛОК 4) */}
          <div id="simplified_metrics_dashboard" className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-850 p-6 shadow-sm space-y-4">
            {/* Строка 1: Количественные показатели */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-50 dark:border-slate-800/60 pb-4">
              <div className="flex flex-wrap items-center gap-3 sm:gap-6">
                <div className="flex items-center gap-2 bg-blue-50/40 dark:bg-blue-950/20 px-4 py-2 rounded-2xl border border-blue-100/30 dark:border-blue-900/40">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">Штат:</span>
                  <span className="text-sm font-bold text-blue-700 dark:text-blue-400">{totalEmployeesCount} чел.</span>
                </div>
                <div className="flex items-center gap-2 bg-emerald-50/40 dark:bg-emerald-950/20 px-4 py-2 rounded-2xl border border-emerald-100/30 dark:border-emerald-900/40">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">Активных:</span>
                  <span className="text-sm font-bold text-emerald-700 dark:text-emerald-400">
                    {employees.filter(e => e.status === "active").length}
                  </span>
                </div>
                <div className="flex items-center gap-2 bg-slate-100/50 dark:bg-slate-800/40 px-4 py-2 rounded-2xl border border-slate-200/40 dark:border-slate-700/60">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">В архиве:</span>
                  <span className="text-sm font-bold text-slate-600 dark:text-slate-400">
                    {employees.filter(e => e.status === "dismissed").length}
                  </span>
                </div>
              </div>

              {/* СОУТ загрузка */}
              <div className="text-xs text-slate-500 dark:text-slate-400 font-medium bg-slate-50 dark:bg-slate-950 px-3.5 py-1.5 rounded-xl border border-slate-100 dark:border-slate-800/80">
                📊 СОУТ: загружено <span className="font-bold text-slate-850 dark:text-slate-100">{positionsWithSoutCount}</span> из <span className="font-bold text-slate-850 dark:text-slate-100">{totalPositionsCount}</span> должностей
              </div>
            </div>

            {/* Строка 2: Проблемы безопасности */}
            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
              <div className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 tracking-wider">
                Статусы соответствия:
              </div>
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-red-500/5 border border-red-500/10 text-red-600 dark:text-red-400">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                <span>🔴 Просрочено: <strong className="font-bold">{todayOverdueCount} чел.</strong></span>
              </div>
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-500/5 border border-amber-500/10 text-amber-600 dark:text-amber-400">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                <span>🟡 На неделе: <strong className="font-bold">{todayThisWeekCount} чел.</strong></span>
              </div>
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-500/5 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                <span className="w-2 h-2 rounded-full bg-slate-400" />
                <span>⚪ Нет СОУТ: <strong className="font-bold">{todayMissingSoutCount} должностей</strong></span>
              </div>
            </div>
          </div>

          {/* 2. РЕНДЕРИНГ АКТИВНОГО ТАБА */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
            
            <div className="xl:col-span-2">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.2 }}
                >
                  {activeTab === "employees" && (
                    <div className="space-y-6">
                      <BriefingsTable
                        employees={employees}
                        soutCards={soutCards}
                        riskMaps={riskMaps}
                        availableFields={availableFields}
                        onSelectEmployee={setSelectedEmployeeId}
                        onAddEmployee={handleAddEmployee}
                        onToggleImport={() => setActiveTab("import")}
                      />

                      {/* Недавние действия (Лог) */}
                      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-4">
                        <button
                          type="button"
                          onClick={() => setIsLogCollapsed(!isLogCollapsed)}
                          className="w-full flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800 text-left cursor-pointer focus:outline-none group animate-none"
                        >
                          <div className="space-y-0.5">
                            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 group-hover:text-blue-500 transition-colors">
                              <Clock className="w-5 h-5 text-blue-500" />
                              Недавние действия (Лог)
                            </h3>
                            <p className="text-[11px] text-slate-400">
                              Реестр зафиксированных событий и мероприятий за сеанс
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono px-2 py-0.5 rounded">
                              Записей: {historyLogs.length}
                            </span>
                            {isLogCollapsed ? (
                              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-blue-500 transition-colors" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-slate-400 group-hover:text-blue-500 transition-colors" />
                            )}
                          </div>
                        </button>

                        {!isLogCollapsed && (
                          <div className="overflow-x-auto animate-fade-in">
                            <table className="w-full text-left border-collapse text-xs">
                              <thead>
                                <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-100 dark:border-slate-800 text-slate-500 font-semibold">
                                  <th className="p-3">Дата</th>
                                  <th className="p-3">ФИО сотрудника</th>
                                  <th className="p-3">Вид мероприятия / Программа</th>
                                  <th className="p-3">Подпись</th>
                                  <th className="p-3">Примечание</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300 font-mono">
                                {historyLogs.length === 0 ? (
                                  <tr>
                                    <td colSpan={5} className="text-center py-8 text-slate-400 italic font-sans">
                                      В логе еще нет записей за текущий сеанс. Проведите инструктаж или измените данные сотрудника, чтобы внести первую запись.
                                    </td>
                                  </tr>
                                ) : (
                                  historyLogs.map((log, idx) => (
                                    <tr key={`${log.id}-${idx}`} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/10">
                                      <td className="p-3 text-[11px] text-slate-500">{log.actionDate}</td>
                                      <td className="p-3 font-semibold text-slate-800 dark:text-slate-200 font-sans">{log.employeeName}</td>
                                      <td className="p-3 font-sans">
                                        <span className="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 font-medium text-[10px]">
                                          {log.actionType}
                                        </span>
                                      </td>
                                      <td className="p-3 text-slate-500 font-sans">{log.specialistName}</td>
                                      <td className="p-3 text-slate-500 italic font-sans">
                                        {log.comment ? `"${log.comment}"` : "—"}
                                      </td>
                                    </tr>
                                  ))
                                )}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {activeTab === "sout" && (
                    <SoutRiskManager
                      soutCards={soutCards}
                      riskMaps={riskMaps}
                      onAddSout={handleAddSout}
                      onAddRisk={handleAddRisk}
                      onDeleteSout={handleDeleteSout}
                      onDeleteRisk={handleDeleteRisk}
                    />
                  )}

                  {activeTab === "import" && (
                    <ImportParser
                      onImport={handleBulkImport}
                      existingPositions={(Object.values(soutCards) as SOUTCard[]).map(c => c.positionName)}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* ПРАВАЯ КОЛОНКА: СИСТЕМА УВЕДОМЛЕНИЙ И ЖУРНАЛ СИСТЕМЫ */}
            <div className="space-y-6">
              <AlertPanel
                alerts={allAlerts}
                onSelectEmployee={setSelectedEmployeeId}
              />
            </div>

          </div>
        </main>
      </div>

      {/* АНИМИРОВАННЫЙ МОДАЛЬНЫЙ ДИАЛОГ РЕДАКТИРОВАНИЯ СОТРУДНИКА */}
      <AnimatePresence>
        {activeEmployee && (
          <EmployeeModal
            employee={activeEmployee}
            soutCards={soutCards}
            riskMaps={riskMaps}
            historyLogs={historyLogs}
            availableFields={availableFields}
            onClose={() => setSelectedEmployeeId(null)}
            onSave={handleSaveEmployee}
            onLogAction={handleLogEmployeeAction}
          />
        )}
      </AnimatePresence>

      {/* ДИАЛОГ ДВОЙНОГО ПОДТВЕРЖДЕНИЯ СБРОСА ДАННЫХ */}
      <AnimatePresence>
        {resetModalType !== null && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setResetModalType(null)}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl p-6 max-w-md w-full relative z-10 shadow-2xl space-y-5"
            >
              <div className="flex items-center gap-3 text-red-500">
                <AlertTriangle className="w-8 h-8 flex-shrink-0" />
                <h3 className="text-lg font-bold">Подтверждение сброса</h3>
              </div>
              
              <div className="text-xs text-slate-600 dark:text-slate-300 space-y-2.5 leading-relaxed">
                {resetModalType === "employees" ? (
                  <p>
                    Вы собираетесь полностью удалить **всех сотрудников ({employees.length} чел.)** из базы данных. Все журналы истории обучения также будут очищены. Карты СОУТ и оценки рисков при этом сохранятся.
                  </p>
                ) : (
                  <p>
                    Вы собираетесь выполнить **полный сброс всей системы**. Все сотрудники, карты СОУТ, профессиональные риски и журналы истории будут безвозвратно удалены.
                  </p>
                )}
                <p className="font-bold text-red-500">Внимание: это действие абсолютно необратимо!</p>
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  onClick={() => setResetModalType(null)}
                  className="flex-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold py-2.5 rounded-xl text-xs transition-colors cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  onClick={() => {
                    if (resetModalType === "employees") {
                      setEmployees([]);
                      setHistoryLogs([]);
                      localStorage.setItem("osh_employees", JSON.stringify([]));
                      localStorage.setItem("osh_history_logs", JSON.stringify([]));
                      sessionStorage.setItem("osh_session_logs", JSON.stringify([]));
                    } else {
                      localStorage.removeItem("osh_employees");
                      localStorage.removeItem("osh_sout_cards");
                      localStorage.removeItem("osh_risk_maps");
                      localStorage.removeItem("osh_history_logs");
                      sessionStorage.removeItem("osh_session_logs");
                      localStorage.removeItem("osh_setup_completed");
                      setEmployees([]);
                      setSoutCards({});
                      setRiskMaps({});
                      setHistoryLogs([]);
                      setSetupCompleted(false);
                      setActiveTab("employees");
                    }
                    setResetModalType(null);
                  }}
                  className="flex-1 bg-red-600 hover:bg-red-700 text-white font-semibold py-2.5 rounded-xl text-xs transition-colors cursor-pointer shadow-md shadow-red-600/15"
                >
                  Да, удалить навсегда
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ПЛАВАЮЩИЕ КНОПКИ НАВИГАЦИИ (ВВЕРХ / ВНИЗ) */}
      <div id="floating_scroll_controls" className="fixed bottom-6 right-6 flex flex-col gap-2.5 z-50">
        <button
          onClick={() => handleScroll("top")}
          title="Прокрутить наверх"
          className="flex items-center gap-2 px-3.5 py-2.5 rounded-full bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 shadow-xl hover:bg-slate-50 dark:hover:bg-slate-800 hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer group font-semibold text-xs"
        >
          <ChevronUp className="w-4 h-4 text-blue-600 dark:text-blue-400 group-hover:-translate-y-0.5 transition-transform" />
          <span className="hidden sm:inline pr-1">Наверх</span>
        </button>
        <button
          onClick={() => handleScroll("bottom")}
          title="Прокрутить вниз"
          className="flex items-center gap-2 px-3.5 py-2.5 rounded-full bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 shadow-xl hover:bg-slate-50 dark:hover:bg-slate-800 hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer group font-semibold text-xs"
        >
          <ChevronDown className="w-4 h-4 text-blue-600 dark:text-blue-400 group-hover:translate-y-0.5 transition-transform" />
          <span className="hidden sm:inline pr-1">Вниз</span>
        </button>
      </div>

    </div>
    </div>
  );
}
