import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import {
  deleteAssetAction, deleteInvestmentAccountAction, deleteMovementAction,
} from "@/actions/investments";
import { AssetDialog } from "@/components/investments/asset-dialog";
import { InvestmentAccountDialog } from "@/components/investments/investment-account-dialog";
import { MovementDialog } from "@/components/investments/movement-dialog";
import { PriceDialog } from "@/components/investments/price-dialog";
import { Result } from "@/components/investments/result";
import { DeleteButton } from "@/components/ui/delete-button";
import { EmptyState } from "@/components/ui/list-row";
import { Money } from "@/components/ui/money";
import { StatCard } from "@/components/ui/stat-card";
import { cardClass } from "@/components/ui/styles";
import { findPrivateData, getPrivateData } from "@/lib/api";
import { formatDatePt, formatPriceBRL, formatQuantity } from "@/lib/format";
import { hiddenMoney } from "@/lib/privacy";
import { cn } from "@/lib/utils";
import {
  assetKindLabels, movementTypeLabels, type Account, type InvestmentAsset, type InvestmentDetail, type InvestmentMovement,
} from "@/types/finance";

export const metadata: Metadata = { title: "Conta de investimento" };

/** Preço unitário que respeita o modo "ocultar valores". */
function Price({ value }: { value: string }) {
  return (
    <span className="money">
      <span className="money-value">{formatPriceBRL(value)}</span>
      <span className="money-mask" aria-label="Valor oculto">{hiddenMoney}</span>
    </span>
  );
}

function AssetCard({ asset, accounts }: { asset: InvestmentAsset; accounts: Account[] }) {
  const details = asset.quoted
    ? [
      <>{formatQuantity(asset.quantity ?? "0")} {asset.kind === "crypto" ? "unidades" : "cotas"}</>,
      asset.averagePrice ? <>preço médio <Price value={asset.averagePrice} /></> : null,
      asset.price ? <>cotação <Price value={asset.price} />{asset.priceDate ? ` em ${formatDatePt(asset.priceDate)}` : ""}</> : null,
    ]
    : [
      <>aportado <Money value={asset.contributed} /></>,
      Number(asset.withdrawn) ? <>resgatado <Money value={asset.withdrawn} /></> : null,
    ];
  if (Number(asset.income)) details.push(<>proventos <Money value={asset.income} /></>);

  return (
    <li className="space-y-3 px-4 py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2">
            <span className="truncate font-semibold text-navy-950">{asset.name}</span>
            <span className="shrink-0 rounded-full bg-navy-50 px-2 py-0.5 text-xs font-medium text-navy-700">
              {assetKindLabels[asset.kind]}
            </span>
          </p>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            {details.filter(Boolean).map((detail, index) => (
              <span key={index}>{index ? " · " : ""}{detail}</span>
            ))}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-semibold tabular-nums text-navy-950"><Money value={asset.value} /></p>
          <Result result={asset.result} contributed={asset.contributed} className="text-xs font-semibold" />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <MovementDialog asset={asset} accounts={accounts} />
        <PriceDialog asset={asset} />
        <span className="ml-auto flex items-center">
          <AssetDialog accountId="" asset={asset} />
          <DeleteButton
            id={asset.id}
            label={asset.name}
            action={deleteAssetAction}
            confirmMessage={`Excluir ${asset.name} e as ${asset.movementCount} movimentações dele? O que entrou ou saiu das contas também é desfeito.`}
          />
        </span>
      </div>
    </li>
  );
}

const movementTone: Record<InvestmentMovement["type"], string> = {
  buy: "text-navy-950",
  sell: "text-navy-950",
  income: "text-brand-700",
  gain: "text-brand-700",
  loss: "text-rose-700",
};

function MovementRow({ movement }: { movement: InvestmentMovement }) {
  const label = movement.quantity && movement.type === "buy"
    ? "Compra"
    : movement.quantity && movement.type === "sell" ? "Venda" : movementTypeLabels[movement.type];
  const detail = [
    movement.quantity && movement.unitPrice
      ? <>{formatQuantity(movement.quantity)} × <Price value={movement.unitPrice} />{Number(movement.fees) ? <> + taxas <Money value={movement.fees} /></> : null}</>
      : null,
    movement.cashAccountName
      ? `${movement.type === "buy" ? "saiu de" : "entrou em"} ${movement.cashAccountName}`
      : null,
    movement.note,
  ].filter(Boolean);

  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-slate-800">
          {label} · {movement.assetName}
        </p>
        <p className="truncate text-xs text-slate-500">
          {formatDatePt(movement.date)}
          {detail.map((item, index) => <span key={index}> · {item}</span>)}
        </p>
      </div>
      <span className={cn("shrink-0 text-sm font-semibold tabular-nums", movementTone[movement.type])}>
        <Money value={movement.amount} prefix={movement.type === "loss" ? "−" : ""} />
      </span>
      <span className="-mr-2 shrink-0">
        <DeleteButton
          id={movement.id}
          label={`${label} de ${movement.assetName}`}
          action={deleteMovementAction}
          confirmMessage={`Excluir ${label.toLowerCase()} de ${movement.assetName} em ${formatDatePt(movement.date)}?`}
        />
      </span>
    </li>
  );
}

export default async function InvestmentAccountPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [detail, accounts] = await Promise.all([
    findPrivateData<InvestmentDetail>(`/v1/investments/${id}`),
    getPrivateData<Account[]>("/v1/accounts"),
  ]);
  if (!detail) redirect("/investimentos");
  const { account, totals, assets, movements } = detail;

  return (
    <div className="space-y-6">
      <header className="space-y-3">
        <Link href="/investimentos" className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden /> Investimentos
        </Link>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <h1 className="truncate text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl">{account.name}</h1>
              <InvestmentAccountDialog account={account} />
              <DeleteButton
                id={account.id}
                label={account.name}
                action={deleteInvestmentAccountAction}
                confirmMessage={`Excluir a conta "${account.name}"? Só é possível excluir contas sem ativos.`}
              />
            </div>
            {account.institution ? <p className="text-sm text-slate-600">{account.institution}</p> : null}
          </div>
          <div className="flex shrink-0 [&>*]:w-full sm:[&>*]:w-auto">
            <AssetDialog accountId={account.id} />
          </div>
        </div>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Resumo da conta">
        <StatCard title="Valor atual" value={totals.value} tone="neutral" />
        <StatCard title="Investido" value={totals.invested} tone="neutral" hint="Aportes menos resgates" />
        <StatCard title="Resultado" value={totals.result} />
        <StatCard title="Proventos" value={totals.income} tone="income" />
      </section>

      <section className={cardClass} aria-labelledby="ativos">
        <h2 id="ativos" className="border-b border-brand-50 px-4 py-3 font-semibold text-navy-950">Ativos</h2>
        {assets.length === 0 ? (
          <EmptyState>Nenhum ativo nesta conta. Use “Novo ativo” para cadastrar ações, FIIs, renda fixa e outros.</EmptyState>
        ) : (
          <ul className="divide-y divide-brand-50">
            {assets.map((asset) => <AssetCard key={asset.id} asset={asset} accounts={accounts} />)}
          </ul>
        )}
      </section>

      <section className={cardClass} aria-labelledby="movimentacoes">
        <h2 id="movimentacoes" className="border-b border-brand-50 px-4 py-3 font-semibold text-navy-950">Movimentações</h2>
        {movements.length === 0 ? (
          <EmptyState>As compras, vendas, aportes, resgates e proventos aparecem aqui.</EmptyState>
        ) : (
          <ul className="divide-y divide-brand-50">
            {movements.map((movement) => <MovementRow key={movement.id} movement={movement} />)}
          </ul>
        )}
      </section>
    </div>
  );
}
