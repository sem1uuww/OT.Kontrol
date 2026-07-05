import * as XLSX from "xlsx";
import mammoth from "mammoth";
import { SOUTCard, RiskMap, SOUTClass, RiskLevel } from "../types";

// Вспомогательная функция для распознавания класса СОУТ
export function parseSoutClass(val: string): SOUTClass {
  const s = String(val || "").toLowerCase().trim();
  if (s.includes("3.1") || s.includes("3,1") || s.includes("3-1")) return SOUTClass.CLASS_3_1;
  if (s.includes("3.2") || s.includes("3,2") || s.includes("3-2")) return SOUTClass.CLASS_3_2;
  if (s.includes("3.3") || s.includes("3,3") || s.includes("3-3")) return SOUTClass.CLASS_3_3;
  if (s.includes("3.4") || s.includes("3,4") || s.includes("3-4")) return SOUTClass.CLASS_3_4;
  if (s.includes("4") || s.includes("опасн")) return SOUTClass.CLASS_4;
  if (s.includes("1") || s.includes("оптим")) return SOUTClass.CLASS_1;
  return SOUTClass.CLASS_2; // Дефолтный допустимый класс
}

// Вспомогательная функция для распознавания уровня риска
export function parseRiskLevel(val: string): RiskLevel {
  const s = String(val || "").toLowerCase().trim();
  if (s.includes("высок") || s.includes("high")) return RiskLevel.HIGH;
  if (s.includes("экстрем") || s.includes("критич") || s.includes("extreme") || s.includes("critical")) return RiskLevel.EXTREME;
  if (s.includes("умерен") || s.includes("средн") || s.includes("moderate") || s.includes("medium")) return RiskLevel.MODERATE;
  return RiskLevel.LOW; // Дефолтный низкий уровень
}

// Вспомогательная функция парсинга дат
export function parseDateString(val: any): string {
  if (val === null || val === undefined || String(val).trim() === "") return "";
  
  if (typeof val === "number") {
    // Excel-даты
    const date = new Date(Math.round((val - 25569) * 86400 * 1000));
    if (!isNaN(date.getTime())) {
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, "0");
      const d = String(date.getDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    }
  }

  if (val instanceof Date) {
    if (!isNaN(val.getTime())) {
      const y = val.getFullYear();
      const m = String(val.getMonth() + 1).padStart(2, "0");
      const d = String(val.getDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    }
  }

  const str = String(val).trim();
  if (str === "") return "";
  
  const dmyMatch = str.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (dmyMatch) {
    return `${dmyMatch[3]}-${dmyMatch[2].padStart(2, "0")}-${dmyMatch[1].padStart(2, "0")}`;
  }
  const ymdMatch = str.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})$/);
  if (ymdMatch) {
    return `${ymdMatch[1]}-${ymdMatch[2].padStart(2, "0")}-${ymdMatch[3].padStart(2, "0")}`;
  }

  const ts = Date.parse(str);
  if (!isNaN(ts)) {
    const parsedD = new Date(ts);
    const y = parsedD.getFullYear();
    const m = String(parsedD.getMonth() + 1).padStart(2, "0");
    const d = String(parsedD.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  return "";
}

// Парсинг СОУТ карт из буфера (Excel)
export function parseSoutFromExcelBuffer(arrayBuffer: ArrayBuffer): SOUTCard[] {
  const workbook = XLSX.read(arrayBuffer, { type: "array" });
  const firstSheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<any[]>(worksheet, { header: 1 });
  
  if (rows.length < 2) return [];

  const headers = rows[0].map((h: any) => String(h || "").trim().toLowerCase());
  
  const findIndex = (keys: string[]) => {
    return headers.findIndex(h => keys.some(k => h.includes(k)));
  };

  const posIdx = findIndex(["должность", "профессия", "позиция", "рабочее место", "position", "job"]);
  const classIdx = findIndex(["класс", "класс условий", "класс соут", "class", "sout class", "условия труда"]);
  const numIdx = findIndex(["номер", "номер карты", "№ карты", "карта соут", "number", "card number", "card", "номер соут"]);
  const dateIdx = findIndex(["дата", "дата проведения", "дата оценки", "date", "date of assessment", "date assessment", "дата соут"]);
  const factorsIdx = findIndex(["факторы", "вредные факторы", "опасные факторы", "factors", "harmful factors", "вредные производственные факторы"]);

  const cards: SOUTCard[] = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.length === 0) continue;

    const positionName = posIdx !== -1 && row[posIdx] ? String(row[posIdx]).trim() : "";
    if (!positionName) continue;

    const soutClass = classIdx !== -1 && row[classIdx] ? parseSoutClass(row[classIdx]) : SOUTClass.CLASS_2;
    const soutNumber = numIdx !== -1 && row[numIdx] ? String(row[numIdx]).trim() : "";
    const dateAssessment = dateIdx !== -1 ? parseDateString(row[dateIdx]) : "";
    
    let harmfulFactors: string[] = [];
    if (factorsIdx !== -1 && row[factorsIdx]) {
      const raw = String(row[factorsIdx]);
      harmfulFactors = raw.split(/[,;\n]+/).map(f => f.trim()).filter(Boolean);
    }

    cards.push({
      id: `sout_imported_${Date.now()}_${i}`,
      positionName,
      soutClass,
      soutNumber,
      dateAssessment,
      harmfulFactors
    });
  }

  return cards;
}

// Парсинг карт Рисков из буфера (Excel)
export function parseRisksFromExcelBuffer(arrayBuffer: ArrayBuffer): RiskMap[] {
  const workbook = XLSX.read(arrayBuffer, { type: "array" });
  const firstSheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<any[]>(worksheet, { header: 1 });
  
  if (rows.length < 2) return [];

  const headers = rows[0].map((h: any) => String(h || "").trim().toLowerCase());
  
  const findIndex = (keys: string[]) => {
    return headers.findIndex(h => keys.some(k => h.includes(k)));
  };

  const posIdx = findIndex(["должность", "профессия", "позиция", "рабочее место", "position", "job"]);
  const levelIdx = findIndex(["уровень", "уровень риска", "класс риска", "level", "risk level", "уровень профессионального риска"]);
  const hazardsIdx = findIndex(["опасности", "источники опасностей", "риски", "hazards", "risks", "опасные факторы"]);
  const measuresIdx = findIndex(["меры", "меры контроля", "мероприятия", "меры снижения", "measures", "controls", "мероприятия по снижению"]);

  const maps: RiskMap[] = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.length === 0) continue;

    const positionName = posIdx !== -1 && row[posIdx] ? String(row[posIdx]).trim() : "";
    if (!positionName) continue;

    const riskLevel = levelIdx !== -1 && row[levelIdx] ? parseRiskLevel(row[levelIdx]) : RiskLevel.LOW;
    
    let hazards: string[] = [];
    if (hazardsIdx !== -1 && row[hazardsIdx]) {
      const raw = String(row[hazardsIdx]);
      hazards = raw.split(/[,;\n]+/).map(h => h.trim()).filter(Boolean);
    }

    let measures: string[] = [];
    if (measuresIdx !== -1 && row[measuresIdx]) {
      const raw = String(row[measuresIdx]);
      measures = raw.split(/[,;\n]+/).map(m => m.trim()).filter(Boolean);
    }

    maps.push({
      id: `risk_imported_${Date.now()}_${i}`,
      positionName,
      riskLevel,
      hazards,
      measures
    });
  }

  return maps;
}

// Парсинг HTML-таблиц (для Word DOCX)
function parseHtmlTablesForSout(html: string): SOUTCard[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");
  const tables = doc.querySelectorAll("table");
  const cards: SOUTCard[] = [];
  let index = 0;

  tables.forEach(table => {
    const rows = table.querySelectorAll("tr");
    if (rows.length < 2) return;

    // Определяем заголовки первой строчки
    const headers = Array.from(rows[0].querySelectorAll("td, th")).map(cell => 
      cell.textContent?.trim().toLowerCase() || ""
    );

    const findIndex = (keys: string[]) => {
      return headers.findIndex(h => keys.some(k => h.includes(k)));
    };

    const posIdx = findIndex(["должность", "профессия", "позиция", "рабочее место", "position", "job"]);
    const classIdx = findIndex(["класс", "класс условий", "класс соут", "class", "sout class", "условия труда"]);
    const numIdx = findIndex(["номер", "номер карты", "№ карты", "карта соут", "number", "card number", "card"]);
    const dateIdx = findIndex(["дата", "дата проведения", "дата оценки", "date", "date of assessment", "date assessment"]);
    const factorsIdx = findIndex(["факторы", "вредные факторы", "опасные факторы", "factors", "harmful factors"]);

    for (let i = 1; i < rows.length; i++) {
      const cells = rows[i].querySelectorAll("td");
      if (cells.length === 0) continue;

      const getCellVal = (idx: number) => {
        if (idx !== -1 && cells[idx]) {
          return cells[idx].textContent?.trim() || "";
        }
        return "";
      };

      const positionName = getCellVal(posIdx);
      if (!positionName) continue;

      const soutClass = classIdx !== -1 ? parseSoutClass(getCellVal(classIdx)) : SOUTClass.CLASS_2;
      const soutNumber = numIdx !== -1 && getCellVal(numIdx) ? getCellVal(numIdx) : "";
      const dateAssessment = dateIdx !== -1 ? parseDateString(getCellVal(dateIdx)) : "";
      
      let harmfulFactors: string[] = [];
      const factorsStr = factorsIdx !== -1 ? getCellVal(factorsIdx) : "";
      if (factorsStr) {
        harmfulFactors = factorsStr.split(/[,;\n]+/).map(f => f.trim()).filter(Boolean);
      }

      cards.push({
        id: `sout_docx_${Date.now()}_${index++}`,
        positionName,
        soutClass,
        soutNumber,
        dateAssessment,
        harmfulFactors
      });
    }
  });

  return cards;
}

function parseHtmlTablesForRisks(html: string): RiskMap[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");
  const tables = doc.querySelectorAll("table");
  const maps: RiskMap[] = [];
  let index = 0;

  tables.forEach(table => {
    const rows = table.querySelectorAll("tr");
    if (rows.length < 2) return;

    const headers = Array.from(rows[0].querySelectorAll("td, th")).map(cell => 
      cell.textContent?.trim().toLowerCase() || ""
    );

    const findIndex = (keys: string[]) => {
      return headers.findIndex(h => keys.some(k => h.includes(k)));
    };

    const posIdx = findIndex(["должность", "профессия", "позиция", "рабочее место", "position", "job"]);
    const levelIdx = findIndex(["уровень", "уровень риска", "класс риска", "level", "risk level"]);
    const hazardsIdx = findIndex(["опасности", "источники опасностей", "риски", "hazards", "risks"]);
    const measuresIdx = findIndex(["меры", "меры контроля", "мероприятия", "меры снижения", "measures", "controls"]);

    for (let i = 1; i < rows.length; i++) {
      const cells = rows[i].querySelectorAll("td");
      if (cells.length === 0) continue;

      const getCellVal = (idx: number) => {
        if (idx !== -1 && cells[idx]) {
          return cells[idx].textContent?.trim() || "";
        }
        return "";
      };

      const positionName = getCellVal(posIdx);
      if (!positionName) continue;

      const riskLevel = levelIdx !== -1 ? parseRiskLevel(getCellVal(levelIdx)) : RiskLevel.LOW;
      
      let hazards: string[] = [];
      const hazardsStr = hazardsIdx !== -1 ? getCellVal(hazardsIdx) : "";
      if (hazardsStr) {
        hazards = hazardsStr.split(/[,;\n]+/).map(h => h.trim()).filter(Boolean);
      }

      let measures: string[] = [];
      const measuresStr = measuresIdx !== -1 ? getCellVal(measuresIdx) : "";
      if (measuresStr) {
        measures = measuresStr.split(/[,;\n]+/).map(m => m.trim()).filter(Boolean);
      }

      maps.push({
        id: `risk_docx_${Date.now()}_${index++}`,
        positionName,
        riskLevel,
        hazards,
        measures
      });
    }
  });

  return maps;
}

// Парсинг неструктурированного текста абзацев Word
function parseRawTextForSout(text: string): SOUTCard[] {
  // Ищем блоки текста с ключевыми словами
  const cards: SOUTCard[] = [];
  const sections = text.split(/\r?\n\r?\n+/);
  let index = 0;

  for (const s of sections) {
    if (!s.trim()) continue;
    
    // Ищем признаки СОУТ карты
    if (s.toLowerCase().includes("карта") && (s.toLowerCase().includes("соут") || s.toLowerCase().includes("класс условия"))) {
      const lines = s.split("\n").map(l => l.trim()).filter(Boolean);
      let positionName = "";
      let soutClass = SOUTClass.CLASS_2;
      let soutNumber = "";
      let dateAssessment = "";
      let harmfulFactors: string[] = [];

      for (const line of lines) {
        const lower = line.toLowerCase();
        if (lower.includes("должность") || lower.includes("профессия")) {
          positionName = line.replace(/^[-\wА-Яа-я\s.:]+:\s*/i, "").trim();
        } else if (lower.includes("класс")) {
          soutClass = parseSoutClass(line.replace(/^[-\wА-Яа-я\s.:]+:\s*/i, "").trim());
        } else if (lower.includes("карт") || lower.includes("номер") || lower.includes("№")) {
          soutNumber = line.replace(/^[-\wА-Яа-я\s.:#№]+:\s*/i, "").trim();
        } else if (lower.includes("дата") || lower.includes("проведен")) {
          dateAssessment = parseDateString(line.replace(/^[-\wА-Яа-я\s.:]+:\s*/i, "").trim());
        } else if (lower.includes("фактор") || lower.includes("вредн")) {
          const rawF = line.replace(/^[-\wА-Яа-я\s.:]+:\s*/i, "").trim();
          harmfulFactors = rawF.split(/[,;]+/).map(f => f.trim()).filter(Boolean);
        }
      }

      if (positionName) {
        cards.push({
          id: `sout_docx_text_${Date.now()}_${index++}`,
          positionName,
          soutClass,
          soutNumber,
          dateAssessment,
          harmfulFactors
        });
      }
    }
  }

  return cards;
}

function parseRawTextForRisks(text: string): RiskMap[] {
  const maps: RiskMap[] = [];
  const sections = text.split(/\r?\n\r?\n+/);
  let index = 0;

  for (const s of sections) {
    if (!s.trim()) continue;

    if (s.toLowerCase().includes("риск") || s.toLowerCase().includes("опасност")) {
      const lines = s.split("\n").map(l => l.trim()).filter(Boolean);
      let positionName = "";
      let riskLevel = RiskLevel.LOW;
      let hazards: string[] = [];
      let measures: string[] = [];

      for (const line of lines) {
        const lower = line.toLowerCase();
        if (lower.includes("должность") || lower.includes("профессия")) {
          positionName = line.replace(/^[-\wА-Яа-я\s.:]+:\s*/i, "").trim();
        } else if (lower.includes("уровень") || lower.includes("риск")) {
          riskLevel = parseRiskLevel(line.replace(/^[-\wА-Яа-я\s.:]+:\s*/i, "").trim());
        } else if (lower.includes("опасност") || lower.includes("риски")) {
          const rawH = line.replace(/^[-\wА-Яа-я\s.:]+:\s*/i, "").trim();
          hazards = rawH.split(/[,;]+/).map(h => h.trim()).filter(Boolean);
        } else if (lower.includes("мер") || lower.includes("контрол") || lower.includes("мероприят")) {
          const rawM = line.replace(/^[-\wА-Яа-я\s.:]+:\s*/i, "").trim();
          measures = rawM.split(/[,;]+/).map(m => m.trim()).filter(Boolean);
        }
      }

      if (positionName) {
        maps.push({
          id: `risk_docx_text_${Date.now()}_${index++}`,
          positionName,
          riskLevel,
          hazards,
          measures
        });
      }
    }
  }

  return maps;
}

// Главные асинхронные методы парсинга Word DOCX файлов
export async function parseSoutFromDocx(arrayBuffer: ArrayBuffer): Promise<SOUTCard[]> {
  try {
    // 1. Конвертируем в HTML, так как таблицы в Word превосходно мапятся в HTML-таблицы
    const { value: html } = await mammoth.convertToHtml({ arrayBuffer });
    const tableCards = parseHtmlTablesForSout(html);
    if (tableCards.length > 0) return tableCards;

    // 2. Если таблиц не нашли, пробуем сырой текст
    const { value: text } = await mammoth.extractRawText({ arrayBuffer });
    return parseRawTextForSout(text);
  } catch (err) {
    console.error("Ошибка при разборе Word документа:", err);
    return [];
  }
}

export async function parseRisksFromDocx(arrayBuffer: ArrayBuffer): Promise<RiskMap[]> {
  try {
    const { value: html } = await mammoth.convertToHtml({ arrayBuffer });
    const tableMaps = parseHtmlTablesForRisks(html);
    if (tableMaps.length > 0) return tableMaps;

    const { value: text } = await mammoth.extractRawText({ arrayBuffer });
    return parseRawTextForRisks(text);
  } catch (err) {
    console.error("Ошибка при разборе Word документа:", err);
    return [];
  }
}
