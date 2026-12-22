import api from "@/service/api";
import { IOnDemandAccepted, OnDemandAvailability } from "@/service/types/OnDemand";

/** Situação do robô do serviço: na fila, rodando, pausado, último pedido (office só para ADMIN). */
async function getStatus(serviceKey: string, office?: string): Promise<OnDemandAvailability> {
  const { data } = await api.get(`/services/${serviceKey}/on-demand`, { params: { office } });
  return data;
}

/** Põe o robô na fila. 409 se já estiver na fila, rodando ou pausado. */
async function requestRun(serviceKey: string, office?: string): Promise<IOnDemandAccepted> {
  const { data } = await api.post(`/services/${serviceKey}/on-demand`, null, {
    params: { office },
  });
  return data;
}

export default { getStatus, requestRun };
