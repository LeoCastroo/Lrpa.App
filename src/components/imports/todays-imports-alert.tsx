import { Info } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { IImport } from "@/service/types/Import";

/** Envios do dia se somam: avisa o que já aguarda a consolidação e que o próximo será somado. */
interface Props {
  todaysImports: IImport[];
  /** Hora da consolidação, ex.: "18h". */
  closesAt: string;
}

export function TodaysImportsAlert({ todaysImports, closesAt }: Props) {
  if (todaysImports.length) {
    const rows = todaysImports.reduce((sum, i) => sum + i.row_count, 0);
    return (
      <Alert>
        <Info />
        <AlertTitle>
          Hoje já há {todaysImports.length} planilha(s) aguardando o envio das {closesAt} ({rows} linha(s))
        </AlertTitle>
        <AlertDescription>
          A nova planilha será somada a elas — nenhuma substitui a outra. Para retirar uma planilha
          enviada por engano, abra-a em Importações e use "Excluir envio" antes das {closesAt}.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <Alert>
      <Info />
      <AlertDescription>
        Você pode enviar quantas planilhas quiser até as {closesAt}: todas são somadas e enviadas juntas ao
        RPA. Uma planilha enviada por engano pode ser excluída antes das {closesAt}.
      </AlertDescription>
    </Alert>
  );
}
