import { PositionDictEntry, OSHGroup, SOUTClass } from "../types";

export const defaultPositionsDirectory: PositionDictEntry[] = [
  {
    id: "pos_dir_01",
    positionName: "Генеральный директор",
    soutClass: SOUTClass.CLASS_2,
    harmfulFactors: ["Электромагнитные поля (персональный компьютер)"],
    needsMedical: false,
    medicalPeriodicity: 0,
    otGroup: OSHGroup.MANAGER
  },
  {
    id: "pos_acc_02",
    positionName: "Главный бухгалтер",
    soutClass: SOUTClass.CLASS_2,
    harmfulFactors: ["Напряженность зрительного анализатора"],
    needsMedical: false,
    medicalPeriodicity: 0,
    otGroup: OSHGroup.OFFICE
  },
  {
    id: "pos_weld_03",
    positionName: "Электрогазосварщик",
    soutClass: SOUTClass.CLASS_3_2,
    harmfulFactors: [
      "Аэрозоли преимущественно фиброгенного действия (сварочный аэрозоль)",
      "Ультрафиолетовое излучение",
      "Шум",
      "Тепловое излучение"
    ],
    needsMedical: true,
    medicalPeriodicity: 12,
    otGroup: OSHGroup.WORKER
  },
  {
    id: "pos_driver_04",
    positionName: "Водитель погрузчика",
    soutClass: SOUTClass.CLASS_2,
    harmfulFactors: ["Общая вибрация", "Шум", "Оксид углерода"],
    needsMedical: true,
    medicalPeriodicity: 12,
    otGroup: OSHGroup.WORKER
  },
  {
    id: "pos_eng_05",
    positionName: "Инженер-конструктор",
    soutClass: SOUTClass.CLASS_1,
    harmfulFactors: [],
    needsMedical: false,
    medicalPeriodicity: 0,
    otGroup: OSHGroup.SPECIALIST
  },
  {
    id: "pos_turner_06",
    positionName: "Токарь",
    soutClass: SOUTClass.CLASS_3_1,
    harmfulFactors: ["Шум", "Локальная вибрация", "Смазочно-охлаждающие жидкости"],
    needsMedical: true,
    medicalPeriodicity: 12,
    otGroup: OSHGroup.WORKER
  },
  {
    id: "pos_office_07",
    positionName: "Офис-менеджер",
    soutClass: SOUTClass.CLASS_2,
    harmfulFactors: [],
    needsMedical: false,
    medicalPeriodicity: 0,
    otGroup: OSHGroup.OFFICE
  },
  {
    id: "pos_sysadmin_08",
    positionName: "Системный администратор",
    soutClass: SOUTClass.CLASS_2,
    harmfulFactors: [],
    needsMedical: false,
    medicalPeriodicity: 0,
    otGroup: OSHGroup.SPECIALIST
  }
];
