import { CircleCheck, CirclePause, Clock, History, Loader2, type LucideIcon, Play, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { OnDemandHandle } from "@/hooks/use-on-demand";
import { onDemandLine, OnDemandTone } from "@/lib/on-demand-text";
import { cn } from "@/lib/utils";
import { IOnDemandStatus } from "@/service/types/OnDemand";

interface ButtonProps {
  serviceName: string;
  /** Nome do escritório escolhido (só ADMIN), para confirmar para quem o robô vai rodar. */
  officeName?: string;
  onDemand: OnDemandHandle;
}

/**
 * "Executar agora": põe o robô do serviço na fila do orquestrador. Só aparece quando a API diz que
 * o serviço aceita. Quem decide se o pedido entra é a API; o botão desabilitado é só conforto.
 */
export function OnDemandButton({ serviceName, officeName, onDemand: { status, request } }: ButtonProps) {
  const [open, setOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);

  if (!status) return null;

  async function handleConfirm() {
    setIsSending(true);
    try {
      await request();
      toast.success("Pedido enviado. O robô entrou na fila.");
    } catch (error: any) {
      const message = error?.response?.data?.message;
      if (error?.response?.status === 409) toast.warning(message ?? "O pedido não foi aceito.");
      else toast.error(message ?? "Erro ao pedir a execução. Confira a situação do robô antes de tentar de novo.");
    } finally {
      setIsSending(false);
      setOpen(false);
    }
  }

  return (
    <>
      <Button
        variant="outline"
        onClick={() => setOpen(true)}
        disabled={!status.enabled || Boolean(status.open)}
      >
        <Play className="size-4" />
        Executar agora
      </Button>

      <Dialog open={open} onOpenChange={(v) => !isSending && setOpen(v)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Executar agora?</DialogTitle>
            <DialogDescription>
              O robô de <strong>{serviceName}</strong>
              {officeName && (
                <>
                  {" "}
                  (<strong>{officeName}</strong>)
                </>
              )}{" "}
              entra na fila de execução. Depois de enviado, o pedido não pode ser cancelado.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={isSending}>
              Cancelar
            </Button>
            <Button onClick={handleConfirm} disabled={isSending}>
              {isSending && <Loader2 className="size-4 animate-spin" />}
              Executar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

const TONES: Record<OnDemandTone, { Icon: LucideIcon; className: string }> = {
  queued: { Icon: Clock, className: "text-info" },
  running: { Icon: Loader2, className: "text-info animate-spin" },
  paused: { Icon: CirclePause, className: "text-warning" },
  success: { Icon: CircleCheck, className: "text-success" },
  failed: { Icon: TriangleAlert, className: "text-warning" },
  neutral: { Icon: History, className: "" },
};

/** Situação do robô, abaixo do título do serviço. */
export function OnDemandStatusLine({ status }: { status: IOnDemandStatus | null }) {
  const line = status && onDemandLine(status);
  if (!line) return null;

  const { Icon, className } = TONES[line.tone];
  return (
    <p role="status" className="-mt-2 flex items-start gap-1.5 text-sm text-muted-foreground">
      <Icon className={cn("mt-0.5 size-4 shrink-0", className)} aria-hidden />
      {line.text}
    </p>
  );
}
