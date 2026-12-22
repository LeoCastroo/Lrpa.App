import { useEffect, useState } from "react";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
import { IServiceDefinition, uploadWindowFor } from "@/service/types/Service";
import { useUserStore } from "@/store";

dayjs.extend(utc);
dayjs.extend(timezone);

const TZ = "America/Sao_Paulo";

export interface UploadWindow {
  isOpen: boolean;
  opensAt: string;
  closesAt: string;
  /** "18h", para os textos. */
  closesAtLabel: string;
  /** true quando isOpen=true só porque é ADMIN (fora do horário normal) — ajuda o texto exibido. */
  isAdminBypass: boolean;
}

function compute(start: string, end: string): boolean {
  const now = dayjs().tz(TZ).format("HH:mm");
  return now >= start && now < end;
}

// Janela client-side apenas para UX. O backend é a autoridade (responde 409) — e lá o ADMIN já
// não fica preso a ela (é uma ação pontual/de suporte, não o volume do escritório durante o
// expediente), então o hook também libera aqui pra não mostrar um bloqueio que não existe.
export function useUploadWindow(service?: IServiceDefinition, office?: string): UploadWindow {
  const { start, end } = uploadWindowFor(service, office);
  const isAdmin = useUserStore((s) => s.user.role) === "ADMIN";
  // Só força o re-render: a janela é recalculada com o escritório em uso.
  const [, setTick] = useState(0);
  const isOpenByHour = compute(start, end);

  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 30000);
    return () => clearInterval(timer);
  }, []);

  return {
    isOpen: isAdmin || isOpenByHour,
    opensAt: start,
    closesAt: end,
    closesAtLabel: `${Number(end.slice(0, 2))}h`,
    isAdminBypass: isAdmin && !isOpenByHour,
  };
}
