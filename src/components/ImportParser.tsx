import React, { useState, useRef } from "react";
import * as XLSX from "xlsx";
import { Employee, OSHGroup } from "../types";
import { 
  FileSpreadsheet, 
  Upload, 
  AlertCircle, 
  CheckCircle, 
  UserPlus, 
  Download, 
  Trash2, 
  ArrowRight,
  Info,
  Calendar,
  Check,
  UserCheck,
  Settings,
  HelpCircle,
  BarChart3
} from "lucide-react";

interface ImportParserProps {
  onImport: (newEmployees: Employee[], availableFields?: string[]) => void;
  existingPositions: string[];
}

interface ExpectedField {
  key: string;
  label: string;
  synonyms: string[];
}

interface InteractiveQuestion {
  id: string;
  colName: string;
  colIdx: number;
  fieldKey: string;
  fieldLabel: string;
  message: string;
}

interface ImportStatistics {
  totalImported: number;
  stats: Record<string, { filled: number; empty: number }>;
}

const EXPECTED_FIELDS: ExpectedField[] = [
  { key: "lastName", label: "Фамилия", synonyms: ["фамилия", "фам", "surname", "last name", "ф.", "f."] },
  { key: "firstName", label: "Имя", synonyms: ["имя", "first name", "name", "и.", "i."] },
  { key: "middleName", label: "Отчество", synonyms: ["отчество", "отч", "middle name", "о.", "o.", "patronymic"] },
  { key: "fullName", label: "ФИО (одной колонкой)", synonyms: ["фио", "сотрудник", "фио сотрудника", "fio", "full name", "ф.и.о.", "работник"] },
  { key: "department", label: "Отдел/Подразделение", synonyms: ["подразделение", "отдел", "департамент", "department", "dept", "цех"] },
  { key: "position", label: "Должность", synonyms: ["должность", "position", "job", "профессия", "специальность", "post"] },
  { key: "birthDate", label: "Дата рождения", synonyms: ["рождения", "дата рождения", "birth", "dob", "д.р."] },
  { key: "hireDate", label: "Дата приема", synonyms: ["прием", "дата приема", "дата приёма", "hire date", "date of hire", "принят"] },
  { key: "tabNumber", label: "Табельный номер", synonyms: ["табельный", "табельный номер", "таб", "таб. номер", "tab number", "tab", "таб №"] },
  { key: "lastIntroductoryDate", label: "Вводный инструктаж", synonyms: ["вводный", "вводного", "introductory", "вводный инструктаж"] },
  { key: "lastWorkplaceDate", label: "Инструктаж на рабочем месте", synonyms: ["первичный", "рабочем месте", "инструктаж на рм", "инструктаж на рабочем месте", "повторный"] },
  { key: "lastProgramADate", label: "Обучение Программа А", synonyms: ["программа а", "обучение а", "program a"] },
  { key: "lastProgramBDate", label: "Обучение Программа Б", synonyms: ["программа б", "обучение б", "program b"] },
  { key: "lastProgramCDate", label: "Обучение Программа В", synonyms: ["программа в", "программа c", "program c"] },
  { key: "lastFirstAidDate", label: "Первая помощь", synonyms: ["первая помощь", "first aid", "пмп", "оказание первой помощи"] },
  { key: "lastPpeDate", label: "Использование СИЗ", synonyms: ["сиз", "применение сиз", "ppe", "использование сиз"] },
  { key: "lastInternshipDate", label: "Стажировка", synonyms: ["стажировка", "internship"] },
  { key: "lastMedicalDate", label: "Медосмотр при приеме", synonyms: ["медосмотр", "medical", "медицинский осмотр", "вх.осмотр", "вхосмотр", "входной медосмотр"] },
];

export default function ImportParser({ onImport, existingPositions }: ImportParserProps) {
  const [file, setFile] = useState<File | null>(null);
  const [fileState, setFileState] = useState<"idle" | "analyzing" | "imported">("idle");
  
  // Табличные данные
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<any[][]>([]);
  const [mappedColumns, setMappedColumns] = useState<Record<string, number>>({});
  
  // Опросы для нетипичных заголовков
  const [questions, setQuestions] = useState<InteractiveQuestion[]>([]);
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  
  // Результат
  const [preview, setPreview] = useState<(Partial<Employee> & { briefingCount?: number })[]>([]);
  const [statSummary, setStatSummary] = useState<ImportStatistics | null>(null);
  
  const [dragActive, setDragActive] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [showHelper, setShowHelper] = useState(true);
  const [showManualMapping, setShowManualMapping] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Вспомогательная функция парсинга дат из Excel
  const parseExcelDate = (val: any, fallback?: string): string | undefined => {
    if (val === null || val === undefined || String(val).trim() === "") {
      return fallback;
    }
    
    // Если число (внутренний формат дат Excel)
    if (typeof val === "number") {
      const date = new Date(Math.round((val - 25569) * 86400 * 1000));
      if (!isNaN(date.getTime())) {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, "0");
        const d = String(date.getDate()).padStart(2, "0");
        return `${y}-${m}-${d}`;
      }
    }
    
    // Если объект Date
    if (val instanceof Date) {
      if (!isNaN(val.getTime())) {
        const y = val.getFullYear();
        const m = String(val.getMonth() + 1).padStart(2, "0");
        const d = String(val.getDate()).padStart(2, "0");
        return `${y}-${m}-${d}`;
      }
    }

    // Если это строка
    const str = String(val).trim();
    if (str === "") return fallback;
    
    // Попытка спарсить ДД.ММ.ГГГГ
    const dmyMatch = str.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
    if (dmyMatch) {
      return `${dmyMatch[3]}-${dmyMatch[2].padStart(2, "0")}-${dmyMatch[1].padStart(2, "0")}`;
    }
    
    // Попытка спарсить ГГГГ-ММ-ДД
    const ymdMatch = str.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})$/);
    if (ymdMatch) {
      return `${ymdMatch[1]}-${ymdMatch[2].padStart(2, "0")}-${ymdMatch[3].padStart(2, "0")}`;
    }

    // Попытка спарсить стандартный формат Date.parse
    const ts = Date.parse(str);
    if (!isNaN(ts)) {
      const parsedD = new Date(ts);
      const y = parsedD.getFullYear();
      const m = String(parsedD.getMonth() + 1).padStart(2, "0");
      const d = String(parsedD.getDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    }

    return fallback;
  };

  // Метод обработки и парсинга загруженных файлов (сначала читает заголовки и выводит)
  const processFiles = async (selectedFiles: FileList | File[]) => {
    setErrorMsg("");
    setSuccessMsg("");
    const fileList = Array.from(selectedFiles);
    if (fileList.length === 0) return;

    const selectedFile = fileList[0];
    setFile(selectedFile);

    try {
      const data = await selectedFile.arrayBuffer();
      if (!data) {
        setErrorMsg("Не удалось прочитать содержимое файла.");
        return;
      }

      const workbook = XLSX.read(data, { type: "array" });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const parsedRows = XLSX.utils.sheet_to_json<any[]>(worksheet, { header: 1 });
      
      if (parsedRows.length < 1) {
        setErrorMsg("Выбранный файл пуст.");
        return;
      }

      // 1. Читаем все заголовки колонок
      const rawHeaders = parsedRows[0].map((h: any) => String(h || "").trim());
      setHeaders(rawHeaders);
      setRows(parsedRows);

      // 2. Умное сопоставление по синонимам
      const initialMappings: Record<string, number> = {};
      EXPECTED_FIELDS.forEach(field => {
        const idx = rawHeaders.findIndex((h: string) => {
          const hLower = h.toLowerCase().trim();
          return field.synonyms.some(syn => {
            const synLower = syn.toLowerCase().trim();
            return hLower === synLower || hLower.includes(synLower) || hLower.startsWith(synLower);
          });
        });
        if (idx !== -1) {
          initialMappings[field.key] = idx;
        }
      });

      setMappedColumns(initialMappings);

      // Находим нераспознанные колонки листа
      const mappedIndices = new Set(Object.values(initialMappings));
      const unmappedCols = rawHeaders
        .map((name, idx) => ({ name: name.trim(), idx }))
        .filter(col => !mappedIndices.has(col.idx) && col.name !== "");

      // Находим ожидаемые поля, которые не были сопоставлены автоматически
      const missingExpectedFields = EXPECTED_FIELDS.filter(f => initialMappings[f.key] === undefined);

      // 3. Формируем интерактивные вопросы
      const generatedQuestions: InteractiveQuestion[] = [];
      unmappedCols.forEach(col => {
        const colLower = col.name.toLowerCase();
        
        // Медосмотр / Входной осмотр
        if (colLower.includes("осмотр") || colLower.includes("вх")) {
          const hasMissingMed = missingExpectedFields.some(f => f.key === "lastMedicalDate");
          if (hasMissingMed) {
            generatedQuestions.push({
              id: `q_med_${col.idx}`,
              colName: col.name,
              colIdx: col.idx,
              fieldKey: "lastMedicalDate",
              fieldLabel: "медосмотр при приёме",
              message: `Колонка '${col.name}' — это медосмотр при приёме?`
            });
          }
        }
        
        // Дата рождения
        else if (colLower.includes("рожд") || colLower.includes("рождения") || colLower.includes("д.р.")) {
          const hasMissingBirth = missingExpectedFields.some(f => f.key === "birthDate");
          if (hasMissingBirth) {
            generatedQuestions.push({
              id: `q_birth_${col.idx}`,
              colName: col.name,
              colIdx: col.idx,
              fieldKey: "birthDate",
              fieldLabel: "дата рождения",
              message: `Колонка '${col.name}' — это дата рождения?`
            });
          }
        }

        // Дата приема
        else if (colLower.includes("прием") || colLower.includes("приём") || colLower.includes("принят")) {
          const hasMissingHire = missingExpectedFields.some(f => f.key === "hireDate");
          if (hasMissingHire) {
            generatedQuestions.push({
              id: `q_hire_${col.idx}`,
              colName: col.name,
              colIdx: col.idx,
              fieldKey: "hireDate",
              fieldLabel: "дата приема на работу",
              message: `Колонка '${col.name}' — это дата приема?`
            });
          }
        }

        // Табельный номер
        else if (colLower.includes("таб") || colLower.includes("номер")) {
          const hasMissingTab = missingExpectedFields.some(f => f.key === "tabNumber");
          if (hasMissingTab) {
            generatedQuestions.push({
              id: `q_tab_${col.idx}`,
              colName: col.name,
              colIdx: col.idx,
              fieldKey: "tabNumber",
              fieldLabel: "табельный номер",
              message: `Колонка '${col.name}' — это табельный номер сотрудников?`
            });
          }
        }
      });

      setQuestions(generatedQuestions);
      setCurrentQuestionIdx(0);
      setFileState("analyzing");
    } catch (err: any) {
      console.error(err);
      setErrorMsg(`Ошибка разбора файла: ${err?.message || err}`);
    }
  };

  const handleAnswerQuestion = (answer: boolean) => {
    const q = questions[currentQuestionIdx];
    if (answer) {
      setMappedColumns(prev => ({
        ...prev,
        [q.fieldKey]: q.colIdx
      }));
    }
    setCurrentQuestionIdx(prev => prev + 1);
  };

  const executeImport = () => {
    if (rows.length < 2) return;
    
    const finalPreview: (Partial<Employee> & { briefingCount?: number })[] = [];
    
    // Статистика заполняемости полей (Золотое Правило)
    const stats: Record<string, { filled: number; empty: number }> = {
      birthDate: { filled: 0, empty: 0 },
      hireDate: { filled: 0, empty: 0 },
      tabNumber: { filled: 0, empty: 0 },
      lastIntroductoryDate: { filled: 0, empty: 0 },
      lastWorkplaceDate: { filled: 0, empty: 0 },
      lastProgramADate: { filled: 0, empty: 0 },
      lastProgramBDate: { filled: 0, empty: 0 },
      lastProgramCDate: { filled: 0, empty: 0 },
      lastFirstAidDate: { filled: 0, empty: 0 },
      lastPpeDate: { filled: 0, empty: 0 },
      lastInternshipDate: { filled: 0, empty: 0 },
      lastMedicalDate: { filled: 0, empty: 0 },
    };

    let totalImported = 0;

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      if (!row || row.length === 0) continue;

      // 1. Сборка ФИО (из отдельных колонок Фамилия+Имя+Отчество или ФИО одной колонкой)
      let fullName = "";
      const lnIdx = mappedColumns["lastName"];
      const fnIdx = mappedColumns["firstName"];
      const mnIdx = mappedColumns["middleName"];
      const fullIdx = mappedColumns["fullName"];

      const ln = lnIdx !== undefined && row[lnIdx] ? String(row[lnIdx]).trim() : "";
      const fn = fnIdx !== undefined && row[fnIdx] ? String(row[fnIdx]).trim() : "";
      const mn = mnIdx !== undefined && row[mnIdx] ? String(row[mnIdx]).trim() : "";

      if (ln || fn || mn) {
        fullName = [ln, fn, mn].filter(Boolean).join(" ");
      } else if (fullIdx !== undefined && row[fullIdx]) {
        fullName = String(row[fullIdx]).trim();
      } else {
        fullName = row[0] ? String(row[0]).trim() : "";
      }

      if (!fullName) continue;

      // Отдел / Подразделение
      const deptIdx = mappedColumns["department"];
      const department = deptIdx !== undefined && row[deptIdx] ? String(row[deptIdx]).trim() : "";

      // Должность
      const posIdx = mappedColumns["position"];
      const position = posIdx !== undefined && row[posIdx] ? String(row[posIdx]).trim() : "";

      // Совместитель
      const extIdx = mappedColumns["isExternal"];
      const extRaw = extIdx !== undefined && row[extIdx] ? String(row[extIdx]).trim().toLowerCase() : "";
      const isExternal = extRaw === "да" || extRaw === "yes" || extRaw === "true" || extRaw === "1" || extRaw === "совместитель";

      // ЗОЛОТОЕ ПРАВИЛО: Нет даты рождения в таблице → пусто
      const bIdx = mappedColumns["birthDate"];
      const birthDate = bIdx !== undefined ? (parseExcelDate(row[bIdx]) || "") : "";

      // ЗОЛОТОЕ ПРАВИЛО: Нет даты приема -> пусто, не подставляем дефолт
      const hireIdx = mappedColumns["hireDate"];
      const hireDate = hireIdx !== undefined ? (parseExcelDate(row[hireIdx]) || "") : "";

      // Табельный номер
      const tabIdx = mappedColumns["tabNumber"];
      const tabNumber = tabIdx !== undefined && row[tabIdx] ? String(row[tabIdx]).trim() : "";

      // Дата увольнения
      const dismissalIdx = mappedColumns["dismissalDate"];
      const dismissalDate = dismissalIdx !== undefined ? parseExcelDate(row[dismissalIdx]) : undefined;
      const statusVal = dismissalDate ? "dismissed" : "active";

      // Определение пола строго по окончанию отчества
      let gender: "М" | "Ж" = "М";
      const genIdx = mappedColumns["gender"];
      if (mn) {
        const mnLower = mn.toLowerCase();
        if (mnLower.endsWith("ович") || mnLower.endsWith("евич") || mnLower.endsWith("ич")) {
          gender = "М";
        } else if (mnLower.endsWith("овна") || mnLower.endsWith("евна") || mnLower.endsWith("инична")) {
          gender = "Ж";
        }
      } else if (genIdx !== undefined && row[genIdx]) {
        const gRaw = String(row[genIdx]).toLowerCase();
        if (gRaw.startsWith("ж") || gRaw.startsWith("f") || gRaw === "female" || gRaw === "w") {
          gender = "Ж";
        }
      } else {
        // Резерв по ФИО
        const parts = fullName.split(" ");
        const patronymic = parts.length >= 3 ? parts[2] : "";
        if (patronymic) {
          const patLower = patronymic.toLowerCase();
          if (patLower.endsWith("ович") || patLower.endsWith("евич") || patLower.endsWith("ич")) {
            gender = "М";
          } else if (patLower.endsWith("овна") || patLower.endsWith("евна") || patLower.endsWith("инична")) {
            gender = "Ж";
          }
        }
      }

      // Группа обучения (Категория ОТ)
      let group = OSHGroup.WORKER;
      const grpIdx = mappedColumns["group"];
      if (grpIdx !== undefined && row[grpIdx]) {
        const rawGrp = String(row[grpIdx]).toLowerCase();
        if (rawGrp.includes("офис") || rawGrp.includes("office") || rawGrp.includes("кабинет")) {
          group = OSHGroup.OFFICE;
        } else if (rawGrp.includes("руковод") || rawGrp.includes("директор") || rawGrp.includes("manager") || rawGrp.includes("начальник") || rawGrp.includes("управлен")) {
          group = OSHGroup.MANAGER;
        } else if (rawGrp.includes("специал") || rawGrp.includes("инженер") || rawGrp.includes("specialist") || rawGrp.includes("техн")) {
          group = OSHGroup.SPECIALIST;
        } else if (rawGrp.includes("рабоч") || rawGrp.includes("worker") || rawGrp.includes("линейн") || rawGrp.includes("персонал")) {
          group = OSHGroup.WORKER;
        } else {
          group = autoDetectGroup(position);
        }
      } else {
        group = autoDetectGroup(position);
      }

      // ЗОЛОТОЕ ПРАВИЛО: Нет данных по инструктажам → пусто, не выдумывать даты
      const introIdx = mappedColumns["lastIntroductoryDate"];
      const wpIdx = mappedColumns["lastWorkplaceDate"];
      const prAIdx = mappedColumns["lastProgramADate"];
      const prBIdx = mappedColumns["lastProgramBDate"];
      const prCIdx = mappedColumns["lastProgramCDate"];
      const faIdx = mappedColumns["lastFirstAidDate"];
      const ppeIdx = mappedColumns["lastPpeDate"];
      const internIdx = mappedColumns["lastInternshipDate"];
      const medIdx = mappedColumns["lastMedicalDate"];

      const lastIntroductoryDate = introIdx !== undefined ? parseExcelDate(row[introIdx]) : undefined;
      const lastWorkplaceDate = wpIdx !== undefined ? parseExcelDate(row[wpIdx]) : undefined;
      const lastProgramADate = prAIdx !== undefined ? parseExcelDate(row[prAIdx]) : undefined;
      const lastProgramBDate = prBIdx !== undefined ? parseExcelDate(row[prBIdx]) : undefined;
      const lastProgramCDate = prCIdx !== undefined ? parseExcelDate(row[prCIdx]) : undefined;
      const lastFirstAidDate = faIdx !== undefined ? parseExcelDate(row[faIdx]) : undefined;
      const lastPpeDate = ppeIdx !== undefined ? parseExcelDate(row[ppeIdx]) : undefined;
      const lastInternshipDate = internIdx !== undefined ? parseExcelDate(row[internIdx]) : undefined;
      const lastMedicalDate = medIdx !== undefined ? parseExcelDate(row[medIdx]) : undefined;

      // Обновление статистики
      if (birthDate) stats.birthDate.filled++; else stats.birthDate.empty++;
      if (hireDate) stats.hireDate.filled++; else stats.hireDate.empty++;
      if (tabNumber) stats.tabNumber.filled++; else stats.tabNumber.empty++;
      if (lastIntroductoryDate) stats.lastIntroductoryDate.filled++; else stats.lastIntroductoryDate.empty++;
      if (lastWorkplaceDate) stats.lastWorkplaceDate.filled++; else stats.lastWorkplaceDate.empty++;
      if (lastProgramADate) stats.lastProgramADate.filled++; else stats.lastProgramADate.empty++;
      if (lastProgramBDate) stats.lastProgramBDate.filled++; else stats.lastProgramBDate.empty++;
      if (lastProgramCDate) stats.lastProgramCDate.filled++; else stats.lastProgramCDate.empty++;
      if (lastFirstAidDate) stats.lastFirstAidDate.filled++; else stats.lastFirstAidDate.empty++;
      if (lastPpeDate) stats.lastPpeDate.filled++; else stats.lastPpeDate.empty++;
      if (lastInternshipDate) stats.lastInternshipDate.filled++; else stats.lastInternshipDate.empty++;
      if (lastMedicalDate) stats.lastMedicalDate.filled++; else stats.lastMedicalDate.empty++;

      let bCount = 0;
      if (lastIntroductoryDate) bCount++;
      if (lastWorkplaceDate) bCount++;
      if (lastProgramADate) bCount++;
      if (lastProgramBDate) bCount++;
      if (lastProgramCDate) bCount++;
      if (lastFirstAidDate) bCount++;
      if (lastPpeDate) bCount++;
      if (lastInternshipDate) bCount++;
      if (lastMedicalDate) bCount++;

      finalPreview.push({
        id: `emp_imported_${Date.now()}_${i}_${Math.random().toString(36).substring(2, 7)}`,
        fullName,
        department,
        position,
        birthDate,
        hireDate,
        dismissalDate,
        gender,
        group,
        status: statusVal,
        isExternal,
        tabNumber,
        lastIntroductoryDate,
        lastWorkplaceDate,
        lastProgramADate,
        lastProgramBDate,
        lastProgramCDate,
        lastFirstAidDate,
        lastPpeDate,
        lastInternshipDate,
        lastMedicalDate,
        briefingCount: bCount
      });

      totalImported++;
    }

    setPreview(finalPreview);
    setStatSummary({
      totalImported,
      stats
    });
    setFileState("imported");
    setSuccessMsg(`Распознано записей в файле: ${totalImported}. Ознакомьтесь с честной статистикой ниже перед загрузкой в систему!`);
  };

  const autoDetectGroup = (position: string): OSHGroup => {
    const posLower = position.toLowerCase();
    if (
      posLower.includes("директор") || 
      posLower.includes("руководитель") || 
      posLower.includes("начальник") || 
      posLower.includes("управляющий") || 
      posLower.includes("президент") ||
      posLower.includes("заведующий") ||
      posLower.includes("мастер")
    ) {
      return OSHGroup.MANAGER;
    }
    
    if (
      posLower.includes("бухгалтер") || 
      posLower.includes("секретарь") || 
      posLower.includes("кадровик") || 
      posLower.includes("юрист") ||
      posLower.includes("делопроизводитель") ||
      posLower.includes("менеджер") ||
      posLower.includes("аналитик") ||
      posLower.includes("разработчик") ||
      posLower.includes("программист") ||
      posLower.includes("офис") ||
      posLower.includes("экономист") ||
      posLower.includes("администратор")
    ) {
      return OSHGroup.OFFICE;
    }
    
    if (
      posLower.includes("инженер") || 
      posLower.includes("технолог") || 
      posLower.includes("конструктор") ||
      posLower.includes("архитектор") ||
      posLower.includes("методист") ||
      posLower.includes("специалист по") ||
      posLower.includes("эксперт") ||
      posLower.includes("инспектор")
    ) {
      return OSHGroup.SPECIALIST;
    }

    return OSHGroup.WORKER;
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFiles(e.dataTransfer.files);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processFiles(e.target.files);
    }
  };

  const handleConfirmImport = () => {
    if (preview.length === 0) return;
    
    // Удаляем техническое свойство briefingCount
    const cleanedEmployees = preview.map(({ briefingCount, ...rest }) => rest as Employee);
    
    // Рассчитываем реально найденные колонки
    const detectedFields: string[] = ["fullName", "department", "position", "gender"];
    if (mappedColumns["birthDate"] !== undefined) detectedFields.push("birthDate");
    if (mappedColumns["hireDate"] !== undefined) detectedFields.push("hireDate");
    if (mappedColumns["tabNumber"] !== undefined) detectedFields.push("tabNumber");
    
    onImport(cleanedEmployees, detectedFields);
    setSuccessMsg(`База успешно обновлена! Добавлено сотрудников: ${cleanedEmployees.length}. Все пустые даты сохранены без искажения.`);
    setPreview([]);
    setFile(null);
    setFileState("idle");
    setStatSummary(null);
  };

  const handleClear = () => {
    setFile(null);
    setPreview([]);
    setHeaders([]);
    setRows([]);
    setMappedColumns({});
    setQuestions([]);
    setErrorMsg("");
    setSuccessMsg("");
    setFileState("idle");
    setStatSummary(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const downloadTemplate = () => {
    const wsData = [
      [
        "Фамилия",
        "Имя",
        "Отчество",
        "Должность", 
        "Подразделение", 
        "Внешний совместитель (Да/Нет)", 
        "Дата приёма", 
        "Дата рождения", 
        "Табельный номер",
        "Вводный инструктаж", 
        "Инструктаж на рабочем месте", 
        "Обучение Программа А", 
        "Обучение Программа Б", 
        "Обучение Программа В", 
        "Первая помощь", 
        "Использование СИЗ", 
        "Стажировка", 
        "Медосмотр"
      ],
      [
        "Иванов",
        "Сергей",
        "Петрович",
        "Токарь 5 разряда", 
        "Производственный цех №1", 
        "Нет",
        "2024-02-10", 
        "1985-05-15", 
        "Т-058",
        "2024-02-10", 
        "2024-02-11", 
        "", 
        "2024-02-15", 
        "2024-02-18", 
        "2024-02-20", 
        "2024-02-21", 
        "2024-02-25", 
        "2026-03-12"
      ],
      [
        "Смирнова",
        "Анна",
        "Игоревна",
        "Старший бухгалтер", 
        "Бухгалтерия", 
        "Да",
        "2025-08-01", 
        "", 
        "",
        "2025-08-01", 
        "", 
        "2025-08-10", 
        "", 
        "", 
        "2025-08-15", 
        "", 
        "", 
        ""
      ]
    ];
    
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(wsData);
    
    ws["!cols"] = [
      { wch: 15 }, // Фамилия
      { wch: 15 }, // Имя
      { wch: 15 }, // Отчество
      { wch: 22 }, // Должность
      { wch: 22 }, // Подразделение
      { wch: 18 }, // Совместитель
      { wch: 15 }, // Дата приема
      { wch: 15 }, // Дата рождения
      { wch: 15 }, // Табельный номер
      { wch: 22 }, // Вводный
      { wch: 24 }, // На рабочем месте
      { wch: 22 }, // А
      { wch: 22 }, // Б
      { wch: 22 }, // В
      { wch: 18 }, // Первая помощь
      { wch: 18 }, // СИЗ
      { wch: 16 }, // Стажировка
      { wch: 16 }  // Медосмотр
    ];
    
    XLSX.utils.book_append_sheet(wb, ws, "Шаблон импорта");
    XLSX.writeFile(wb, "shablon_sotrudnikov.xlsx");
  };

  // Вычисление списков найденных и пропущенных колонок для аналитики
  const getMappedColumnsAnalysis = () => {
    const found: string[] = [];
    const notFound: string[] = [];
    
    EXPECTED_FIELDS.forEach(field => {
      const colIdx = mappedColumns[field.key];
      if (colIdx !== undefined && colIdx !== -1) {
        found.push(`${field.label} (из столбца «${headers[colIdx] || `Колонка ${colIdx + 1}`}»)`);
      } else {
        notFound.push(field.label);
      }
    });

    return { found, notFound };
  };

  const { found: foundCols, notFound: notFoundCols } = getMappedColumnsAnalysis();

  return (
    <div id="import_parser_container" className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-6 shadow-sm">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-emerald-500" />
            Интеллектуальный импорт сотрудников из Excel
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Загрузите Excel-таблицу. Программа автоматически сопоставит имена колонок, определит пол, проверит соответствие структуры и позволит настроить правила.
          </p>
        </div>
        
        <button
          onClick={downloadTemplate}
          className="text-xs text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 px-4 py-2.5 rounded-xl border border-emerald-200/50 dark:border-emerald-500/20 flex items-center gap-2 cursor-pointer font-semibold transition-all shrink-0 shadow-sm"
        >
          <Download className="w-4 h-4" />
          Скачать полный шаблон (.xlsx)
        </button>
      </div>

      {/* Зона загрузки файлов Drag and Drop */}
      {fileState === "idle" && (
        <div
          onDragEnter={handleDrag}
          onDragOver={handleDrag}
          onDragLeave={handleDrag}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all ${
            dragActive
              ? "border-emerald-500 bg-emerald-500/5 dark:bg-emerald-500/5 scale-[0.99]"
              : "border-slate-200 dark:border-slate-800 hover:border-emerald-400 dark:hover:border-emerald-500/40 hover:bg-slate-50/50 dark:hover:bg-slate-800/10"
          }`}
        >
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileInputChange}
            accept=".xlsx, .xls, .csv"
            className="hidden"
          />
          <div className="flex flex-col items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shadow-inner">
              <Upload className="w-7 h-7" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                Перетащите Excel-реестр сотрудников сюда или <span className="text-emerald-500 hover:underline">выберите на компьютере</span>
              </p>
              <p className="text-xs text-slate-400 mt-1.5 max-w-md mx-auto leading-relaxed">
                Система сопоставит столбцы, вычислит недостающие и запросит подтверждения для нетипичных заголовков.
              </p>
            </div>
          </div>
        </div>
      )}

      {file && (
        <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-xl border border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-emerald-500 text-white flex items-center justify-center font-black text-xs shadow-md">
              XLSX
            </div>
            <div>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{file.name}</p>
              <p className="text-[10px] text-slate-400 font-mono">{(file.size / 1024).toFixed(1)} КБ • Состояние: <span className="text-emerald-500 font-bold">{fileState === "analyzing" ? "Анализ структуры" : "Данные импортированы"}</span></p>
            </div>
          </div>
          <button
            onClick={handleClear}
            className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-500/10 dark:hover:bg-red-500/20 rounded-xl transition-all cursor-pointer"
            title="Сбросить и очистить"
          >
            <Trash2 className="w-4.5 h-4.5" />
          </button>
        </div>
      )}

      {/* Блок интерактивного анализа заголовков */}
      {fileState === "analyzing" && (
        <div className="border border-slate-100 dark:border-slate-800 rounded-2xl p-5 bg-slate-50/50 dark:bg-slate-950/20 space-y-5 animate-fade-in">
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Settings className="w-4 h-4 text-emerald-500" />
              Шаг 1. Анализ и сопоставление заголовков таблицы
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Мы прочитали заголовки колонок. Ознакомьтесь со списком найденных соответствий.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Найденные колонки */}
            <div className="bg-white dark:bg-slate-900 border border-emerald-500/10 rounded-xl p-4">
              <h5 className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider mb-2">
                Найдены колонки ({foundCols.length}):
              </h5>
              {foundCols.length > 0 ? (
                <ul className="space-y-1">
                  {foundCols.map((col, idx) => (
                    <li key={idx} className="text-xs text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                      {col}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-400 italic">Соответствий не найдено</p>
              )}
            </div>

            {/* Не найденные колонки */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 rounded-xl p-4">
              <h5 className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                Не найдены в таблице ({notFoundCols.length}):
              </h5>
              {notFoundCols.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {notFoundCols.map((col, idx) => (
                    <span key={idx} className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                      {col}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic">Все колонки успешно сопоставлены</p>
              )}
            </div>
          </div>

          {/* Интерактивный опросник для нестандартных колонок */}
          {questions.length > 0 && currentQuestionIdx < questions.length && (
            <div className="bg-amber-500/5 border border-amber-500/20 p-5 rounded-xl shadow-sm space-y-3.5 animate-fade-in">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h3 className="text-xs font-bold text-amber-800 dark:text-amber-400 uppercase tracking-wider mb-1">
                    Уточнение структуры (Вопрос {currentQuestionIdx + 1} из {questions.length})
                  </h3>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    Колонка <strong className="font-mono bg-white dark:bg-slate-900 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white">«{questions[currentQuestionIdx].colName}»</strong> — это {questions[currentQuestionIdx].fieldLabel}?
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 pl-8">
                <button
                  onClick={() => handleAnswerQuestion(true)}
                  className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold px-4 py-1.5 rounded-lg transition-colors cursor-pointer"
                >
                  Да
                </button>
                <button
                  onClick={() => handleAnswerQuestion(false)}
                  className="bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold px-4 py-1.5 rounded-lg transition-colors cursor-pointer"
                >
                  Нет
                </button>
              </div>
            </div>
          )}

          {/* Блок подтверждения начала импорта с вопросом "Начать импорт с этими параметрами?" */}
          <div className="bg-emerald-500/5 dark:bg-emerald-500/10 border border-emerald-500/10 dark:border-emerald-500/20 p-5 rounded-2xl space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-emerald-500" />
                  Начать импорт с этими параметрами?
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Будет построен динамический каталог сотрудников строго на основе {foundCols.length} обнаруженных столбцов. Ненайденные поля ({notFoundCols.length}) останутся пустыми согласно Золотому Правилу.
                </p>
              </div>
              <div className="flex gap-2 w-full sm:w-auto">
                <button
                  onClick={handleClear}
                  className="flex-1 sm:flex-none bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
                >
                  Сбросить
                </button>
                <button
                  onClick={executeImport}
                  className="flex-1 sm:flex-none bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-5 py-2.5 rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-emerald-600/10"
                >
                  Да, начать импорт
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="border-t border-slate-100 dark:border-slate-800/80 pt-3">
              <button
                onClick={() => setShowManualMapping(!showManualMapping)}
                className="text-xs text-slate-500 hover:text-emerald-500 dark:hover:text-emerald-400 flex items-center gap-1.5 cursor-pointer font-medium"
              >
                <HelpCircle className="w-4 h-4" />
                {showManualMapping ? "Скрыть ручное сопоставление полей" : "Показать/Изменить сопоставление столбцов вручную"}
              </button>
            </div>
          </div>

          {showManualMapping && (
            <div className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 animate-fade-in">
              <h5 className="text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">Ручная конфигурация полей</h5>
              <p className="text-[10px] text-slate-400 leading-relaxed mb-3">
                Вы можете переопределить автоматический выбор колонок для каждого ожидаемого поля сотрудника:
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3">
                {EXPECTED_FIELDS.map(field => {
                  const currentIdx = mappedColumns[field.key];
                  return (
                    <div key={field.key} className="flex items-center justify-between gap-4 py-1.5 border-b border-slate-100 dark:border-slate-900 text-xs">
                      <span className="font-medium text-slate-600 dark:text-slate-400">{field.label}</span>
                      <select
                        value={currentIdx !== undefined ? currentIdx : -1}
                        onChange={(e) => {
                          const val = parseInt(e.target.value);
                          setMappedColumns(prev => {
                            const copy = { ...prev };
                            if (val === -1) {
                              delete copy[field.key];
                            } else {
                              copy[field.key] = val;
                            }
                            return copy;
                          });
                        }}
                        className="text-xs text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg px-2.5 py-1 max-w-[180px]"
                      >
                        <option value={-1}>[ Оставить пустым ]</option>
                        {headers.map((h, idx) => (
                          <option key={idx} value={idx}>
                            Ст. {String.fromCharCode(65 + idx)}: {h || `Столбец ${idx + 1}`}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Честная статистика после завершения импорта */}
      {fileState === "imported" && statSummary && (
        <div className="bg-emerald-500/5 border border-emerald-500/10 rounded-2xl p-5 space-y-4 animate-fade-in">
          <div className="flex items-center gap-3">
            <BarChart3 className="w-5 h-5 text-emerald-500 shrink-0" />
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Шаг 2. Честная статистика импортированных данных
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Показаны точные сведения о заполняемости полей. Незаполненные ячейки остались пустыми по Золотому Правилу.
              </p>
            </div>
          </div>

          <div className="text-xs text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-100 dark:border-slate-800 font-bold">
            Загружено из файла: <span className="text-emerald-600 dark:text-emerald-400 text-sm">{statSummary.totalImported}</span> сотрудников.
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {Object.entries(statSummary.stats).map(([key, rawVal]) => {
              const field = EXPECTED_FIELDS.find(f => f.key === key);
              if (!field) return null;
              
              const val = rawVal as { filled: number; empty: number };
              const isPerfect = val.empty === 0;
              const isAllEmpty = val.filled === 0;

              return (
                <div key={key} className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-3 rounded-xl flex flex-col justify-between shadow-sm">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">{field.label}</span>
                  <div className="flex justify-between items-center mt-2 text-[11px]">
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Заполнено: {val.filled}</span>
                    <span className={isAllEmpty ? "text-amber-500 font-semibold" : "text-slate-400"}>
                      {isAllEmpty ? "пусто у всех сотрудников" : `пусто: ${val.empty}`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Сообщения об ошибках и успехе */}
      {errorMsg && (
        <div className="flex items-center justify-between gap-3 text-xs text-red-600 bg-red-500/5 p-4 rounded-xl border border-red-500/20 animate-fade-in">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 flex-shrink-0 text-red-500" />
            <span className="leading-normal">{errorMsg}</span>
          </div>
          <button
            onClick={() => setErrorMsg("")}
            className="text-red-500 hover:text-red-700 font-bold px-2.5 py-1 text-xs cursor-pointer hover:bg-red-500/10 rounded-lg transition-colors shrink-0"
          >
            Скрыть
          </button>
        </div>
      )}

      {successMsg && (
        <div className="flex items-center justify-between gap-3 text-xs text-emerald-600 bg-emerald-500/5 p-4 rounded-xl border border-emerald-500/20 animate-fade-in">
          <div className="flex items-center gap-3">
            <CheckCircle className="w-5 h-5 flex-shrink-0 text-emerald-500" />
            <span className="leading-normal">{successMsg}</span>
          </div>
          <button
            onClick={() => setSuccessMsg("")}
            className="text-emerald-500 hover:text-emerald-700 font-bold px-2.5 py-1 text-xs cursor-pointer hover:bg-emerald-500/10 rounded-lg transition-colors shrink-0"
          >
            Скрыть
          </button>
        </div>
      )}

      {/* Таблица предварительного просмотра перед окончательным сохранением */}
      {fileState === "imported" && preview.length > 0 && (
        <div className="border border-slate-100 dark:border-slate-800 rounded-2xl overflow-hidden mt-6 bg-white dark:bg-slate-900 shadow-sm animate-fade-in">
          <div className="bg-slate-50 dark:bg-slate-800/40 px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-emerald-500" />
                Предварительный просмотр импортируемых данных ({preview.length} сотрудников)
              </span>
              <p className="text-[10px] text-slate-400 mt-0.5">Все пустые ячейки зафиксированы как пустые, без автозаполнения выдуманными датами.</p>
            </div>
            <button
              onClick={handleConfirmImport}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-5 py-2.5 rounded-xl text-xs flex items-center gap-2 transition-all cursor-pointer shadow-md shadow-emerald-500/10 hover:-translate-y-0.5 active:translate-y-0"
            >
              <UserPlus className="w-4 h-4" />
              Подтвердить импорт ({preview.length} чел.)
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          
          <div className="overflow-x-auto max-h-96 custom-scrollbar">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/60 dark:bg-slate-950/40 border-b border-slate-100 dark:border-slate-800 text-slate-500 font-semibold sticky top-0 backdrop-blur">
                  <th className="p-3.5 pl-5">Таб. №</th>
                  <th className="p-3.5">ФИО</th>
                  <th className="p-3.5">Отдел / Должность</th>
                  <th className="p-3.5 text-center">Пол</th>
                  <th className="p-3.5 text-center">Рождение</th>
                  <th className="p-3.5 text-center">Прием</th>
                  <th className="p-3.5">Категория ОТ (Автоопределение)</th>
                  <th className="p-3.5 pr-5 text-center">Распознано инструктажей</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {preview.map((emp, i) => (
                  <tr key={i} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/10 transition-colors">
                    <td className="p-3.5 pl-5 font-mono text-slate-500 text-[11px]">
                      {emp.tabNumber || <span className="text-slate-300 italic">пусто</span>}
                    </td>
                    <td className="p-3.5">
                      <div className="font-bold text-slate-800 dark:text-slate-100">{emp.fullName}</div>
                    </td>
                    <td className="p-3.5">
                      <div className="text-slate-500 text-[11px]">{emp.department}</div>
                      <div className="font-medium text-slate-700 dark:text-slate-300 mt-0.5">{emp.position}</div>
                    </td>
                    <td className="p-3.5 text-center">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        emp.gender === "М" 
                           ? "bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400" 
                           : "bg-pink-50 dark:bg-pink-950/40 text-pink-600 dark:text-pink-400"
                      }`}>
                        {emp.gender}
                      </span>
                    </td>
                    <td className="p-3.5 text-center text-slate-500 font-mono text-[11px]">
                      {emp.birthDate || <span className="text-slate-300 italic">пусто</span>}
                    </td>
                    <td className="p-3.5 text-center text-slate-500 font-mono text-[11px]">
                      {emp.hireDate || <span className="text-slate-300 italic">пусто</span>}
                    </td>
                    <td className="p-3.5">
                      <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 font-bold text-[10px]">
                        {emp.group}
                      </span>
                    </td>
                    <td className="p-3.5 pr-5 text-center">
                      {(emp.briefingCount && emp.briefingCount > 0) ? (
                        <div className="flex items-center justify-center gap-1">
                          <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold">
                            {emp.briefingCount}
                          </span>
                          <span className="text-[10px] text-slate-400">дат(ы)</span>
                        </div>
                      ) : (
                        <span className="text-[10px] text-slate-400 italic">нет в файле</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          
          {/* Инструкция по результату */}
          <div className="bg-slate-50 dark:bg-slate-800/20 p-4 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 flex flex-wrap gap-x-6 gap-y-2 justify-between">
            <span className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-blue-500" />
              Распознанные даты будут загружены в личные карточки сотрудников для пересчета сроков.
            </span>
            <span className="flex items-center gap-1">
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              Готов к импорту.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
