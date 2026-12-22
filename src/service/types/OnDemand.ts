export type OnDemandState = "QUEUED" | "RUNNING" | "SUCCESS" | "FAILED" | "CANCELLED";

export interface IOnDemandRun {
  id: number;
  state: OnDemandState;
  /** SCHEDULE: agendada; MANUAL: disparada pela LCS; RETRY: nova tentativa; ON_DEMAND: pedida por aqui. */
  origin: "SCHEDULE" | "MANUAL" | "RETRY" | "ON_DEMAND";
  /** Na fila: desde quando espera. Depois: quando começou. */
  since: string;
  finishedAt: string | null;
  /** Nome de quem pediu (num RETRY, de quem fez o pedido original). */
  requestedBy: string | null;
}

export interface IOnDemandStatus {
  available: true;
  /** `false`: a LCS pausou a automação. */
  enabled: boolean;
  /** Relógio do servidor: "hoje" na tela é o dia dele, nunca o do navegador. */
  serverTime: string;
  /** Na fila ou rodando, de qualquer origem: enquanto existir, um pedido novo é recusado. */
  open: IOnDemandRun | null;
  /** Nova tentativa automática que ainda espera a hora: um pedido a substitui. */
  waitingRetry: { availableAt: string } | null;
  /** O último pedido feito por aqui; `state` é o da última tentativa dele. */
  lastRequest: {
    requestedBy: string | null;
    requestedAt: string;
    state: OnDemandState;
    finishedAt: string | null;
  } | null;
}

/** `available: false`: o serviço não tem execução sob demanda neste escritório (sem botão). */
export type OnDemandAvailability = IOnDemandStatus | { available: false };

/** Resposta do pedido aceito (202). */
export interface IOnDemandAccepted {
  execution: IOnDemandRun;
}
