import React, { useState, useEffect } from "react";
import { Eye, EyeOff, ShieldAlert, KeyRound, Lock, Check } from "lucide-react";

interface SensitiveMaskProps {
  text: string;
  className?: string;
  autoDetect?: boolean;
}

// Sensitive data pattern detectors (Passwords, Recovery Keys, License Keys, OTPs)
const SENSITIVE_PATTERNS = [
  /password\s*[:=]\s*(\S+)/i,
  /pass\s*[:=]\s*(\S+)/i,
  /recovery\s*code[s]?\s*[:=]\s*([A-Za-z0-9\-\s]+)/i,
  /license\s*key\s*[:=]\s*([A-Za-z0-9\-]+)/i,
  /secret\s*[:=]\s*(\S+)/i,
  /otp\s*[:=]\s*([0-9]{4,8})/i,
];

export function isSensitiveText(text: string): boolean {
  if (!text) return false;
  return SENSITIVE_PATTERNS.some((pattern) => pattern.test(text));
}

export const SensitiveMask: React.FC<SensitiveMaskProps> = ({
  text,
  className = "",
  autoDetect = true,
}) => {
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);

  const shouldMask = autoDetect ? isSensitiveText(text) : true;

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (revealed) {
      // Auto-hide credentials after 15 seconds for protection
      timer = setTimeout(() => {
        setRevealed(false);
      }, 15000);
    }
    return () => clearTimeout(timer);
  }, [revealed]);

  if (!shouldMask) {
    return <span className={className}>{text}</span>;
  }

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`my-1.5 rounded-xl border border-gold/30 bg-black/60 p-3 shadow-lg backdrop-blur-md transition-all ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gold/10 text-gold border border-gold/20">
            <Lock size={15} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-gold">
              <ShieldAlert size={13} />
              <span>Protected Credential Data</span>
            </div>
            <p className="text-[11px] text-muted-foreground truncate">
              HUXZAIN Vault Protection active
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setRevealed(!revealed)}
            className="flex items-center gap-1.5 rounded-lg border border-gold/30 bg-gold/10 px-3 py-1.5 text-xs font-medium text-gold hover:bg-gold/20 transition-colors"
          >
            {revealed ? (
              <>
                <EyeOff size={13} />
                <span>Hide</span>
              </>
            ) : (
              <>
                <Eye size={13} />
                <span>Click to Reveal</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Content display */}
      <div className="mt-2.5 pt-2 border-t border-white/5">
        {revealed ? (
          <div className="flex items-center justify-between gap-2 rounded-lg bg-surface/80 p-2.5 text-xs font-mono text-white border border-white/10">
            <span className="break-all select-all">{text}</span>
            <button
              type="button"
              onClick={handleCopy}
              className="shrink-0 p-1 text-gold hover:text-gold/80 transition-colors"
              title="Copy credentials"
            >
              {copied ? <Check size={14} className="text-emerald-400" /> : <KeyRound size={14} />}
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1 rounded-lg bg-white/5 p-2.5 text-xs font-mono text-muted-foreground/60 select-none">
            <span>••••••••••••••••••••••••</span>
          </div>
        )}
      </div>
    </div>
  );
};
