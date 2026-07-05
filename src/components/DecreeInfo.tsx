import React from "react";
import { BookOpen, ShieldAlert, CheckCircle, GraduationCap } from "lucide-react";

export default function DecreeInfo() {
  return (
    <div id="decree_info_container" className="space-y-6">
      <div className="bg-gradient-to-r from-blue-500/10 to-indigo-500/10 p-5 rounded-2xl border border-blue-100 dark:border-blue-900/30">
        <h3 className="text-lg font-semibold text-blue-900 dark:text-blue-200 flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-blue-600 dark:text-blue-400" />
          Постановление Правительства РФ № 2464
        </h3>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
          Новые правила обучения по охране труда и проверки знаний действуют с 1 сентября 2022 года. 
          Данный стандарт требует жесткой классификации персонала по группам риска, проведения СОУТ 
          и оценки профрисков для обоснования освобождения от инструктажей на рабочем месте.
        </p>
      </div>

      <div className="grid grid-template-cols-1 md:grid-template-cols-2 gap-4">
        {/* Программы обучения */}
        <div className="bg-white dark:bg-slate-900/50 p-5 rounded-2xl border border-slate-100 dark:border-slate-800">
          <h4 className="font-semibold text-slate-900 dark:text-slate-200 flex items-center gap-2 mb-3">
            <GraduationCap className="w-5 h-5 text-indigo-500" />
            Программы обучения (п. 46)
          </h4>
          <ul className="space-y-3 text-xs leading-relaxed">
            <li className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40">
              <strong className="text-indigo-600 dark:text-indigo-400 block mb-1">Программа А (Общие вопросы ОТ, п. 46а)</strong>
              Обучение по общим вопросам охраны труда и функционирования СУОТ. Минимум 16 часов. 
              <strong>Периодичность:</strong> не реже 1 раза в 3 года.
            </li>
            <li className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40">
              <strong className="text-indigo-600 dark:text-indigo-400 block mb-1">Программа Б (Вредные факторы, п. 46б)</strong>
              Обучение безопасным методам при воздействии вредных и опасных факторов. Минимум 16 часов. 
              <strong>Периодичность:</strong> не реже 1 раза в 3 года.
            </li>
            <li className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40">
              <strong className="text-indigo-600 dark:text-indigo-400 block mb-1">Программа В (Повышенная опасность, п. 46в)</strong>
              Обучение методам проведения работ повышенной опасности. 
              <strong>Периодичность:</strong> не реже 1 раза в год.
            </li>
          </ul>
        </div>

        {/* Инструктажи и Медосмотры */}
        <div className="bg-white dark:bg-slate-900/50 p-5 rounded-2xl border border-slate-100 dark:border-slate-800">
          <h4 className="font-semibold text-slate-900 dark:text-slate-200 flex items-center gap-2 mb-3">
            <ShieldAlert className="w-5 h-5 text-amber-500" />
            Инструктажи на рабочем месте
          </h4>
          <ul className="space-y-3 text-xs leading-relaxed">
            <li className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40">
              <strong className="text-amber-600 dark:text-amber-400 block mb-1">Повторный инструктаж (п. 14)</strong>
              Проводится для всех, кто не освобожден. 
              <strong>Периодичность:</strong> не реже 1 раза в 6 месяцев.
            </li>
            <li className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40">
              <strong className="text-amber-600 dark:text-amber-400 block mb-1">Первичный и Вводный инструктажи</strong>
              Проводятся до начала самостоятельной работы. Вводный - для всех (в т.ч. командированных и практикантов), первичный - на рабочем месте (п. 10 и 13).
            </li>
            <li className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40">
              <strong className="text-emerald-600 dark:text-emerald-400 block mb-1 flex items-center gap-1">
                <CheckCircle className="w-3.5 h-3.5" />
                Правило Освобождения (п. 13)
              </strong>
              Разрешено освободить от первичного/повторного инструктажа офисных работников, если их СОУТ равен классу 1 или 2, нет сложного промышленного оборудования, и профриски оптимальны.
            </li>
          </ul>
        </div>
      </div>

      {/* Обязательность СОУТ и Оценки рисков */}
      <div className="bg-amber-500/5 p-4 rounded-xl border border-amber-500/20 text-xs leading-relaxed">
        <h4 className="font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5 mb-1.5">
          <ShieldAlert className="w-4 h-4 text-amber-500" />
          Связь с СОУТ и Картами рисков (Важное требование ТК РФ)
        </h4>
        <p className="text-slate-600 dark:text-slate-400">
          Специалист по охране труда не имеет права освобождать сотрудников от обучения и инструктажей 
          "на глаз". По закону, освобождение допускается только при наличии официально утвержденных 
          карт <strong>СОУТ (Специальная оценка условий труда)</strong> и <strong>Карты оценки профессиональных рисков</strong>. 
          Если в системе для сотрудника нет этих документов, программа автоматически снимет статус 
          "Освобожден" и потребует провести инструктаж во избежание штрафов ГИТ (до 130 000 руб за сотрудника согласно ст. 5.27.1 КоАП РФ).
        </p>
      </div>
    </div>
  );
}
