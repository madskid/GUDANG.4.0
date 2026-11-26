import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';

export type TimeFilterValue =
  | { mode: 'all' }
  | { mode: 'year'; year: number }
  | { mode: 'month'; year: number; month: number }
  | { mode: 'day'; year: number; month: number; day: number };

export const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

export function matchesTimeFilter(dateStr: string | undefined | null, filter: TimeFilterValue): boolean {
  if (!filter || filter.mode === 'all') return true;
  if (!dateStr) return false;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return true;
  if (filter.mode === 'year') return d.getFullYear() === filter.year;
  if (filter.mode === 'month') return d.getFullYear() === filter.year && d.getMonth() === filter.month;
  if (filter.mode === 'day') {
    return d.getFullYear() === filter.year && d.getMonth() === filter.month && d.getDate() === filter.day;
  }
  return true;
}

const ACCENTS = {
  blue: {
    text: 'text-blue-600',
    bg: 'bg-blue-600',
    bgSoft: 'bg-blue-50',
    hover: 'hover:bg-blue-50',
    ring: 'focus:ring-blue-500',
    border: 'border-blue-500',
  },
  indigo: {
    text: 'text-indigo-600',
    bg: 'bg-indigo-600',
    bgSoft: 'bg-indigo-50',
    hover: 'hover:bg-indigo-50',
    ring: 'focus:ring-indigo-500',
    border: 'border-indigo-500',
  },
  amber: {
    text: 'text-amber-600',
    bg: 'bg-amber-600',
    bgSoft: 'bg-amber-50',
    hover: 'hover:bg-amber-50',
    ring: 'focus:ring-amber-500',
    border: 'border-amber-500',
  },
} as const;

type Accent = keyof typeof ACCENTS;

interface TimeFilterProps {
  value: TimeFilterValue;
  onChange: (value: TimeFilterValue) => void;
  accent?: Accent;
}

function filterLabel(value: TimeFilterValue): string {
  if (value.mode === 'all') return 'Semua Waktu';
  if (value.mode === 'year') return String(value.year);
  if (value.mode === 'month') return `${MONTH_NAMES[value.month]} ${value.year}`;
  return new Date(value.year, value.month, value.day).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export const TimeFilter: React.FC<TimeFilterProps> = ({ value, onChange, accent = 'blue' }) => {
  const colors = ACCENTS[accent];
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'day' | 'month' | 'year'>('day');

  const today = new Date();
  const selectedYear = 'year' in value ? value.year : today.getFullYear();
  const selectedMonth = 'month' in value ? value.month : today.getMonth();

  const [viewYear, setViewYear] = useState(selectedYear);
  const [viewMonth, setViewMonth] = useState(selectedMonth);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setViewYear(selectedYear);
    setViewMonth(selectedMonth);
    setView(value.mode === 'year' ? 'year' : value.mode === 'month' ? 'month' : 'day');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const daysInMonth = useMemo(() => new Date(viewYear, viewMonth + 1, 0).getDate(), [viewYear, viewMonth]);
  const firstWeekday = useMemo(() => (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7, [viewYear, viewMonth]);
  const cells = useMemo(() => {
    const arr: (number | null)[] = [];
    for (let i = 0; i < firstWeekday; i++) arr.push(null);
    for (let d = 1; d <= daysInMonth; d++) arr.push(d);
    while (arr.length % 7 !== 0) arr.push(null);
    return arr;
  }, [firstWeekday, daysInMonth]);

  const yearBase = Math.floor(viewYear / 12) * 12;
  const yearOptions = Array.from({ length: 12 }, (_, i) => yearBase + i);

  const isActive = value.mode !== 'all';

  const pickDay = (day: number) => {
    onChange({ mode: 'day', year: viewYear, month: viewMonth, day });
    setOpen(false);
  };
  const pickMonth = (month: number) => {
    onChange({ mode: 'month', year: viewYear, month });
    setOpen(false);
  };
  const pickYear = (year: number) => {
    onChange({ mode: 'year', year });
    setOpen(false);
  };

  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1); }
    else setViewMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1); }
    else setViewMonth(m => m + 1);
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className={`inline-flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-lg border transition-colors ${
          isActive
            ? `${colors.border} ${colors.text} ${colors.bgSoft}`
            : 'border-slate-300 text-slate-600 bg-white hover:bg-slate-50'
        }`}
      >
        <Calendar size={16} />
        <span>{filterLabel(value)}</span>
        {isActive && (
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => { e.stopPropagation(); onChange({ mode: 'all' }); }}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); onChange({ mode: 'all' }); } }}
            className="ml-1 rounded-full hover:bg-black/10 p-0.5"
            title="Hapus filter waktu"
          >
            <X size={12} />
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-40 mt-2 w-72 bg-white rounded-xl shadow-xl border border-slate-200 p-3">
          <div className="flex items-center justify-between mb-2">
            <div className="flex bg-slate-100 rounded-lg p-0.5 text-xs font-medium">
              <button
                type="button"
                onClick={() => setView('day')}
                className={`px-2.5 py-1 rounded-md transition-colors ${view === 'day' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500'}`}
              >
                Tanggal
              </button>
              <button
                type="button"
                onClick={() => setView('month')}
                className={`px-2.5 py-1 rounded-md transition-colors ${view === 'month' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500'}`}
              >
                Bulan
              </button>
              <button
                type="button"
                onClick={() => setView('year')}
                className={`px-2.5 py-1 rounded-md transition-colors ${view === 'year' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500'}`}
              >
                Tahun
              </button>
            </div>
            <button
              type="button"
              onClick={() => { onChange({ mode: 'all' }); setOpen(false); }}
              className="text-xs font-medium text-slate-500 hover:text-slate-800 px-2 py-1 rounded hover:bg-slate-100"
            >
              Semua
            </button>
          </div>

          {view === 'day' && (
            <div>
              <div className="flex items-center justify-between mb-2 px-1">
                <button type="button" onClick={prevMonth} className="p-1 rounded hover:bg-slate-100 text-slate-600">
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => setView('month')}
                  className="text-sm font-semibold text-slate-800 hover:text-slate-600"
                >
                  {MONTH_NAMES[viewMonth]} {viewYear}
                </button>
                <button type="button" onClick={nextMonth} className="p-1 rounded hover:bg-slate-100 text-slate-600">
                  <ChevronRight size={16} />
                </button>
              </div>
              <div className="grid grid-cols-7 gap-0.5 text-center">
                {WEEKDAYS.map(w => (
                  <div key={w} className="text-[10px] font-semibold text-slate-400 py-1">{w}</div>
                ))}
                {cells.map((day, idx) => {
                  if (day === null) return <div key={`e-${idx}`} />;
                  const isSelected =
                    value.mode === 'day' &&
                    value.year === viewYear &&
                    value.month === viewMonth &&
                    value.day === day;
                  const isToday =
                    today.getFullYear() === viewYear && today.getMonth() === viewMonth && today.getDate() === day;
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => pickDay(day)}
                      className={`h-8 w-8 mx-auto text-xs rounded-lg transition-colors ${
                        isSelected
                          ? `${colors.bg} text-white`
                          : isToday
                          ? `${colors.bgSoft} ${colors.text} font-semibold`
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {view === 'month' && (
            <div>
              <div className="flex items-center justify-between mb-2 px-1">
                <button type="button" onClick={() => setViewYear(y => y - 1)} className="p-1 rounded hover:bg-slate-100 text-slate-600">
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => setView('year')}
                  className="text-sm font-semibold text-slate-800 hover:text-slate-600"
                >
                  {viewYear}
                </button>
                <button type="button" onClick={() => setViewYear(y => y + 1)} className="p-1 rounded hover:bg-slate-100 text-slate-600">
                  <ChevronRight size={16} />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {MONTH_NAMES.map((m, idx) => {
                  const isSelected = value.mode === 'month' && value.year === viewYear && value.month === idx;
                  const isCurrent = today.getFullYear() === viewYear && today.getMonth() === idx;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => pickMonth(idx)}
                      className={`py-2 text-xs rounded-lg transition-colors ${
                        isSelected
                          ? `${colors.bg} text-white`
                          : isCurrent
                          ? `${colors.bgSoft} ${colors.text} font-semibold`
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {view === 'year' && (
            <div>
              <div className="flex items-center justify-between mb-2 px-1">
                <button type="button" onClick={() => setViewYear(y => y - 12)} className="p-1 rounded hover:bg-slate-100 text-slate-600">
                  <ChevronLeft size={16} />
                </button>
                <span className="text-sm font-semibold text-slate-800">{yearBase} - {yearBase + 11}</span>
                <button type="button" onClick={() => setViewYear(y => y + 12)} className="p-1 rounded hover:bg-slate-100 text-slate-600">
                  <ChevronRight size={16} />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {yearOptions.map(y => {
                  const isSelected = value.mode === 'year' && value.year === y;
                  const isCurrent = today.getFullYear() === y;
                  return (
                    <button
                      key={y}
                      type="button"
                      onClick={() => pickYear(y)}
                      className={`py-2 text-xs rounded-lg transition-colors ${
                        isSelected
                          ? `${colors.bg} text-white`
                          : isCurrent
                          ? `${colors.bgSoft} ${colors.text} font-semibold`
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {y}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
