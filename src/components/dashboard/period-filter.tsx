"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { filterClass, secondaryButtonClass } from "@/components/ui/styles";
import { shiftMonth } from "@/lib/format";
import { cn } from "@/lib/utils";

const months = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

const href = (month: string, current: string) => (month === current ? "/dashboard" : `/dashboard?month=${month}`);

/** Escolha do mês e do ano do painel, com setas para o mês anterior e o seguinte. */
export function PeriodFilter({ monthKey, currentMonthKey }: { monthKey: string; currentMonthKey: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [year, month] = monthKey.split("-").map(Number);
  const currentYear = Number(currentMonthKey.slice(0, 4));
  const firstYear = Math.min(year, currentYear - 10);
  const lastYear = Math.max(year, currentYear + 1);
  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, index) => lastYear - index);

  const go = (nextYear: number, nextMonth: number) => {
    const key = `${nextYear}-${String(nextMonth).padStart(2, "0")}`;
    startTransition(() => router.push(href(key, currentMonthKey)));
  };

  return (
    <nav aria-label="Período do painel" className={cn("flex flex-wrap items-center gap-2", pending && "opacity-70")}>
      <Link href={href(shiftMonth(monthKey, -1), currentMonthKey)} aria-label="Mês anterior" className={cn(secondaryButtonClass, "shrink-0 p-2.5")}>
        <ChevronLeft className="h-4 w-4" aria-hidden />
      </Link>
      <label htmlFor="dashboard-month" className="sr-only">Mês</label>
      <select
        id="dashboard-month"
        value={month}
        onChange={(event) => go(year, Number(event.target.value))}
        className={cn(filterClass, "min-w-0 flex-1 sm:flex-none")}
      >
        {months.map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
      </select>
      <label htmlFor="dashboard-year" className="sr-only">Ano</label>
      <select
        id="dashboard-year"
        value={year}
        onChange={(event) => go(Number(event.target.value), month)}
        className={filterClass}
      >
        {years.map((value) => <option key={value} value={value}>{value}</option>)}
      </select>
      <Link href={href(shiftMonth(monthKey, 1), currentMonthKey)} aria-label="Próximo mês" className={cn(secondaryButtonClass, "shrink-0 p-2.5")}>
        <ChevronRight className="h-4 w-4" aria-hidden />
      </Link>
      {monthKey === currentMonthKey ? null : (
        <Link href="/dashboard" className="basis-full text-sm font-medium text-brand-700 hover:underline sm:basis-auto">
          Voltar ao mês atual
        </Link>
      )}
    </nav>
  );
}
