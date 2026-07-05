import React from "react";
import { Sun, Moon } from "lucide-react";
import { motion } from "motion/react";

interface ThemeToggleProps {
  theme: "light" | "dark";
  onToggle: () => void;
}

export default function ThemeToggle({ theme, onToggle }: ThemeToggleProps) {
  return (
    <button
      id="theme_toggle_btn"
      onClick={onToggle}
      className="relative p-2 rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-gray-800 dark:text-gray-200 shadow-sm transition-colors duration-300 cursor-pointer overflow-hidden focus:outline-none"
      aria-label="Переключение темы"
    >
      <motion.div
        initial={false}
        animate={{ y: theme === "dark" ? -40 : 0, opacity: theme === "dark" ? 0 : 1 }}
        transition={{ duration: 0.3, ease: "easeInOut" }}
        className="flex items-center justify-center"
      >
        <Sun className="w-5 h-5 text-amber-500" />
      </motion.div>
      <motion.div
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: theme === "dark" ? 0 : 40, opacity: theme === "dark" ? 1 : 0 }}
        transition={{ duration: 0.3, ease: "easeInOut" }}
        className="absolute inset-0 flex items-center justify-center text-yellow-400"
      >
        <Moon className="w-5 h-5" />
      </motion.div>
    </button>
  );
}
