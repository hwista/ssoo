export type BmsDmsDocumentTemplateTaskKey =
  | 'bms-quote-document'
  | 'bms-contract-document'
  | 'bms-opportunity-contract-document';

export interface BmsDmsDocumentTemplateOption {
  templateKey: string;
  templateName: string;
  taskKey: BmsDmsDocumentTemplateTaskKey;
  sourcePath?: string;
  status: 'active' | 'archived';
  docxFileName?: string;
  docxOrigin?: 'generated' | 'uploaded';
  reviewStatus?: 'pending' | 'confirmed';
  selectable: boolean;
  unavailableReason?: string;
}
