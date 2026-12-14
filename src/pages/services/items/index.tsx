import { ColumnDef, OnChangeFn, PaginationState, SortingState } from "@tanstack/react-table";
import { CheckSquare, Download, Loader2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import api from "@/api";
import { FailureClassificationBadge, ItemStatusBadge } from "@/components/panel/badges";
import { ManualResolutionDialog } from "@/components/panel/manual-resolution-dialog";
import { PanelFilters } from "@/components/panel/panel-filters";
import { PeriodSelect } from "@/components/panel/period-select";
import { ServicePage } from "@/components/service-hub/service-page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DataTable } from "@/components/ui/data-table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { usePeriod } from "@/hooks/use-period";
import { downloadBlob } from "@/lib/download";
import { CLASSIFICATION_LABEL, CLASSIFICATION_ORDER } from "@/lib/failure-classification";
import { formatDateTime } from "@/lib/time";
import { FailureClassification, IPaginated, IPanelItem } from "@/service/types/Panel";
import { IPanelField, IServiceDefinition } from "@/service/types/Service";

const PAGE_SIZE = 25;
const ALL = "all";

const currencyFormatter = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

function formatCurrency(value: number) {
  return Number.isFinite(value) ? currencyFormatter.format(value) : "—";
}

function renderValue(field: IPanelField, value: unknown) {
  if (value === null || value === undefined || value === "") return "—";
  if (field.type === "datetime") return formatDateTime(String(value));
  if (field.type === "boolean") return value ? "Sim" : "Não";
  if (field.type === "number") return String(value);
  if (field.type === "currency") return formatCurrency(Number(value));
  if (field.type === "link") {
    const raw = String(value);
    // Sem linkTemplate, o próprio valor já é a URL completa (ex.: link de download) — mostra um
    // rótulo curto em vez da URL inteira. Com linkTemplate, o valor é um id substituído nele.
    // Às vezes o valor não é uma URL de verdade (ex.: a DW LAW grava "Sem acesso ao processo" no
    // lugar do link) — nesse caso mostra como texto normal, não como link quebrado.
    if (!field.linkTemplate && !/^https?:\/\//i.test(raw)) {
      return <span className="block max-w-[280px] truncate" title={raw}>{raw}</span>;
    }
    const href = field.linkTemplate ? field.linkTemplate.replace("{value}", encodeURIComponent(raw)) : raw;
    return (
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className="text-primary underline underline-offset-2 hover:no-underline"
      >
        {field.linkTemplate ? raw : "Abrir arquivo"}
      </a>
    );
  }
  return <span className="block max-w-[280px] truncate" title={String(value)}>{String(value)}</span>;
}

async function errorMessage(error: any, fallback: string): Promise<string> {
  const data = error?.response?.data;
  if (data instanceof Blob) {
    try {
      return JSON.parse(await data.text())?.message ?? fallback;
    } catch {
      return fallback;
    }
  }
  return data?.message ?? fallback;
}

function Items({ service, office }: { service: IServiceDefinition; office?: string }) {
  const panel = service.panel!;
  const [params, setParams] = useSearchParams();
  const period = usePeriod();

  const status = params.get("status") ?? ALL;
  const category = params.get("category") ?? ALL;
  const classification = params.get("classification") ?? ALL;
  const view = params.get("view") === "attempts" ? "attempts" : "current";
  const execution = params.get("execution") ?? undefined;
  const page = Math.max(1, Number(params.get("page")) || 1);
  const sort = params.get("sort") ?? undefined;
  const sortDir = params.get("sortDir") === "desc" ? "desc" : sort ? "asc" : undefined;
  const filterValues = Object.fromEntries(
    [...params.entries()].filter(([k]) => k.startsWith("f_")).map(([k, v]) => [k.slice(2), v])
  );

  const [data, setData] = useState<IPaginated<IPanelItem> | null>(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [resolveOpen, setResolveOpen] = useState(false);

  const query = {
    office,
    from: period.from,
    to: period.to,
    view,
    status: status !== ALL ? status : undefined,
    category: category !== ALL ? category : undefined,
    classification: classification !== ALL ? classification : undefined,
    execution,
    sort,
    sortDir,
    ...Object.fromEntries(Object.entries(filterValues).map(([k, v]) => [`f_${k}`, v])),
  };
  const queryKey = JSON.stringify(query);

  const sorting: SortingState = sort ? [{ id: sort, desc: sortDir === "desc" }] : [];

  function update(changes: Record<string, string | undefined>, resetPage = true) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value === undefined || value === "" || value === ALL) next.delete(key);
      else next.set(key, value);
    }
    if (resetPage) next.delete("page");
    setParams(next);
  }

  const onSortingChange: OnChangeFn<SortingState> = (updater) => {
    const next = typeof updater === "function" ? updater(sorting) : updater;
    const first = next[0];
    update({ sort: first?.id, sortDir: first ? (first.desc ? "desc" : "asc") : undefined });
  };

  function applyFilters(values: Record<string, string>) {
    const next = new URLSearchParams(params);
    for (const key of [...next.keys()]) if (key.startsWith("f_")) next.delete(key);
    for (const [key, value] of Object.entries(values)) next.set(`f_${key}`, value);
    next.delete("page");
    setParams(next);
  }

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setSelected(new Set());
    api.panel
      .getItems(service.key, { ...query, page, limit: PAGE_SIZE }, controller.signal)
      .then(setData)
      .catch(async (error) => {
        if (error?.code === "ERR_CANCELED") return;
        toast.error(await errorMessage(error, "Erro ao carregar os itens."));
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [service.key, queryKey, page]);

  async function refetch() {
    const result = await api.panel.getItems(service.key, { ...query, page, limit: PAGE_SIZE });
    setData(result);
  }

  const manualResolution = panel.manualResolution;
  const failedIds = useMemo(
    () => (data?.data ?? []).filter((item) => !item.success).map((item) => item.id),
    [data]
  );
  const allFailedSelected = failedIds.length > 0 && failedIds.every((id) => selected.has(id));
  const someFailedSelected = failedIds.some((id) => selected.has(id));

  function toggleSelected(id: number, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function toggleAllFailed(checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const id of failedIds) {
        if (checked) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }

  async function handleResolveConfirm(reason: string) {
    const ids = [...selected];
    try {
      const result = await api.panel.resolveManually(service.key, { office }, { ids, reason });
      if (result.resolved.length > 0) {
        toast.success(
          `${result.resolved.length} ${result.resolved.length === 1 ? panel.unit.singular : panel.unit.plural} marcado(s) como tratado manualmente.`
        );
      }
      if (result.failed.length > 0) {
        toast.error(
          `${result.failed.length} item(ns) não puderam ser tratados (podem já ter sido resolvidos).`
        );
      }
      setSelected(new Set());
      await refetch();
    } catch (error) {
      toast.error(await errorMessage(error, "Não foi possível concluir o tratamento manual."));
      throw error;
    }
  }

  async function handleExport() {
    setExporting(true);
    try {
      const blob = await api.panel.exportItems(service.key, query);
      downloadBlob(blob, `relatorio-${service.key.toLowerCase()}.xlsx`);
    } catch (error) {
      toast.error(await errorMessage(error, "Não foi possível exportar o relatório."));
    } finally {
      setExporting(false);
    }
  }

  const columns = useMemo<ColumnDef<IPanelItem>[]>(() => {
    const cols: ColumnDef<IPanelItem>[] = panel.fields
      .filter((f) => f.table)
      .map((field) => ({
        id: field.key,
        header: field.label,
        // accessorFn: a ordenação real acontece no servidor (manualSorting), mas o
        // tanstack só habilita o clique-pra-ordenar em colunas com um jeito de ler o valor.
        accessorFn: (row) => row.values[field.key],
        enableSorting: true,
        cell: ({ row }) => {
          const item = row.original;
          const value = renderValue(field, item.values[field.key]);
          if (service.key !== "BMG_MESSAGES_READ_BLS" || field.key !== "cod") return value;
          return (
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="link" className="h-auto p-0" title="Ver detalhes da mensagem">
                  {String(item.values.cod || "Ver detalhes")}
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Detalhes da mensagem</DialogTitle>
                  <DialogDescription>Dados da tentativa selecionada</DialogDescription>
                </DialogHeader>
                <dl className="grid gap-3 max-h-[65vh] overflow-y-auto">
                  {panel.fields.map(f => (
                    <div key={f.key}>
                      <dt className="text-sm text-muted-foreground">{f.label}</dt>
                      <dd className="break-words">{renderValue(f, item.values[f.key])}</dd>
                    </div>
                  ))}
                  {item.message && <div><dt>Motivo</dt><dd className="break-words">{item.message}</dd></div>}
                </dl>
              </DialogContent>
            </Dialog>
          );
        },
      }));
    cols.push(
      {
        id: "__status",
        header: "Status",
        enableSorting: false,
        cell: ({ row }) => <ItemStatusBadge success={row.original.success} />,
      },
      ...(panel.failureClassification
        ? [
            {
              id: "__classification",
              header: "Classificação",
              enableSorting: false,
              cell: ({ row }) => (
                <FailureClassificationBadge classification={row.original.classification} />
              ),
            } as ColumnDef<IPanelItem>,
          ]
        : []),
      {
        id: "__reason",
        header: "Motivo",
        enableSorting: false,
        // Absorve a largura que sobra na tela (as demais colunas ficam do tamanho do conteúdo) e
        // quebra linha em vez de cortar o motivo.
        meta: { className: "w-full min-w-[240px] whitespace-normal" },
        cell: ({ row }) =>
          row.original.reason ? (
            <span title={row.original.message ?? undefined}>{row.original.reason.title}</span>
          ) : (
            "—"
          ),
      }
    );
    if (manualResolution) {
      cols.unshift({
        id: "__select",
        enableSorting: false,
        enableResizing: false,
        header: () =>
          failedIds.length > 0 ? (
            <Checkbox
              checked={allFailedSelected ? true : someFailedSelected ? "indeterminate" : false}
              onCheckedChange={(value) => toggleAllFailed(!!value)}
              aria-label="Selecionar todas as falhas desta página"
            />
          ) : null,
        cell: ({ row }) =>
          row.original.success ? null : (
            <Checkbox
              checked={selected.has(row.original.id)}
              onCheckedChange={(value) => toggleSelected(row.original.id, !!value)}
              aria-label="Selecionar item"
            />
          ),
      });
    }
    return cols;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [service.key, panel, manualResolution, selected, failedIds, allFailedSelected, someFailedSelected]);

  const pagination: PaginationState = { pageIndex: page - 1, pageSize: PAGE_SIZE };
  const onPaginationChange: OnChangeFn<PaginationState> = (updater) => {
    const next = typeof updater === "function" ? updater(pagination) : updater;
    update({ page: String(next.pageIndex + 1) }, false);
  };

  return (
    <div className="flex flex-col gap-3 min-h-[480px]">
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2">
        <PeriodSelect
          value={period.preset}
          onChange={period.setPreset}
          disabled={!!execution}
          className="w-full sm:w-auto"
        />
        <Select value={status} onValueChange={(v) => update({ status: v })}>
          <SelectTrigger className="w-full sm:w-40 bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Todos os status</SelectItem>
            <SelectItem value="success">Sucesso</SelectItem>
            <SelectItem value="failure">Falha</SelectItem>
          </SelectContent>
        </Select>
        {panel.failureClassification && (
          <Select value={classification} onValueChange={(v) => update({ classification: v })}>
            <SelectTrigger className="w-full sm:w-52 bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Todas as classificações</SelectItem>
              {CLASSIFICATION_ORDER.map((key: FailureClassification) => (
                <SelectItem key={key} value={key}>
                  {CLASSIFICATION_LABEL[key]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Select value={category} onValueChange={(v) => update({ category: v })}>
          <SelectTrigger className="w-full sm:w-60 bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Todos os motivos</SelectItem>
            {panel.failureReasons.map((r) => (
              <SelectItem key={r.key} value={r.key}>
                {r.title}
              </SelectItem>
            ))}
            <SelectItem value="outros">Outros motivos</SelectItem>
          </SelectContent>
        </Select>
        <Select value={view} onValueChange={(v) => update({ view: v === "current" ? undefined : v })}>
          <SelectTrigger className="w-full sm:w-56 bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="current">Status atual de cada {panel.unit.singular}</SelectItem>
            <SelectItem value="attempts">Todas as tentativas</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex flex-col sm:flex-row sm:ml-auto items-stretch sm:items-center gap-2">
          {manualResolution && selected.size > 0 && (
            <Button onClick={() => setResolveOpen(true)}>
              <CheckSquare className="size-4" />
              {manualResolution.actionLabel} ({selected.size})
            </Button>
          )}
          <Button variant="outline" onClick={handleExport} disabled={exporting}>
            {exporting ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
            Exportar (.xlsx)
          </Button>
        </div>
      </div>

      {execution && (
        <div className="flex items-center gap-2 text-sm">
          <Badge variant="secondary" className="gap-1">
            Execução #{execution}
            <button type="button" onClick={() => update({ execution: undefined })} aria-label="Remover filtro de execução">
              <X className="size-3" />
            </button>
          </Badge>
          <span className="text-muted-foreground">O período é ignorado ao filtrar por execução.</span>
        </div>
      )}

      {panel.filters.length > 0 && (
        <PanelFilters
          serviceKey={service.key}
          office={office}
          filters={panel.filters}
          values={filterValues}
          onApply={applyFilters}
        />
      )}

      <DataTable
        storageKey={`items:${service.key}`}
        total={data?.total ?? 0}
        columns={columns}
        data={data?.data ?? []}
        pageCount={data?.totalPages ?? 1}
        pagination={pagination}
        onPaginationChange={onPaginationChange}
        sorting={sorting}
        onSortingChange={onSortingChange}
        isLoading={loading}
      />

      {manualResolution && (
        <ManualResolutionDialog
          open={resolveOpen}
          onOpenChange={setResolveOpen}
          count={selected.size}
          unit={panel.unit}
          actionLabel={manualResolution.actionLabel}
          warning={manualResolution.warning}
          onConfirm={handleResolveConfirm}
        />
      )}
    </div>
  );
}

export default function Page() {
  return (
    <ServicePage require="panel">
      {({ service, office }) => <Items service={service} office={office} />}
    </ServicePage>
  );
}
