import { useCallback, useEffect, useRef } from "react";
import api from "@/api";
import { OfficeState } from "@/hooks/use-office";
import { IOnDemandStatus } from "@/service/types/OnDemand";
import { IServiceDefinition } from "@/service/types/Service";
import { useOnDemandStore } from "@/store";

/** Com o robô na fila ou rodando. */
const OPEN_POLL_MS = 15_000;
/** Só esperando a hora da nova tentativa automática. */
const RETRY_POLL_MS = 60_000;

export interface OnDemandHandle {
  /** `null` enquanto não se sabe, ou se o serviço não tem execução sob demanda. */
  status: IOnDemandStatus | null;
  /** Põe o robô na fila; rejeita com o erro da API (409 se já estiver na fila ou rodando). */
  request: () => Promise<void>;
}

export function useOnDemand(
  service: IServiceDefinition,
  { office, ready }: OfficeState
): OnDemandHandle {
  const serviceKey = service.key;
  const id = `${serviceKey}/${office ?? ""}`;
  // Serviço sem painel nunca tem robô mapeado na API: nem pergunta.
  const supported = service.capabilities.panel && ready;

  const known = useOnDemandStore((s) => s.statuses[id]);
  const setStatus = useOnDemandStore((s) => s.setStatus);
  const status = supported && known?.available ? known : null;

  // Só vale a resposta da chamada mais recente: uma consulta que saiu antes do clique não pode
  // chegar depois e apagar da tela o pedido recém-feito.
  const latestCall = useRef(0);

  const refresh = useCallback(async () => {
    const call = ++latestCall.current;
    try {
      const data = await api.onDemand.getStatus(serviceKey, office);
      if (call === latestCall.current) setStatus(id, data);
    } catch {
      // Consulta de fundo: mantém o que já se sabia. Sem resposta nenhuma, o botão não aparece.
    }
  }, [serviceKey, office, id, setStatus]);

  useEffect(() => {
    if (!supported) return;
    void refresh();
    return () => {
      latestCall.current++;
    };
  }, [supported, refresh]);

  const available = Boolean(status);
  const pollMs = status?.open ? OPEN_POLL_MS : status?.waitingRetry ? RETRY_POLL_MS : null;

  // Em segundo plano não consulta; ao voltar para a aba, atualiza na hora.
  useEffect(() => {
    if (!available) return;
    const refreshIfVisible = () => {
      if (!document.hidden) void refresh();
    };
    document.addEventListener("visibilitychange", refreshIfVisible);
    const timer = pollMs === null ? undefined : setInterval(refreshIfVisible, pollMs);
    return () => {
      document.removeEventListener("visibilitychange", refreshIfVisible);
      clearInterval(timer);
    };
  }, [available, pollMs, refresh]);

  const request = useCallback(async () => {
    try {
      const accepted = await api.onDemand.requestRun(serviceKey, office);
      const current = useOnDemandStore.getState().statuses[id];
      if (current?.available) {
        setStatus(id, { ...current, open: accepted.execution, waitingRetry: null });
      }
    } finally {
      // Também no erro: recusado, a tela mostra o que está rodando; sem resposta, se entrou ou não.
      void refresh();
    }
  }, [serviceKey, office, id, setStatus, refresh]);

  return { status, request };
}
