"use client";

import Link from "next/link";
import { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type CompactEntityRowProps = {
  href?: string;
  icon: LucideIcon;
  tone: string;
  title: string;
  subtitle: string;
  description?: string;
  badge?: string;
  trailingLabel: string;
  trailingValue: string;
  footer?: ReactNode;
};

function CompactEntityRowBody({
  icon: Icon,
  tone,
  title,
  subtitle,
  description,
  trailingLabel,
  trailingValue,
  footer,
}: CompactEntityRowProps) {
  return (
    <div className="group flex items-start gap-3 border-b border-white/[0.06] px-3 py-4 transition-colors last:border-b-0 hover:bg-white/[0.02]">
      <div
        className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-white/[0.06]"
        style={{ background: "rgba(255,255,255,0.02)" }}
      >
        <Icon size={16} style={{ color: tone }} strokeWidth={1.9} />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="truncate text-sm font-medium text-white">{title}</p>
          <span className="text-xs" style={{ color: "var(--muted)" }}>
            {subtitle}
          </span>
        </div>

        {description ? (
          <p className="mt-1 font-mono text-[11px] leading-5" style={{ color: "var(--muted)" }}>
            {description}
          </p>
        ) : null}

        {footer ? <div className="mt-2">{footer}</div> : null}
      </div>

      <div className="shrink-0 text-right">
        <p className="text-[9px] font-semibold uppercase tracking-[0.22em]" style={{ color: "var(--muted)" }}>
          {trailingLabel}
        </p>
        <p className="mt-1 font-mono text-[12px] tabular-nums text-white">{trailingValue}</p>
      </div>
    </div>
  );
}

export function CompactEntityRow(props: CompactEntityRowProps) {
  if (props.href) {
    return (
      <Link href={props.href} className="block focus-ring rounded-[12px]">
        <CompactEntityRowBody {...props} />
      </Link>
    );
  }

  return <CompactEntityRowBody {...props} />;
}
