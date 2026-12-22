import dayjs from "dayjs";
import { TZ } from "@/lib/time";
import { IOnDemandRun, IOnDemandStatus, OnDemandState } from "@/service/types/OnDemand";

export type OnDemandTone = "queued" | "running" | "paused" | "success" | "failed" | "neutral";

export interface OnDemandLine {
  tone: OnDemandTone;
  text: string;
}

/** "14:02" se for hoje (pelo relógio do servidor); senão "20/12 às 14:02". */
function clock(value: string, serverTime: string): string {
  const local = dayjs(value).tz(TZ);
  const sameDay = local.format("YYYY-MM-DD") === dayjs(serverTime).tz(TZ).format("YYYY-MM-DD");
  return local.format(sameDay ? "HH:mm" : "DD/MM [às] HH:mm");
}

/** "às 14:02" ou "em 20/12 às 14:02". */
function atClock(value: string, serverTime: string): string {
  const text = clock(value, serverTime);
  return text.includes("/") ? `em ${text}` : `às ${text}`;
}

function originText({ origin, requestedBy }: IOnDemandRun): string {
  if (requestedBy) {
    return origin === "RETRY" ? `nova tentativa do pedido de ${requestedBy}` : `pedido por ${requestedBy}`;
  }
  switch (origin) {
    case "SCHEDULE":
      return "execução agendada";
    case "RETRY":
      return "nova tentativa automática";
    case "MANUAL":
      return "iniciada pela LCS";
    case "ON_DEMAND":
      return "pedido pelo portal";
  }
}

const OUTCOMES: Partial<Record<OnDemandState, { tone: OnDemandTone; verb: string }>> = {
  SUCCESS: { tone: "success", verb: "Concluído" },
  FAILED: { tone: "failed", verb: "Falhou" },
  CANCELLED: { tone: "neutral", verb: "Cancelado" },
};

/** Linha de situação do robô no cabeçalho do serviço; `null` quando não há nada a dizer. */
export function onDemandLine(status: IOnDemandStatus): OnDemandLine | null {
  const { open, waitingRetry, lastRequest, serverTime } = status;

  if (open?.state === "RUNNING") {
    return { tone: "running", text: `Executando desde ${clock(open.since, serverTime)} (${originText(open)}).` };
  }
  // Antes da fila: pausada, o que está na fila não começa.
  if (!status.enabled) return { tone: "paused", text: "Automação pausada pela LCS." };
  // Não promete quando começa: a tela não informa vaga nem situação do orquestrador.
  if (open) {
    return { tone: "queued", text: `Na fila desde ${clock(open.since, serverTime)} (${originText(open)}).` };
  }
  if (waitingRetry) {
    return {
      tone: "failed",
      text: `Última execução falhou. Nova tentativa automática ${atClock(waitingRetry.availableAt, serverTime)}.`,
    };
  }
  if (lastRequest) {
    const outcome = OUTCOMES[lastRequest.state];
    const who = lastRequest.requestedBy ? `${lastRequest.requestedBy}, ` : "";
    const when = outcome && lastRequest.finishedAt ? ` ${atClock(lastRequest.finishedAt, serverTime)}` : "";
    return {
      tone: outcome?.tone ?? "neutral",
      text:
        `Último pedido: ${who}${clock(lastRequest.requestedAt, serverTime)}.` +
        (outcome ? ` ${outcome.verb}${when}.` : ""),
    };
  }
  return null;
}
