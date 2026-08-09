/**
 * HX-007 — Transaction Summary panel (reusable, client mockup 201700/201600).
 *
 * ONE presentation for BOTH the listing form (seller view — payout focus) and
 * checkout (buyer view — includes Buyer Protection + processing fee). Every
 * number comes from a pre-computed `TransactionSummary` (computeTransactionSummary)
 * — this component performs NO financial math of its own.
 */

import {
  ShieldCheck,
  ShieldAlert,
  Scale,
  TrendingUp,
  BadgeCheck,
  Lock,
  Info,
  CheckCircle2,
  Clock,
  CalendarCheck,
  Wallet,
  Landmark,
} from "lucide-react";
import { formatPrice } from "@/lib/marketplace/listing-adapter";
import type { TransactionSummary } from "@/lib/finance";

type Variant = "listing" | "checkout";

const FEATURES = [
  { icon: ShieldCheck, title: "Secure Escrow", body: "Funds are held securely until the transaction is successfully completed." },
  { icon: ShieldAlert, title: "Fraud Protection", body: "Advanced systems to prevent fraud and protect real orders." },
  { icon: Scale, title: "Human Dispute Resolution", body: "Professional moderation and fair resolution when disputes arise." },
  { icon: TrendingUp, title: "Seller Growth & Visibility", body: "Better exposure, search ranking and growth opportunities." },
  { icon: BadgeCheck, title: "Verified Marketplace", body: "Verified processes, trusted community and continuous monitoring." },
  { icon: Lock, title: "Platform Security", body: "Enterprise-grade security to keep your business and data safe." },
] as const;

function daysLabel(days: number): string {
  if (days <= 0) return "Instant";
  return days === 1 ? "1 Day" : `${days} Days`;
}

function Row({
  label,
  value,
  tone = "default",
  strong = false,
}: {
  label: string;
  value: string;
  tone?: "default" | "muted" | "deduct" | "add";
  strong?: boolean;
}) {
  const valueColor =
    tone === "deduct"
      ? "text-red-400"
      : tone === "add"
        ? "text-amber-300"
        : strong
          ? "text-white"
          : "text-foreground";
  return (
    <div className="flex items-center justify-between text-sm">
      <span className={tone === "muted" ? "text-muted-foreground" : "text-muted-foreground"}>{label}</span>
      <span className={`${valueColor} ${strong ? "font-bold" : "font-medium"} tabular-nums`}>{value}</span>
    </div>
  );
}

export function TransactionSummaryPanel({
  summary,
  variant = "listing",
  className = "",
}: {
  summary: TransactionSummary;
  variant?: Variant;
  className?: string;
}) {
  const isCheckout = variant === "checkout";
  const hasValues = summary.priceInr > 0;

  const orderTotal = isCheckout ? summary.buyerPaysInr : summary.priceInr;
  const totalLabel = isCheckout ? "Total amount charged for this order." : "Total value of this order.";

  return (
    <div
      className={`rounded-2xl border border-gold/20 bg-gradient-to-b from-gold/[0.06] to-transparent p-5 sm:p-6 space-y-6 ${className}`}
    >
      {/* Header */}
      <div className="flex items-start gap-3">
        <div className="size-9 rounded-xl bg-gold/10 border border-gold/30 flex items-center justify-center text-gold shrink-0">
          <ShieldCheck className="size-5" />
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-lg font-bold text-white">Transaction Summary</h3>
            <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider text-gold bg-gold/10 border border-gold/20 px-2 py-0.5 rounded-full font-bold font-sans">
              <ShieldCheck className="size-3" /> Protected by HUXZAIN
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1 leading-relaxed font-sans">
            Every order is secured with escrow protection, fraud prevention and dispute assistance to
            ensure a safe experience for both buyers and sellers.
          </p>
        </div>
      </div>

      {/* Hero cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.07] p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300 font-sans">
            <Wallet className="size-3.5" /> Estimated Seller Payout
          </div>
          <div className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-emerald-400 tabular-nums">
            {hasValues ? formatPrice(summary.sellerReceivesInr) : "Nil"}
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground leading-snug font-sans">
            The estimated amount you'll receive after applicable marketplace services.
          </p>
        </div>
        <div className="rounded-xl border border-sky-500/25 bg-sky-500/[0.07] p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-300 font-sans">
            <Landmark className="size-3.5" /> Order Total
          </div>
          <div className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-sky-400 tabular-nums">
            {hasValues ? formatPrice(orderTotal) : "Nil"}
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground leading-snug font-sans">{totalLabel}</p>
        </div>
      </div>

      {/* Fee breakdown */}
      <div className="rounded-xl border border-border bg-surface/30 p-4 space-y-2">
        <Row label="Item Price" value={hasValues ? formatPrice(summary.priceInr) : "Nil"} />
        <Row
          label={`Platform Commission (${hasValues ? summary.commissionPercent : 0}%)`}
          value={hasValues ? `− ${formatPrice(summary.commissionInr)}` : "Nil"}
          tone="deduct"
        />
        {isCheckout && summary.protectionSelected && (
          <Row
            label="Buyer Protection"
            value={hasValues ? `+ ${formatPrice(summary.protectionFeeInr)}` : "Nil"}
            tone="add"
          />
        )}
        {isCheckout && summary.processingFeeInr > 0 && summary.processingFeePayer === "buyer" && (
          <Row label="Processing Fee" value={hasValues ? `+ ${formatPrice(summary.processingFeeInr)}` : "Nil"} tone="add" />
        )}
        {summary.processingFeeInr > 0 && summary.processingFeePayer === "seller" && (
          <Row label="Processing Fee" value={hasValues ? `− ${formatPrice(summary.processingFeeInr)}` : "Nil"} tone="deduct" />
        )}
        <div className="h-px bg-border my-1" />
        <Row label="Estimated Seller Payout" value={hasValues ? formatPrice(summary.sellerReceivesInr) : "Nil"} strong />
        <Row label={isCheckout ? "Order Total" : "Buyer Pays"} value={hasValues ? formatPrice(orderTotal) : "Nil"} strong />
      </div>

       {/* What you get */}
      <div className="border-t border-white/5 pt-5">
        <div className="text-center text-xs font-bold text-muted-foreground uppercase tracking-widest mb-4">
          What You Get With Every Order
        </div>
        <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
          {[
            { icon: ShieldCheck, title: "Secure Escrow", desc: "Funds are held securely until the transaction is successfully completed." },
            { icon: Lock, title: "Fraud Protection", desc: "Advanced systems to prevent fraud and protect your earnings." },
            { icon: Scale, title: "Dispute Assistance", desc: "Human moderation and fair resolution when disputes arise." },
            { icon: TrendingUp, title: "Seller Visibility", desc: "Better exposure for your listings across the marketplace." },
            { icon: BadgeCheck, title: "Verified Marketplace", desc: "Verified infrastructure and trusted by thousands of users." },
            { icon: Landmark, title: "Platform Operations", desc: "Continuous platform maintenance and 24/7 support." }
          ].map((f, idx) => (
            <div key={idx} className="flex flex-col items-center text-center space-y-2">
              <f.icon className="size-5 text-gold shrink-0" />
              <div className="font-bold text-[10.5px] text-white leading-tight">{f.title}</div>
              <p className="text-[9px] text-[#5c6170] leading-normal">{f.desc}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 rounded-xl border border-white/5 bg-[#0a0b0d]/30 p-2.5 flex items-start gap-2 justify-center">
          <Info className="size-3.5 text-gold shrink-0 mt-0.5" />
          <p className="text-[10px] text-muted-foreground leading-snug">
            No hidden charges. The amount shown above is exactly what you'll receive after a successful transaction.
          </p>
        </div>
      </div>

      {/* Transaction Timeline */}
      <div className="border-t border-white/5 pt-5 space-y-4">
        <h4 className="text-sm font-bold text-white flex items-center gap-1.5 font-display">
          Transaction Timeline
          <Info className="size-3.5 text-muted-foreground/60 cursor-help" />
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 relative">
          {/* Timeline steps */}
          <div className="rounded-xl border border-white/5 bg-[#0a0b0d]/50 p-4.5 text-center relative group">
            <div className="size-9 rounded-full bg-violet-500/10 border border-violet-500/20 flex items-center justify-center text-violet-300 mx-auto mb-2.5">
              <ShieldCheck className="size-4.5" />
            </div>
            <div className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Protection & Review Window</div>
            <div className="text-sm font-bold text-violet-300 mt-1">7 - 14 Days</div>
            <p className="text-[9.5px] text-[#5c6170] mt-1.5 leading-relaxed">
              Buyers get time to review the account and confirm everything is as described. You get full protection during this period.
            </p>
          </div>

          <div className="rounded-xl border border-white/5 bg-[#0a0b0d]/50 p-4.5 text-center relative group">
            <div className="size-9 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-300 mx-auto mb-2.5">
              <CalendarCheck className="size-4.5" />
            </div>
            <div className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Settlement Eligibility</div>
            <div className="text-sm font-bold text-emerald-300 mt-1">After 7 Days</div>
            <p className="text-[9.5px] text-[#5c6170] mt-1.5 leading-relaxed">
              Once the protection window is successfully completed, your payout becomes eligible.
            </p>
          </div>

          <div className="rounded-xl border border-white/5 bg-[#0a0b0d]/50 p-4.5 text-center relative group">
            <div className="size-9 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-300 mx-auto mb-2.5">
              <Clock className="size-4.5" />
            </div>
            <div className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Withdrawal Processing</div>
            <div className="text-sm font-bold text-gold mt-1">24 - 72 Hours</div>
            <p className="text-[9.5px] text-[#5c6170] mt-1.5 leading-relaxed">
              After you request a withdrawal, our finance team processes the payout to your account.
            </p>
          </div>
        </div>

        {/* Security badges checklist strip */}
        <div className="rounded-xl border border-gold/15 bg-gradient-to-r from-[#0c0d10] via-gold/[0.01] to-[#0c0d10] p-4 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="size-9 rounded-xl bg-gold/10 border border-gold/20 flex items-center justify-center text-gold shrink-0">
              <Lock className="size-4.5" />
            </div>
            <div className="text-left">
              <div className="font-bold text-xs text-white">Your security is our priority.</div>
              <p className="text-[10px] text-[#8e93a3] mt-0.5 font-medium leading-relaxed font-sans">
                HUXZAIN ensures secure payments, transparent processes and a trusted environment for digital transactions.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-[9.5px] font-bold text-muted-foreground uppercase tracking-wider shrink-0 justify-center font-sans">
            <div className="flex items-center gap-1">
              <ShieldCheck className="size-4 text-emerald-400" />
              <span>SSL Secured (256-bit)</span>
            </div>
            <div className="flex items-center gap-1">
              <BadgeCheck className="size-4 text-gold" />
              <span>Verified Platform</span>
            </div>
            <div className="flex items-center gap-1">
              <ShieldCheck className="size-4 text-sky-400" />
              <span>24/7 Support</span>
            </div>
          </div>
        </div>
      </div>

      {/* Flags — surfaced honestly */}
      {summary.flags.unmappedCategory && (
        <FlagNote text="This category has no documented commission rate yet, so a legacy platform fee is applied. Final fees will be confirmed by the HUXZAIN team." />
      )}
      {summary.flags.protectionUnavailableForAmount && (
        <FlagNote text="Buyer Protection is not available for this order amount. Your order is still fully covered by escrow." />
      )}
    </div>
  );
}

function FlagNote({ text }: { text: string }) {
  return (
    <div className="rounded-lg border border-amber-500/25 bg-amber-500/[0.06] p-2.5 flex items-start gap-2">
      <ShieldAlert className="size-3.5 text-amber-300 shrink-0 mt-0.5" />
      <p className="text-[10px] text-amber-200/90 leading-snug font-sans">{text}</p>
    </div>
  );
}
