import { CheckCircle2, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import api from "@/api";
import { LayoutSpecTable } from "@/components/imports/layout-spec-table";
import { TodaysImportsAlert } from "@/components/imports/todays-imports-alert";
import { TemplateDownloadButton } from "@/components/imports/template-download-button";
import { UploadWindowBanner } from "@/components/imports/upload-window-banner";
import { ValidationErrorsTable } from "@/components/imports/validation-errors-table";
import { XlsxDropzone } from "@/components/imports/xlsx-dropzone";
import { OfficePicker } from "@/components/office-picker";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { useOffice } from "@/hooks/use-office";
import { useService } from "@/hooks/use-service";
import { useUploadWindow } from "@/hooks/use-upload-window";
import { IImport, IValidationError } from "@/service/types/Import";
import { layoutColumns } from "@/service/types/Service";

const MAX_SIZE_MB = 10;

export default function Page() {
  const navigate = useNavigate();
  const { serviceKey, service, isLoading: serviceLoading, notFound } = useService();
  const officeState = useOffice(service);
  const uploadWindow = useUploadWindow(service, officeState.office);
  const { isOpen: windowOpen, opensAt, closesAt, closesAtLabel } = uploadWindow;

  const [todaysImports, setTodaysImports] = useState<IImport[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<IValidationError[] | null>(null);
  const [accepted, setAccepted] = useState<IImport | null>(null);

  useEffect(() => {
    if (notFound) toast.error("Você não tem acesso a este serviço.");
  }, [notFound]);

  useEffect(() => {
    if (!service || !serviceKey || !officeState.ready) return;
    api.imports
      .getImports({ serviceKey, office: officeState.office, page: 1, limit: 1, period: "today" })
      .then((res) => setTodaysImports(res.todays_imports ?? []))
      .catch(() => {});
  }, [service, serviceKey, officeState.office, officeState.ready]);

  function handleFileChange(next: File | null) {
    setFileError(null);
    setErrors(null);
    setAccepted(null);
    if (next) {
      if (!next.name.toLowerCase().endsWith(".xlsx")) {
        setFileError("Apenas arquivos .xlsx são aceitos.");
        return;
      }
      if (next.size > MAX_SIZE_MB * 1024 * 1024) {
        setFileError(`O arquivo excede ${MAX_SIZE_MB} MB.`);
        return;
      }
    }
    setFile(next);
  }

  async function handleSubmit() {
    if (!serviceKey) return;
    if (!file) {
      setFileError("Selecione um arquivo.");
      return;
    }
    setIsSubmitting(true);
    setErrors(null);
    setAccepted(null);
    try {
      const created = await api.imports.createImport(serviceKey, file, officeState.office);
      if (created.validation_warnings?.length || created.duplicate_rows) {
        setAccepted(created);
        setFile(null);
        return;
      }
      toast.success(
        `Planilha aceita: ${created.row_count} linha(s) conferida(s). Ela será consolidada e enviada ao RPA às ${closesAtLabel}.`
      );
      navigate(`/services/${serviceKey}/imports${officeState.office ? `?office=${officeState.office}` : ""}`);
    } catch (error: any) {
      const data = error?.response?.data;
      if (error?.response?.status === 400 && Array.isArray(data?.errors)) {
        setErrors(data.errors);
      } else if (error?.response?.status === 413 || (!error?.response && file.size > 1024 * 1024)) {
        // Arquivo barrado no proxy antes de chegar à API. A resposta 413 vem sem CORS, então o
        // navegador costuma entregar só um erro de rede (sem response) — daí o teste pelo tamanho.
        toast.error(
          `O servidor recusou o arquivo pelo tamanho (${(file.size / 1024 / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB). Se houver linhas vazias formatadas abaixo dos dados, apague-as, salve e envie de novo.`
        );
      } else if (!error?.response) {
        toast.error("Não foi possível falar com o servidor. Verifique a conexão e tente novamente.");
      } else if (error?.response?.status === 409) {
        toast.error(data?.message ?? `Envios permitidos somente das ${opensAt} às ${closesAt}.`);
      } else {
        toast.error(data?.message ?? "Erro ao enviar a planilha. Tente novamente.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  if (serviceLoading) {
    return (
      <div className="container mx-auto py-2 max-w-3xl">
        <Skeleton className="h-8 w-64 mb-3" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (notFound) {
    return <Navigate to="/" />;
  }

  const disabled = !windowOpen || isSubmitting;

  return (
    <div className="container mx-auto py-2 max-w-3xl flex flex-col gap-4">
      <PageHeader title={`Nova importação — ${service!.name}`} description={service!.description}>
        <OfficePicker officeState={officeState} />
      </PageHeader>

      {!officeState.ready ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            {officeState.offices.length
              ? "Selecione um escritório para continuar."
              : "Nenhum escritório contratou este serviço."}
          </CardContent>
        </Card>
      ) : (
        <>
          <UploadWindowBanner uploadWindow={uploadWindow} />
          <TodaysImportsAlert todaysImports={todaysImports} closesAt={closesAtLabel} />

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Layout esperado da planilha</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <LayoutSpecTable columns={layoutColumns(service!, officeState.office)} />
              <p className="text-sm text-muted-foreground">
                Envie uma única aba, com os cabeçalhos acima na primeira linha. Outras colunas
                são ignoradas. Formato aceito: .xlsx.
              </p>
              <div>
                <TemplateDownloadButton serviceKey={serviceKey!} office={officeState.office} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Arquivo</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              <XlsxDropzone file={file} onFileChange={handleFileChange} disabled={disabled} />
              {fileError && <p className="text-sm text-destructive">{fileError}</p>}
            </CardContent>
          </Card>

          {errors && errors.length > 0 && (
            <Alert variant="destructive">
              <AlertTitle>
                A planilha contém {errors.length} erro(s) e não foi importada.
              </AlertTitle>
              <AlertDescription>
                Corrija os problemas abaixo e envie novamente.
              </AlertDescription>
            </Alert>
          )}
          {errors && errors.length > 0 && <ValidationErrorsTable errors={errors} />}

          {accepted && (
            <>
              <Alert>
                <CheckCircle2 />
                <AlertTitle>
                  Planilha aceita: {accepted.row_count} linha(s) serão enviadas ao robô.
                </AlertTitle>
                <AlertDescription>
                  {accepted.validation_warnings?.length
                    ? `${accepted.validation_warnings.length} linha(s) ficaram de fora. O motivo de cada uma está abaixo; elas não precisam ser reenviadas. `
                    : ""}
                  {accepted.duplicate_rows
                    ? `${accepted.duplicate_rows} linha(s) são iguais a linhas de outra planilha que ainda aguarda o envio das ${closesAtLabel} e serão enviadas ao robô de novo. Se foi engano, exclua o envio repetido em Importações.`
                    : ""}
                </AlertDescription>
              </Alert>
              {accepted.validation_warnings && accepted.validation_warnings.length > 0 && (
                <ValidationErrorsTable errors={accepted.validation_warnings} variant="warning" />
              )}
            </>
          )}

          <Separator />
          <div className="flex justify-end gap-2 pb-4">
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                navigate(
                  `/services/${serviceKey}/imports${officeState.office ? `?office=${officeState.office}` : ""}`
                )
              }
            >
              {accepted ? "Ver importações" : "Cancelar"}
            </Button>
            <Button type="button" onClick={handleSubmit} disabled={disabled}>
              {isSubmitting && <Loader2 className="size-4 animate-spin" />}
              {isSubmitting ? "Validando planilha..." : "Enviar planilha"}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
