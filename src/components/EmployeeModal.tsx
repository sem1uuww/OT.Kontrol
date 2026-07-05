import React, { useState } from "react";
import { Employee, OSHGroup, SOUTClass, SOUTCard, RiskMap, Employee2464Status, TrainingStatus } from "../types";
import { calculateEmployeeOSHStatus, addMonths, daysUntil, addDays, getSOUTClassInfo } from "../utils/oshEngine";
import { 
  X, User, Building2, Calendar, HardHat, FileBadge, 
  Activity, GraduationCap, CheckSquare, Plus, Clock, MessageSquare 
} from "lucide-react";

interface EmployeeModalProps {
  employee: Employee;
  soutCards: Record<string, SOUTCard>;
  riskMaps: Record<string, RiskMap>;
  historyLogs: any[];
  availableFields: string[];
  onClose: () => void;
  onSave: (updated: Employee) => void;
  onLogAction: (actionType: string, date: string, comment: string) => void;
}

export default function EmployeeModal({
  employee,
  soutCards,
  riskMaps,
  historyLogs,
  availableFields,
  onClose,
  onSave,
  onLogAction
}: EmployeeModalProps) {
  const [activeSubTab, setActiveSubTab] = useState<"info" | "trainings" | "history">("info");

  // Состояние полей сотрудника
  const [fullName, setFullName] = useState(employee.fullName);
  const [department, setDepartment] = useState(employee.department);
  const [position, setPosition] = useState(employee.position);
  const [birthDate, setBirthDate] = useState(employee.birthDate);
  const [hireDate, setHireDate] = useState(employee.hireDate);
  const [gender, setGender] = useState(employee.gender);
  const [group, setGroup] = useState(employee.group);
  const [soutCardId, setSoutCardId] = useState(employee.soutCardId || "");
  const [riskMapId, setRiskMapId] = useState(employee.riskMapId || "");
  const [tabNumber, setTabNumber] = useState(employee.tabNumber || "");
  const [internshipStartDate, setInternshipStartDate] = useState(employee.internshipStartDate || "");
  const [internshipSupervisor, setInternshipSupervisor] = useState(employee.internshipSupervisor || "");

  // Состояния для фиксации нового обучения
  const [selectedTrainingType, setSelectedTrainingType] = useState<string>("workplace");
  const [trainingDate, setTrainingDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [trainingComment, setTrainingComment] = useState("");

  const handleSaveInfo = () => {
    const updated: Employee = {
      ...employee,
      fullName,
      department,
      position,
      birthDate,
      hireDate,
      gender,
      group,
      soutCardId: soutCardId || undefined,
      riskMapId: riskMapId || undefined,
      tabNumber: tabNumber || undefined,
      internshipStartDate: internshipStartDate || undefined,
      internshipSupervisor: internshipSupervisor || undefined
    };
    onSave(updated);
    onLogAction("Обновление профиля", new Date().toISOString().split("T")[0], "Профиль сотрудника отредактирован специалистом.");
  };

  const handleRecordTraining = (e: React.FormEvent) => {
    e.preventDefault();
    
    // В зависимости от выбранного обучения обновляем соответствующую дату в профиле сотрудника
    const updated: Employee = { ...employee };
    let displayName = "";

    switch (selectedTrainingType) {
      case "introductory":
        updated.lastIntroductoryDate = trainingDate;
        displayName = "Вводный инструктаж";
        break;
      case "workplace":
        updated.lastWorkplaceDate = trainingDate;
        displayName = "Инструктаж на рабочем месте (Повторный/Первичный)";
        break;
      case "programA":
        updated.lastProgramADate = trainingDate;
        displayName = "Обучение по Программе А";
        break;
      case "programB":
        updated.lastProgramBDate = trainingDate;
        displayName = "Обучение по Программе Б";
        break;
      case "programC":
        updated.lastProgramCDate = trainingDate;
        displayName = "Обучение по Программе В";
        break;
      case "firstAid":
        updated.lastFirstAidDate = trainingDate;
        displayName = "Обучение оказанию первой помощи";
        break;
      case "ppe":
        updated.lastPpeDate = trainingDate;
        displayName = "Обучение использованию СИЗ";
        break;
      case "internship":
        updated.lastInternshipDate = trainingDate;
        displayName = "Стажировка на рабочем месте";
        break;
      case "medical":
        updated.lastMedicalDate = trainingDate;
        displayName = "Периодический медосмотр";
        break;
    }

    onSave(updated);
    onLogAction(displayName, trainingDate, trainingComment || "Проведение зарегистрировано в ОТ.Контроль.");
    setTrainingComment("");
  };

  const status: Employee2464Status = calculateEmployeeOSHStatus({
    ...employee,
    soutCardId: soutCardId || undefined,
    riskMapId: riskMapId || undefined,
    position
  }, soutCards, riskMaps);

  let activeSoutCard = soutCardId ? soutCards[soutCardId] : null;
  if (!activeSoutCard && position) {
    activeSoutCard = Object.values(soutCards).find(
      c => c.positionName.toLowerCase().trim() === position.toLowerCase().trim()
    ) || null;
  }
  let activeRiskMap = riskMapId ? riskMaps[riskMapId] : null;
  if (!activeRiskMap && position) {
    activeRiskMap = Object.values(riskMaps).find(
      r => r.positionName.toLowerCase().trim() === position.toLowerCase().trim()
    ) || null;
  }

  const activeSoutClass = activeSoutCard ? activeSoutCard.soutClass : undefined;
  const soutClassInfo = getSOUTClassInfo(activeSoutClass);

  const getSOUTClassEmoji = (sClass: string) => {
    if (sClass.includes("3.1")) return "🟡";
    if (sClass.includes("3.2")) return "🟠";
    if (sClass.includes("3.3")) return "🔴";
    if (sClass.includes("3.4")) return "🔴";
    if (sClass.includes("4")) return "⚫";
    if (sClass.includes("1")) return "⚪";
    return "🟢";
  };

  const isHarmfulOrDangerous = activeSoutClass && 
    activeSoutClass !== SOUTClass.CLASS_1 && 
    activeSoutClass !== SOUTClass.CLASS_2 && 
    !activeSoutClass.includes("1") && 
    !activeSoutClass.includes("2");

  const employeeLogs = historyLogs.filter(log => log.employeeId === employee.id);

  return (
    <div id="employee_modal_backdrop" className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div id="employee_modal_content" className="bg-white dark:bg-slate-950 w-full max-w-4xl h-[90vh] rounded-3xl border border-slate-100 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        
        {/* Заголовок модального окна */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900/40 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
              {fullName.charAt(0)}
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{fullName}</h2>
              <p className="text-xs text-slate-500">{position} • {department}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Навигация */}
        <div className="flex px-6 border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-950">
          <button
            onClick={() => setActiveSubTab("info")}
            className={`px-4 py-3 text-xs font-semibold border-b-2 cursor-pointer transition-all ${
              activeSubTab === "info" 
                ? "border-blue-500 text-blue-600" 
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            Личные данные & СОУТ
          </button>
          <button
            onClick={() => setActiveSubTab("trainings")}
            className={`px-4 py-3 text-xs font-semibold border-b-2 cursor-pointer transition-all ${
              activeSubTab === "trainings" 
                ? "border-blue-500 text-blue-600" 
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            Обучение 2464 и Медосмотры
          </button>
          <button
            onClick={() => setActiveSubTab("history")}
            className={`px-4 py-3 text-xs font-semibold border-b-2 cursor-pointer transition-all ${
              activeSubTab === "history" 
                ? "border-blue-500 text-blue-600" 
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            История прохождений ({employeeLogs.length})
          </button>
        </div>

        {/* Контентная зона */}
        <div id="employee_modal_scroll_container" className="flex-1 overflow-y-auto p-6 space-y-6">
          
          {/* ВКЛАДКА 1: ЛИЧНЫЕ ДАННЫЕ */}
          {activeSubTab === "info" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              {/* Левый блок: Форма редактирования */}
              <div className="space-y-4">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5" />
                  Параметры профиля
                </h3>

                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">ФИО сотрудника</label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">Отдел / Подразделение</label>
                      <input
                        type="text"
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        className="w-full text-xs px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg text-slate-800 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">Должность</label>
                      <input
                        type="text"
                        value={position}
                        onChange={(e) => setPosition(e.target.value)}
                        className="w-full text-xs px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg text-slate-800 dark:text-slate-100"
                      />
                    </div>
                  </div>

                  {(availableFields.includes("birthDate") || availableFields.includes("hireDate")) && (
                    <div className="grid grid-cols-2 gap-2">
                      {availableFields.includes("birthDate") && (
                        <div>
                          <label className="block text-[11px] font-medium text-slate-500 mb-1">Дата рождения</label>
                          <input
                            type="date"
                            value={birthDate}
                            onChange={(e) => setBirthDate(e.target.value)}
                            className="w-full text-xs px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg text-slate-800 dark:text-slate-100"
                          />
                        </div>
                      )}
                      {availableFields.includes("hireDate") && (
                        <div>
                          <label className="block text-[11px] font-medium text-slate-500 mb-1">Дата приема на работу</label>
                          <input
                            type="date"
                            value={hireDate}
                            onChange={(e) => setHireDate(e.target.value)}
                            className="w-full text-xs px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg text-slate-800 dark:text-slate-100"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">Группа ТК РФ / 2464</label>
                      <select
                        value={group}
                        onChange={(e) => setGroup(e.target.value as OSHGroup)}
                        className="w-full text-xs px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg text-slate-800 dark:text-slate-100"
                      >
                        {Object.values(OSHGroup).map(g => (
                          <option key={g} value={g}>{g}</option>
                        ))}
                      </select>
                    </div>
                    {availableFields.includes("gender") && (
                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">Пол</label>
                        <select
                          value={gender}
                          onChange={(e) => setGender(e.target.value as "М" | "Ж")}
                          className="w-full text-xs px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg text-slate-800 dark:text-slate-100"
                        >
                          <option value="М">Мужской (М)</option>
                          <option value="Ж">Женский (Ж)</option>
                        </select>
                      </div>
                    )}
                    {availableFields.includes("tabNumber") && (
                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">Табельный номер</label>
                        <input
                          type="text"
                          value={tabNumber}
                          onChange={(e) => setTabNumber(e.target.value)}
                          placeholder="Не указан"
                          className="w-full text-xs px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg text-slate-800 dark:text-slate-100"
                        />
                      </div>
                    )}
                  </div>

                  {status.internship.required && (
                    <div className="bg-blue-50/40 dark:bg-slate-900/40 p-4 rounded-xl border border-blue-100/60 dark:border-slate-800 space-y-3 mt-4">
                      <h4 className="text-[11px] font-semibold text-blue-700 dark:text-blue-400 uppercase tracking-wider flex items-center gap-1.5">
                        <Activity className="w-3.5 h-3.5" />
                        Параметры стажировки на рабочем месте
                      </h4>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] font-medium text-slate-500 mb-1">Дата начала стажировки</label>
                          <input
                            type="date"
                            value={internshipStartDate}
                            onChange={(e) => setInternshipStartDate(e.target.value)}
                            className="w-full text-xs px-2.5 py-1.5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg text-slate-800 dark:text-slate-100"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-medium text-slate-500 mb-1">Руководитель стажировки</label>
                          <input
                            type="text"
                            placeholder="ФИО наставника"
                            value={internshipSupervisor}
                            onChange={(e) => setInternshipSupervisor(e.target.value)}
                            className="w-full text-xs px-2.5 py-1.5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg text-slate-800 dark:text-slate-100"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <button
                  onClick={handleSaveInfo}
                  className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2.5 rounded-lg transition-colors cursor-pointer"
                >
                  Сохранить изменения
                </button>
              </div>

              {/* Правый блок: Привязка СОУТ и Профрисков */}
              <div className="space-y-4">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <FileBadge className="w-3.5 h-3.5" />
                  Связанные СОУТ и Оценка Рисков
                </h3>

                <div className="space-y-4 bg-slate-50 dark:bg-slate-900/30 p-5 rounded-2xl border border-slate-100 dark:border-slate-800">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Карта СОУТ (Спецоценка)
                    </label>
                    <select
                      value={soutCardId}
                      onChange={(e) => setSoutCardId(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg text-slate-800 dark:text-slate-100"
                    >
                      <option value="">-- Выберите карту СОУТ --</option>
                      {Object.values(soutCards).map(card => (
                        <option key={card.id} value={card.id}>
                          {card.positionName} ({card.soutNumber} - {card.soutClass})
                        </option>
                      ))}
                    </select>
                    {activeSoutCard ? (
                      <div className="mt-2 text-[11px] text-slate-500">
                        Карта привязана. Класс условий:{" "}
                        <strong className="text-slate-700 dark:text-slate-300">{activeSoutCard.soutClass}</strong>
                      </div>
                    ) : (
                      <p className="mt-1 text-[11px] text-amber-500 font-medium">
                        ⚠️ Карта СОУТ не найдена! Автоматический поиск по должности: <strong className="text-red-500 font-semibold">"{position}"</strong>
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Карта профессиональных рисков
                    </label>
                    <select
                      value={riskMapId}
                      onChange={(e) => setRiskMapId(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg text-slate-800 dark:text-slate-100"
                    >
                      <option value="">-- Выберите карту рисков --</option>
                      {Object.values(riskMaps).map(map => (
                        <option key={map.id} value={map.id}>
                          {map.positionName} (Риск: {map.riskLevel})
                        </option>
                      ))}
                    </select>
                    {activeRiskMap ? (
                      <div className="mt-2 text-[11px] text-slate-500">
                        Карта рисков привязана. Уровень:{" "}
                        <strong className="text-slate-700 dark:text-slate-300">{activeRiskMap.riskLevel}</strong>
                      </div>
                    ) : (
                      <p className="mt-1 text-[11px] text-amber-500 font-medium">
                        ⚠️ Риски не оценены! Это прямое нарушение ТК РФ.
                      </p>
                    )}
                  </div>
                </div>

                {/* Подробная карточка СОУТ · Рабочее место в рамке */}
                <div className="p-4 bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <FileBadge className="w-3.5 h-3.5 text-blue-500" />
                      СОУТ · Рабочее место
                    </span>
                    {activeSoutCard ? (
                      <span className={`text-[10px] px-2 py-0.5 rounded-md font-bold border ${soutClassInfo.badgeClass}`}>
                        Класс {soutClassInfo.shortClass} {getSOUTClassEmoji(soutClassInfo.shortClass)}
                      </span>
                    ) : (
                      <span className="text-[10px] text-red-500 font-bold bg-red-50 dark:bg-red-950/30 px-2 py-0.5 rounded-md border border-red-200 dark:border-red-900">
                        Нет СОУТ 🔴
                      </span>
                    )}
                  </div>

                  <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                    <div className="flex items-start">
                      <span className="font-semibold text-slate-400 w-32 flex-shrink-0">Должность:</span>
                      <span className="text-slate-800 dark:text-slate-200 font-medium">{position}</span>
                    </div>
                    <div className="flex items-start">
                      <span className="font-semibold text-slate-400 w-32 flex-shrink-0">Класс СОУТ:</span>
                      <span className="text-slate-800 dark:text-slate-200 font-semibold flex items-center gap-1">
                        {activeSoutCard ? (
                          <>
                            {soutClassInfo.name.replace("Класс ", "")}
                            <span className="text-xs">{getSOUTClassEmoji(soutClassInfo.shortClass)}</span>
                          </>
                        ) : (
                          <span className="text-amber-500 font-medium">Требуется проведение СОУТ для "{position}"</span>
                        )}
                      </span>
                    </div>
                    <div className="flex items-start">
                      <span className="font-semibold text-slate-400 w-32 flex-shrink-0">Вредные факторы:</span>
                      <span className="text-slate-800 dark:text-slate-200">
                        {activeSoutCard && activeSoutCard.harmfulFactors && activeSoutCard.harmfulFactors.length > 0 
                          ? activeSoutCard.harmfulFactors.join(", ") 
                          : "не выявлены"}
                      </span>
                    </div>
                    <div className="flex items-start">
                      <span className="font-semibold text-slate-400 w-32 flex-shrink-0">Медосмотр:</span>
                      <span className="text-slate-800 dark:text-slate-200">
                        {status.medical.required ? `Да, 1 раз в ${employee.position.toLowerCase().includes("водитель") || isHarmfulOrDangerous ? "год" : "2 года"}` : "Не требуется"}
                      </span>
                    </div>
                    <div className="flex items-start">
                      <span className="font-semibold text-slate-400 w-32 flex-shrink-0">Компенсации:</span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold leading-relaxed">
                        {activeSoutCard ? soutClassInfo.compensation : "нет дополнительных компенсаций"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="bg-blue-500/5 p-4 rounded-xl border border-blue-500/10 text-[11px] text-slate-500 leading-relaxed">
                  <strong>Примечание ОТ.Контроль:</strong> Согласно ст. 212 ТК РФ работодатель обязан обеспечить проведение специальной оценки условий труда и систематического выявления опасностей на рабочем месте. Привязывайте соответствующие карты для корректного ведения документооборота.
                </div>
              </div>
            </div>
          )}

          {/* ВКЛАДКА 2: ОБУЧЕНИЕ И ИНСТРУКТАЖИ */}
          {activeSubTab === "trainings" && (
            <div className="space-y-6">
              
              {/* Предупреждение об отсутствии СОУТ */}
              {!employee.soutCardId && (
                <div className="p-4 bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 rounded-xl text-xs flex items-start gap-2.5 leading-relaxed shadow-sm">
                  <span className="text-sm">⚠️</span>
                  <div>
                    Не загружена карта СОУТ для должности "{employee.position}". Программы Б и освобождения от инструктажа не могут быть определены автоматически. Загрузите СОУТ для этой должности.
                  </div>
                </div>
              )}

              {/* Сетка требований */}
              <div className="bg-slate-50 dark:bg-slate-900/40 p-5 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-5">
                <div>
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3.5 flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-blue-500" />
                    Требования ОТ (Постановление №2464)
                  </h3>

                  {/* Программы обучения */}
                  <div className="space-y-4">
                    <div>
                      <h4 className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2">Программы обучения:</h4>
                      <div className="space-y-2 text-xs">
                        {/* А */}
                        <div className={`p-3 rounded-xl border flex items-center justify-between ${
                          status.programA.required 
                            ? (status.programA.isOverdue ? "bg-red-500/5 border-red-500/20" : "bg-emerald-500/5 border-emerald-500/20")
                            : "bg-slate-100/50 dark:bg-slate-800/10 border-slate-100 dark:border-slate-800/60 opacity-60"
                        }`}>
                          <div>
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              [А] {status.programA.required ? "Нужна — руководитель / специалист по ОТ" : "Не нужна"}
                            </span>
                            {status.programA.required && (
                              <p className="text-[10px] text-slate-500 mt-0.5">
                                {status.programA.lastDate ? `Пройдена ${status.programA.lastDate} ✓` : `Срок: до ${status.programA.nextDate}`}
                              </p>
                            )}
                          </div>
                          {status.programA.required && (
                            <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                              status.programA.isOverdue ? "bg-red-100 text-red-700 dark:bg-red-950/40" : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40"
                            }`}>
                              {status.programA.isOverdue ? "Просрочено 🔴" : "В норме ✓"}
                            </span>
                          )}
                        </div>

                        {/* Б */}
                        <div className={`p-3 rounded-xl border flex items-center justify-between ${
                          status.programB.required 
                            ? (status.programB.isOverdue ? "bg-red-500/5 border-red-500/20" : "bg-emerald-500/5 border-emerald-500/20")
                            : "bg-slate-100/50 dark:bg-slate-800/10 border-slate-100 dark:border-slate-800/60 opacity-60"
                        }`}>
                          <div>
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              [Б] {status.programB.required 
                                ? `Нужна — класс условий труда ${soutCards[employee.soutCardId]?.soutClass || "3.1"}, ${status.programB.exemptReason}` 
                                : "Не нужна"
                              }
                            </span>
                            {status.programB.required && (
                              <p className="text-[10px] text-slate-500 mt-0.5">
                                {status.programB.lastDate ? `Пройдена ${status.programB.lastDate} ✓` : `Срок: до ${status.programB.nextDate}`}
                              </p>
                            )}
                          </div>
                          {status.programB.required && (
                            <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                              status.programB.isOverdue ? "bg-red-100 text-red-700 dark:bg-red-950/40" : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40"
                            }`}>
                              {status.programB.isOverdue ? "Просрочено 🔴" : "В норме ✓"}
                            </span>
                          )}
                        </div>

                        {/* В */}
                        <div className={`p-3 rounded-xl border flex items-center justify-between ${
                          status.programC.required 
                            ? (status.programC.isOverdue ? "bg-red-500/5 border-red-500/20" : "bg-emerald-500/5 border-emerald-500/20")
                            : "bg-slate-100/50 dark:bg-slate-800/10 border-slate-100 dark:border-slate-800/60 opacity-60"
                        }`}>
                          <div>
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              [В] {status.programC.required ? `Нужна — работы повышенной опасности (${status.programC.exemptReason})` : "Не нужна"}
                            </span>
                            {status.programC.required && (
                              <p className="text-[10px] text-slate-500 mt-0.5">
                                {status.programC.lastDate ? `Пройдена ${status.programC.lastDate} ✓` : `Срок: до ${status.programC.nextDate}`}
                              </p>
                            )}
                          </div>
                          {status.programC.required && (
                            <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                              status.programC.isOverdue ? "bg-red-100 text-red-700 dark:bg-red-950/40" : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40"
                            }`}>
                              {status.programC.isOverdue ? "Просрочено 🔴" : "В норме ✓"}
                            </span>
                          )}
                        </div>

                        {/* Первая помощь */}
                        <div className={`p-3 rounded-xl border flex items-center justify-between ${
                          status.firstAid.required 
                            ? (status.firstAid.isOverdue ? "bg-red-500/5 border-red-500/20" : "bg-emerald-500/5 border-emerald-500/20")
                            : "bg-slate-100/50 dark:bg-slate-800/10 border-slate-100 dark:border-slate-800/60 opacity-60"
                        }`}>
                          <div>
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              [Первая помощь] {status.firstAid.required ? "Нужна — 16 часов" : "Не нужна"}
                            </span>
                            {status.firstAid.required && (
                              <p className="text-[10px] text-slate-500 mt-0.5">
                                {status.firstAid.lastDate ? `Пройдена ${status.firstAid.lastDate} ✓` : `Срок: до ${status.firstAid.nextDate}`}
                              </p>
                            )}
                          </div>
                          {status.firstAid.required && (
                            <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                              status.firstAid.isOverdue ? "bg-red-100 text-red-700 dark:bg-red-950/40" : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40"
                            }`}>
                              {status.firstAid.isOverdue ? "Просрочено 🔴" : "В норме ✓"}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Инструктажи */}
                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800/60">
                      <h4 className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2">Инструктажи:</h4>
                      <div className="space-y-2 text-xs">
                        
                        {/* Вводный */}
                        <div className={`p-3 rounded-xl border flex items-center justify-between ${
                          employee.lastIntroductoryDate ? "bg-emerald-500/5 border-emerald-500/20" : "bg-red-500/5 border-red-500/20"
                        }`}>
                          <div>
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              [Вводный] {employee.lastIntroductoryDate ? `Пройден ${employee.lastIntroductoryDate} ✓` : "Просрочен 🔴 (должен быть в день приема)"}
                            </span>
                          </div>
                          <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                            employee.lastIntroductoryDate ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40" : "bg-red-100 text-red-700 dark:bg-red-950/40"
                          }`}>
                            {employee.lastIntroductoryDate ? "Пройден ✓" : "Просрочен 🔴"}
                          </span>
                        </div>

                        {/* Первичный на РМ */}
                        <div className={`p-3 rounded-xl border flex items-center justify-between ${
                          status.workplace.isExempt 
                            ? "bg-slate-100/50 dark:bg-slate-800/10 border-slate-100 dark:border-slate-800/60 opacity-60"
                            : employee.lastWorkplaceDate ? "bg-emerald-500/5 border-emerald-500/20" : "bg-red-500/5 border-red-500/20"
                        }`}>
                          <div>
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              [Первичный на РМ] {status.workplace.isExempt 
                                ? "Не требуется (Освобожден)" 
                                : employee.lastWorkplaceDate ? `Пройден ${employee.lastWorkplaceDate} ✓` : `Просрочен 🔴 (должен быть до ${employee.hireDate})`
                              }
                            </span>
                            {status.workplace.isExempt && (
                              <p className="text-[10px] text-slate-500 mt-0.5 italic leading-tight">
                                {status.workplace.exemptReason}
                              </p>
                            )}
                          </div>
                          {!status.workplace.isExempt && (
                            <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                              employee.lastWorkplaceDate ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40" : "bg-red-100 text-red-700 dark:bg-red-950/40"
                            }`}>
                              {employee.lastWorkplaceDate ? "Пройден ✓" : "Просрочен 🔴"}
                            </span>
                          )}
                        </div>

                        {/* Повторный */}
                        {!status.workplace.isExempt && (
                          <div className={`p-3 rounded-xl border flex items-center justify-between ${
                            !employee.lastWorkplaceDate 
                              ? "bg-slate-100/50 border-slate-100 opacity-60"
                              : daysUntil(status.workplace.nextDate) < 0 
                                ? "bg-red-500/5 border-red-500/20"
                                : daysUntil(status.workplace.nextDate) <= 14 
                                  ? "bg-amber-500/5 border-amber-500/20"
                                  : "bg-emerald-500/5 border-emerald-500/20"
                          }`}>
                            <div>
                              <span className="font-semibold text-slate-800 dark:text-slate-200">
                                [Повторный] {!employee.lastWorkplaceDate 
                                  ? "Ожидает первичного" 
                                  : daysUntil(status.workplace.nextDate) < 0 
                                    ? `Просрочен 🔴 (должен быть до ${status.workplace.nextDate})`
                                    : `Следующий до ${status.workplace.nextDate}`
                                }
                              </span>
                              {employee.lastWorkplaceDate && daysUntil(status.workplace.nextDate) >= 0 && (
                                <p className="text-[10px] text-slate-500 mt-0.5">
                                  осталось {daysUntil(status.workplace.nextDate)} дней
                                </p>
                              )}
                            </div>
                            {employee.lastWorkplaceDate && (
                              <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                                daysUntil(status.workplace.nextDate) < 0 
                                  ? "bg-red-100 text-red-700" 
                                  : daysUntil(status.workplace.nextDate) <= 14 
                                    ? "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400"
                                    : "bg-emerald-100 text-emerald-700"
                              }`}>
                                {daysUntil(status.workplace.nextDate) < 0 ? "Просрочен 🔴" : daysUntil(status.workplace.nextDate) <= 14 ? "Скоро 🟡" : "В норме ✓"}
                              </span>
                            )}
                          </div>
                        )}

                      </div>
                    </div>

                    {/* Стажировка на рабочем месте */}
                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800/60">
                      <h4 className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2">Стажировка на рабочем месте (ст. 225 ТК РФ, Постановление №2464):</h4>
                      <div className="space-y-2 text-xs">
                        <div className={`p-3 rounded-xl border flex flex-col gap-2.5 ${
                          !status.internship.required 
                            ? "bg-slate-100/50 dark:bg-slate-850 border-slate-100 dark:border-slate-800/60 opacity-80"
                            : (status.internship.isOverdue ? "bg-red-500/5 border-red-500/20" : "bg-emerald-500/5 border-emerald-500/20")
                        }`}>
                          <div className="flex items-center justify-between">
                            <div>
                              <span className="font-semibold text-slate-800 dark:text-slate-200">
                                {status.internship.required ? "Нужна стажировка на рабочем месте" : "Стажировка не требуется"}
                              </span>
                              <p className="text-[10px] text-slate-500 mt-0.5 italic">
                                Обоснование: {status.internship.exemptReason}
                              </p>
                            </div>
                            <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                              !status.internship.required 
                                ? "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                : (status.internship.internshipStatus === "Завершена"
                                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40"
                                    : status.internship.internshipStatus === "В процессе"
                                      ? "bg-amber-100 text-amber-700 dark:bg-amber-950/40"
                                      : "bg-red-100 text-red-700 dark:bg-red-950/40")
                            }`}>
                              {!status.internship.required 
                                ? "Освобожден ✓" 
                                : `${status.internship.internshipStatus}`}
                            </span>
                          </div>

                          {status.internship.required && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 bg-white dark:bg-slate-900 p-3 rounded-lg border border-slate-100 dark:border-slate-800">
                              <div>
                                <span className="block text-[9px] font-medium text-slate-500 uppercase">Дедлайн:</span>
                                <span className="text-slate-700 dark:text-slate-300 font-semibold">{status.internship.nextDate || "ДО начала самостоятельной работы"}</span>
                              </div>
                              <div>
                                <span className="block text-[9px] font-medium text-slate-500 uppercase">Рекомендуемый срок:</span>
                                <span className="text-slate-700 dark:text-slate-300 font-semibold text-blue-600 dark:text-blue-400">
                                  {status.programC.required ? "не менее 1 месяца" : "от 2 до 14 смен"}
                                </span>
                              </div>
                              <div>
                                <span className="block text-[9px] font-medium text-slate-500 uppercase">Фактическая дата:</span>
                                <span className="text-slate-700 dark:text-slate-300">
                                  {status.internship.lastDate ? `Завершена ${status.internship.lastDate}` : "Не завершена"}
                                </span>
                              </div>
                              <div>
                                <span className="block text-[9px] font-medium text-slate-500 uppercase">Руководитель (наставник):</span>
                                <span className="text-slate-700 dark:text-slate-300 font-medium">
                                  {status.internship.internshipSupervisor || "Не назначен"}
                                </span>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                  </div>
                </div>
              </div>

              {/* Форма фиксации проведения обучения */}
              <div className="bg-slate-50 dark:bg-slate-900/40 p-5 rounded-2xl border border-slate-100 dark:border-slate-800">
                <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-4 flex items-center gap-1.5">
                  <Plus className="w-4 h-4 text-blue-500" />
                  Зарегистрировать прохождение обучения / инструктажа
                </h3>

                <form onSubmit={handleRecordTraining} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Тип обучения / процедуры
                    </label>
                    <select
                      value={selectedTrainingType}
                      onChange={(e) => setSelectedTrainingType(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 rounded-lg text-slate-800 dark:text-slate-100"
                    >
                      <option value="introductory">Вводный инструктаж</option>
                      <option value="workplace">Инструктаж на рабочем месте (Первичный/Повторный)</option>
                      <option value="programA">Программа А (Общие вопросы ОТ)</option>
                      <option value="programB">Программа Б (Вредные факторы)</option>
                      <option value="programC">Программа В (Повышенная опасность)</option>
                      <option value="firstAid">Обучение первой помощи</option>
                      <option value="ppe">Обучение СИЗ</option>
                      <option value="internship">Стажировка на рабочем месте</option>
                      <option value="medical">Медицинский осмотр</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Дата прохождения / протокола
                    </label>
                    <input
                      type="date"
                      required
                      value={trainingDate}
                      onChange={(e) => setTrainingDate(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Примечание (Номер протокола / Члены комиссии)
                    </label>
                    <input
                      type="text"
                      placeholder="Протокол №12 от 02.07.2026"
                      value={trainingComment}
                      onChange={(e) => setTrainingComment(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 rounded-lg text-slate-800 dark:text-slate-100"
                    />
                  </div>

                  <div className="md:col-span-3 flex justify-end">
                    <button
                      type="submit"
                      className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-5 py-2 rounded-lg cursor-pointer transition-colors"
                    >
                      Зафиксировать в журнале ОТ
                    </button>
                  </div>
                </form>
              </div>

            </div>
          )}

          {/* ВКЛАДКА 3: ИСТОРИЯ ПРОХОЖДЕНИЙ */}
          {activeSubTab === "history" && (
            <div className="space-y-4">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                Журнал действий и проведенных мероприятий в СУОТ
              </h3>

              {employeeLogs.length === 0 ? (
                <div className="text-center py-10 text-slate-400 text-xs">
                  История прохождений пуста. Воспользуйтесь вкладкой "Обучение 2464" для внесения данных.
                </div>
              ) : (
                <div className="relative border-l-2 border-slate-100 dark:border-slate-800 ml-4 pl-6 space-y-6">
                  {employeeLogs.map((log) => (
                    <div key={log.id} className="relative">
                      {/* Кружочек на линии */}
                      <span className="absolute -left-[31px] top-0.5 bg-blue-500 w-3.5 h-3.5 rounded-full border-4 border-white dark:border-slate-950" />
                      
                      <div className="bg-slate-50 dark:bg-slate-900/40 p-4 rounded-xl border border-slate-100 dark:border-slate-800">
                        <div className="flex justify-between items-start mb-1.5">
                          <h4 className="font-semibold text-slate-800 dark:text-slate-200 text-xs">
                            {log.actionType}
                          </h4>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {log.actionDate}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mb-2">
                          {log.comment}
                        </p>
                        <div className="text-[10px] text-slate-400 flex items-center gap-1">
                          <MessageSquare className="w-3 h-3 text-slate-300" />
                          Подпись: <span className="font-medium text-slate-500">{log.specialistName}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>

        {/* Футер */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900/40 border-t border-slate-100 dark:border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700 text-xs font-semibold rounded-lg cursor-pointer transition-colors"
          >
            Закрыть окно
          </button>
        </div>

      </div>
    </div>
  );
}
