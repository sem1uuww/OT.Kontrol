import React, { useState, useRef } from "react";
import { Employee, SOUTCard, RiskMap, SOUTClass, RiskLevel, PositionDictEntry, OSHGroup } from "../types";
import { Shield, ShieldAlert, Award, FileText, Plus, CheckCircle, Trash2, ShieldX, Eye, Upload, AlertCircle, FileSpreadsheet, Loader2, Info, Calendar, Search, ChevronDown, ChevronUp, ChevronRight } from "lucide-react";
import { getPositionsDict } from "../utils/oshEngine";
import { 
  parseSoutFromExcelBuffer, 
  parseRisksFromExcelBuffer, 
  parseSoutFromDocx, 
  parseRisksFromDocx 
} from "../utils/soutRiskParser";

interface SoutRiskManagerProps {
  soutCards: Record<string, SOUTCard>;
  riskMaps: Record<string, RiskMap>;
  onAddSout: (card: SOUTCard) => void;
  onAddRisk: (map: RiskMap) => void;
  onDeleteSout: (id: string) => void;
  onDeleteRisk: (id: string) => void;
  employees?: Employee[];
}

export default function SoutRiskManager({
  soutCards,
  riskMaps,
  onAddSout,
  onAddRisk,
  onDeleteSout,
  onDeleteRisk,
  employees = []
}: SoutRiskManagerProps) {
  const [activeSubTab, setActiveSubTab] = useState<"sout" | "risk" | "sout-map" | "positions-directory">("sout-map");
  const [mapSearch, setMapSearch] = useState("");
  const [classFilter, setClassFilter] = useState<"" | "safe" | "harmful" | "critical">("");

  // Справочник должностей
  const [registrySearch, setRegistrySearch] = useState("");
  const [collapsedSoutGroups, setCollapsedSoutGroups] = useState<Record<string, boolean>>({});
  const [collapsedRiskGroups, setCollapsedRiskGroups] = useState<Record<string, boolean>>({});
  const [isUploadPanelCollapsed, setIsUploadPanelCollapsed] = useState(false);

  const [positionsDir, setPositionsDir] = useState<PositionDictEntry[]>(() => {
    return getPositionsDict();
  });
  const [dirSearch, setDirSearch] = useState("");
  const [collapsedDirGroups, setCollapsedDirGroups] = useState<Record<string, boolean>>({});
  const [dirPosName, setDirPosName] = useState("");
  const [dirSoutClass, setDirSoutClass] = useState<SOUTClass>(SOUTClass.CLASS_2);
  const [dirHarmfulFactors, setDirHarmfulFactors] = useState("");
  const [dirNeedsMedical, setDirNeedsMedical] = useState(false);
  const [dirMedicalPeriodicity, setDirMedicalPeriodicity] = useState<number>(12);
  const [dirOtGroup, setDirOtGroup] = useState<OSHGroup>(OSHGroup.WORKER);

  const handleAddPositionDir = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dirPosName.trim()) return;

    const newPos: PositionDictEntry = {
      id: `pos_dir_${Date.now()}`,
      positionName: dirPosName.trim(),
      soutClass: dirSoutClass,
      harmfulFactors: dirHarmfulFactors ? dirHarmfulFactors.split(",").map(f => f.trim()) : [],
      needsMedical: dirNeedsMedical,
      medicalPeriodicity: dirNeedsMedical ? dirMedicalPeriodicity : undefined,
      otGroup: dirOtGroup
    };

    const updated = [...positionsDir, newPos];
    setPositionsDir(updated);
    localStorage.setItem("osh_positions_directory", JSON.stringify(updated));

    // Reset Form
    setDirPosName("");
    setDirHarmfulFactors("");
    setDirNeedsMedical(false);
    setDirMedicalPeriodicity(12);
    setDirOtGroup(OSHGroup.WORKER);
  };

  const handleDeletePositionDir = (id: string) => {
    const updated = positionsDir.filter(p => p.id !== id);
    setPositionsDir(updated);
    localStorage.setItem("osh_positions_directory", JSON.stringify(updated));
  };

  // СОУТ Форма
  const [soutPosition, setSoutPosition] = useState("");
  const [soutClass, setSoutClass] = useState<SOUTClass>(SOUTClass.CLASS_2);
  const [soutNumber, setSoutNumber] = useState("");
  const [soutDate, setSoutDate] = useState("2025-01-01");
  const [soutFactors, setSoutFactors] = useState("");

  // Риски Форма
  const [riskPosition, setRiskPosition] = useState("");
  const [riskLevel, setRiskLevel] = useState<RiskLevel>(RiskLevel.LOW);
  const [riskHazards, setRiskHazards] = useState("");
  const [riskMeasures, setRiskMeasures] = useState("");

  // Импорт из файлов (Word/Excel)
  const [isImporting, setIsImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const [importSuccess, setImportSuccess] = useState("");
  const [soutPreview, setSoutPreview] = useState<SOUTCard[]>([]);
  const [riskPreview, setRiskPreview] = useState<RiskMap[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleFileDrop = async (e: React.DragEvent, type: "sout" | "risk") => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await processImportFiles(e.dataTransfer.files, type);
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>, type: "sout" | "risk") => {
    if (e.target.files && e.target.files.length > 0) {
      await processImportFiles(e.target.files, type);
    }
  };

  const processImportFiles = async (files: FileList | File[], type: "sout" | "risk") => {
    setIsImporting(true);
    setImportError("");
    setImportSuccess("");
    setSoutPreview([]);
    setRiskPreview([]);

    const fileList = Array.from(files);
    if (fileList.length === 0) {
      setIsImporting(false);
      return;
    }

    const allSoutParsed: SOUTCard[] = [];
    const allRiskParsed: RiskMap[] = [];
    let successCount = 0;
    const errors: string[] = [];

    for (const file of fileList) {
      const ext = file.name.split(".").pop()?.toLowerCase();
      try {
        const buffer = await file.arrayBuffer();
        if (!buffer) {
          errors.push(`${file.name}: Не удалось прочитать содержимое.`);
          continue;
        }

        if (ext === "xlsx" || ext === "xls" || ext === "csv") {
          if (type === "sout") {
            const parsed = parseSoutFromExcelBuffer(buffer);
            if (parsed.length === 0) {
              errors.push(`${file.name}: Не удалось распознать карты СОУТ в Excel. Проверьте заголовки.`);
            } else {
              allSoutParsed.push(...parsed);
              successCount++;
            }
          } else {
            const parsed = parseRisksFromExcelBuffer(buffer);
            if (parsed.length === 0) {
              errors.push(`${file.name}: Не удалось распознать карты рисков в Excel. Проверьте заголовки.`);
            } else {
              allRiskParsed.push(...parsed);
              successCount++;
            }
          }
        } else if (ext === "docx") {
          if (type === "sout") {
            const parsed = await parseSoutFromDocx(buffer);
            if (parsed.length === 0) {
              errors.push(`${file.name}: Не удалось распознать карты СОУТ из Word. Проверьте структуру документа.`);
            } else {
              allSoutParsed.push(...parsed);
              successCount++;
            }
          } else {
            const parsed = await parseRisksFromDocx(buffer);
            if (parsed.length === 0) {
              errors.push(`${file.name}: Не удалось распознать карты рисков из Word. Проверьте структуру документа.`);
            } else {
              allRiskParsed.push(...parsed);
              successCount++;
            }
          }
        } else {
          errors.push(`${file.name}: Неподдерживаемый формат.`);
        }
      } catch (err: any) {
        errors.push(`${file.name}: Ошибка разбора: ${err?.message || err}`);
      }
    }

    if (allSoutParsed.length > 0) {
      setSoutPreview(allSoutParsed);
    }
    if (allRiskParsed.length > 0) {
      setRiskPreview(allRiskParsed);
    }

    const totalParsed = type === "sout" ? allSoutParsed.length : allRiskParsed.length;

    if (successCount > 0) {
      let msg = `Успешно обработано файлов: ${successCount}/${fileList.length}. Найдено записей для импорта: ${totalParsed}.`;
      if (errors.length > 0) {
        msg += ` Возникли проблемы с некоторыми файлами (${errors.length} шт.).`;
      }
      setImportSuccess(msg);
    }

    if (errors.length > 0) {
      setImportError(`Ошибки при обработке файлов:\n${errors.join("\n")}`);
    }

    setIsImporting(false);
  };

  const confirmSoutImport = () => {
    soutPreview.forEach(card => onAddSout(card));
    setImportSuccess(`Успешно импортировано карт СОУТ: ${soutPreview.length}`);
    setSoutPreview([]);
  };

  const confirmRiskImport = () => {
    riskPreview.forEach(map => onAddRisk(map));
    setImportSuccess(`Успешно импортировано карт профессиональных рисков: ${riskPreview.length}`);
    setRiskPreview([]);
  };


  const handleSoutSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!soutPosition || !soutNumber) return;

    const newCard: SOUTCard = {
      id: `sout_custom_${Date.now()}`,
      positionName: soutPosition,
      soutClass,
      soutNumber,
      dateAssessment: soutDate,
      harmfulFactors: soutFactors ? soutFactors.split(",").map(f => f.trim()) : []
    };

    onAddSout(newCard);
    // Сброс
    setSoutPosition("");
    setSoutNumber("");
    setSoutFactors("");
  };

  const handleRiskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!riskPosition) return;

    const newMap: RiskMap = {
      id: `risk_custom_${Date.now()}`,
      positionName: riskPosition,
      riskLevel,
      hazards: riskHazards ? riskHazards.split(",").map(h => h.trim()) : ["Общие офисные опасности"],
      measures: riskMeasures ? riskMeasures.split(",").map(m => fTrim(m)) : ["Соблюдение СУОТ"]
    };

    onAddRisk(newMap);
    // Сброс
    setRiskPosition("");
    setRiskHazards("");
    setRiskMeasures("");
  };

  const fTrim = (s: string) => s.trim();

  // Фильтрация СОУТ-карт для тепловой карты
  const filteredSoutCards = Object.values(soutCards).filter((card) => {
    const matchesSearch = card.positionName.toLowerCase().includes(mapSearch.toLowerCase()) ||
                          card.soutNumber.toLowerCase().includes(mapSearch.toLowerCase());
    
    if (classFilter === "safe") {
      return matchesSearch && (card.soutClass === SOUTClass.CLASS_1 || card.soutClass === SOUTClass.CLASS_2);
    }
    if (classFilter === "harmful") {
      return matchesSearch && (card.soutClass === SOUTClass.CLASS_3_1 || card.soutClass === SOUTClass.CLASS_3_2);
    }
    if (classFilter === "critical") {
      return matchesSearch && (
        card.soutClass === SOUTClass.CLASS_3_3 ||
        card.soutClass === SOUTClass.CLASS_3_4 ||
        card.soutClass === SOUTClass.CLASS_4
      );
    }
    return matchesSearch;
  });

  // Фильтрация СОУТ-карт для Реестра (с поддержкой поиска и сворачивания)
  const registryFilteredSouts = Object.values(soutCards).filter(card => {
    return card.positionName.toLowerCase().includes(registrySearch.toLowerCase()) ||
           card.soutNumber.toLowerCase().includes(registrySearch.toLowerCase()) ||
           card.soutClass.toLowerCase().includes(registrySearch.toLowerCase());
  });

  const registryGroupedSouts: Record<string, SOUTCard[]> = {};
  registryFilteredSouts.forEach(card => {
    const cls = card.soutClass || "Класс не указан";
    if (!registryGroupedSouts[cls]) registryGroupedSouts[cls] = [];
    registryGroupedSouts[cls].push(card);
  });

  // Фильтрация Карт Рисков для Реестра (с поддержкой поиска и сворачивания)
  const registryFilteredRisks = Object.values(riskMaps).filter(map => {
    return map.positionName.toLowerCase().includes(registrySearch.toLowerCase()) ||
           map.riskLevel.toLowerCase().includes(registrySearch.toLowerCase()) ||
           map.hazards.some(h => h.toLowerCase().includes(registrySearch.toLowerCase())) ||
           map.measures.some(m => m.toLowerCase().includes(registrySearch.toLowerCase()));
  });

  const registryGroupedRisks: Record<string, RiskMap[]> = {};
  registryFilteredRisks.forEach(map => {
    const lvl = map.riskLevel || "Уровень не указан";
    if (!registryGroupedRisks[lvl]) registryGroupedRisks[lvl] = [];
    registryGroupedRisks[lvl].push(map);
  });

  return (
    <div id="sout_risk_manager_root" className="space-y-6">
      <div className="flex flex-wrap border-b border-slate-100 dark:border-slate-800 pb-px">
        <button
          id="tab_sub_sout_map"
          onClick={() => setActiveSubTab("sout-map")}
          className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-all cursor-pointer ${
            activeSubTab === "sout-map"
              ? "border-blue-500 text-blue-600 dark:text-blue-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-300"
          }`}
        >
          <ShieldAlert className="w-4 h-4 text-emerald-500" />
          Карта классов условий труда (СОУТ-Матрица)
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 font-bold">
            ИНТЕРАКТИВНАЯ
          </span>
        </button>
        <button
          id="tab_sub_sout"
          onClick={() => setActiveSubTab("sout")}
          className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-all cursor-pointer ${
            activeSubTab === "sout"
              ? "border-blue-500 text-blue-600 dark:text-blue-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-300"
          }`}
        >
          <Award className="w-4 h-4" />
          Реестр Карт СОУТ
          <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
            {Object.keys(soutCards).length}
          </span>
        </button>
        <button
          id="tab_sub_risk"
          onClick={() => setActiveSubTab("risk")}
          className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-all cursor-pointer ${
            activeSubTab === "risk"
              ? "border-blue-500 text-blue-600 dark:text-blue-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-300"
          }`}
        >
          <Shield className="w-4 h-4" />
          Карты рисков
          <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
            {Object.keys(riskMaps).length}
          </span>
        </button>
        <button
          id="tab_sub_positions_directory"
          onClick={() => setActiveSubTab("positions-directory")}
          className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-all cursor-pointer ${
            activeSubTab === "positions-directory"
              ? "border-blue-500 text-blue-600 dark:text-blue-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-300"
          }`}
        >
          <FileText className="w-4 h-4 text-amber-500" />
          Справочник должностей
          <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/40 text-amber-600 font-bold">
            {positionsDir.length}
          </span>
        </button>
      </div>

      {activeSubTab === "sout-map" && (
        <div className="space-y-6">
          {/* Heatmap Stats Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-5 rounded-2xl shadow-sm space-y-1">
              <p className="text-slate-500 dark:text-slate-400 text-[10px] uppercase font-bold tracking-wider">Всего рабочих мест</p>
              <h4 className="text-2xl font-bold font-display text-slate-800 dark:text-slate-100">
                {Object.keys(soutCards).length} ед.
              </h4>
              <p className="text-[10px] text-slate-600 dark:text-slate-400">Спецоценка завершена полностью</p>
            </div>
            
            <div className="bg-white dark:bg-slate-900 border border-emerald-100/50 dark:border-emerald-950/50 p-5 rounded-2xl shadow-sm space-y-1">
              <p className="text-slate-500 dark:text-slate-400 text-[10px] uppercase font-bold tracking-wider">Допустимый класс (1 и 2)</p>
              <h4 className="text-2xl font-bold font-display text-emerald-600 dark:text-emerald-400">
                {Object.values(soutCards).filter(c => c.soutClass === SOUTClass.CLASS_1 || c.soutClass === SOUTClass.CLASS_2).length} ед.
              </h4>
              <p className="text-[10px] text-slate-600 dark:text-slate-400">Безопасные условия труда в офисе/цехе</p>
            </div>
 
            <div className="bg-white dark:bg-slate-900 border border-amber-100/50 dark:border-amber-950/50 p-5 rounded-2xl shadow-sm space-y-1">
              <p className="text-slate-500 dark:text-slate-400 text-[10px] uppercase font-bold tracking-wider">Вредный класс (3.1 и 3.2)</p>
              <h4 className="text-2xl font-bold font-display text-amber-600 dark:text-amber-500">
                {Object.values(soutCards).filter(c => c.soutClass === SOUTClass.CLASS_3_1 || c.soutClass === SOUTClass.CLASS_3_2).length} ед.
              </h4>
              <p className="text-[10px] text-slate-600 dark:text-slate-400">Шум, вибрация, требуются СИЗ</p>
            </div>
 
            <div className="bg-white dark:bg-slate-900 border border-red-100/50 dark:border-red-950/50 p-5 rounded-2xl shadow-sm space-y-1">
              <p className="text-slate-500 dark:text-slate-400 text-[10px] uppercase font-bold tracking-wider">Опасный класс (3.3 - 4)</p>
              <h4 className="text-2xl font-bold font-display text-red-600">
                {Object.values(soutCards).filter(c => 
                  c.soutClass === SOUTClass.CLASS_3_3 || 
                  c.soutClass === SOUTClass.CLASS_3_4 || 
                  c.soutClass === SOUTClass.CLASS_4
                ).length} ед.
              </h4>
              <p className="text-[10px] text-slate-600 dark:text-slate-400">Повышенная тяжесть, спецрежимы смен</p>
            </div>
          </div>

          {/* Interactive Filters and Search */}
          <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 flex flex-col md:flex-row justify-between items-center gap-4 shadow-sm">
            <div className="flex flex-wrap gap-1.5 w-full md:w-auto">
              <button
                onClick={() => setClassFilter("")}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  classFilter === ""
                    ? "bg-blue-600 text-white shadow-md shadow-blue-500/10"
                    : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-850"
                }`}
              >
                Все места ({Object.keys(soutCards).length})
              </button>
              <button
                onClick={() => setClassFilter("safe")}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  classFilter === "safe"
                    ? "bg-emerald-600 text-white"
                    : "bg-emerald-500/5 text-emerald-600 dark:text-emerald-400 border border-emerald-500/10 hover:bg-emerald-500/10"
                }`}
              >
                Класс 1 & 2 (Допустимые)
              </button>
              <button
                onClick={() => setClassFilter("harmful")}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  classFilter === "harmful"
                    ? "bg-amber-600 text-white"
                    : "bg-amber-500/5 text-amber-600 dark:text-amber-400 border border-amber-500/10 hover:bg-amber-500/10"
                }`}
              >
                Класс 3.1 & 3.2 (Вредные)
              </button>
              <button
                onClick={() => setClassFilter("critical")}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  classFilter === "critical"
                    ? "bg-red-600 text-white"
                    : "bg-red-500/5 text-red-600 dark:text-red-400 border border-red-500/10 hover:bg-red-500/10"
                }`}
              >
                Класс 3.3+ (Опасные)
              </button>
            </div>
            
            <div className="w-full md:w-72">
              <input
                type="text"
                placeholder="Поиск должности или номера карты..."
                value={mapSearch}
                onChange={(e) => setMapSearch(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {/* Map Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredSoutCards.length === 0 ? (
              <div className="col-span-full text-center py-16 px-4 space-y-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800">
                <div className="text-4xl">🔍</div>
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">Совпадений не найдено</p>
                <p className="text-xs text-slate-400">Попробуйте изменить параметры фильтра или поисковый запрос.</p>
              </div>
            ) : (
              filteredSoutCards.map((card) => {
                const assignedEmpCount = employees.filter(e => e.soutCardId === card.id).length;
                const riskMap = Object.values(riskMaps).find(r => r.positionName.toLowerCase() === card.positionName.toLowerCase());
                
                let cardColor = "border-emerald-200 dark:border-emerald-800 bg-emerald-500/[0.01]";
                let badgeColor = "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20";
                
                if (card.soutClass === SOUTClass.CLASS_3_1) {
                  cardColor = "border-amber-200 dark:border-amber-800 bg-amber-500/[0.01]";
                  badgeColor = "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20";
                } else if (card.soutClass === SOUTClass.CLASS_3_2) {
                  cardColor = "border-orange-200 dark:border-orange-800 bg-orange-500/[0.01]";
                  badgeColor = "bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20";
                } else if (
                  card.soutClass === SOUTClass.CLASS_3_3 ||
                  card.soutClass === SOUTClass.CLASS_3_4 ||
                  card.soutClass === SOUTClass.CLASS_4
                ) {
                  cardColor = "border-red-200 dark:border-red-800 bg-red-500/[0.01]";
                  badgeColor = "bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20";
                }

                return (
                  <div
                    key={card.id}
                    className={`p-5 rounded-2xl border ${cardColor} flex flex-col justify-between hover:shadow-md transition-all duration-300 relative overflow-hidden`}
                  >
                    <div className="space-y-4">
                      <div className="flex justify-between items-start gap-2">
                        <span className={`text-[10px] font-bold px-2 py-1 rounded-lg uppercase tracking-wide ${badgeColor}`}>
                          {card.soutClass.split(" ")[0]} {card.soutClass.includes("Вредный") ? "Вредный" : "Допустимый"}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400 font-bold">
                          Карт № {card.soutNumber}
                        </span>
                      </div>

                      <div>
                        <h4 className="font-bold text-slate-900 dark:text-slate-100 text-sm tracking-tight leading-snug">
                          {card.positionName}
                        </h4>
                        <p className="text-[10px] text-slate-400 mt-1">Оценка действительна 5 лет • {card.dateAssessment}</p>
                      </div>

                      <div className="space-y-2.5 pt-3 border-t border-slate-100/60 dark:border-slate-800/60">
                        {/* Harmful Factors */}
                        <div>
                          <p className="text-[9px] text-slate-400 uppercase font-bold tracking-wider">Вредные производственные факторы:</p>
                          {card.harmfulFactors.length > 0 ? (
                            <div className="mt-1 flex flex-wrap gap-1">
                              {card.harmfulFactors.map((f, idx) => (
                                <span
                                  key={idx}
                                  className="text-[9px] bg-red-500/5 text-red-600 dark:text-red-400 px-1.5 py-0.5 rounded font-medium border border-red-500/10"
                                >
                                  {f}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 italic block mt-0.5">Вредные факторы отсутствуют (Класс 2)</span>
                          )}
                        </div>

                        {/* Associated Risk Map */}
                        <div>
                          <p className="text-[9px] text-slate-400 uppercase font-bold tracking-wider">Уровень профессионального риска:</p>
                          {riskMap ? (
                            <span className={`inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-md ${
                              riskMap.riskLevel === RiskLevel.HIGH || riskMap.riskLevel === RiskLevel.EXTREME
                                ? "bg-red-500/10 text-red-600"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                            }`}>
                              ⚠️ {riskMap.riskLevel} Риск
                            </span>
                          ) : (
                            <span className="text-[10px] text-amber-500 italic block mt-0.5">Карта ОПР не привязана</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="mt-5 pt-3 border-t border-slate-100/60 dark:border-slate-800/60 flex justify-between items-center text-xs">
                      <span className="text-slate-500 font-medium">Работает сотрудников:</span>
                      <span className={`font-mono font-bold text-xs px-2 py-0.5 rounded-full ${assignedEmpCount > 0 ? "bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400" : "bg-slate-50 dark:bg-slate-800 text-slate-400"}`}>
                        {assignedEmpCount} чел.
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {activeSubTab !== "sout-map" && activeSubTab !== "positions-directory" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fade-in">
          {/* Список существующих */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-200 flex items-center gap-2">
                <FileText className="w-5 h-5 text-slate-400" />
                {activeSubTab === "sout" ? "Реестр Карт СОУТ" : "Реестр Карт Оценки Рисков"}
              </h3>
              
              <button
                type="button"
                onClick={() => {
                  if (activeSubTab === "sout") {
                    setCollapsedSoutGroups({});
                  } else {
                    setCollapsedRiskGroups({});
                  }
                }}
                className="text-[10px] text-blue-500 hover:underline font-semibold cursor-pointer"
              >
                Развернуть все группы
              </button>
            </div>

            {/* Панель поиска и сворачивания загрузчика */}
            <div className="flex flex-col sm:flex-row gap-3 justify-between items-stretch sm:items-center bg-slate-50 dark:bg-slate-900/40 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder={
                    activeSubTab === "sout" 
                      ? "Поиск по должности, № карты, классу..." 
                      : activeSubTab === "risk" 
                        ? "Поиск по должности, рискам, мерам..." 
                        : "Поиск в справочнике..."
                  }
                  value={registrySearch}
                  onChange={(e) => setRegistrySearch(e.target.value)}
                  className="w-full text-xs pl-9 pr-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>
              <button
                type="button"
                onClick={() => setIsUploadPanelCollapsed(!isUploadPanelCollapsed)}
                className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-blue-500 hover:border-blue-500 cursor-pointer flex items-center justify-center gap-1.5 transition-colors"
              >
                <Upload className="w-3.5 h-3.5 text-blue-500" />
                <span>Загрузка файлов</span>
                {isUploadPanelCollapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
              </button>
            </div>

            {/* Блок перетаскивания файлов Word и Excel */}
            {!isUploadPanelCollapsed && (
              <div 
                onDragEnter={handleDrag}
                onDragOver={handleDrag}
                onDragLeave={handleDrag}
                onDrop={(e) => handleFileDrop(e, activeSubTab as "sout" | "risk")}
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-all border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-500/30 hover:bg-slate-50/50 dark:hover:bg-slate-800/10 animate-fade-in"
              >
                <input 
                  type="file"
                  ref={fileInputRef}
                  onChange={(e) => handleFileSelect(e, activeSubTab as "sout" | "risk")}
                  accept=".docx, .xlsx, .xls, .csv"
                  multiple
                  className="hidden"
                />
                <div className="flex flex-col items-center gap-2">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/10 flex items-center justify-center text-blue-600 dark:text-blue-400">
                    {isImporting ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <Upload className="w-5 h-5" />
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      {isImporting ? "Обработка файлов..." : `Выберите или перетащите сюда файлы карт ${activeSubTab === "sout" ? "СОУТ" : "рисков"} (Word или Excel)`}
                    </p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      Поддерживается одновременная загрузка множества файлов .docx, .xlsx, .xls, .csv
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Сообщения об успешном импорте или ошибках */}
            {importError && (
              <div className="flex items-center justify-between gap-2 text-xs text-red-600 bg-red-500/5 p-3 rounded-lg border border-red-500/10 animate-fade-in">
                <div className="flex items-center gap-2.5">
                  <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                  <span>{importError}</span>
                </div>
                <button 
                  onClick={() => setImportError("")} 
                  className="text-[10px] font-bold text-red-500 hover:underline px-2 cursor-pointer"
                >
                  Скрыть
                </button>
              </div>
            )}

            {importSuccess && (
              <div className="flex items-center justify-between gap-2 text-xs text-emerald-600 bg-emerald-500/5 p-3 rounded-lg border border-emerald-500/10 animate-fade-in">
                <div className="flex items-center gap-2.5">
                  <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>{importSuccess}</span>
                </div>
                <button 
                  onClick={() => setImportSuccess("")} 
                  className="text-[10px] font-bold text-emerald-500 hover:underline px-2 cursor-pointer"
                >
                  Скрыть
                </button>
              </div>
            )}

            {/* Таблица предварительного просмотра импортированных СОУТ карт */}
            {activeSubTab === "sout" && soutPreview.length > 0 && (
              <div className="border border-slate-100 dark:border-slate-800 rounded-xl overflow-hidden bg-slate-50 dark:bg-slate-900 p-4 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Предпросмотр импорта СОУТ ({soutPreview.length} карт)
                  </span>
                  <div className="flex gap-1.5">
                    <button 
                      onClick={() => setSoutPreview([])}
                      className="text-[10px] text-slate-500 hover:text-slate-700 font-semibold px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 cursor-pointer"
                    >
                      Отмена
                    </button>
                    <button 
                      onClick={confirmSoutImport}
                      className="text-[10px] text-white bg-emerald-600 hover:bg-emerald-700 font-semibold px-2.5 py-1 rounded-md cursor-pointer"
                    >
                      Загрузить в СУОТ
                    </button>
                  </div>
                </div>
                <div className="overflow-x-auto max-h-48 custom-scrollbar border border-slate-100 dark:border-slate-800 rounded-lg">
                  <table className="w-full text-left text-[11px] border-collapse bg-white dark:bg-slate-950">
                    <thead className="bg-slate-50/55 text-slate-500 font-bold border-b border-slate-100 dark:border-slate-800">
                      <tr>
                        <th className="p-2">Должность</th>
                        <th className="p-2">Номер</th>
                        <th className="p-2">Класс</th>
                        <th className="p-2">Вредные факторы</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-600 dark:text-slate-400">
                      {soutPreview.map((card, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/50">
                          <td className="p-2 font-semibold text-slate-800 dark:text-slate-200">{card.positionName}</td>
                          <td className="p-2 font-mono">{card.soutNumber}</td>
                          <td className="p-2">{card.soutClass}</td>
                          <td className="p-2 text-slate-400">{card.harmfulFactors.join(", ") || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Таблица предварительного просмотра импортированных Карт Рисков */}
            {activeSubTab === "risk" && riskPreview.length > 0 && (
              <div className="border border-slate-100 dark:border-slate-800 rounded-xl overflow-hidden bg-slate-50 dark:bg-slate-900 p-4 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Предпросмотр импорта карт рисков ({riskPreview.length} шт.)
                  </span>
                  <div className="flex gap-1.5">
                    <button 
                      onClick={() => setRiskPreview([])}
                      className="text-[10px] text-slate-500 hover:text-slate-700 font-semibold px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 cursor-pointer"
                    >
                      Отмена
                    </button>
                    <button 
                      onClick={confirmRiskImport}
                      className="text-[10px] text-white bg-emerald-600 hover:bg-emerald-700 font-semibold px-2.5 py-1 rounded-md cursor-pointer"
                    >
                      Загрузить в СУОТ
                    </button>
                  </div>
                </div>
                <div className="overflow-x-auto max-h-48 custom-scrollbar border border-slate-100 dark:border-slate-800 rounded-lg">
                  <table className="w-full text-left text-[11px] border-collapse bg-white dark:bg-slate-950">
                    <thead className="bg-slate-50/55 text-slate-500 font-bold border-b border-slate-100 dark:border-slate-800">
                      <tr>
                        <th className="p-2">Должность</th>
                        <th className="p-2">Уровень</th>
                        <th className="p-2">Опасности</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-600 dark:text-slate-400">
                      {riskPreview.map((map, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/50">
                          <td className="p-2 font-semibold text-slate-800 dark:text-slate-200">{map.positionName}</td>
                          <td className="p-2 font-semibold text-amber-600">{map.riskLevel}</td>
                          <td className="p-2 text-slate-400">{map.hazards.slice(0, 3).join(", ")}{map.hazards.length > 3 ? "..." : ""}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Группированные списки существующих элементов */}
            <div className="space-y-4">
              {activeSubTab === "sout" ? (
                Object.keys(registryGroupedSouts).length === 0 ? (
                  <div className="text-center py-12 text-slate-400 text-xs bg-slate-50 dark:bg-slate-900/10 border border-slate-100 dark:border-slate-800 rounded-xl">
                    Карт СОУТ не найдено по вашему запросу.
                  </div>
                ) : (
                  Object.entries(registryGroupedSouts).map(([groupName, cards]) => {
                    const isCollapsed = !!collapsedSoutGroups[groupName];
                    return (
                      <div key={groupName} className="border border-slate-100 dark:border-slate-800 rounded-xl overflow-hidden bg-slate-50/20 dark:bg-slate-900/10">
                        <button
                          type="button"
                          onClick={() => setCollapsedSoutGroups(prev => ({ ...prev, [groupName]: !prev[groupName] }))}
                          className="w-full flex justify-between items-center bg-slate-50 dark:bg-slate-900/60 p-3 text-xs font-bold text-slate-700 dark:text-slate-300 hover:text-blue-500 transition-colors cursor-pointer border-b border-slate-100 dark:border-slate-800"
                        >
                          <div className="flex items-center gap-2">
                            {isCollapsed ? <ChevronRight className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                            <span>Класс СОУТ: {groupName}</span>
                            <span className="bg-blue-50 dark:bg-blue-950/40 text-[9px] text-blue-600 dark:text-blue-400 px-2 py-0.5 rounded-full font-mono font-bold">
                              {cards.length} шт.
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-400 font-normal">
                            {isCollapsed ? "развернуть" : "свернуть"}
                          </span>
                        </button>

                        {!isCollapsed && (
                          <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4 animate-fade-in">
                            {cards.map((card) => (
                              <div
                                key={card.id}
                                className="bg-white dark:bg-slate-900/40 p-4 rounded-xl border border-slate-100 dark:border-slate-800 relative group flex flex-col justify-between hover:border-blue-500/30 transition-all shadow-sm"
                              >
                                <div>
                                  <div className="flex justify-between items-start mb-2">
                                    <span className="text-[10px] font-mono px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-md">
                                      {card.soutNumber}
                                    </span>
                                    <button
                                      onClick={() => onDeleteSout(card.id)}
                                      className="text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity duration-200 cursor-pointer p-1"
                                      title="Удалить СОУТ"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                  <h4 className="font-semibold text-slate-900 dark:text-slate-100 text-sm mb-1">
                                    {card.positionName}
                                  </h4>
                                  <div className="text-xs space-y-1 text-slate-500">
                                    <p>
                                      Класс условий:{" "}
                                      <span className={`font-medium ${
                                        card.soutClass.startsWith("3") || card.soutClass.startsWith("4")
                                          ? "text-red-500"
                                          : "text-emerald-500"
                                      }`}>
                                        {card.soutClass}
                                      </span>
                                    </p>
                                    <p>Дата оценки: {card.dateAssessment}</p>
                                  </div>

                                  {card.harmfulFactors.length > 0 && (
                                    <div className="mt-3 flex flex-wrap gap-1">
                                      {card.harmfulFactors.map((f, i) => (
                                        <span
                                          key={i}
                                          className="text-[9px] bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 px-1.5 py-0.5 rounded"
                                        >
                                          {f}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
                )
              ) : (
                Object.keys(registryGroupedRisks).length === 0 ? (
                  <div className="text-center py-12 text-slate-400 text-xs bg-slate-50 dark:bg-slate-900/10 border border-slate-100 dark:border-slate-800 rounded-xl">
                    Карт рисков не найдено по вашему запросу.
                  </div>
                ) : (
                  Object.entries(registryGroupedRisks).map(([groupName, maps]) => {
                    const isCollapsed = !!collapsedRiskGroups[groupName];
                    return (
                      <div key={groupName} className="border border-slate-100 dark:border-slate-800 rounded-xl overflow-hidden bg-slate-50/20 dark:bg-slate-900/10">
                        <button
                          type="button"
                          onClick={() => setCollapsedRiskGroups(prev => ({ ...prev, [groupName]: !prev[groupName] }))}
                          className="w-full flex justify-between items-center bg-slate-50 dark:bg-slate-900/60 p-3 text-xs font-bold text-slate-700 dark:text-slate-300 hover:text-blue-500 transition-colors cursor-pointer border-b border-slate-100 dark:border-slate-800"
                        >
                          <div className="flex items-center gap-2">
                            {isCollapsed ? <ChevronRight className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                            <span>Уровень риска: {groupName}</span>
                            <span className="bg-amber-50 dark:bg-amber-950/40 text-[9px] text-amber-600 dark:text-amber-400 px-2 py-0.5 rounded-full font-mono font-bold">
                              {maps.length} шт.
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-400 font-normal">
                            {isCollapsed ? "развернуть" : "свернуть"}
                          </span>
                        </button>

                        {!isCollapsed && (
                          <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4 animate-fade-in">
                            {maps.map((map) => (
                              <div
                                key={map.id}
                                className="bg-white dark:bg-slate-900/40 p-4 rounded-xl border border-slate-100 dark:border-slate-800 relative group flex flex-col justify-between hover:border-blue-500/30 transition-all shadow-sm"
                              >
                                <div>
                                  <div className="flex justify-between items-start mb-2">
                                    <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                                      map.riskLevel === RiskLevel.HIGH || map.riskLevel === RiskLevel.EXTREME
                                        ? "bg-red-50 dark:bg-red-500/10 text-red-600"
                                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                                    }`}>
                                      Уровень риска: {map.riskLevel}
                                    </span>
                                    <button
                                      onClick={() => onDeleteRisk(map.id)}
                                      className="text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity duration-200 cursor-pointer p-1"
                                      title="Удалить карту рисков"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                  <h4 className="font-semibold text-slate-900 dark:text-slate-100 text-sm mb-1">
                                    {map.positionName}
                                  </h4>

                                  <div className="mt-2 space-y-2 text-xs">
                                    <div>
                                      <p className="text-slate-400 text-[10px] uppercase font-bold">Опасности:</p>
                                      <p className="text-slate-600 dark:text-slate-400 line-clamp-2">{map.hazards.join(", ")}</p>
                                    </div>
                                    <div>
                                      <p className="text-slate-400 text-[10px] uppercase font-bold">Меры контроля:</p>
                                      <p className="text-slate-600 dark:text-slate-400 line-clamp-2">{map.measures.join(", ")}</p>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
                )
              )}
            </div>
          </div>

        {/* Форма добавления */}
        <div className="bg-white dark:bg-slate-900/50 p-5 rounded-2xl border border-slate-100 dark:border-slate-800">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-200 flex items-center gap-2 mb-4">
            <Plus className="w-5 h-5 text-blue-500" />
            {activeSubTab === "sout" ? "Добавить Карту СОУТ" : "Добавить Карту Рисков"}
          </h3>

          {activeSubTab === "sout" ? (
            <form onSubmit={handleSoutSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Наименование должности / позиции
                </label>
                <input
                  type="text"
                  required
                  placeholder="Например, Токарь или Бухгалтер"
                  value={soutPosition}
                  onChange={(e) => setSoutPosition(e.target.value)}
                  className="w-full text-sm px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Класс условий труда по СОУТ
                </label>
                <select
                  value={soutClass}
                  onChange={(e) => setSoutClass(e.target.value as SOUTClass)}
                  className="w-full text-sm px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                >
                  {Object.values(SOUTClass).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Номер карты СОУТ
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="СОУТ-01"
                    value={soutNumber}
                    onChange={(e) => setSoutNumber(e.target.value)}
                    className="w-full text-sm px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Дата проведения
                  </label>
                  <input
                    type="date"
                    required
                    value={soutDate}
                    onChange={(e) => setSoutDate(e.target.value)}
                    className="w-full text-sm px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Вредные факторы (через запятую)
                </label>
                <textarea
                  placeholder="Шум, Пыль, Локальная вибрация"
                  value={soutFactors}
                  onChange={(e) => setSoutFactors(e.target.value)}
                  className="w-full text-sm px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500 h-16 resize-none"
                />
              </div>

              <button
                type="submit"
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 rounded-lg text-xs transition-colors cursor-pointer"
              >
                Сохранить карту СОУТ
              </button>
            </form>
          ) : (
            <form onSubmit={handleRiskSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Наименование должности / позиции
                </label>
                <input
                  type="text"
                  required
                  placeholder="Например, Токарь или Бухгалтер"
                  value={riskPosition}
                  onChange={(e) => setRiskPosition(e.target.value)}
                  className="w-full text-sm px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Уровень профессионального риска
                </label>
                <select
                  value={riskLevel}
                  onChange={(e) => setRiskLevel(e.target.value as RiskLevel)}
                  className="w-full text-sm px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                >
                  {Object.values(RiskLevel).map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Опасности (через запятую)
                </label>
                <textarea
                  required
                  placeholder="Порез рук, Падение груза, Наезд автотранспорта"
                  value={riskHazards}
                  onChange={(e) => setRiskHazards(e.target.value)}
                  className="w-full text-sm px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500 h-16 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Меры контроля рисков (через запятую)
                </label>
                <textarea
                  required
                  placeholder="Очки защитные, Инструктаж перед сменой, Зонирование склада"
                  value={riskMeasures}
                  onChange={(e) => setRiskMeasures(e.target.value)}
                  className="w-full text-sm px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500 h-16 resize-none"
                />
              </div>

              <button
                type="submit"
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 rounded-lg text-xs transition-colors cursor-pointer"
              >
                Сохранить карту рисков
              </button>
            </form>
          )}
        </div>
      </div>
      )}

      {activeSubTab === "positions-directory" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Форма добавления */}
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-6 rounded-2xl shadow-sm space-y-4">
            <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm flex items-center gap-2">
              <Plus className="w-4 h-4 text-amber-500" />
              Добавить должность в справочник
            </h3>
            
            <form onSubmit={handleAddPositionDir} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Название должности (точное из Excel)
                </label>
                <input
                  type="text"
                  required
                  placeholder="Например, Электрогазосварщик"
                  value={dirPosName}
                  onChange={(e) => setDirPosName(e.target.value)}
                  className="w-full text-xs px-3.5 py-2.5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Группа обучения ОТ
                </label>
                <select
                  value={dirOtGroup}
                  onChange={(e) => setDirOtGroup(e.target.value as OSHGroup)}
                  className="w-full text-xs px-3.5 py-2.5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                >
                  <option value={OSHGroup.OFFICE}>Офисный персонал (п. 54 ПП 2464)</option>
                  <option value={OSHGroup.WORKER}>Рабочие специальности</option>
                  <option value={OSHGroup.MANAGER}>Руководители (программа А)</option>
                  <option value={OSHGroup.SPECIALIST}>Специалисты (программа Б)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Класс условий труда по СОУТ
                </label>
                <select
                  value={dirSoutClass}
                  onChange={(e) => setDirSoutClass(e.target.value as SOUTClass)}
                  className="w-full text-xs px-3.5 py-2.5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                >
                  {Object.values(SOUTClass).map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Вредные производственные факторы (через запятую)
                </label>
                <input
                  type="text"
                  placeholder="Шум, Локальная вибрация, Тяжесть труда"
                  value={dirHarmfulFactors}
                  onChange={(e) => setDirHarmfulFactors(e.target.value)}
                  className="w-full text-xs px-3.5 py-2.5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="pt-2 border-t border-slate-50 dark:border-slate-850 space-y-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={dirNeedsMedical}
                    onChange={(e) => setDirNeedsMedical(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                  />
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Требуется медицинский осмотр
                  </span>
                </label>

                {dirNeedsMedical && (
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1">
                      Периодичность медосмотра
                    </label>
                    <select
                      value={dirMedicalPeriodicity}
                      onChange={(e) => setDirMedicalPeriodicity(Number(e.target.value))}
                      className="w-full text-xs px-3.5 py-2.5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                    >
                      <option value={12}>Раз в 12 месяцев (1 год)</option>
                      <option value={24}>Раз в 24 месяца (2 года)</option>
                    </select>
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl text-xs transition-colors cursor-pointer flex items-center justify-center gap-2 shadow-sm"
              >
                <Plus className="w-4 h-4" />
                Сохранить в справочнике
              </button>
            </form>
          </div>

          {/* Список должностей */}
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-6 rounded-2xl shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                  Зарегистрированные должности
                </h3>
                <p className="text-[10px] text-slate-400">
                  База соответствий должностей, классов СОУТ и программ обучения
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCollapsedDirGroups({})}
                  className="text-[10px] text-blue-500 hover:underline font-semibold cursor-pointer mr-2"
                >
                  Развернуть все
                </button>
                <div className="text-[11px] bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-3 py-1.5 rounded-lg font-mono">
                  Всего: {positionsDir.length}
                </div>
              </div>
            </div>

            {/* Поисковая панель */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Поиск должности, СОУТ класса, вредных факторов..."
                value={dirSearch}
                onChange={(e) => setDirSearch(e.target.value)}
                className="w-full text-xs pl-9 pr-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="space-y-4 max-h-[600px] overflow-y-auto pr-1">
              {(() => {
                const filteredPositionsDir = positionsDir.filter(pos => {
                  return pos.positionName.toLowerCase().includes(dirSearch.toLowerCase()) ||
                         pos.soutClass.toLowerCase().includes(dirSearch.toLowerCase()) ||
                         (pos.harmfulFactors && pos.harmfulFactors.some(f => f.toLowerCase().includes(dirSearch.toLowerCase())));
                });

                if (filteredPositionsDir.length === 0) {
                  return (
                    <div className="text-center py-12 text-slate-400 text-xs">
                      Соответствий не найдено. Попробуйте изменить поисковый запрос.
                    </div>
                  );
                }

                const groupedPositionsDir: Record<string, PositionDictEntry[]> = {};
                filteredPositionsDir.forEach(pos => {
                  const groupName = pos.otGroup === OSHGroup.OFFICE ? "Офисный персонал" :
                                    pos.otGroup === OSHGroup.WORKER ? "Рабочие специальности" :
                                    pos.otGroup === OSHGroup.MANAGER ? "Руководители" : "Специалисты";
                  if (!groupedPositionsDir[groupName]) groupedPositionsDir[groupName] = [];
                  groupedPositionsDir[groupName].push(pos);
                });

                return Object.entries(groupedPositionsDir).map(([groupName, items]) => {
                  const isCollapsed = !!collapsedDirGroups[groupName];
                  return (
                    <div key={groupName} className="border border-slate-100 dark:border-slate-800 rounded-xl overflow-hidden bg-slate-50/25 dark:bg-slate-900/10">
                      <button
                        type="button"
                        onClick={() => setCollapsedDirGroups(prev => ({ ...prev, [groupName]: !prev[groupName] }))}
                        className="w-full flex justify-between items-center bg-slate-50 dark:bg-slate-900/40 p-2.5 text-xs font-bold text-slate-700 dark:text-slate-300 hover:text-blue-500 transition-colors cursor-pointer border-b border-slate-100 dark:border-slate-800"
                      >
                        <div className="flex items-center gap-2">
                          {isCollapsed ? <ChevronRight className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                          <span>{groupName}</span>
                          <span className="bg-slate-200 dark:bg-slate-800 text-[10px] text-slate-500 px-2 py-0.5 rounded-full font-mono font-bold">
                            {items.length}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400 font-normal">
                          {isCollapsed ? "развернуть" : "свернуть"}
                        </span>
                      </button>

                      {!isCollapsed && (
                        <div className="p-3 space-y-3 animate-fade-in bg-white dark:bg-slate-900/20">
                          {items.map((pos) => (
                            <div
                              key={pos.id}
                              className="flex flex-col sm:flex-row sm:items-center justify-between p-3 border border-slate-100 dark:border-slate-800 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-850/40 transition-colors gap-4"
                            >
                              <div className="space-y-1.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h4 className="font-bold text-slate-800 dark:text-slate-100 text-xs">
                                    {pos.positionName}
                                  </h4>
                                  <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400">
                                    {pos.otGroup === OSHGroup.OFFICE ? "Офис" :
                                     pos.otGroup === OSHGroup.WORKER ? "Рабочий" :
                                     pos.otGroup === OSHGroup.MANAGER ? "Руководитель" : "Специалист"}
                                  </span>
                                  <span className="text-[9px] font-bold px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400">
                                    {pos.soutClass}
                                  </span>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                                  <span className="text-slate-400">Факторы:</span>
                                  {pos.harmfulFactors.length === 0 ? (
                                    <span className="text-slate-500 italic">Отсутствуют (класс 2)</span>
                                  ) : (
                                    pos.harmfulFactors.map((f, idx) => (
                                      <span key={idx} className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-1.5 py-0.5 rounded text-[9px]">
                                        {f}
                                      </span>
                                    ))
                                  )}
                                </div>

                                <div className="text-[10px] flex items-center gap-1 text-slate-500">
                                  <Calendar className="w-3.5 h-3.5 text-blue-500" />
                                  <span>Медосмотр:</span>
                                  {pos.needsMedical ? (
                                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                                      Да (периодичность: {pos.medicalPeriodicity} мес.)
                                    </span>
                                  ) : (
                                    <span className="text-slate-400">Не требуется</span>
                                  )}
                                </div>
                              </div>

                              <button
                                onClick={() => handleDeletePositionDir(pos.id)}
                                className="self-end sm:self-center p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 rounded-lg transition-all cursor-pointer"
                                title="Удалить из справочника"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                });
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
