import { Loader2, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import api from "@/api";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { IImport } from "@/service/types/Import";

interface Props {
  serviceKey: string;
  item: IImport;
  office?: string;
  onDeleted: () => void;
}

/** Só para envio que ainda aguarda a consolidação (RECEIVED). Depois das 18h não há como retirar. */
export function DeleteImportButton({ serviceKey, item, office, onDeleted }: Props) {
  const [open, setOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  if (item.status !== "RECEIVED") return null;

  async function handleConfirm() {
    setIsDeleting(true);
    try {
      await api.imports.cancelImport(serviceKey, item.id, office);
      setOpen(false);
      toast.success("Envio excluído: a planilha não será enviada ao RPA.");
      onDeleted();
    } catch (error: any) {
      toast.error(error?.response?.data?.message ?? "Não foi possível excluir o envio.");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Trash2 className="size-4" />
        Excluir envio
      </Button>

      <Dialog open={open} onOpenChange={(v) => !isDeleting && setOpen(v)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir este envio?</DialogTitle>
            <DialogDescription>
              As {item.row_count} linha(s) de "{item.file_name}" não serão enviadas ao RPA. As outras
              planilhas de hoje continuam valendo. O arquivo fica no histórico como "Cancelada".
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={isDeleting}>
              Voltar
            </Button>
            <Button variant="destructive" onClick={handleConfirm} disabled={isDeleting}>
              {isDeleting && <Loader2 className="size-4 animate-spin" />}
              Excluir envio
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
