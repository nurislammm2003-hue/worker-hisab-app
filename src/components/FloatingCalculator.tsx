import { Check, Copy, Delete, GripHorizontal, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { roundMoney } from '../i18n';

const PANEL_WIDTH = 304;

function evaluateArithmetic(expr: string): number | null {
  const sanitized = expr
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/\s+/g, '');

  if (!sanitized) return null;

  // Tokenize numbers (including decimals) and operators + - * / %
  const tokens: string[] = [];
  let i = 0;
  while (i < sanitized.length) {
    const ch = sanitized[i];
    if (
      (ch >= '0' && ch <= '9') ||
      ch === '.' ||
      (ch === '-' && (tokens.length === 0 || ['+', '-', '*', '/', '('].includes(tokens[tokens.length - 1])))
    ) {
      let numStr = ch;
      i++;
      while (i < sanitized.length && ((sanitized[i] >= '0' && sanitized[i] <= '9') || sanitized[i] === '.')) {
        numStr += sanitized[i];
        i++;
      }
      if (numStr === '-' || numStr === '.' || numStr === '-.') return null;
      const parsed = Number(numStr);
      if (!Number.isFinite(parsed)) return null;
      tokens.push(String(parsed));
      continue;
    }

    if (['+', '-', '*', '/', '%'].includes(ch)) {
      tokens.push(ch);
      i++;
      continue;
    }

    return null;
  }

  if (tokens.length === 0) return null;

  // Handle trailing operator gracefully during live preview by trimming it
  const last = tokens[tokens.length - 1];
  if (['+', '-', '*', '/'].includes(last)) {
    tokens.pop();
  }
  if (tokens.length === 0) return null;

  // Convert percentage tokens attached to numbers: e.g. 200 * 10 % -> 200 * 0.1
  const resolved: (number | string)[] = [];
  for (let idx = 0; idx < tokens.length; idx++) {
    const tk = tokens[idx];
    if (tk === '%') {
      const prev = resolved[resolved.length - 1];
      if (typeof prev === 'number') {
        resolved[resolved.length - 1] = prev / 100;
      } else {
        return null;
      }
    } else if (['+', '-', '*', '/'].includes(tk)) {
      resolved.push(tk);
    } else {
      resolved.push(Number(tk));
    }
  }

  // First pass: * and /
  const pass1: (number | string)[] = [];
  let idx = 0;
  while (idx < resolved.length) {
    const item = resolved[idx];
    if (item === '*' || item === '/') {
      const left = pass1.pop();
      const right = resolved[idx + 1];
      if (typeof left !== 'number' || typeof right !== 'number') return null;
      if (item === '/' && right === 0) return null;
      pass1.push(item === '*' ? left * right : left / right);
      idx += 2;
    } else {
      pass1.push(item);
      idx += 1;
    }
  }

  // Second pass: + and -
  let total = pass1[0];
  if (typeof total !== 'number') return null;
  for (let p = 1; p < pass1.length; p += 2) {
    const op = pass1[p];
    const rhs = pass1[p + 1];
    if (typeof rhs !== 'number') return null;
    if (op === '+') total += rhs;
    else if (op === '-') total -= rhs;
    else return null;
  }

  return Number.isFinite(total) ? roundMoney(total) : null;
}

function formatCalcNumber(num: number): string {
  const rounded = roundMoney(num);
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

interface FloatingCalculatorProps {
  open: boolean;
  onClose: () => void;
}

export function FloatingCalculator({ open, onClose }: FloatingCalculatorProps) {
  const { lang } = useApp();
  const [expr, setExpr] = useState('');
  const [errorMsg, setErrorMsg] = useState(false);
  const [copied, setCopied] = useState(false);

  // Position state for the draggable calculator panel
  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    if (typeof window === 'undefined') return { x: 16, y: 64 };
    return {
      x: Math.max(12, window.innerWidth - PANEL_WIDTH - 16),
      y: 64,
    };
  });

  const dragRef = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({
    dragging: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
  });

  const clampPosition = useCallback((x: number, y: number) => {
    if (typeof window === 'undefined') return { x, y };
    const maxX = Math.max(8, window.innerWidth - PANEL_WIDTH - 8);
    const maxY = Math.max(8, window.innerHeight - 160);
    return {
      x: Math.min(Math.max(8, x), maxX),
      y: Math.min(Math.max(8, y), maxY),
    };
  }, []);

  useEffect(() => {
    const onResize = () => {
      setPos((prev) => clampPosition(prev.x, prev.y));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [clampPosition]);

  useEffect(() => {
    if (open && typeof window !== 'undefined') {
      setPos(clampPosition(window.innerWidth - PANEL_WIDTH - 16, 64));
    }
  }, [open, clampPosition]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Ignore drag start if user tapped the close button
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      originX: pos.x,
      originY: pos.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.dragging) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setPos(clampPosition(dragRef.current.originX + dx, dragRef.current.originY + dy));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current.dragging) {
      dragRef.current.dragging = false;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture already released
      }
    }
  };

  const appendToken = (token: string) => {
    setErrorMsg(false);
    setExpr((prev) => {
      const operators = ['+', '−', '×', '÷'];
      const lastChar = prev.slice(-1);

      if (operators.includes(token)) {
        if (!prev) {
          return token === '−' ? '−' : '';
        }
        if (operators.includes(lastChar)) {
          return prev.slice(0, -1) + token;
        }
        return prev + token;
      }

      if (token === '.') {
        // Prevent double dot in the current number segment
        const parts = prev.split(/[+−×÷%]/);
        const currentNum = parts[parts.length - 1] || '';
        if (currentNum.includes('.')) return prev;
        return currentNum === '' ? prev + '0.' : prev + '.';
      }

      if (token === '%') {
        if (!prev || operators.includes(lastChar) || lastChar === '%') return prev;
        return prev + '%';
      }

      if (token === '00') {
        if (!prev || operators.includes(lastChar)) return prev + '0';
        return prev + '00';
      }

      return prev + token;
    });
  };

  const handleClear = () => {
    setExpr('');
    setErrorMsg(false);
  };

  const handleBackspace = () => {
    setErrorMsg(false);
    setExpr((prev) => prev.slice(0, -1));
  };

  const handleEquals = () => {
    if (!expr) return;
    const res = evaluateArithmetic(expr);
    if (res === null) {
      setErrorMsg(true);
      return;
    }
    setExpr(formatCalcNumber(res));
    setErrorMsg(false);
  };

  const liveResult = expr ? evaluateArithmetic(expr) : null;

  const handleCopyResult = async () => {
    const val = liveResult !== null ? formatCalcNumber(liveResult) : expr;
    if (!val) return;
    try {
      await navigator.clipboard.writeText(val);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unsupported
    }
  };

  const buttons: {
    label: string;
    value: string;
    variant?: 'op' | 'action' | 'eq';
  }[] = [
    { label: 'C', value: 'CLEAR', variant: 'action' },
    { label: '⌫', value: 'BACK', variant: 'action' },
    { label: '%', value: '%', variant: 'op' },
    { label: '÷', value: '÷', variant: 'op' },

    { label: '7', value: '7' },
    { label: '8', value: '8' },
    { label: '9', value: '9' },
    { label: '×', value: '×', variant: 'op' },

    { label: '4', value: '4' },
    { label: '5', value: '5' },
    { label: '6', value: '6' },
    { label: '−', value: '−', variant: 'op' },

    { label: '1', value: '1' },
    { label: '2', value: '2' },
    { label: '3', value: '3' },
    { label: '+', value: '+', variant: 'op' },

    { label: '00', value: '00' },
    { label: '0', value: '0' },
    { label: '.', value: '.' },
    { label: '=', value: 'EQ', variant: 'eq' },
  ];

  if (!open) return null;

  return (
    <div
      style={{ left: `${pos.x}px`, top: `${pos.y}px`, width: `${PANEL_WIDTH}px` }}
      className="no-print fixed z-50 rounded-2xl bg-white dark:bg-slate-900 border-2 border-[#006A4E]/40 dark:border-slate-700 shadow-lg overflow-hidden select-none"
    >
      {/* Draggable Title Bar */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="touch-none cursor-grab active:cursor-grabbing bg-[#006A4E] text-white px-3.5 py-2.5 flex items-center justify-between gap-2"
      >
        <div className="flex items-center gap-2 min-w-0">
          <GripHorizontal className="w-4 h-4 text-emerald-200 shrink-0" />
          <span className="text-xs font-bold tracking-wide truncate">
            {lang === 'bn' ? 'হিসাব ক্যালকুলেটর' : 'Quick Calculator'}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={lang === 'bn' ? 'বন্ধ করুন' : 'Close calculator'}
          className="w-8 h-8 rounded-lg flex items-center justify-center bg-[#F42A41] text-white hover:bg-[#dc2036] transition-colors shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

          {/* Display Screen */}
          <div className="px-4 py-3 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800">
            <div className="min-h-[24px] text-right text-sm font-mono text-slate-600 dark:text-slate-300 break-all">
              {expr || '0'}
            </div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleCopyResult}
                disabled={!expr}
                title={lang === 'bn' ? 'ফলাফল কপি করুন' : 'Copy result'}
                className="min-h-[32px] px-2 rounded-lg text-[11px] font-bold text-[#006A4E] dark:text-emerald-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 disabled:opacity-40 inline-flex items-center gap-1"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? (lang === 'bn' ? 'কপি' : 'Copied') : lang === 'bn' ? 'কপি' : 'Copy'}</span>
              </button>
              <div
                className={`text-right text-2xl font-bold tabular-nums font-mono truncate ${
                  errorMsg
                    ? 'text-[#F42A41] text-base'
                    : 'text-slate-900 dark:text-white'
                }`}
              >
                {errorMsg
                  ? lang === 'bn'
                    ? 'ভুল হিসাব'
                    : 'Error'
                  : liveResult !== null
                    ? `৳ ${formatCalcNumber(liveResult)}`
                    : '৳ 0'}
              </div>
            </div>
          </div>

          {/* Keypad */}
          <div className="p-3 grid grid-cols-4 gap-2 bg-white dark:bg-slate-900">
            {buttons.map((btn) => {
              const handlePress = () => {
                if (btn.value === 'CLEAR') handleClear();
                else if (btn.value === 'BACK') handleBackspace();
                else if (btn.value === 'EQ') handleEquals();
                else appendToken(btn.value);
              };

              let styleClass =
                'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white hover:bg-slate-200 dark:hover:bg-slate-700';
              if (btn.variant === 'op') {
                styleClass =
                  'bg-[#006A4E]/10 dark:bg-emerald-950/60 text-[#006A4E] dark:text-emerald-300 hover:bg-[#006A4E]/20';
              } else if (btn.variant === 'action') {
                styleClass =
                  'bg-[#F42A41]/10 dark:bg-rose-950/40 text-[#F42A41] dark:text-rose-300 hover:bg-[#F42A41]/20';
              } else if (btn.variant === 'eq') {
                styleClass = 'bg-[#006A4E] text-white hover:bg-[#00553e]';
              }

              return (
                <button
                  key={btn.label}
                  type="button"
                  onClick={handlePress}
                  className={`h-11 rounded-xl text-base font-bold font-mono active:scale-95 transition-transform flex items-center justify-center ${styleClass}`}
                >
                  {btn.value === 'BACK' ? <Delete className="w-4 h-4" /> : btn.label}
                </button>
              );
            })}
          </div>
        </div>
  );
}
