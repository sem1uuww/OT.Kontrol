import { 
  Employee, 
  SOUTCard, 
  RiskMap, 
  Employee2464Status, 
  OSHGroup, 
  SOUTClass, 
  RiskLevel, 
  TrainingStatus,
  OSHAlert,
  PositionDictEntry
} from "../types";
import { defaultPositionsDirectory } from "../data/defaultPositions";

// Текущая дата для расчетов
const CURRENT_DATE_STR = "2026-07-02";
const CURRENT_DATE = new Date(CURRENT_DATE_STR);

export function getPositionsDict(): PositionDictEntry[] {
  if (typeof window !== "undefined") {
    const saved = localStorage.getItem("osh_positions_directory");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
  }
  return defaultPositionsDirectory;
}

export function isPositionInDirectory(positionName: string): boolean {
  const dict = getPositionsDict();
  return dict.some(entry => entry.positionName.toLowerCase().trim() === positionName.toLowerCase().trim());
}

// Вспомогательная функция для добавления месяцев к дате
export function addMonths(dateStr: string | undefined, months: number): string | undefined {
  if (!dateStr) return undefined;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return undefined;
  d.setMonth(d.getMonth() + months);
  return d.toISOString().split("T")[0];
}

// Вспомогательная функция для добавления дней к дате
export function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
}

// Вспомогательная функция для проверки просроченности
export function isDateOverdue(nextDateStr: string | undefined): boolean {
  if (!nextDateStr) return true;
  const d = new Date(nextDateStr);
  if (isNaN(d.getTime())) return true;
  return d < CURRENT_DATE;
}

// Разница в днях между двумя датами
export function daysBetween(date1: Date, date2: Date): number {
  const oneDay = 24 * 60 * 60 * 1000;
  return Math.round((date1.getTime() - date2.getTime()) / oneDay);
}

// Расчет дней до просрочки
export function daysUntil(dateStr: string | undefined): number {
  if (!dateStr) return -999;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return -999;
  return daysBetween(d, CURRENT_DATE);
}

/**
 * Рассчитывает статус обучения по Постановлению 2464 и требования медицинских осмотров
 */
export function calculateEmployeeOSHStatus(
  employee: Employee,
  soutCards: Record<string, SOUTCard>,
  riskMaps: Record<string, RiskMap>
): Employee2464Status {
  let sout = employee.soutCardId ? soutCards[employee.soutCardId] : null;
  if (!sout && employee.position) {
    sout = Object.values(soutCards).find(
      c => c.positionName.toLowerCase().trim() === employee.position.toLowerCase().trim()
    ) || null;
  }
  let risk = employee.riskMapId ? riskMaps[employee.riskMapId] : null;
  if (!risk && employee.position) {
    risk = Object.values(riskMaps).find(
      r => r.positionName.toLowerCase().trim() === employee.position.toLowerCase().trim()
    ) || null;
  }

  // Определение СОУТ класса и Опасностей
  const soutClassVal = sout ? sout.soutClass : null;
  const riskLevelVal = risk ? risk.riskLevel : null;

  const isHarmfulOrDangerous = soutClassVal && [
    SOUTClass.CLASS_3_1,
    SOUTClass.CLASS_3_2,
    SOUTClass.CLASS_3_3,
    SOUTClass.CLASS_3_4,
    SOUTClass.CLASS_4
  ].includes(soutClassVal);

  const hasHighRisks = riskLevelVal && [RiskLevel.HIGH, RiskLevel.EXTREME].includes(riskLevelVal);

  // 1. Вводный инструктаж (при приеме на работу, однократно)
  const introStatus: TrainingStatus = {
    required: true,
    lastDate: employee.lastIntroductoryDate,
    nextDate: undefined, // Проходится один раз при приеме
    isOverdue: false,
    isExempt: false
  };
  if (!employee.lastIntroductoryDate) {
    const hireDate = new Date(employee.hireDate);
    // Просрочено, если не пройден в день приема (т.е. CURRENT_DATE >= hireDate)
    if (CURRENT_DATE >= hireDate) {
      introStatus.isOverdue = true;
    }
  }

  // 2. Инструктаж на рабочем месте (Первичный / Повторный)
  // По закону (п. 13 Постановления 2464): освобождаются от первичного инструктажа только офисные сотрудники (OFFICE),
  // у которых условия труда по СОУТ оптимальные (1) или допустимые (2), а источники опасности ограничены офисной техникой.
  // Если у Офисного сотрудника НЕТ СОУТ или СОУТ вредный, или уровень риска высокий - освобождение НЕ действует!
  let isWorkplaceExempt = false;
  let workplaceExemptReason = "";

  if (employee.group === OSHGroup.OFFICE) {
    if (!sout) {
      isWorkplaceExempt = false;
      workplaceExemptReason = "Не загружена карта СОУТ. Без СОУТ освобождение от первичного инструктажа невозможно.";
    } else if (isHarmfulOrDangerous) {
      isWorkplaceExempt = false;
      workplaceExemptReason = "Присутствуют вредные факторы по СОУТ (класс 3.1 и выше)";
    } else {
      // Проверим риски и вредные факторы на наличие инструментов/оборудования/сырья/материалов
      const hasEquipmentOrMaterials = 
        (sout.harmfulFactors && sout.harmfulFactors.some(f => /оборудован|инструмент|станок|сырье|материал/i.test(f))) ||
        (risk && risk.hazards.some(h => /оборудован|инструмент|станок|сырье|материал/i.test(h)));

      if (hasEquipmentOrMaterials) {
        isWorkplaceExempt = false;
        workplaceExemptReason = "Работа связана с эксплуатацией оборудования, использованием инструмента или материалов";
      } else {
        isWorkplaceExempt = true;
        workplaceExemptReason = "Освобожден (офисный персонал, класс 1-2 по СОУТ, без работы с оборудованием/инструментом)";
      }
    }
  } else {
    workplaceExemptReason = "Освобождение не применяется для неофисного персонала";
  }

  const lastWp = employee.lastWorkplaceDate;
  // Повторный инструктаж каждые 180 дней, если не пройден вообще - крайний срок дата приема
  const nextWp = lastWp ? addDays(lastWp, 180) : employee.hireDate;
  const wpStatus: TrainingStatus = {
    required: !isWorkplaceExempt,
    lastDate: lastWp,
    nextDate: isWorkplaceExempt ? undefined : nextWp,
    isOverdue: !isWorkplaceExempt && (!lastWp || isDateOverdue(nextWp)),
    isExempt: isWorkplaceExempt,
    exemptReason: workplaceExemptReason
  };

  // 3. Программа А (Общие вопросы ОТ и функционирования СУОТ)
  // Назначается тем, кто организует и контролирует работу других.
  const posLower = employee.position.toLowerCase();
  const deptLower = employee.department.toLowerCase();
  const isManagerGroup = employee.group === OSHGroup.MANAGER;
  
  const hasManagementRole = 
    isManagerGroup ||
    /директор|руковод|начальн|заведующ|мастер|лидер|председател|уполномочен|координатор|администратор|управляющ/i.test(posLower) ||
    /администрац|руковод|управлен/i.test(deptLower);

  const hasOTRole = 
    /охрана труда|охране труда|безопасност|инспектор|контролер|инженер по от|инженер по охране/i.test(posLower) ||
    /охрана труда|охране труда|безопасност/i.test(deptLower);

  const isReqA = hasManagementRole || hasOTRole;
  const lastA = employee.lastProgramADate;
  // Срок: раз в 3 года (36 месяцев). При приеме - в течение 60 дней.
  const nextA = lastA ? addMonths(lastA, 36) : addDays(employee.hireDate, 60);
  const progAStatus: TrainingStatus = {
    required: isReqA,
    lastDate: lastA,
    nextDate: isReqA ? nextA : undefined,
    isOverdue: isReqA && (!lastA || isDateOverdue(nextA)),
    isExempt: !isReqA,
    exemptReason: isReqA ? "Требуется для лиц, организующих и контролирующих работу других" : "Освобожден (не выполняет функции руководства и контроля ОТ)"
  };

  // 4. Программа Б (Безопасные методы при воздействии вредных факторов)
  // Назначается тем, на кого реально воздействуют вредные или опасные факторы по СОУТ/рискам.
  let isReqB = false;
  let bReason = "";
  let isBUndetermined = false;

  if (sout) {
    const classLower = sout.soutClass.toLowerCase();
    const isHarmfulClass = classLower.includes("3.1") || 
                           classLower.includes("3.2") || 
                           classLower.includes("3.3") || 
                           classLower.includes("3.4") || 
                           classLower.includes("4");

    const hasFactors = 
      (sout.harmfulFactors && sout.harmfulFactors.some(f => /биолог|вирус|микроорг|бактери|инфекц|химич|токсич|веществ|свинец|кислот|щелоч|газ|раствор|аэрозоль|пыль|шум|вибрац|излуч|электромаг|ультрафиол|инфракрас|микроклимат|тепло|температур|световая|освещен|тяжесть|напряженность|физическ|зрительн|нагруз/i.test(f))) ||
      (risk && risk.hazards.some(h => /биолог|вирус|микроорг|бактери|инфекц|химич|токсич|веществ|свинец|кислот|щелоч|газ|раствор|аэрозоль|пыль|шум|вибрац|излуч|электромаг|ультрафиол|инфракрас|микроклимат|тепло|температур|световая|освещен|тяжесть|напряженность|физическ|зрительн|нагруз/i.test(h)));

    if (isHarmfulClass) {
      isReqB = true;
      bReason = `Класс условий труда ${sout.soutClass} по СОУТ`;
    } else if (hasFactors) {
      isReqB = true;
      const foundFactors: string[] = [];
      const allText = [
        ...(sout.harmfulFactors || []),
        ...(risk ? risk.hazards || [] : [])
      ].join(" ").toLowerCase();

      if (/биолог|вирус|микроорг|бактери|инфекц/i.test(allText)) foundFactors.push("биологический");
      if (/химич|токсич|веществ|газ|аэрозоль|пыль/i.test(allText)) foundFactors.push("химический");
      if (/шум|вибрац|излуч|электромаг|ультрафиол|тепло|температур|освещен/i.test(allText)) foundFactors.push("физический (шум/вибрация/излучение)");
      if (/тяжесть|напряженность|физическ|зрительн/i.test(allText)) foundFactors.push("тяжесть и напряженность труда");

      const uniqueFactors = Array.from(new Set(foundFactors));
      bReason = uniqueFactors.length > 0 
        ? `${uniqueFactors.join(", ")} фактор` 
        : "Выявлены вредные факторы по СОУТ/рискам";
    } else {
      isReqB = false;
      bReason = "Освобожден (класс 2 без вредных факторов)";
    }
  } else {
    isBUndetermined = true;
    bReason = "Не определено (нет карты СОУТ)";
  }

  const lastB = employee.lastProgramBDate;
  // Срок: раз в 3 года (36 месяцев). При приеме - в течение 60 дней.
  const nextB = lastB ? addMonths(lastB, 36) : addDays(employee.hireDate, 60);
  const progBStatus: TrainingStatus = {
    required: isReqB,
    lastDate: lastB,
    nextDate: isReqB ? nextB : undefined,
    isOverdue: isReqB && (!lastB || isDateOverdue(nextB)),
    isExempt: !isReqB,
    exemptReason: bReason
  };

  // 5. Программа В (Работы повышенной опасности)
  // Назначается тем, кто реально выполняет работы повышенной опасности по списку.
  let isReqC = false;
  let cReason = "";
  
  const hazardsAndMeasures = [
    ...(risk ? risk.hazards : []),
    ...(risk ? risk.measures : []),
    ...(sout ? sout.harmfulFactors : [])
  ];
  
  const worksFound: string[] = [];
  if (hazardsAndMeasures.some(x => /высот|верхолаз/i.test(x))) worksFound.push("на высоте");
  if (hazardsAndMeasures.some(x => /электр|напряжен|ток/i.test(x))) worksFound.push("в электроустановках");
  if (hazardsAndMeasures.some(x => /газоопасн/i.test(x))) worksFound.push("газоопасные");
  if (hazardsAndMeasures.some(x => /огнев|сварк|резк|пайк/i.test(x))) worksFound.push("огневые");
  if (hazardsAndMeasures.some(x => /замкнут|озп/i.test(x))) worksFound.push("в замкнутых пространствах");
  if (hazardsAndMeasures.some(x => /стропаль|такелаж/i.test(x))) worksFound.push("стропальные/такелажные");
  if (hazardsAndMeasures.some(x => /грузопод|кран/i.test(x))) worksFound.push("с грузоподъемными механизмами");
  
  // Резервный поиск по должности, если карты не прикреплены
  if (worksFound.length === 0) {
    if (/сварщик|газосвар/i.test(posLower)) worksFound.push("огневые");
    if (/электрик|электромон/i.test(posLower)) worksFound.push("в электроустановках");
    if (/стропальщик/i.test(posLower)) worksFound.push("стропальные");
    if (/высот|верхолаз/i.test(posLower)) worksFound.push("на высоте");
  }

  if (worksFound.length > 0) {
    isReqC = true;
    cReason = `Выполняет работы: ${worksFound.join(", ")}`;
  } else {
    isReqC = false;
    cReason = "Освобожден (работы повышенной опасности не выполняются)";
  }

  const lastC = employee.lastProgramCDate;
  // Срок: раз в год (12 месяцев). При приеме - в течение 60 дней.
  const nextC = lastC ? addMonths(lastC, 12) : addDays(employee.hireDate, 60);
  const progCStatus: TrainingStatus = {
    required: isReqC,
    lastDate: lastC,
    nextDate: isReqC ? nextC : undefined,
    isOverdue: isReqC && (!lastC || isDateOverdue(nextC)),
    isExempt: !isReqC,
    exemptReason: cReason
  };

  // 6. Обучение оказанию первой помощи (раз в 3 года, 60 дней при приеме)
  const isReqFirstAid = employee.group === OSHGroup.WORKER || 
                        isReqA || 
                        employee.position.toLowerCase().includes("водитель");
  const lastFA = employee.lastFirstAidDate;
  const nextFA = lastFA ? addMonths(lastFA, 36) : addDays(employee.hireDate, 60);
  const firstAidStatus: TrainingStatus = {
    required: isReqFirstAid,
    lastDate: lastFA,
    nextDate: isReqFirstAid ? nextFA : undefined,
    isOverdue: isReqFirstAid && (!lastFA || isDateOverdue(nextFA)),
    isExempt: !isReqFirstAid,
    exemptReason: isReqFirstAid ? "Требуется согласно п. 33 ПП РФ № 2464" : "Освобожден"
  };

  // 7. Обучение СИЗ (раз в 3 года, 60 дней при приеме)
  const isReqPpe = isHarmfulOrDangerous || 
                   isReqC || 
                   employee.position.toLowerCase().includes("сварщик") || 
                   employee.position.toLowerCase().includes("токарь") || 
                   employee.position.toLowerCase().includes("электрик");
  const lastPpe = employee.lastPpeDate;
  const nextPpe = lastPpe ? addMonths(lastPpe, 36) : addDays(employee.hireDate, 60);
  const ppeStatus: TrainingStatus = {
    required: isReqPpe,
    lastDate: lastPpe,
    nextDate: isReqPpe ? nextPpe : undefined,
    isOverdue: isReqPpe && (!lastPpe || isDateOverdue(nextPpe)),
    isExempt: !isReqPpe,
    exemptReason: isReqPpe ? "Требуется применение сложных СИЗ" : "Освобожден"
  };

  // 8. Стажировка на рабочем месте (при приеме на работу, однократно)
  let isReqInternship = false;
  let internshipReason = "";

  const hasEquipmentOrMaterials = 
    (sout && sout.harmfulFactors && sout.harmfulFactors.some(f => /оборудован|инструмент|станок|сырье|материал/i.test(f))) ||
    (risk && risk.hazards.some(h => /оборудован|инструмент|станок|сырье|материал/i.test(h)));

  if (isWorkplaceExempt) {
    isReqInternship = false;
    internshipReason = "Стажировка не требуется (освобожден от первичного инструктажа на рабочем месте)";
  } else if (employee.group === OSHGroup.OFFICE) {
    isReqInternship = false;
    internshipReason = "Стажировка не требуется (офисный работник, СОУТ класс 2)";
  } else if (isHarmfulOrDangerous) {
    isReqInternship = true;
    internshipReason = `Обязательна (вредные условия труда, класс СОУТ: ${soutClassVal ? soutClassVal.split(" ")[0] : "3.1"})`;
  } else if (isReqC) {
    isReqInternship = true;
    internshipReason = `Обязательна (выполнение работ повышенной опасности: ${cReason})`;
  } else if (employee.group === OSHGroup.WORKER) {
    isReqInternship = true;
    internshipReason = "Обязательна (рабочая профессия согласно ТК РФ)";
  } else if (hasEquipmentOrMaterials) {
    isReqInternship = true;
    internshipReason = "Обязательна (работа связана с эксплуатацией оборудования или использованием инструмента)";
  } else {
    isReqInternship = true;
    internshipReason = "Обязательна (должность связана с потенциальными рисками и ответственностью за безопасность)";
  }

  // Срок: до начала самостоятельной работы, до истечения 60 дней.
  const internshipDeadline = addDays(employee.hireDate, 60);
  const lastIntern = employee.lastInternshipDate;
  
  let currentInternshipStatus = "Не назначена";
  let isInternshipOverdue = false;

  if (!isReqInternship) {
    currentInternshipStatus = "Завершена";
  } else {
    if (lastIntern) {
      currentInternshipStatus = "Завершена";
    } else {
      const isPast60Days = isDateOverdue(internshipDeadline);
      if (isPast60Days) {
        currentInternshipStatus = "Просрочена";
        isInternshipOverdue = true;
      } else if (employee.internshipStartDate) {
        currentInternshipStatus = "В процессе";
      } else {
        currentInternshipStatus = "Не назначена";
      }
    }
  }

  const internStatus: TrainingStatus = {
    required: isReqInternship,
    lastDate: lastIntern,
    nextDate: isReqInternship && !lastIntern ? internshipDeadline : undefined,
    isOverdue: isInternshipOverdue,
    isExempt: !isReqInternship,
    exemptReason: internshipReason,
    internshipStartDate: employee.internshipStartDate,
    internshipEndDate: employee.lastInternshipDate,
    internshipSupervisor: employee.internshipSupervisor,
    internshipStatus: currentInternshipStatus,
    internshipDeadline: internshipDeadline
  };

  // 9. Обязательный медицинский осмотр (Приказ Минздрава 29н)
  const dictEntry = getPositionsDict().find(p => p.positionName.toLowerCase().trim() === employee.position.toLowerCase().trim());

  const isReqMedical = isHarmfulOrDangerous || 
                       employee.position.toLowerCase().includes("водитель") || 
                       employee.position.toLowerCase().includes("токарь") || 
                       employee.position.toLowerCase().includes("сварщик") ||
                       (new Date(employee.birthDate).getFullYear() >= 2005) ||
                       (dictEntry ? dictEntry.needsMedical : false);
  
  const medPeriodMonths = dictEntry?.needsMedical && dictEntry.medicalPeriodicity 
    ? dictEntry.medicalPeriodicity 
    : ((employee.position.toLowerCase().includes("водитель") || isHarmfulOrDangerous) ? 12 : 24);
  const lastMed = employee.lastMedicalDate;
  const nextMed = lastMed ? addMonths(lastMed, medPeriodMonths) : addMonths(employee.hireDate, 1);
  const medicalStatus: TrainingStatus = {
    required: isReqMedical,
    lastDate: lastMed,
    nextDate: isReqMedical ? nextMed : undefined,
    isOverdue: isReqMedical && (!lastMed || isDateOverdue(nextMed)),
    isExempt: !isReqMedical,
    exemptReason: isReqMedical ? `Периодичность медосмотра: раз в ${medPeriodMonths} мес.` : "Освобожден"
  };

  return {
    introductory: introStatus,
    workplace: wpStatus,
    programA: progAStatus,
    programB: progBStatus,
    programC: progCStatus,
    firstAid: firstAidStatus,
    ppe: ppeStatus,
    internship: internStatus,
    medical: medicalStatus
  };
}

/**
 * Генерирует алерты на основе рассчитанного OSH-статуса всех сотрудников
 */
export function generateEmployeeOSHAlerts(
  employee: Employee,
  status: Employee2464Status,
  soutCards: Record<string, SOUTCard>,
  riskMaps: Record<string, RiskMap>
): OSHAlert[] {
  const alerts: OSHAlert[] = [];
  const empName = employee.fullName;

  // 1. Проверка отсутствия СОУТ или Профрисков (самый важный бизнес-требование пользователя!)
  if (!employee.soutCardId || !soutCards[employee.soutCardId]) {
    const inDir = isPositionInDirectory(employee.position);
    alerts.push({
      id: `sout_miss_${employee.id}`,
      employeeId: employee.id,
      employeeName: empName,
      type: "sout_missing",
      title: inDir ? "Нет карты СОУТ" : "Требуется карта СОУТ",
      status: "critical",
      description: inDir 
        ? `Для должности "${employee.position}" не привязана действующая карта СОУТ. Программа не может гарантировать законность освобождения от инструктажей.`
        : `Должность "${employee.position}" отсутствует в справочнике должностей. Требуется карта СОУТ и добавление должности в реестр.`
    });
  }

  if (!employee.riskMapId || !riskMaps[employee.riskMapId]) {
    alerts.push({
      id: `risk_miss_${employee.id}`,
      employeeId: employee.id,
      employeeName: empName,
      type: "risk_missing",
      title: "Отсутствует карта профрисков!",
      status: "warning",
      description: `Для позиции "${employee.position}" не заполнена Карта оценки профессиональных рисков. Это является нарушением ст. 214 и 218 ТК РФ.`
    });
  }

  // 2. Вводный инструктаж
  if (status.introductory.isOverdue) {
    alerts.push({
      id: `intro_${employee.id}`,
      employeeId: employee.id,
      employeeName: empName,
      type: "briefing",
      title: "Просрочен вводный инструктаж!",
      status: "critical",
      description: `Сотрудник принят на работу ${employee.hireDate}, но вводный инструктаж не зафиксирован в системе.`
    });
  }

  // 3. Инструктаж на рабочем месте
  if (status.workplace.required && status.workplace.isOverdue) {
    alerts.push({
      id: `workplace_${employee.id}`,
      employeeId: employee.id,
      employeeName: empName,
      type: "briefing",
      title: "Срок инструктажа на рабочем месте истек",
      dueDate: status.workplace.nextDate,
      status: "critical",
      description: status.workplace.lastDate 
        ? `Прошлый инструктаж пройден ${status.workplace.lastDate}. Следующий требовался до ${status.workplace.nextDate}.`
        : `Первичный инструктаж на рабочем месте не пройден при приеме на работу.`
    });
  } else if (status.workplace.required && status.workplace.nextDate) {
    const days = daysUntil(status.workplace.nextDate);
    if (days >= 0 && days <= 30) {
      alerts.push({
        id: `workplace_warn_${employee.id}`,
        employeeId: employee.id,
        employeeName: empName,
        type: "briefing",
        title: "Истекает срок повторного инструктажа",
        dueDate: status.workplace.nextDate,
        status: "warning",
        description: `Осталось дней: ${days}. Необходимо провести повторный инструктаж до ${status.workplace.nextDate}.`
      });
    }
  }

  // 4. Программа А
  if (status.programA.required && status.programA.isOverdue) {
    alerts.push({
      id: `progA_${employee.id}`,
      employeeId: employee.id,
      employeeName: empName,
      type: "training",
      title: "Просрочена Программа А (Общие вопросы ОТ)",
      dueDate: status.programA.nextDate,
      status: "critical",
      description: `Требуется обучение раз в 3 года для руководителей. Срок истек.`
    });
  }

  // 5. Программа Б
  if (status.programB.required && status.programB.isOverdue) {
    alerts.push({
      id: `progB_${employee.id}`,
      employeeId: employee.id,
      employeeName: empName,
      type: "training",
      title: "Просрочена Программа Б (Вредные факторы)",
      dueDate: status.programB.nextDate,
      status: "critical",
      description: `Необходимо провести обучение безопасным методам труда во вредных условиях.`
    });
  }

  // 6. Программа В
  if (status.programC.required && status.programC.isOverdue) {
    alerts.push({
      id: `progC_${employee.id}`,
      employeeId: employee.id,
      employeeName: empName,
      type: "training",
      title: "Просрочена Программа В (Высокая опасность)",
      dueDate: status.programC.nextDate,
      status: "critical",
      description: `Срок ежегодного обучения работам повышенной опасности истек.`
    });
  }

  // 7. Первая помощь
  if (status.firstAid.required && status.firstAid.isOverdue) {
    alerts.push({
      id: `fa_${employee.id}`,
      employeeId: employee.id,
      employeeName: empName,
      type: "training",
      title: "Обучение первой помощи просрочено",
      dueDate: status.firstAid.nextDate,
      status: "warning",
      description: `Необходимо провести обучение оказанию первой помощи.`
    });
  }

  // 8. СИЗ
  if (status.ppe.required && status.ppe.isOverdue) {
    alerts.push({
      id: `ppe_${employee.id}`,
      employeeId: employee.id,
      employeeName: empName,
      type: "training",
      title: "Просрочено обучение по СИЗ",
      dueDate: status.ppe.nextDate,
      status: "warning",
      description: `Необходимо обучить сотрудника правилам ношения сложных СИЗ.`
    });
  }

  // 9. Стажировка
  if (status.internship.required) {
    if (status.internship.isOverdue) {
      alerts.push({
        id: `intern_${employee.id}`,
        employeeId: employee.id,
        employeeName: empName,
        type: "training",
        title: "Просрочена стажировка на рабочем месте!",
        dueDate: status.internship.nextDate,
        status: "critical",
        description: `Стажировка должна быть пройдена в течение 60 дней после трудоустройства (дедлайн истек ${status.internship.nextDate}).`
      });
    } else if (status.internship.internshipStatus === "Не назначена") {
      alerts.push({
        id: `intern_not_assigned_${employee.id}`,
        employeeId: employee.id,
        employeeName: empName,
        type: "training",
        title: "Стажировка не назначена",
        dueDate: status.internship.nextDate,
        status: "warning",
        description: `Для сотрудника требуется проведение стажировки при приеме на работу (дедлайн ${status.internship.nextDate}).`
      });
    }
  }

  // 10. Медосмотр
  if (status.medical.required && status.medical.isOverdue) {
    alerts.push({
      id: `med_${employee.id}`,
      employeeId: employee.id,
      employeeName: empName,
      type: "medical",
      title: "Просрочен обязательный медосмотр!",
      dueDate: status.medical.nextDate,
      status: "critical",
      description: `Работник не прошел периодический медосмотр. По закону (ст. 76 ТК РФ) вы обязаны ОТСТРАНИТЬ его от работы!`
    });
  } else if (status.medical.required && status.medical.nextDate) {
    const days = daysUntil(status.medical.nextDate);
    if (days >= 0 && days <= 45) {
      alerts.push({
        id: `med_warn_${employee.id}`,
        employeeId: employee.id,
        employeeName: empName,
        type: "medical",
        title: "Приближается срок медосмотра",
        dueDate: status.medical.nextDate,
        status: "warning",
        description: `Осталось дней: ${days}. Направьте сотрудника на медосмотр до ${status.medical.nextDate}.`
      });
    }
  }

  return alerts;
}

export interface SOUTClassInfo {
  shortClass: string;
  name: string;
  description: string;
  compensation: string;
  badgeClass: string;
}

export function getSOUTClassInfo(soutClass: SOUTClass | string | undefined): SOUTClassInfo {
  if (!soutClass) {
    return {
      shortClass: "-",
      name: "Нет данных",
      description: "Данные о СОУТ отсутствуют",
      compensation: "Нет сведений о компенсациях",
      badgeClass: "bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-900 dark:border-slate-800"
    };
  }

  const str = typeof soutClass === "string" ? soutClass : String(soutClass);
  
  if (str.includes("3.1")) {
    return {
      shortClass: "3.1",
      name: "Класс 3.1 — Вредный (1 степени)",
      description: "Факторы превышают нормативы, вызывают функциональные изменения, восстанавливаемые при более длительном отдыхе, чем до следующей смены.",
      compensation: "доп.отпуск от 7 дней ИЛИ повышение оклада 4%",
      badgeClass: "bg-amber-500/10 text-amber-600 border-amber-500/20 dark:text-amber-400 dark:border-amber-500/10"
    };
  }
  if (str.includes("3.2")) {
    return {
      shortClass: "3.2",
      name: "Класс 3.2 — Вредный (2 степени)",
      description: "Стойкие функциональные изменения, рост профзаболеваний легкой степени после 15 лет работы.",
      compensation: "доп.отпуск от 7 дней И повышение оклада 4%",
      badgeClass: "bg-orange-500/10 text-orange-600 border-orange-500/20 dark:text-orange-400 dark:border-orange-500/10"
    };
  }
  if (str.includes("3.3")) {
    return {
      shortClass: "3.3",
      name: "Класс 3.3 — Вредный (3 степени)",
      description: "Рост профзаболеваний средней и легкой степени, временная утрата трудоспособности.",
      compensation: "доп.отпуск от 7 дней И повышение 4% И сокращённая рабочая неделя до 36 ч",
      badgeClass: "bg-red-500/10 text-red-600 border-red-500/20 dark:text-red-400 dark:border-red-500/10"
    };
  }
  if (str.includes("3.4")) {
    return {
      shortClass: "3.4",
      name: "Класс 3.4 — Вредный (4 степени)",
      description: "Выраженные формы профзаболеваний, значительный рост хронических заболеваний.",
      compensation: "доп.отпуск от 7 дней И повышение 4% И сокращённая рабочая неделя до 36 ч + обязательные медосмотры",
      badgeClass: "bg-red-950/20 text-red-800 border-red-900/30 dark:bg-red-950/40 dark:text-red-400 dark:border-red-900/40"
    };
  }
  if (str.includes("4")) {
    return {
      shortClass: "4",
      name: "Класс 4 — Опасный",
      description: "Воздействие факторов создает угрозу жизни в течение рабочего дня. Высокий риск развития острых профессиональных поражений.",
      compensation: "доп.отпуск от 7 дней И повышение 4% И сокращённая рабочая неделя до 36 ч + обязательные медосмотры + отстранение от работ без СИЗ",
      badgeClass: "bg-slate-950 text-red-500 border-red-600 font-bold dark:bg-black dark:border-red-900"
    };
  }
  if (str.includes("1")) {
    return {
      shortClass: "1",
      name: "Класс 1 — Оптимальный",
      description: "Воздействие вредных факторов отсутствует или не превышает уровни принятые как безопасные. Здоровье работника сохраняется.",
      compensation: "нет дополнительных компенсаций",
      badgeClass: "bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-900/40 dark:text-slate-400 dark:border-slate-800"
    };
  }
  // По умолчанию класс 2
  return {
    shortClass: "2",
    name: "Класс 2 — Допустимый",
    description: "Факторы среды и трудового процесса не превышают установленных нормативов. Изменения восстанавливаются за время отдыха.",
    compensation: "нет дополнительных компенсаций",
    badgeClass: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20 dark:text-emerald-400 dark:border-emerald-500/10"
  };
}
