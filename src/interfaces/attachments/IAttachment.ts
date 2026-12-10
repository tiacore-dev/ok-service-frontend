export interface IAttachment {
  attachment_id: string;
  name: string;
  file_size: number;
  checksum: string;
  created_at: number;
  created_by: string;
  meta: Record<string, unknown>;
}

export interface IShiftAttachmentUploader {
  id: string;
  login: string | null;
  name: string | null;
}

export interface IShiftAttachment
  extends Omit<IAttachment, "created_at" | "created_by"> {
  created_at?: number | null;
  created_by?: IShiftAttachmentUploader | null;
}
