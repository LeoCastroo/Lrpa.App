export type ImportStatus =
  | "RECEIVED"
  | "SENT"
  | "REPLACED"
  | "REJECTED"
  | "CANCELLED";

export interface IValidationError {
  row: number;
  column: string;
  message: string;
  value?: string | null;
}

export interface IImport {
  id: string;
  id_service: string;
  reference_date: string;
  status: ImportStatus;
  file_name: string;
  file_size: number;
  row_count: number;
  created_by: string;
  created_by_name: string;
  consolidated_at: string | null;
  created_at: string;
  validation_errors?: IValidationError[] | null;
  /** Linhas aceitas que não vão para o robô. */
  validation_warnings?: IValidationError[] | null;
  /** Só na resposta do envio: linhas idênticas a outra de um envio que ainda aguarda a consolidação. */
  duplicate_rows?: number;
}

export interface IImportListResponse {
  data: IImport[];
  total: number;
  page: number;
  totalPages: number;
  /** Envios válidos de hoje aguardando a consolidação (o próximo é somado a eles). */
  todays_imports: IImport[];
}
