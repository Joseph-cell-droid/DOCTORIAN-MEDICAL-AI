import React from 'react';
import { Check, X, Lock, Sparkles } from 'lucide-react';
import { validatePasswordStrength } from '../utils/security';

interface PasswordStrengthIndicatorProps {
  password?: string;
  email?: string;
  fullName?: string;
  showRequirements?: boolean;
  onGenerateStrong?: () => void;
}

export const PasswordStrengthIndicator: React.FC<PasswordStrengthIndicatorProps> = ({
  password = '',
  email,
  fullName,
  showRequirements = true,
  onGenerateStrong
}) => {
  const result = validatePasswordStrength(password, { email, fullName });

  const getBarColor = () => {
    if (result.score >= 95) return 'bg-emerald-500';
    if (result.score >= 80) return 'bg-blue-500';
    if (result.score >= 45) return 'bg-amber-500';
    return 'bg-red-500';
  };

  const getTextColor = () => {
    if (result.score >= 95) return 'text-emerald-600 dark:text-emerald-400';
    if (result.score >= 80) return 'text-blue-600 dark:text-blue-400';
    if (result.score >= 45) return 'text-amber-600 dark:text-amber-400';
    return 'text-red-600 dark:text-red-400';
  };

  return (
    <div className="space-y-2.5 font-sans animate-fade-in">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-[10px]">
            Password Security
          </span>
          <div className="flex items-center gap-2">
            {onGenerateStrong && (
              <button
                type="button"
                onClick={onGenerateStrong}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-700 dark:text-cyan-300 font-bold text-[10px] transition-colors cursor-pointer"
              >
                <Sparkles size={11} />
                <span>Suggest Strong</span>
              </button>
            )}
            <span className={`font-black uppercase tracking-wider text-[10px] ${getTextColor()}`}>
              {result.level} ({result.score}%)
            </span>
          </div>
        </div>

        <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden p-0.5 border border-slate-200/50 dark:border-slate-800">
          <div
            className={`h-full rounded-full transition-all duration-300 ${getBarColor()}`}
            style={{ width: `${Math.max(result.score, 5)}%` }}
          />
        </div>
      </div>

      {showRequirements && (
        <div className="grid grid-cols-2 gap-1.5 pt-0.5 text-[11px]">
          <RuleItem met={result.hasMinLength} label="10+ characters" />
          <RuleItem met={result.hasUppercase && result.hasLowercase} label="Upper & lowercase" />
          <RuleItem met={result.hasNumber} label="Number (0–9)" />
          <RuleItem met={result.hasSpecialChar} label="Symbol (!@#$...)" />
          <div className="col-span-2">
            <RuleItem met={Boolean(password) && result.notCommonOrPersonal} label="Unique (not common, name, or email)" />
          </div>
        </div>
      )}

      <div className="flex items-center gap-2 px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800/40 rounded-lg border border-slate-100 dark:border-slate-800/80 text-[10px] font-medium text-slate-500 dark:text-slate-400">
        <Lock size={11} className="text-indigo-500 shrink-0" />
        <span>Stored strictly as a salted bcrypt hash — never saved in plaintext.</span>
      </div>
    </div>
  );
};

const RuleItem: React.FC<{ met: boolean; label: string }> = ({ met, label }) => (
  <div className="flex items-center gap-1.5">
    {met ? (
      <Check size={13} className="text-emerald-500 shrink-0" />
    ) : (
      <X size={13} className="text-slate-300 dark:text-slate-600 shrink-0" />
    )}
    <span className={met ? 'text-slate-800 dark:text-slate-200 font-semibold' : 'text-slate-400'}>
      {label}
    </span>
  </div>
);
