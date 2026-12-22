export interface ILayoutColumn {
  header: string; // cabeçalho exato esperado na planilha
  field: string;
  required: boolean;
  type: "string" | "excel_date";
  maxLength?: number;
  description?: string;
  example?: string;
}

export interface IServiceCapabilities {
  import: boolean;
  panel: boolean;
  docs: boolean;
  lake: boolean;
}

export type FailureKind = "temporaria" | "permanente" | "correcao";

export interface IPanelField {
  key: string;
  label: string;
  type: "text" | "number" | "datetime" | "boolean" | "currency" | "link";
  table: boolean;
  export: boolean;
  /** type="link": URL do link, com "{value}" substituído pelo valor da célula. */
  linkTemplate?: string;
}

export interface IPanelFilter {
  key: string;
  label: string;
  input: "text" | "number" | "select";
  placeholder?: string;
}

export interface IPanelMeta {
  unit: { singular: string; plural: string };
  fields: IPanelField[];
  filters: IPanelFilter[];
  failureReasons: { key: string; title: string; kind: FailureKind }[];
  secondaryFailureLabel: string | null;
  /** Presente quando o painel permite marcar itens com falha como tratados manualmente. */
  manualResolution: { actionLabel: string; warning: string | null } | null;
  /** Quando true, o serviço tem uma aba "Resultados" própria (GET /panel/insights). */
  hasInsights: boolean;
  /** Quando true, as falhas são separadas em "Requer Tratativa" e "Falha da Automação". */
  failureClassification: boolean;
  /** ADMIN: partes escondidas por escritório (rpa_code). */
  hiddenByOffice?: Record<string, IPanelHidden>;
  /** CLIENT: partes escondidas no escritório dele. */
  hidden?: IPanelHidden;
}

export interface IPanelHidden {
  tabs?: "results"[];
  executionColumns?: "duration"[];
}

/** Partes do painel escondidas para o escritório em uso. */
export function panelHidden(service: IServiceDefinition, office?: string): IPanelHidden {
  const panel = service.panel;
  if (!panel) return {};
  return (office ? panel.hiddenByOffice?.[office] : undefined) ?? panel.hidden ?? {};
}

export interface IUploadWindow {
  /** "08:00" */
  start: string;
  /** "18:00" */
  end: string;
}

/** Janela de envio do escritório em uso (padrão enquanto a API não informa: 08h às 18h). */
export function uploadWindowFor(service?: IServiceDefinition, office?: string): IUploadWindow {
  const window = service?.uploadWindow;
  return (
    (office ? window?.byOffice?.[office] : undefined) ??
    window ?? { start: "08:00", end: "18:00" }
  );
}

/** Colunas da planilha para o escritório selecionado. */
export function layoutColumns(service: IServiceDefinition, office?: string): ILayoutColumn[] {
  const layout = service.layout;
  if (!layout) return [];
  return (office ? layout.byOffice?.[office] : undefined) ?? layout.columns;
}

export interface ILakeMeta {
  unit: { singular: string; plural: string };
  fields: IPanelField[];
  filters: IPanelFilter[];
}

export interface IServiceClient {
  key: string;
  name: string;
}

export interface IServiceCategory {
  key: string;
  name: string;
  description: string;
  /** Posição do grupo na página do cliente. */
  order: number;
}

export interface IServiceDefinition {
  key: string;
  name: string;
  description: string | null;
  capabilities: IServiceCapabilities;
  /** Cliente final por trás do RPA (ex.: BMG). Agrupa a navegação. */
  client: IServiceClient;
  /** Grupo em linguagem de negócio usado na página do cliente. */
  category: IServiceCategory;
  /** Presente quando o serviço recebe importação de planilhas. */
  /** CLIENT: já o layout do escritório dele. ADMIN: o padrão + `byOffice`. */
  layout?: { columns: ILayoutColumn[]; byOffice?: Record<string, ILayoutColumn[]> };
  /** CLIENT: a janela de envio do escritório dele. ADMIN: a padrão + `byOffice`. */
  uploadWindow?: IUploadWindow & { byOffice?: Record<string, IUploadWindow> };
  /** Presente quando o serviço tem painel. */
  panel?: IPanelMeta;
  /** Presente quando o serviço tem lake de processos (PROJETO CITE-SE). */
  lake?: ILakeMeta;
  /** Só para ADMIN: escritórios que contrataram o serviço. */
  offices?: { rpa_code: string; name: string }[];
}
