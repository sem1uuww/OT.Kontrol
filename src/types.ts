/**
 * OSH CRM - Types for Decree 2464 Compliance Tracker
 */

export enum OSHGroup {
  OFFICE = "Офисный персонал",
  WORKER = "Рабочий",
  SPECIALIST = "Специалист",
  MANAGER = "Руководитель / Специалист по ОТ"
}

export enum SOUTClass {
  CLASS_1 = "1 (Оптимальный)",
  CLASS_2 = "2 (Допустимый)",
  CLASS_3_1 = "3.1 (Вредный 1 степени)",
  CLASS_3_2 = "3.2 (Вредный 2 степени)",
  CLASS_3_3 = "3.3 (Вредный 3 степени)",
  CLASS_3_4 = "3.4 (Вредный 4 степени)",
  CLASS_4 = "4 (Опасный)"
}

export enum RiskLevel {
  LOW = "Низкий",
  MODERATE = "Умеренный",
  HIGH = "Высокий",
  EXTREME = "Экстремальный"
}

export interface SOUTCard {
  id: string;
  positionName: string;
  soutClass: SOUTClass;
  soutNumber: string; // Номер карты СОУТ
  dateAssessment: string; // Дата СОУТ
  harmfulFactors: string[]; // Вредные факторы (пыль, шум, вибрация и т.д.)
}

export interface RiskMap {
  id: string;
  positionName: string;
  riskLevel: RiskLevel;
  hazards: string[]; // Источники опасностей
  measures: string[]; // Меры контроля
}

export interface TrainingStatus {
  required: boolean;
  lastDate?: string;
  nextDate?: string;
  isOverdue: boolean;
  isExempt: boolean; // Освобожден ли по закону
  exemptReason?: string;
  // Поля стажировки
  internshipStartDate?: string;
  internshipEndDate?: string;
  internshipSupervisor?: string;
  internshipStatus?: string;
  internshipDeadline?: string;
}

export interface Employee2464Status {
  introductory: TrainingStatus; // Вводный инструктаж (при приеме)
  workplace: TrainingStatus;    // Первичный/Повторный инструктаж на рабочем месте (каждые 6 мес)
  programA: TrainingStatus;     // Программа А (общие вопросы ОТ, раз в 3 года)
  programB: TrainingStatus;     // Программа Б (вредные факторы, раз в 3 года)
  programC: TrainingStatus;     // Программа В (работы повышенной опасности, раз в год)
  firstAid: TrainingStatus;     // Первая помощь (раз в 3 года)
  ppe: TrainingStatus;          // Обучение использованию СИЗ (раз в 3 года)
  internship: TrainingStatus;   // Стажировка на рабочем месте (при приеме)
  medical: TrainingStatus;      // Обязательный медосмотр (раз в 1-2 года)
}

export interface Employee {
  id: string;
  fullName: string;
  department: string;
  position: string;
  birthDate: string;
  hireDate: string;
  lastHireDate?: string; // Последняя дата приема
  gender: "М" | "Ж";
  group: OSHGroup;
  status: "active" | "dismissed";
  dismissalDate?: string; // Дата увольнения
  isExternal?: boolean; // Внешний совместитель
  soutCardId?: string; // Связь с СОУТ
  riskMapId?: string;  // Связь с картой рисков
  tabNumber?: string; // Табельный номер
  
  // Даты фактического прохождения (для расчета)
  lastIntroductoryDate?: string;
  lastWorkplaceDate?: string;
  lastProgramADate?: string;
  lastProgramBDate?: string;
  lastProgramCDate?: string;
  lastFirstAidDate?: string;
  lastPpeDate?: string;
  lastInternshipDate?: string;
  lastMedicalDate?: string;

  // Дополнительные поля стажировки
  internshipStartDate?: string;
  internshipEndDate?: string;
  internshipSupervisor?: string;
}

export interface OSHAlert {
  id: string;
  employeeId: string;
  employeeName: string;
  type: "training" | "briefing" | "medical" | "sout_missing" | "risk_missing";
  title: string;
  dueDate?: string;
  status: "critical" | "warning" | "info" | "success";
  description: string;
}

export interface OSHHistoryLog {
  id: string;
  employeeId: string;
  employeeName: string;
  actionDate: string;
  actionType: string; // "Вводный инструктаж", "СОУТ прикреплен" и т.д.
  specialistName: string;
  comment?: string;
}

export interface PositionDictEntry {
  id: string;
  positionName: string; // Название должности (точное из Excel)
  soutClass: SOUTClass; // Класс условий труда
  harmfulFactors: string[]; // Вредные факторы
  needsMedical: boolean; // Нужен ли медосмотр
  medicalPeriodicity: number; // Периодичность (в месяцах, например 12 или 24)
  otGroup: OSHGroup; // Группа ОТ
}
