import { Employee, SOUTCard, RiskMap, OSHGroup, SOUTClass, RiskLevel, OSHHistoryLog } from "../types";

export const initialSOUTCards: Record<string, SOUTCard> = {
  "sout_dir_01": {
    id: "sout_dir_01",
    positionName: "Генеральный директор",
    soutClass: SOUTClass.CLASS_2,
    soutNumber: "СОУТ-АДМ-001",
    dateAssessment: "2024-05-12",
    harmfulFactors: ["Электромагнитные поля (персональный компьютер)"]
  },
  "sout_acc_02": {
    id: "sout_acc_02",
    positionName: "Главный бухгалтер",
    soutClass: SOUTClass.CLASS_2,
    soutNumber: "СОУТ-БУХ-002",
    dateAssessment: "2024-05-12",
    harmfulFactors: ["Напряженность зрительного анализатора"]
  },
  "sout_weld_03": {
    id: "sout_weld_03",
    positionName: "Электрогазосварщик",
    soutClass: SOUTClass.CLASS_3_2,
    soutNumber: "СОУТ-ПРО-105",
    dateAssessment: "2023-11-20",
    harmfulFactors: ["Аэрозоли преимущественно фиброгенного действия (сварочный аэрозоль)", "Ультрафиолетовое излучение", "Шум", "Тепловое излучение"]
  },
  "sout_driver_04": {
    id: "sout_driver_04",
    positionName: "Водитель погрузчика",
    soutClass: SOUTClass.CLASS_2,
    soutNumber: "СОУТ-СКЛ-012",
    dateAssessment: "2025-02-15",
    harmfulFactors: ["Общая вибрация", "Шум", "Оксид углерода"]
  },
  "sout_eng_05": {
    id: "sout_eng_05",
    positionName: "Инженер-конструктор",
    soutClass: SOUTClass.CLASS_1,
    soutNumber: "СОУТ-КБ-007",
    dateAssessment: "2024-05-12",
    harmfulFactors: []
  },
  "sout_turner_06": {
    id: "sout_turner_06",
    positionName: "Токарь",
    soutClass: SOUTClass.CLASS_3_1,
    soutNumber: "СОУТ-МЕХ-044",
    dateAssessment: "2023-11-20",
    harmfulFactors: ["Шум", "Локальная вибрация", "Смазочно-охлаждающие жидкости"]
  }
};

export const initialRiskMaps: Record<string, RiskMap> = {
  "risk_dir_01": {
    id: "risk_dir_01",
    positionName: "Генеральный директор",
    riskLevel: RiskLevel.LOW,
    hazards: ["Падение из-за поскальзывания на ровной поверхности", "Зрительное утомление"],
    measures: ["Своевременная уборка пола", "Регулярные перерывы в работе с ПК"]
  },
  "risk_acc_02": {
    id: "risk_acc_02",
    positionName: "Главный бухгалтер",
    riskLevel: RiskLevel.LOW,
    hazards: ["Падение из-за спотыкания о провода", "Психоэмоциональное напряжение"],
    measures: ["Кабель-менеджмент под столами", "Соблюдение режима труда и отдыха"]
  },
  "risk_weld_03": {
    id: "risk_weld_03",
    positionName: "Электрогазосварщик",
    riskLevel: RiskLevel.HIGH,
    hazards: ["Ожог расплавленным металлом или искрами", "Поражение электрическим током", "Падение с высоты", "Ингаляционное отравление газами"],
    measures: ["Использование термостойких костюмов и щитка типа 'Хамелеон'", "Заземление сварочного оборудования", "Обязательное применение СИЗ от падения на высоте > 1.8м", "Работа под приточно-вытяжной вентиляцией"]
  },
  "risk_driver_04": {
    id: "risk_driver_04",
    positionName: "Водитель погрузчика",
    riskLevel: RiskLevel.MODERATE,
    hazards: ["Столкновение с другими транспортными средствами или наезд на пешехода", "Опрокидывание погрузчика", "Зажатие грузом"],
    measures: ["Соблюдение скоростного режима (не более 5 км/ч в цехе)", "Обязательное пристегивание ремнем безопасности", "Ограничение высоты подъема груза при движении"]
  },
  "risk_eng_05": {
    id: "risk_eng_05",
    positionName: "Инженер-конструктор",
    riskLevel: RiskLevel.LOW,
    hazards: ["Поражение эл. током от неисправной оргтехники", "Статическая нагрузка"],
    measures: ["Проверка целостности розеток и шнуров", "Эргономичное кресло"]
  },
  "risk_turner_06": {
    id: "risk_turner_06",
    positionName: "Токарь",
    riskLevel: RiskLevel.HIGH,
    hazards: ["Затягивание одежды или волос в крутящиеся части станка", "Травмирование отлетающей стружкой", "Порез рук об острые кромки деталей"],
    measures: ["Запрет работы в перчатках, плотное застегивание манжет", "Использование защитного экрана станка и очков", "Очистка станка от стружки только специальным крючком"]
  }
};

export const initialEmployees: Employee[] = [];

export const initialHistoryLogs: OSHHistoryLog[] = [];
