import { createRoot } from "react-dom/client";
import * as React from "react";
import {
  ArrowRight,
  AlertTriangle,
  BadgeDollarSign,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Copy,
  Database,
  Download,
  Eye,
  FileText,
  FileSignature,
  Filter,
  Flame,
  Home,
  ListTodo,
  Loader2,
  Mail,
  Map as MapIcon,
  Move,
  Plus,
  Search,
  Send,
  Settings,
  Save,
  ShieldAlert,
  Trash2,
  Upload,
  UserRound,
} from "lucide-react";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import "./styles.css";

type OfferFlowErrorBoundaryState = {
  error: Error | null;
};

class OfferFlowErrorBoundary extends React.Component<React.PropsWithChildren, OfferFlowErrorBoundaryState> {
  state: OfferFlowErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="fatal-screen">
        <section>
          <p className="eyebrow">Startup issue</p>
          <h1>OfferFlow hit a browser error.</h1>
          <p>{this.state.error.message}</p>
          <button type="button" onClick={() => window.location.reload()}>
            Reload OfferFlow
          </button>
        </section>
      </main>
    );
  }
}

const REQUIRED_SUPABASE_SCHEMA_VERSION = "2026-05-09-cloud-search-performance";

type PropertyStatus = "active" | "back-on-market" | "pending" | "sold" | "withdrawn";
type OfferStatus = "draft" | "sent" | "follow-up" | "countered" | "accepted" | "dead";
type PriceType = "exact" | "percent-of-list" | "max-price";
type DeliveryChannel = "download" | "gmail" | "gohighlevel" | "email-agent";
type GenerateMode = "search" | "manual";
type GenerateFilter = "all" | "ready" | "needs-data" | "warnings" | "buybox" | "unoffered" | "offered";
type AccessRole = "admin" | "partner";

type Property = {
  id: string;
  mlsId: string;
  address: string;
  unit?: string;
  city: string;
  county: string;
  state?: string;
  zip?: string;
  apn?: string;
  listPrice: number;
  soldPrice?: number;
  soldDate?: string;
  beds: number;
  baths: number;
  sqft: number;
  yearBuilt: number;
  agentName: string;
  agentEmail: string;
  agentPhone: string;
  brokerage?: string;
  legalDescription?: string;
  lot?: string;
  block?: string;
  addition?: string;
  hoaName?: string;
  hoaFee?: number;
  hoaFrequency?: string;
  arv?: number;
  mao?: number;
  analysisNotes?: string;
  remarks: string;
  status: PropertyStatus;
  dom: number;
  offerSubmissionUrl?: string;
  source?: string;
  sourceImportedAt?: string;
  sourceRaw?: Record<string, string>;
};

type Buyer = {
  id: string;
  buyerType?: "Individual" | "Company";
  entityName: string;
  signer: string;
  email: string;
  defaultEmd: number;
  closingDays: number;
  signature: string;
  signatureStyle?: "script" | "formal" | "compact";
};

type Offer = {
  id: string;
  propertyId: string;
  buyerId: string;
  price: number;
  priceType?: PriceType;
  emd: number;
  closingDays: number;
  inspectionDays: number;
  template: string;
  generateMode?: GenerateMode;
  deliveryChannel?: DeliveryChannel;
  overrides?: string;
  emailTemplateId?: string;
  emailSubject?: string;
  emailBody?: string;
  status: OfferStatus;
  createdAt: string;
  sentAt?: string;
  followUpAt?: string;
  notes: string;
};

type OfferMemory = {
  id: string;
  offerId: string;
  propertyId: string;
  mlsId: string;
  addressKey: string;
  mlsKey: string;
  apnKey?: string;
  fullAddress: string;
  agentName: string;
  agentEmail: string;
  buyerName: string;
  offerPrice: number;
  channel: DeliveryChannel;
  templateName: string;
  sentAt: string;
};

type GeneratedDocument = {
  id: string;
  offerId: string;
  propertyId: string;
  buyerId: string;
  fileName: string;
  channel: DeliveryChannel;
  storageBucket?: string;
  storagePath?: string;
  byteSize: number;
  mimeType: "application/pdf";
  generatedAt: string;
  syncStatus: "local" | "uploaded" | "metadata-only";
  syncError?: string;
};

type SendEvent = {
  id: string;
  offerId: string;
  propertyId: string;
  buyerId: string;
  channel: DeliveryChannel;
  recipientName: string;
  recipientEmail: string;
  subject?: string;
  status: "generated" | "sent" | "opened-compose" | "downloaded";
  documentId?: string;
  ghlContactId?: string;
  ghlOpportunityId?: string;
  ghlConversationId?: string;
  ghlMessageId?: string;
  ghlPipelineName?: string;
  ghlStageName?: string;
  ghlDeliveryMode?: "webhook" | "opportunity";
  ghlAttachmentCount?: number;
  ghlPayloadAudit?: GhlPayloadAudit;
  ghlRequestedFieldKeys?: string[];
  ghlMatchedFieldKeys?: string[];
  ghlMissingFieldKeys?: string[];
  ghlPersistedCustomFieldsCount?: number;
  ghlCustomFieldsVerified?: boolean;
  ghlRepairedCustomFieldsCount?: number;
  controlledTest?: boolean;
  occurredAt: string;
};

type QueueDecision = {
  id: string;
  propertyId: string;
  addressKey: string;
  mlsKey: string;
  apnKey?: string;
  fullAddress: string;
  status: "skipped" | "review-later";
  note: string;
  decidedAt: string;
  resumeAt?: string;
};

type AgentSuppression = {
  id: string;
  email: string;
  name?: string;
  brokerage?: string;
  status: "blocked" | "watch";
  reason: "do-not-contact" | "bounce" | "complaint" | "bad-fit" | "manual";
  note: string;
  createdAt: string;
};

type QueueSession = {
  id: string;
  startedAt: string;
  targetPropertyIds: string[];
};

type ImportDraft = {
  id: string;
  rowNumber: number;
  property: Property;
  issues: string[];
  leadIssues: string[];
  duplicate: boolean;
  duplicateReason?: "existing" | "same-file";
};

type ImportPreviewMeta = {
  totalRows: number;
  parsedRows: number;
  skippedRows: number;
  recognizedColumns: string[];
  unrecognizedColumns: string[];
};

type ImportStressResult = {
  rowCount: number;
  parsedRows: number;
  readyRows: number;
  duplicateRows: number;
  missingRows: number;
  durationMs: number;
  csvBytes: number;
};

type ImportUndo = {
  properties: Property[];
  importedRows: number;
  at: string;
  importBatchId?: string;
};

type ImportBatch = {
  id: string;
  sourceName: string;
  importedAt: string;
  totalRows: number;
  parsedRows: number;
  readyRows: number;
  blockedRows: number;
  skippedRows: number;
  newListings: number;
  mergedListings: number;
  existingDuplicateRows: number;
  sameFileDuplicateRows: number;
  unrecognizedColumns: string[];
};

type AppSettings = {
  sabrinaName: string;
  sabrinaEmail: string;
  sabrinaPhone?: string;
  sabrinaTitle?: string;
  sabrinaBrokerage?: string;
  sabrinaTagline?: string;
  buyerEntity: string;
  buyerSigner: string;
  defaultTemplate: string;
  defaultOfferPercent: number;
  defaultInspectionDays: number;
  mlsSource: string;
  ghlDeliveryMode?: "webhook" | "opportunity";
  ghlWebhookUrl?: string;
  ghlWebhookMode?: "cors" | "no-cors";
  ghlApiToken?: string;
  ghlLocationId?: string;
  ghlPipelineName?: string;
  ghlStageName?: string;
  gmailComposeUrl?: string;
  databaseMode?: "local-vault" | "supabase-ready";
  supabaseProjectUrl?: string;
  supabasePublishableKey?: string;
  supabaseSyncEmail?: string;
  privateAccessMode?: "off" | "pin" | "supabase-auth";
  privateAccessPinHash?: string;
  privateAccessHint?: string;
  privateAccessRequiredEmail?: string;
};

type TemplateField = {
  id: string;
  label: string;
  source: string;
  page: number;
  x: number;
  y: number;
  width: number;
  height?: number;
  fontSize?: number;
  maxLines?: number;
};

type ContractTemplate = {
  id: string;
  name: string;
  pdfFileName: string;
  pdfUrl?: string;
  version: string;
  formType?: string;
  earnestMoneyDeposit?: number;
  emdType?: string;
  additionalDeposit?: number;
  additionalDepositType?: string;
  loanAmount?: number;
  loanAmountType?: string;
  downPaymentAmount?: number;
  downPaymentType?: string;
  buyerAgentCommission?: number;
  buyerAgentCommissionType?: string;
  attachments?: string;
  fields: TemplateField[];
};

type ContractReview = {
  url: string;
  pdfBase64: string;
  fileName: string;
  offer: Offer;
  property: Property;
  buyer: Buyer;
  generatedAt: string;
};

type PreflightStatus = "ok" | "warn" | "stop";

type PreflightCheck = {
  label: string;
  status: PreflightStatus;
  detail: string;
};

type OfferActionPreview = {
  channel: "gmail" | "gohighlevel";
  title: string;
  sendLabel: string;
  property: Property;
  buyer: Buyer;
  offer: Offer;
  to: string;
  subject: string;
  body: string;
  pdfBase64?: string;
  pdfFileName?: string;
  pdfByteSize?: number;
  preflightChecks: PreflightCheck[];
  ghlFieldRows?: GhlOpportunityFieldPreview[];
  acknowledgedWarnings?: boolean;
  duplicateMemory?: OfferMemory[];
  acknowledgedDuplicate?: boolean;
  controlledTest?: boolean;
  testRecipient?: string;
};

type OfferGeneratedModal = {
  title: string;
  detail: string;
  property: Property;
  buyer: Buyer;
  offer: Offer;
  pdfBase64?: string;
};

type ContractQaResult = {
  scenarioName: string;
  pdfBase64: string;
  fileName: string;
  property: Property;
  buyer: Buyer;
  offer: Offer;
  generatedAt: string;
  checks: Array<{ label: string; status: "ok" | "warn"; detail: string }>;
  templateWarnings: string[];
};

type CloudListingSearchState = {
  status: "idle" | "loading" | "ready" | "error";
  rows: Property[];
  total: number;
  candidateCount: number;
  message: string;
};

type ContractQaSummary = {
  scenarioCount: number;
  passedCount: number;
  warningCount: number;
  checkedAt: string;
};

type PdfVisualReview = {
  reviewedAt: string;
  templateId: string;
  templateName: string;
  templateVersion: string;
  mapFingerprint: string;
  scenarioName: string;
  fileName: string;
  reviewer: string;
  note: string;
  qaCheckedAt?: string;
};

type GhlSendReceipt = {
  contactId?: string;
  opportunityId?: string;
  conversationId?: string;
  messageId?: string;
  attachmentCount: number;
  attachmentUrls?: string[];
  pipelineName: string;
  stageName: string;
  deliveryMode?: "webhook" | "opportunity";
  opportunityName?: string;
  opportunityCustomFieldsCount?: number;
  opportunityCustomFieldsApplied?: boolean;
  requestedFieldKeys?: string[];
  matchedFieldKeys?: string[];
  missingFieldKeys?: string[];
  persistedCustomFieldsCount?: number;
  customFieldsVerified?: boolean;
  repairedCustomFieldsCount?: number;
  payloadAudit?: GhlPayloadAudit;
  propertyAddress: string;
  agentName: string;
  agentEmail: string;
  offerPrice: number;
  sentAt: string;
  controlledTest?: boolean;
};

type GhlPayloadAudit = {
  source: string;
  action: string;
  subject: string;
  contactName: string;
  contactEmail: string;
  propertyAddress: string;
  mlsId: string;
  county: string;
  listPrice: number;
  offerPrice: number;
  earnestMoney: number;
  expiresAt: string;
  closingDate: string;
  inspectionEndDate: string;
  templateName: string;
  hasPdf: boolean;
};

type GhlOpportunityFieldPreview = {
  group: "required" | "detail";
  field: string;
  label: string;
  value: string;
  required: boolean;
  status: "ready" | "missing";
};

type GhlDryRunResult = {
  pipeline?: { id?: string; name?: string };
  stage?: { id?: string; name?: string };
  matchedCount?: number;
  requiredOfferPipelineCount?: number;
  detailFieldCount?: number;
  missingDetailKeys?: string[];
  opportunityName?: string;
  monetaryValue?: number;
};

type SafeCheckResult = {
  id: string;
  label: string;
  status: "pass" | "warn" | "fail";
  detail: string;
};

type CloudSyncAudit = {
  id: string;
  syncedAt: string;
  mode: "manual" | "autosync";
  schemaVersion: string;
  listingCount: number;
  offerCount: number;
  memoryCount: number;
  documentCount: number;
  sendEventCount: number;
  templateCount: number;
  settingsRowCount: number;
};

type ProductionStatus = {
  lastSyncAt?: string;
  lastSyncFingerprint?: string;
  lastPullAt?: string;
  lastErrorAt?: string;
  lastError?: string;
  lastManualMessage?: string;
  lastPullMessage?: string;
};

type CloudSyncProgress = {
  tableName: string;
  syncedRows: number;
  totalRows: number;
};

type CloudPruneResult = {
  deletedListings: number;
};

type OnlineLookupResult = {
  property: Property;
  confidence: number;
  source: "url" | "web-search" | "pasted-text";
  sourceUrl?: string;
  notes: string[];
};

type EmailTemplate = {
  id: string;
  name: string;
  subject: string;
  body: string;
};

type BuyBox = {
  counties: string;
  keywords: string;
  maxListPrice: number;
  minDom: number;
  offerPercent: number;
  followUpDays: number;
  dailySendLimit: number;
  weeklySendLimit: number;
};

type OfferRunCheckId =
  | "sheet"
  | "zillow"
  | "rprPdf"
  | "chatgpt"
  | "condition"
  | "rehab"
  | "math"
  | "offerflow"
  | "preview";

type OfferRunConditionGrade = "clean" | "dated" | "moderate" | "heavy" | "gut";

type OfferRunScratchpad = {
  propertyId: string;
  sheetRow: string;
  zillowLink: string;
  rprPdfPath: string;
  chatGptArv: string;
  conditionGrade: OfferRunConditionGrade;
  conditionNotes: string;
  rehabRate: number;
  manualOffer: string;
  checks: Record<OfferRunCheckId, boolean>;
};

type WorkflowLauncherKind = "sheet" | "rpr" | "chatgpt" | "zillow" | "offerflow-live" | "offerflow-local";

type WorkflowLauncherLink = {
  id: string;
  label: string;
  kind: WorkflowLauncherKind;
  url: string;
};

type VaultSnapshot = {
  exportedAt: string;
  app: "OfferFlow";
  version: number;
  properties: Property[];
  buyers: Buyer[];
  offers: Offer[];
  offerMemory: OfferMemory[];
  generatedDocuments: GeneratedDocument[];
  sendEvents: SendEvent[];
  cloudSyncAudits?: CloudSyncAudit[];
  queueDecisions: QueueDecision[];
  agentSuppressions: AgentSuppression[];
  importBatches: ImportBatch[];
  pdfVisualReview?: PdfVisualReview | null;
  settings: AppSettings;
  templates: ContractTemplate[];
  emailTemplates: EmailTemplate[];
  buyBox: BuyBox;
};

type VaultSnapshotInput = Omit<Partial<VaultSnapshot>, "settings"> & {
  settings?: Partial<AppSettings>;
};

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const contractMoney = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const plainNumber = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 0,
});
const OFFER_ACCEPTANCE_DAYS = 2;
const CONTRACT_CLOSING_DAYS = 25;
const LISTING_STALE_WARNING_DAYS = 7;
const PDF_POINT_WIDTH = 612;
const PDF_POINT_HEIGHT = 792;
const INDEXED_DB_POINTER = "__offerflow_indexeddb_v1__";
const LOCAL_STORAGE_SAFE_BYTES = 1_500_000;
const IMPORT_REVIEW_PAGE_SIZE = 25;
const PROPERTY_RESULT_PAGE_SIZE = 12;
const LOCAL_BACKUP_MIN_REAL_LISTINGS = 100;
const OFFER_RUN_CHATGPT_PROMPT = "can you run comps on this property and tell me the ARV?";
const OFFER_RUN_REHAB_RATES = [20, 30, 40, 50, 60, 70] as const;
const offerRunConditionGrades: Array<{
  id: OfferRunConditionGrade;
  label: string;
  rateRange: string;
  maxDefaultRate: number;
  cue: string;
}> = [
  {
    id: "clean",
    label: "Clean / cosmetic",
    rateRange: "$20-$30/sqft",
    maxDefaultRate: 30,
    cue: "Paint, touchups, simple flooring, minor fixtures. No major kitchen/bath or systems evidence.",
  },
  {
    id: "dated",
    label: "Dated but livable",
    rateRange: "$30-$40/sqft",
    maxDefaultRate: 40,
    cue: "Older finishes, dated kitchen/baths, normal TLC, but no visible full-gut or major system failure.",
  },
  {
    id: "moderate",
    label: "Moderate remodel",
    rateRange: "$40-$50/sqft",
    maxDefaultRate: 50,
    cue: "Kitchen/bath updates plus flooring/paint/fixtures, or several rooms needing real work.",
  },
  {
    id: "heavy",
    label: "Heavy remodel",
    rateRange: "$60/sqft",
    maxDefaultRate: 60,
    cue: "Use only when photos/report show major work: rough interior, systems, roof/AC/windows, water damage, serious pool/patio repair, or broad non-cosmetic scope.",
  },
  {
    id: "gut",
    label: "Full gut / major repairs",
    rateRange: "$70+/sqft",
    maxDefaultRate: 70,
    cue: "Down-to-studs, structural, unsafe, fire/water/mold, or multiple major systems clearly needing replacement.",
  },
];
const offerRunStepRows: Array<{ id: OfferRunCheckId; label: string }> = [
  { id: "sheet", label: "Sheet row and MLS ID" },
  { id: "zillow", label: "Zillow link verified" },
  { id: "rprPdf", label: "Actual RPR PDF downloaded" },
  { id: "chatgpt", label: "ChatGPT ARV with link and PDF" },
  { id: "condition", label: "Photos/facts graded for rehab" },
  { id: "rehab", label: "Sqft rehab tier chosen" },
  { id: "math", label: "Manual math verified" },
  { id: "offerflow", label: "OfferFlow entries staged" },
  { id: "preview", label: "GHL preview verified" },
];
const emptyOfferRunChecks: Record<OfferRunCheckId, boolean> = {
  sheet: false,
  zillow: false,
  rprPdf: false,
  chatgpt: false,
  condition: false,
  rehab: false,
  math: false,
  offerflow: false,
  preview: false,
};
const emptyOfferRunScratchpad: OfferRunScratchpad = {
  propertyId: "",
  sheetRow: "",
  zillowLink: "",
  rprPdfPath: "",
  chatGptArv: "",
  conditionGrade: "dated",
  conditionNotes: "",
  rehabRate: 40,
  manualOffer: "",
  checks: emptyOfferRunChecks,
};

const defaultWorkflowLauncherLinks: WorkflowLauncherLink[] = [
  {
    id: "offer-sheet",
    label: "Offer Sheet",
    kind: "sheet",
    url: "",
  },
  {
    id: "rpr",
    label: "RPR",
    kind: "rpr",
    url: "https://www.narrpr.com/",
  },
  {
    id: "chatgpt-arv",
    label: "ChatGPT ARV",
    kind: "chatgpt",
    url: "https://chatgpt.com/",
  },
  {
    id: "zillow",
    label: "Zillow",
    kind: "zillow",
    url: "https://www.zillow.com/homes/",
  },
  {
    id: "offerflow-live",
    label: "OfferFlow Live",
    kind: "offerflow-live",
    url: "",
  },
  {
    id: "offerflow-local",
    label: "OfferFlow Local",
    kind: "offerflow-local",
    url: "http://127.0.0.1:5173/",
  },
];

const fieldSourceOptions = [
  { value: "contract.effectiveDate", label: "Effective date" },
  { value: "contract.acceptanceDeadline", label: "Acceptance deadline" },
  { value: "contract.closingDate", label: "Closing date" },
  { value: "contract.closingLocation", label: "Closing location" },
  { value: "contract.additionalTerms", label: "Additional terms" },
  { value: "seller.name", label: "Seller name" },
  { value: "seller.signature", label: "Seller signature" },
  { value: "seller.date", label: "Seller date" },
  { value: "buyer.entityName", label: "Buyer entity" },
  { value: "buyer.signer", label: "Buyer signer" },
  { value: "buyer.signature", label: "Adopted signature" },
  { value: "buyer.initials", label: "Buyer initials" },
  { value: "buyer.email", label: "Buyer email" },
  { value: "property.address", label: "Property address" },
  { value: "property.unit", label: "Property unit" },
  { value: "property.city", label: "Property city" },
  { value: "property.state", label: "Property state" },
  { value: "property.zip", label: "Property ZIP" },
  { value: "property.county", label: "Property county" },
  { value: "property.apn", label: "APN / Tax ID" },
  { value: "property.legalDescription", label: "Legal description" },
  { value: "property.personalProperty", label: "Personal property" },
  { value: "property.excludedItems", label: "Excluded items" },
  { value: "property.hoaName", label: "HOA name" },
  { value: "property.hoaFee", label: "HOA fee" },
  { value: "property.mlsId", label: "MLS ID" },
  { value: "offer.price", label: "Offer price" },
  { value: "offer.priceType", label: "Price type" },
  { value: "offer.emd", label: "Earnest money" },
  { value: "offer.escrowAgent", label: "Escrow agent" },
  { value: "offer.escrowAddress", label: "Escrow address" },
  { value: "offer.escrowPhone", label: "Escrow phone" },
  { value: "offer.escrowEmail", label: "Escrow email" },
  { value: "offer.additionalDeposit", label: "Additional deposit" },
  { value: "offer.loanAmount", label: "Loan amount" },
  { value: "offer.balanceToClose", label: "Balance to close" },
  { value: "offer.closingDays", label: "Closing days" },
  { value: "offer.inspectionDays", label: "Inspection days" },
  { value: "offer.inspectionDate", label: "Inspection deadline" },
  { value: "offer.assignability", label: "Assignability" },
  { value: "offer.financingType", label: "Financing type" },
  { value: "offer.loanApprovalDays", label: "Loan approval days" },
  { value: "offer.interestRate", label: "Max interest rate" },
  { value: "offer.loanTermYears", label: "Loan term years" },
  { value: "offer.titleAgent", label: "Title agent" },
  { value: "offer.titlePhone", label: "Title phone" },
  { value: "offer.titleEmail", label: "Title email" },
  { value: "offer.buyerAgentCommission", label: "Buyer agent commission" },
  { value: "checkbox.cash", label: "Check: cash" },
  { value: "checkbox.financing", label: "Check: financing" },
  { value: "checkbox.assignable", label: "Check: assignable" },
  { value: "checkbox.notAssignable", label: "Check: not assignable" },
  { value: "checkbox.titleBuyer", label: "Check: buyer title" },
  { value: "checkbox.titleSeller", label: "Check: seller title" },
  { value: "checkbox.specialAssessmentsA", label: "Check: assessments A" },
  { value: "checkbox.specialAssessmentsB", label: "Check: assessments B" },
  { value: "checkbox.homeWarrantyBuyer", label: "Check: buyer warranty" },
  { value: "checkbox.homeWarrantyNa", label: "Check: warranty N/A" },
  { value: "checkbox.hoaRider", label: "Check: HOA rider" },
  { value: "checkbox.riderOther", label: "Check: other rider" },
  { value: "notice.buyerAddress", label: "Buyer notice address" },
  { value: "notice.sellerAddress", label: "Seller notice address" },
  { value: "broker.buyerName", label: "Buyer broker name" },
  { value: "broker.sellerName", label: "Seller broker name" },
  { value: "broker.buyerLicense", label: "Buyer broker license" },
  { value: "broker.sellerLicense", label: "Seller broker license" },
  { value: "offer.overrides", label: "Override fields" },
  { value: "offer.notes", label: "Offer notes" },
];

const seededProperties: Property[] = [
  {
    id: "prop-1",
    mlsId: "A11690231",
    address: "1842 NW 58th St",
    city: "Miami",
    county: "Miami-Dade",
    state: "FL",
    zip: "33142",
    apn: "01-3122-000-0001",
    listPrice: 319000,
    beds: 3,
    baths: 2,
    sqft: 1260,
    yearBuilt: 1958,
    agentName: "Carla Mendes",
    agentEmail: "carla.mendes@example.com",
    agentPhone: "(305) 555-0174",
    brokerage: "Example Realty",
    legalDescription: "Sample legal description on file from MLS",
    remarks: "Investor special. Cash only. Property needs full rehab and is sold as-is.",
    status: "active",
    dom: 42,
  },
  {
    id: "prop-2",
    mlsId: "F10481255",
    address: "722 NW 14th Ave",
    city: "Fort Lauderdale",
    county: "Broward",
    state: "FL",
    zip: "33311",
    apn: "5042-05-00-0000",
    listPrice: 274000,
    beds: 2,
    baths: 1,
    sqft: 1044,
    yearBuilt: 1963,
    agentName: "Marcus Bell",
    agentEmail: "mbell@example.com",
    agentPhone: "(954) 555-0188",
    brokerage: "Example Homes",
    legalDescription: "Sample legal description on file from MLS",
    remarks: "Back on market. Seller wants quick close and simple cash terms.",
    status: "back-on-market",
    dom: 68,
  },
  {
    id: "prop-3",
    mlsId: "RX10971120",
    address: "3911 Lake Ave",
    city: "West Palm Beach",
    county: "Palm Beach",
    state: "FL",
    zip: "33405",
    apn: "7443-43-00-0000",
    listPrice: 389900,
    beds: 3,
    baths: 2,
    sqft: 1518,
    yearBuilt: 1974,
    agentName: "Nadia Charles",
    agentEmail: "nadia.charles@example.com",
    agentPhone: "(561) 555-0139",
    brokerage: "Example Properties",
    legalDescription: "Sample legal description on file from MLS",
    hoaName: "None disclosed",
    remarks: "As-is estate sale. Needs roof, kitchen, and electrical updates.",
    status: "active",
    dom: 23,
  },
];

const contractQaScenarios = [
  {
    id: "miami-no-hoa",
    name: "Miami-Dade / no HOA",
    offerPrice: 230000,
    property: {
      id: "qa-miami-no-hoa",
      mlsId: "QA100001",
      address: "25616 SW 143rd Path",
      city: "Homestead",
      county: "Miami-Dade",
      state: "FL",
      zip: "33032",
      apn: "30-6927-036-1730",
      listPrice: 439000,
      beds: 4,
      baths: 3.5,
      sqft: 1398,
      yearBuilt: 2022,
      agentName: "Nadia Charles",
      agentEmail: "nadia.charles@example.com",
      agentPhone: "(305) 555-0148",
      brokerage: "Prestige Test Listing Office",
      legalDescription: "LOT 1730, SAMPLE HOMESTEAD VILLAS PLAT, ACCORDING TO THE PLAT THEREOF, PUBLIC RECORDS OF MIAMI-DADE COUNTY, FLORIDA.",
      hoaName: "None disclosed",
      remarks: "QA listing. No HOA should mean the homeowners association rider checkbox stays blank.",
      status: "active",
      dom: 44,
    } satisfies Property,
    expectedHoa: false,
  },
  {
    id: "homestead-hoa",
    name: "Homestead / HOA present",
    offerPrice: 250000,
    property: {
      id: "qa-homestead-hoa",
      mlsId: "QA100002",
      address: "25616 SW 143rd Path",
      unit: "Unit 25616",
      city: "Homestead",
      county: "Miami-Dade",
      state: "FL",
      zip: "33032",
      apn: "30-6927-036-1731",
      listPrice: 419000,
      beds: 4,
      baths: 3.5,
      sqft: 1398,
      yearBuilt: 2022,
      agentName: "Nadia Charles",
      agentEmail: "nadia.charles@example.com",
      agentPhone: "(305) 555-0148",
      brokerage: "Prestige Test Listing Office",
      legalDescription: "UNIT 25616, SAMPLE TOWNHOMES, A CONDOMINIUM, TOGETHER WITH AN UNDIVIDED INTEREST IN COMMON ELEMENTS.",
      hoaName: "Silver Palms Homeowners Association",
      hoaFee: 320,
      hoaFrequency: "Monthly",
      remarks: "QA listing. HOA present should mark the homeowners association rider checkbox.",
      status: "active",
      dom: 88,
    } satisfies Property,
    expectedHoa: true,
  },
  {
    id: "broward-apn",
    name: "Broward / different APN",
    offerPrice: 185000,
    property: {
      id: "qa-broward-apn",
      mlsId: "QA100003",
      address: "722 NW 14th Ave",
      city: "Fort Lauderdale",
      county: "Broward",
      state: "FL",
      zip: "33311",
      apn: "5042-05-00-0000",
      listPrice: 325000,
      beds: 3,
      baths: 2,
      sqft: 1184,
      yearBuilt: 1963,
      agentName: "Marcus Bell",
      agentEmail: "marcus.bell@example.com",
      agentPhone: "(954) 555-0188",
      brokerage: "Broward Test Realty",
      legalDescription: "LOT 12, BLOCK 4, SAMPLE BROWARD SUBDIVISION, ACCORDING TO THE PLAT THEREOF, PUBLIC RECORDS OF BROWARD COUNTY, FLORIDA.",
      remarks: "QA listing. Broward county and APN should replace Miami-Dade data cleanly.",
      status: "back-on-market",
      dom: 67,
    } satisfies Property,
    expectedHoa: false,
  },
  {
    id: "lookup-junk-hoa",
    name: "Lookup junk / no HOA",
    offerPrice: 204160,
    property: {
      id: "qa-lookup-junk-hoa",
      mlsId: "QA100004",
      address: "28510 SW 134th Ave",
      city: "Homestead",
      county: "Miami-Dade",
      state: "FL",
      zip: "33033",
      apn: "30-6927-036-1730",
      listPrice: 440000,
      beds: 4,
      baths: 3,
      sqft: 1827,
      yearBuilt: 2002,
      agentName: "Example Agent",
      agentEmail: "iliana.hernandez@example.com",
      agentPhone: "(954) 947-2383",
      brokerage: "Example Realty Group",
      legalDescription: "LOT 14, BLOCK 2, SAMPLE SOUTH DADE SUBDIVISION, ACCORDING TO THE PLAT THEREOF, PUBLIC RECORDS OF MIAMI-DADE COUNTY, FLORIDA.",
      hoaName: '":{"associationFeeFrequency":""}',
      remarks: "QA listing. Junk public lookup HOA text should not mark the homeowners association rider checkbox.",
      status: "active",
      dom: 12,
    } satisfies Property,
    expectedHoa: false,
  },
];

const seededBuyers: Buyer[] = [
  {
    id: "buyer-1",
    buyerType: "Individual",
    entityName: "Sample Buyer",
    signer: "Sample Buyer",
    email: "buyer@example.com",
    defaultEmd: 1000,
    closingDays: CONTRACT_CLOSING_DAYS,
    signature: "Sample Buyer",
    signatureStyle: "script",
  },
];

const seededOffers: Offer[] = [
  {
    id: "offer-1",
    propertyId: "prop-2",
    buyerId: "buyer-1",
    price: 178000,
    priceType: "exact",
    emd: 1000,
    closingDays: CONTRACT_CLOSING_DAYS,
    inspectionDays: 3,
    template: "FAR/BAR AS IS",
    generateMode: "search",
    deliveryChannel: "email-agent",
    emailTemplateId: "email-clean-cash",
    status: "sent",
    createdAt: "2026-05-04T16:30:00.000Z",
    sentAt: "2026-05-04T16:35:00.000Z",
    notes: "Demo send. Follow-up workflow lives in GHL.",
  },
];

const seededSettings: AppSettings = {
  sabrinaName: "Offer Sender",
  sabrinaEmail: "sender@example.com",
  sabrinaPhone: "(555) 010-0000",
  sabrinaTitle: "LICENSED REAL ESTATE AGENT",
  sabrinaBrokerage: "PRESTIGE GLOBAL REALTY",
  sabrinaTagline: "\"Your trusted partner in South Florida real estate.\"",
  buyerEntity: "Sample Buyer",
  buyerSigner: "Sample Buyer",
  defaultTemplate: "FAR/BAR AS IS",
  defaultOfferPercent: 64,
  defaultInspectionDays: 3,
  mlsSource: "Manual CSV until Bridge/Repliers is approved",
  ghlDeliveryMode: "opportunity",
  ghlWebhookUrl: "",
  ghlWebhookMode: "cors",
  ghlApiToken: "",
  ghlLocationId: "your-ghl-location-id",
  ghlPipelineName: "offer pipeline",
  ghlStageName: "Offer Sent",
  gmailComposeUrl: "https://mail.google.com/mail/?view=cm&fs=1",
  databaseMode: "local-vault",
  supabaseProjectUrl: "",
  supabasePublishableKey: "",
  supabaseSyncEmail: "owner@example.com",
  privateAccessMode: "off",
  privateAccessPinHash: "",
  privateAccessHint: "Admin only",
  privateAccessRequiredEmail: "owner@example.com",
};

const starterFields: TemplateField[] = [
  { id: "field-buyer", label: "Buyer name", source: "buyer.entityName", page: 1, x: 108, y: 238, width: 230 },
  { id: "field-address", label: "Property address", source: "property.address", page: 1, x: 128, y: 284, width: 330 },
  { id: "field-city", label: "City", source: "property.city", page: 1, x: 118, y: 306, width: 150 },
  { id: "field-price", label: "Purchase price", source: "offer.price", page: 2, x: 155, y: 116, width: 130 },
  { id: "field-emd", label: "Earnest money", source: "offer.emd", page: 2, x: 176, y: 174, width: 120 },
  { id: "field-closing", label: "Closing days", source: "offer.closingDays", page: 3, x: 202, y: 344, width: 70 },
  { id: "field-inspection", label: "Inspection period", source: "offer.inspectionDays", page: 5, x: 172, y: 138, width: 70 },
  { id: "field-signer", label: "Signer", source: "buyer.signer", page: 11, x: 95, y: 612, width: 180 },
  { id: "field-signature", label: "Adopted signature", source: "buyer.signature", page: 11, x: 315, y: 596, width: 150 },
];

const farBarFullFields: TemplateField[] = [
  { id: "fb-buyer", label: "Buyer name", source: "buyer.entityName", page: 1, x: 92, y: 104, width: 234, height: 13 },
  { id: "fb-property-address", label: "Property address", source: "property.address", page: 1, x: 203, y: 161, width: 260, height: 13 },
  { id: "fb-county", label: "County", source: "property.county", page: 1, x: 145, y: 171, width: 118, height: 13 },
  { id: "fb-apn", label: "Tax ID", source: "property.apn", page: 1, x: 386, y: 172, width: 126, height: 13 },
  { id: "fb-legal-line-1", label: "Legal description 1", source: "property.legalDescription", page: 1, x: 267, y: 184, width: 306, height: 13 },
  { id: "fb-legal-line-2", label: "Legal description 2", source: "property.legalDescription", page: 1, x: 93, y: 195, width: 474, height: 13 },
  { id: "fb-legal-line-3", label: "Legal description 3", source: "property.legalDescription", page: 1, x: 93, y: 206, width: 474, height: 13 },
  { id: "fb-personal-line-1", label: "Other personal property 1", source: "property.personalProperty", page: 1, x: 90, y: 321, width: 452, height: 13 },
  { id: "fb-personal-line-2", label: "Other personal property 2", source: "property.personalProperty", page: 1, x: 90, y: 333, width: 452, height: 13 },
  { id: "fb-excluded-line-1", label: "Excluded items 1", source: "property.excludedItems", page: 1, x: 90, y: 367, width: 452, height: 13 },
  { id: "fb-excluded-line-2", label: "Excluded items 2", source: "property.excludedItems", page: 1, x: 90, y: 379, width: 452, height: 13 },
  { id: "fb-price", label: "Purchase price", source: "offer.price", page: 1, x: 512, y: 402, width: 66, height: 13 },
  { id: "fb-emd", label: "Initial deposit", source: "offer.emd", page: 1, x: 512, y: 420, width: 66, height: 13 },
  { id: "fb-escrow-agent", label: "Escrow agent", source: "offer.escrowAgent", page: 1, x: 195, y: 478, width: 178, height: 13 },
  { id: "fb-escrow-address", label: "Escrow address", source: "offer.escrowAddress", page: 1, x: 138, y: 489, width: 230, height: 13 },
  { id: "fb-escrow-phone", label: "Escrow phone", source: "offer.escrowPhone", page: 1, x: 399, y: 490, width: 90, height: 13 },
  { id: "fb-escrow-email", label: "Escrow email", source: "offer.escrowEmail", page: 1, x: 130, y: 501, width: 194, height: 13 },
  { id: "fb-balance", label: "Balance to close", source: "offer.balanceToClose", page: 1, x: 508, y: 585, width: 66, height: 13 },
  { id: "fb-acceptance", label: "Acceptance deadline", source: "contract.acceptanceDeadline", page: 1, x: 98, y: 618, width: 128, height: 13 },
  { id: "fb-closing-date", label: "Closing date", source: "contract.closingDate", page: 2, x: 319, y: 54, width: 116, height: 13 },
  { id: "fb-assign-check", label: "Assignable checkbox", source: "checkbox.assignable", page: 2, x: 135, y: 412, width: 10, height: 10 },
  { id: "fb-cash-check", label: "Cash checkbox", source: "checkbox.cash", page: 2, x: 76, y: 470, width: 10, height: 10 },
  { id: "fb-home-warranty-na-check", label: "Home warranty N/A checkbox", source: "checkbox.homeWarrantyNa", page: 4, x: 335, y: 274, width: 10, height: 10 },
  { id: "fb-assessment-check", label: "Assessments option B", source: "checkbox.specialAssessmentsB", page: 4, x: 93, y: 411, width: 10, height: 10 },
  { id: "fb-hoa-rider-check", label: "HOA rider checkbox", source: "checkbox.hoaRider", page: 11, x: 66, y: 473, width: 10, height: 10 },
  { id: "fb-additional-terms-intro", label: "Additional terms intro", source: "contract.additionalTermsIntro", page: 12, x: 189, y: 56, width: 360, height: 13 },
  { id: "fb-additional-terms-body", label: "Additional terms body", source: "contract.additionalTermsBody", page: 12, x: 76, y: 68, width: 500, height: 68 },
  { id: "fb-final-buyer-sig-1", label: "Buyer signature", source: "buyer.signature", page: 13, x: 109, y: 369, width: 150, height: 24 },
  { id: "fb-final-buyer-signer-name", label: "Buyer signer name", source: "buyer.signer", page: 13, x: 272, y: 370, width: 160, height: 14 },
  { id: "fb-final-buyer-date-1", label: "Buyer date", source: "contract.effectiveDate", page: 13, x: 488, y: 370, width: 70, height: 14 },
  { id: "fb-buyer-broker-name", label: "Cooperating associate", source: "broker.buyerName", page: 13, x: 76, y: 584, width: 210, height: 14 },
  { id: "fb-seller-broker-name", label: "Listing associate", source: "broker.sellerName", page: 13, x: 344, y: 584, width: 210, height: 14 },
  { id: "fb-buyer-broker-license", label: "Cooperating broker", source: "broker.buyerLicense", page: 13, x: 77, y: 612, width: 210, height: 14 },
  { id: "fb-seller-broker-license", label: "Listing broker", source: "broker.sellerLicense", page: 13, x: 346, y: 612, width: 210, height: 14 },
  ...[
    [114, 731],
    [114, 732],
    [115, 730],
    [115, 733],
    [113, 732],
    [115, 731],
    [114, 732],
    [115, 728],
    [119, 731],
    [114, 733],
    [112, 731],
    [116, 732],
  ].map(([x, y], index) => ({
    id: `fb-buyer-initials-${index + 1}`,
    label: `Buyer initials p${index + 1}`,
    source: "buyer.initials",
    page: index + 1,
    x,
    y,
    width: 34,
    height: 13,
  })),
];

const seededTemplates: ContractTemplate[] = [
  {
    id: "template-as-is",
    name: "FAR/BAR AS IS",
    pdfFileName: "far-bar-as-is-7.pdf",
    pdfUrl: "/templates/far-bar-as-is-7.pdf",
    version: "offergun-reference-map-v6",
    formType: "Purchase Contract",
    earnestMoneyDeposit: 1000,
    emdType: "Exact Amount",
    additionalDeposit: 0,
    additionalDepositType: "Exact Amount",
    loanAmount: 0,
    loanAmountType: "Cash / Not Applicable",
    downPaymentAmount: 0,
    downPaymentType: "Remainder of Purchase Price",
    buyerAgentCommission: 0,
    buyerAgentCommissionType: "Percent",
    attachments: "Buyer agent exclusion agreement if needed",
    fields: farBarFullFields,
  },
];

const seededEmailTemplates: EmailTemplate[] = [
  {
    id: "email-clean-cash",
    name: "Primary Offer",
    subject: "Offer for {{property.address}}",
    body: `Hi {{agent.name}},

Attached is my client's offer for {{property.address}}. I know this offer is pretty far from list price and we don't want to waste anyone's time. I completely understand if it's not something your seller is open to. I have done many transactions with this investor and they are extremely easy to work with. We'd love to work together and see if we can find a solution that works for everyone.

If you have any questions, please don't hesitate to reach out.

Thank you!

{{sender.signature}}`,
  },
  {
    id: "email-back-on-market",
    name: "Back on Market Re-Engage",
    subject: "Still looking at {{property.address}}",
    body: `Hi {{agent.name}},

I wanted to check back on {{property.address}}.

The buyer is still open to reviewing it if the seller wants a straightforward offer.

Purchase price: {{offer.price}}
Deposit: {{offer.emd}}
Closing: {{offer.closingDays}} days
Inspection: {{offer.inspectionDays}} days

If there is a number or term that would help, send it over and I will review it with him.

Thank you,
{{sender.name}}`,
  },
];

const seededBuyBox: BuyBox = {
  counties: "Miami-Dade, Broward, Palm Beach",
  keywords: "cash only, investor special, as-is, full rehab, estate sale, back on market",
  maxListPrice: 450000,
  minDom: 14,
  offerPercent: 64,
  followUpDays: 2,
  dailySendLimit: 25,
  weeklySendLimit: 125,
};

function openOfferFlowDb() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("offerflow-vault", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("state");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readIndexedDbState<T>(key: string) {
  const db = await openOfferFlowDb();
  return new Promise<T | null>((resolve, reject) => {
    const transaction = db.transaction("state", "readonly");
    const request = transaction.objectStore("state").get(key);
    request.onsuccess = () => {
      try {
        resolve(request.result ? (JSON.parse(String(request.result)) as T) : null);
      } catch {
        resolve(null);
      } finally {
        db.close();
      }
    };
    request.onerror = () => {
      db.close();
      reject(request.error);
    };
  });
}

async function writeIndexedDbState(key: string, json: string) {
  const db = await openOfferFlowDb();
  return new Promise<void>((resolve, reject) => {
    const transaction = db.transaction("state", "readwrite");
    const request = transaction.objectStore("state").put(json, key);
    request.onsuccess = () => {
      db.close();
      resolve();
    };
    request.onerror = () => {
      db.close();
      reject(request.error);
    };
  });
}

function readStoredInitial<T>(key: string, fallback: T) {
  try {
    const stored = localStorage.getItem(key);
    if (stored === INDEXED_DB_POINTER) return { value: fallback, needsIndexedHydration: true };
    return { value: stored ? (JSON.parse(stored) as T) : fallback, needsIndexedHydration: false };
  } catch {
    return { value: fallback, needsIndexedHydration: false };
  }
}

function useStoredState<T>(key: string, fallback: T) {
  const [initial] = React.useState(() => readStoredInitial(key, fallback));
  const [value, setValue] = React.useState<T>(initial.value);
  const [hydrated, setHydrated] = React.useState(!initial.needsIndexedHydration);

  React.useEffect(() => {
    if (!initial.needsIndexedHydration) return;
    let active = true;
    void readIndexedDbState<T>(key)
      .then((stored) => {
        if (active && stored) setValue(stored);
      })
      .finally(() => {
        if (active) setHydrated(true);
      });
    return () => {
      active = false;
    };
  }, [initial.needsIndexedHydration, key]);

  React.useEffect(() => {
    if (!hydrated) return;
    const delay = ["of-properties", "of-offers", "of-offer-memory", "of-generated-documents", "of-send-events"].includes(key) ? 1200 : 160;
    let cancelIdle: (() => void) | undefined;
    const timer = window.setTimeout(() => {
      cancelIdle = runWhenIdle(() => {
        try {
          const json = JSON.stringify(value);
          if (json.length > LOCAL_STORAGE_SAFE_BYTES) {
            void writeIndexedDbState(key, json).then(() => localStorage.setItem(key, INDEXED_DB_POINTER));
          } else {
            localStorage.setItem(key, json);
          }
        } catch {
          // Browser storage can fail in private windows or when quota is full.
          // The export vault gives maintainer a manual backup until Supabase is connected.
        }
      });
    }, delay);
    return () => {
      window.clearTimeout(timer);
      cancelIdle?.();
    };
  }, [hydrated, key, value]);

  return [value, setValue] as const;
}

function normalizeLookup(value = "") {
  return value
    .toLowerCase()
    .replace(/\b(street|st)\b/g, "st")
    .replace(/\b(avenue|ave)\b/g, "ave")
    .replace(/\b(road|rd)\b/g, "rd")
    .replace(/\b(boulevard|blvd)\b/g, "blvd")
    .replace(/\b(court|ct)\b/g, "ct")
    .replace(/\b(drive|dr)\b/g, "dr")
    .replace(/\b(lane|ln)\b/g, "ln")
    .replace(/\b(northwest|nw)\b/g, "nw")
    .replace(/\b(southwest|sw)\b/g, "sw")
    .replace(/\b(northeast|ne)\b/g, "ne")
    .replace(/\b(southeast|se)\b/g, "se")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function statusLabel(status: PropertyStatus | OfferStatus) {
  return labelFromSlug(status);
}

function labelFromSlug(value: string) {
  return value
    .split("-")
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");
}

function priceTypeLabel(type?: PriceType) {
  const labels: Record<PriceType, string> = {
    exact: "Exact Price",
    "percent-of-list": "% of List Price",
    "max-price": "Max Price",
  };
  return labels[type ?? "exact"];
}

function deliveryLabel(channel?: DeliveryChannel) {
  const labels: Record<DeliveryChannel, string> = {
    download: "Download",
    gmail: "Gmail",
    gohighlevel: "GoHighLevel",
    "email-agent": "Email my Agent",
  };
  return labels[channel ?? "email-agent"];
}

function isOfferSendChannel(channel?: DeliveryChannel) {
  return channel === "gmail" || channel === "gohighlevel";
}

function isControlledTestOffer(offer: Pick<Offer, "notes" | "emailSubject">) {
  return /controlled real-test|controlled test|\[test\]/i.test(`${offer.notes ?? ""} ${offer.emailSubject ?? ""}`);
}

function emailLooksPlaceholder(email = "") {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return true;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) return true;
  return /@(example\.com|example\.net|example\.org|test\.com|test\.local|localhost)$/i.test(normalized) || /^(test|demo|sample|fake|placeholder)[@.]/i.test(normalized);
}

function isTrackedOffer(offer: Offer) {
  return offer.status !== "draft" && isOfferSendChannel(offer.deliveryChannel) && !isControlledTestOffer(offer);
}

function isTrackedMemory(record: OfferMemory) {
  return isOfferSendChannel(record.channel);
}

function signatureStyleLabel(style?: Buyer["signatureStyle"]) {
  const labels: Record<NonNullable<Buyer["signatureStyle"]>, string> = {
    script: "Script",
    formal: "Formal",
    compact: "Compact",
  };
  return labels[style ?? "script"];
}

function senderSignature(settings: AppSettings) {
  const initials = settings.sabrinaName
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0]?.toUpperCase())
    .join("")
    .slice(0, 2) || "SV";
  return [
    initials,
    settings.sabrinaName,
    settings.sabrinaTitle || "LICENSED REAL ESTATE AGENT",
    settings.sabrinaBrokerage || "PRESTIGE GLOBAL REALTY",
    `M  ${settings.sabrinaPhone || "(555) 010-0000"}`,
    `E  ${settings.sabrinaEmail}`,
    settings.sabrinaTagline || "\"Your trusted partner in South Florida real estate.\"",
    "",
    "CONFIDENTIALITY NOTICE: This email and any attachments are for the exclusive and confidential use of the intended recipient. If you are not the intended recipient, please do not read, distribute, or take action in reliance upon this message.",
  ].join("\n");
}

function renderEmailTemplate(template: EmailTemplate, property: Property, buyer: Buyer, offer: Pick<Offer, "price" | "emd" | "closingDays" | "inspectionDays">, settings: AppSettings) {
  const tokens: Record<string, string> = {
    "{{agent.name}}": property.agentName,
    "{{agent.email}}": property.agentEmail,
    "{{buyer.entityName}}": buyer.entityName,
    "{{buyer.signature}}": buyer.signature || buyer.signer,
    "{{offer.closingDays}}": String(offer.closingDays),
    "{{offer.emd}}": currency.format(offer.emd),
    "{{offer.inspectionDays}}": String(offer.inspectionDays),
    "{{offer.price}}": currency.format(offer.price),
    "{{property.address}}": propertyStreetAddress(property),
    "{{property.city}}": property.city,
    "{{property.mlsId}}": property.mlsId,
    "{{sender.name}}": settings.sabrinaName,
    "{{sender.email}}": settings.sabrinaEmail,
    "{{sender.phone}}": settings.sabrinaPhone || "(555) 010-0000",
    "{{sender.signature}}": senderSignature(settings),
  };

  const replaceTokens = (text: string) =>
    Object.entries(tokens).reduce((rendered, [token, value]) => rendered.replaceAll(token, value), text);

  return {
    subject: replaceTokens(template.subject),
    body: replaceTokens(template.body),
  };
}

function deliverabilitySubject(subject: string | undefined, property: Property) {
  const base = subject?.trim() || offerSubject(property);
  return base
    .replace(/\bcash\s+offer\b/gi, "offer")
    .replace(/\bsubmit(?:ting)?\b/gi, "send")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 110);
}

function offergunPrimaryBody(property: Property, settings: AppSettings) {
  return `Hi ${property.agentName},

Attached is my client's offer for ${propertyStreetAddress(property)}. I know this offer is pretty far from list price and we don't want to waste anyone's time. I completely understand if it's not something your seller is open to. I have done many transactions with this investor and they are extremely easy to work with. We'd love to work together and see if we can find a solution that works for everyone.

If you have any questions, please don't hesitate to reach out.

Thank you!

${senderSignature(settings)}`;
}

function propertyAddressLine(property: Property) {
  return [propertyStreetAddress(property), propertyUnitText(property), property.city, property.state ?? "FL", property.zip].filter(Boolean).join(", ");
}

function offerSubject(property: Property) {
  return `Offer for ${propertyStreetAddress(property)}`;
}

function opportunityNameForOffer(property: Property, offer: Pick<Offer, "price">) {
  void offer;
  return propertyAddressLine(property);
}

function deliverabilityBody(body: string | undefined, property: Property, offer: Pick<Offer, "price" | "emd" | "closingDays" | "inspectionDays">, settings: AppSettings) {
  void offer;
  const cleanBody = body?.trim();
  if (cleanBody && !/submitting the attached cash offer|what the seller needs to make this work/i.test(cleanBody)) return cleanBody;
  return offergunPrimaryBody(property, settings);
}

function offerEmail(property: Property, buyer: Buyer, offer: Offer, appSettings = seededSettings) {
  if (offer.emailBody) return offer.emailBody;
  void buyer;
  return offergunPrimaryBody(property, appSettings);
}

function followUpEmail(property: Property, offer: Offer) {
  return `Hi ${property.agentName},

Just checking back on the cash offer we sent for ${propertyStreetAddress(property)} at ${currency.format(offer.price)}.

If the seller is still open to a clean cash close, we can move quickly and keep the terms simple.

Best,
Sender`;
}

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function packetHtml(property: Property, buyer: Buyer, offer: Offer) {
  const sentDate = offer.sentAt ? new Date(offer.sentAt).toLocaleDateString() : new Date(offer.createdAt).toLocaleDateString();
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Offer packet - ${escapeHtml(propertyStreetAddress(property))}</title>
    <style>
      body { font-family: Arial, sans-serif; color: #17231d; margin: 38px; line-height: 1.45; }
      h1 { font-size: 26px; margin: 0 0 6px; }
      h2 { font-size: 16px; margin: 26px 0 10px; border-bottom: 1px solid #d7dfda; padding-bottom: 6px; }
      .muted { color: #64736c; font-size: 13px; }
      .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 28px; }
      .field { border: 1px solid #d7dfda; padding: 10px 12px; border-radius: 6px; }
      .field span { display: block; color: #64736c; font-size: 12px; text-transform: uppercase; }
      .field strong { display: block; font-size: 15px; margin-top: 4px; }
      pre { white-space: pre-wrap; border: 1px solid #d7dfda; padding: 14px; border-radius: 6px; background: #f7faf8; }
    </style>
  </head>
  <body>
    <h1>Cash Offer Packet</h1>
    <div class="muted">Generated ${escapeHtml(sentDate)} by OfferFlow</div>

    <h2>Listing</h2>
    <div class="grid">
      <div class="field"><span>Address</span><strong>${escapeHtml(propertyStreetAddress(property))}</strong></div>
      <div class="field"><span>MLS ID</span><strong>${escapeHtml(property.mlsId)}</strong></div>
      <div class="field"><span>City / County</span><strong>${escapeHtml(property.city)} / ${escapeHtml(property.county)}</strong></div>
      <div class="field"><span>List Price</span><strong>${currency.format(property.listPrice)}</strong></div>
      <div class="field"><span>Property</span><strong>${property.beds} bed / ${property.baths} bath / ${property.sqft.toLocaleString()} sqft</strong></div>
      <div class="field"><span>Listing Agent</span><strong>${escapeHtml(property.agentName)} - ${escapeHtml(property.agentEmail)}</strong></div>
      <div class="field"><span>APN</span><strong>${escapeHtml(property.apn || "Not loaded")}</strong></div>
      <div class="field"><span>Brokerage</span><strong>${escapeHtml(property.brokerage || "Not loaded")}</strong></div>
    </div>

    <h2>Offer Terms</h2>
    <div class="grid">
      <div class="field"><span>Buyer</span><strong>${escapeHtml(buyer.entityName)}</strong></div>
      <div class="field"><span>Signer</span><strong>${escapeHtml(buyer.signer)}</strong></div>
      <div class="field"><span>Offer Price</span><strong>${currency.format(offer.price)}</strong></div>
      <div class="field"><span>Price Method</span><strong>${escapeHtml(priceTypeLabel(offer.priceType))}</strong></div>
      <div class="field"><span>Earnest Money</span><strong>${currency.format(offer.emd)}</strong></div>
      <div class="field"><span>Closing</span><strong>${offer.closingDays} days</strong></div>
      <div class="field"><span>Inspection</span><strong>${offer.inspectionDays} days</strong></div>
      <div class="field"><span>Template</span><strong>${escapeHtml(offer.template)}</strong></div>
      <div class="field"><span>Delivery</span><strong>${escapeHtml(deliveryLabel(offer.deliveryChannel))}</strong></div>
      <div class="field"><span>Signature</span><strong>${escapeHtml(buyer.signature || buyer.signer)}</strong></div>
    </div>

    <h2>Agent Email</h2>
    <pre>${escapeHtml(offerEmail(property, buyer, offer))}</pre>

    <h2>Internal Notes</h2>
    <pre>${escapeHtml(offer.notes || "No internal notes.")}</pre>
  </body>
</html>`;
}

function downloadText(filename: string, contents: string, type: string) {
  const blob = new Blob([contents], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  window.setTimeout(() => {
    link.remove();
    URL.revokeObjectURL(url);
  }, 1000);
}

function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  window.setTimeout(() => {
    link.remove();
    URL.revokeObjectURL(url);
  }, 1000);
}

function formatFileSize(bytes: number | undefined) {
  const value = Number(bytes ?? 0);
  if (!Number.isFinite(value) || value <= 0) return "size unknown";
  if (value < 1024 * 1024) return `${Math.max(1, Math.round(value / 1024)).toLocaleString()} KB`;
  return `${(value / 1024 / 1024).toFixed(2)} MB`;
}

function arrayBufferToBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }
  return btoa(binary);
}

function base64ToPdfBlob(base64: string) {
  const binary = atob(base64.replace(/^data:.*?;base64,/, ""));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new Blob([bytes], { type: "application/pdf" });
}

function supabaseClientFromSettings(settings: AppSettings) {
  const url = settings.supabaseProjectUrl?.trim();
  const key = settings.supabasePublishableKey?.trim();
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: "pkce",
      storageKey: "offerflow-supabase-auth",
    },
  });
}

function offerFlowSupabaseRedirectUrl() {
  if (typeof window === "undefined") return "";
  return `${window.location.origin}${window.location.pathname}`;
}

function offerFlowUrlFromBadSupabaseCallback(value: string) {
  if (typeof window === "undefined" || !value.trim()) return "";
  try {
    const badUrl = new URL(value.trim());
    return `${window.location.origin}${window.location.pathname}${badUrl.search}${badUrl.hash}`;
  } catch {
    return "";
  }
}

async function captureSupabaseMagicLinkSession(client: SupabaseClient) {
  const hash = window.location.hash.startsWith("#") ? window.location.hash.slice(1) : "";
  const search = window.location.search.startsWith("?") ? window.location.search.slice(1) : "";
  const params = new URLSearchParams(hash);
  const searchParams = new URLSearchParams(search);
  const authError = params.get("error_description") || searchParams.get("error_description") || params.get("error") || searchParams.get("error");
  if (authError) throw new Error(authError);
  const code = searchParams.get("code") || params.get("code");
  if (code) {
    const { data, error } = await client.auth.exchangeCodeForSession(code);
    if (error) throw error;
    window.history.replaceState(null, document.title, window.location.pathname);
    return data.session?.user ?? null;
  }
  if (!hash.includes("access_token=")) return null;
  const access_token = params.get("access_token");
  const refresh_token = params.get("refresh_token");
  if (!access_token || !refresh_token) return null;
  const { data, error } = await client.auth.setSession({ access_token, refresh_token });
  if (error) throw error;
  window.history.replaceState(null, document.title, `${window.location.pathname}${window.location.search}`);
  return data.session?.user ?? null;
}

function addCalendarDays(date: Date, days: number) {
  const nextDate = new Date(date);
  nextDate.setDate(nextDate.getDate() + days);
  return nextDate;
}

function formatContractDate(date: Date) {
  return `${date.getMonth() + 1}/${date.getDate()}/${date.getFullYear()}`;
}

function localIsoDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function offerContractBaseDate(offer: Offer) {
  const value = offer.sentAt ?? offer.createdAt;
  const date = value ? new Date(value) : new Date();
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function contractDateForOffer(offer: Offer, daysFromOffer = 0) {
  const date = addCalendarDays(offerContractBaseDate(offer), daysFromOffer);
  return `${date.getMonth() + 1}/${date.getDate()}/${date.getFullYear()}`;
}

function isoContractDateForOffer(offer: Offer, daysFromOffer = 0) {
  return addCalendarDays(offerContractBaseDate(offer), daysFromOffer).toISOString().slice(0, 10);
}

function defaultAdditionalTerms(offer: Offer) {
  const depositTimingAmount = contractMoney.format(Math.max(0, offer.emd));
  return [
    "Buyer waives appraisal contingency.",
    `Amendment - Earnest Money Timing: The parties agree that Buyer's Initial Deposit of $_${depositTimingAmount}_ shall be due and payable within three (3) business days after the expiration of the Inspection Period set forth in Paragraph 12, unless Buyer timely terminates this Contract during the Inspection Period, in which event no Initial Deposit shall be due and the parties shall be released as provided in Paragraph 12. This clause amends Paragraph 2 only as to timing of the Initial Deposit. Escrow Agent named in Paragraph 2 shall be notified in writing by Buyer upon satisfaction or expiration of the Inspection Period to accept the deposit.`,
  ];
}

function meaningfulOfferOverrides(overrides?: string) {
  const cleaned = (overrides ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !/^(escrow agent|special terms|notes|override fields)\s*:$/i.test(line))
    .join("\n")
    .trim();
  return cleaned;
}

function contractAdditionalTerms(offer: Offer) {
  const terms = defaultAdditionalTerms(offer);
  const override = meaningfulOfferOverrides(offer.overrides);
  if (!override) return terms;
  return [terms[0], `${terms[1]}\n${override}`];
}

function propertyHasHoa(property: Property) {
  const hoaName = (property.hoaName ?? "").trim();
  const hoaLooksEmpty =
    !hoaName ||
    /^(blank|none|none disclosed|no|n\/a|na|null|undefined|not applicable|not disclosed)$/i.test(hoaName) ||
    /\b(blank|none|not disclosed|not applicable|associationfeefrequency)\b/i.test(hoaName) ||
    /^[\s:,{[\]"}]+$/.test(hoaName) ||
    hoaName.startsWith("{") ||
    hoaName.startsWith(":");
  return Boolean(property.hoaFee && property.hoaFee > 0) || !hoaLooksEmpty;
}

function initialsForBuyer(buyer: Pick<Buyer, "signer" | "entityName">) {
  return (buyer.signer || buyer.entityName)
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 3)
    .toUpperCase();
}

function valueForSource(source: string, property: Property, buyer: Buyer, offer: Offer, appSettings = seededSettings) {
  const additionalTerms = contractAdditionalTerms(offer);
  const values: Record<string, string> = {
    "contract.effectiveDate": formatContractDate(offerContractBaseDate(offer)),
    "contract.acceptanceDeadline": contractDateForOffer(offer, OFFER_ACCEPTANCE_DAYS),
    "contract.closingDate": contractDateForOffer(offer, CONTRACT_CLOSING_DAYS),
    "contract.closingLocation": "Title company / closing agent",
    "contract.additionalTerms": additionalTerms.filter(Boolean).join("\n"),
    "contract.additionalTermsIntro": additionalTerms[0] ?? "",
    "contract.additionalTermsBody": additionalTerms[1] ?? "",
    "seller.name": "Seller of record",
    "seller.signature": "",
    "seller.date": "",
    "buyer.entityName": buyer.entityName,
    "buyer.signer": buyer.signer,
    "buyer.signature": buyer.signature || buyer.signer,
    "buyer.initials": initialsForBuyer(buyer),
    "buyer.email": buyer.email,
    "property.address": [propertyStreetAddress(property), propertyUnitText(property)].filter(Boolean).join(" "),
    "property.unit": property.unit ?? "",
    "property.city": property.city,
    "property.state": property.state ?? "FL",
    "property.zip": property.zip ?? "",
    "property.county": property.county,
    "property.apn": property.apn ?? "",
    "property.legalDescription": property.legalDescription ?? "",
    "property.personalProperty": "",
    "property.excludedItems": "",
    "property.hoaName": property.hoaName ?? "",
    "property.hoaFee": property.hoaFee ? currency.format(property.hoaFee) : "",
    "property.mlsId": property.mlsId,
    "offer.price": contractMoney.format(offer.price),
    "offer.priceType": priceTypeLabel(offer.priceType),
    "offer.emd": contractMoney.format(offer.emd),
    "offer.escrowAgent": "Claudia Finales",
    "offer.escrowAddress": "15450 New Barn Rd #214, Miami Lakes, FL 33014",
    "offer.escrowPhone": "(786) 224-7171",
    "offer.escrowEmail": "location@locationtitle.com",
    "offer.additionalDeposit": "",
    "offer.loanAmount": "",
    "offer.balanceToClose": contractMoney.format(Math.max(0, offer.price - offer.emd)),
    "offer.closingDays": String(offer.closingDays),
    "offer.inspectionDays": String(offer.inspectionDays),
    "offer.inspectionDate": contractDateForOffer(offer, offer.inspectionDays),
    "offer.assignability": "May assign",
    "offer.financingType": "Cash",
    "offer.loanApprovalDays": "0",
    "offer.interestRate": "0",
    "offer.loanTermYears": "0",
    "offer.titleAgent": "Claudia Finales",
    "offer.titlePhone": "(786) 224-7171",
    "offer.titleEmail": "location@locationtitle.com",
    "offer.buyerAgentCommission": "0",
    "checkbox.cash": "X",
    "checkbox.financing": "",
    "checkbox.assignable": "X",
    "checkbox.notAssignable": "",
    "checkbox.titleBuyer": "",
    "checkbox.titleSeller": "",
    "checkbox.specialAssessmentsA": "",
    "checkbox.specialAssessmentsB": "X",
    "checkbox.homeWarrantyBuyer": "",
    "checkbox.homeWarrantyNa": "X",
    "checkbox.hoaRider": propertyHasHoa(property) ? "X" : "",
    "checkbox.riderOther": offer.overrides?.trim() ? "X" : "",
    "notice.buyerAddress": [propertyStreetAddress(property), property.city, property.state, property.zip].filter(Boolean).join(", "),
    "notice.sellerAddress": "",
    "broker.buyerName": appSettings.sabrinaName,
    "broker.sellerName": property.agentName,
    "broker.buyerLicense": appSettings.sabrinaBrokerage || "Prestige Global Realty",
    "broker.sellerLicense": property.brokerage ?? "",
    "offer.overrides": offer.overrides ?? "",
    "offer.notes": offer.notes,
  };
  return values[source] ?? "";
}

function signatureFontCss(style?: Buyer["signatureStyle"]) {
  if (style === "formal") return 'italic 62px Georgia, "Times New Roman", serif';
  if (style === "compact") return '42px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace';
  return '68px "Brush Script MT", "Snell Roundhand", "Segoe Script", cursive';
}

async function createSignaturePng(text: string, style?: Buyer["signatureStyle"]) {
  const canvas = document.createElement("canvas");
  canvas.width = 760;
  canvas.height = 180;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not create signature canvas.");

  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#000080";
  context.font = signatureFontCss(style);
  context.textBaseline = "middle";
  context.fillText(text, 28, 92, 700);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((nextBlob) => {
      if (nextBlob) resolve(nextBlob);
      else reject(new Error("Could not render signature image."));
    }, "image/png");
  });

  return new Uint8Array(await blob.arrayBuffer());
}

async function createInitialsPng(text: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 260;
  canvas.height = 120;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not create initials canvas.");

  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#000080";
  context.font = '82px "Brush Script MT", "Snell Roundhand", "Segoe Script", cursive';
  context.textBaseline = "middle";
  context.fillText(text, 18, 64, 220);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((nextBlob) => {
      if (nextBlob) resolve(nextBlob);
      else reject(new Error("Could not render initials image."));
    }, "image/png");
  });

  return new Uint8Array(await blob.arrayBuffer());
}

const pdfTemplateBytesCache = new Map<string, Promise<ArrayBuffer>>();
const signaturePngCache = new Map<string, Promise<Uint8Array>>();
const initialsPngCache = new Map<string, Promise<Uint8Array>>();

function cachedPdfTemplateBytes(pdfUrl: string) {
  if (!pdfTemplateBytesCache.has(pdfUrl)) {
    pdfTemplateBytesCache.set(pdfUrl, fetch(pdfUrl).then((response) => {
      if (!response.ok) throw new Error(`Could not load ${pdfUrl}`);
      return response.arrayBuffer();
    }));
  }
  return pdfTemplateBytesCache.get(pdfUrl)!;
}

function cachedSignaturePng(text: string, style?: Buyer["signatureStyle"]) {
  const key = `${style ?? "script"}::${text}`;
  if (!signaturePngCache.has(key)) signaturePngCache.set(key, createSignaturePng(text, style));
  return signaturePngCache.get(key)!;
}

function cachedInitialsPng(text: string) {
  if (!initialsPngCache.has(text)) initialsPngCache.set(text, createInitialsPng(text));
  return initialsPngCache.get(text)!;
}

function wrapPdfText(text: string, maxChars: number) {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return [""];
  const words = normalized.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }

  if (current) lines.push(current);
  return lines;
}

async function buildContractPdf(template: ContractTemplate, property: Property, buyer: Buyer, offer: Offer, appSettings = seededSettings) {
  if (!template.pdfUrl) throw new Error("Template is missing a browser-accessible PDF URL.");
  const initialsText = valueForSource("buyer.initials", property, buyer, offer, appSettings);
  const [pdfBytes, signatureBytes, initialsBytes] = await Promise.all([
    cachedPdfTemplateBytes(template.pdfUrl),
    cachedSignaturePng(buyer.signature || buyer.signer, buyer.signatureStyle),
    cachedInitialsPng(initialsText),
  ]);
  const pdf = await PDFDocument.load(pdfBytes.slice(0), { ignoreEncryption: true });
  const [fillFont, signaturePng, initialsPng] = await Promise.all([
    pdf.embedFont(StandardFonts.HelveticaBoldOblique),
    pdf.embedPng(signatureBytes),
    pdf.embedPng(initialsBytes),
  ]);
  const blue = rgb(0, 0, 0.5);

  for (const field of template.fields) {
    if (field.page < 1 || field.page > pdf.getPageCount()) continue;
    const page = pdf.getPage(field.page - 1);
    let text = valueForSource(field.source, property, buyer, offer, appSettings);
    if (!text.trim()) continue;

    const isSignature = field.source === "buyer.signature";
    if (isSignature) {
      const imageHeight = Math.min(42, Math.max(24, field.width * 0.22));
      page.drawImage(signaturePng, {
        x: field.x,
        y: page.getHeight() - field.y - imageHeight + 8,
        width: field.width,
        height: imageHeight,
      });
      continue;
    }

    if (field.source.startsWith("checkbox.")) {
      const boxWidth = field.width || 10;
      const boxHeight = field.height ?? 10;
      const boxBottom = page.getHeight() - field.y - boxHeight;
      const markSize = Math.min(boxWidth, boxHeight) * 0.38;
      const centerX = field.x + boxWidth / 2 + 1.65;
      const centerY = boxBottom + boxHeight / 2 - 2.05;
      const left = centerX - markSize / 2;
      const right = centerX + markSize / 2;
      const bottom = centerY - markSize / 2;
      const top = centerY + markSize / 2;
      page.drawLine({
        start: { x: left, y: bottom },
        end: { x: right, y: top },
        thickness: 0.55,
        color: blue,
      });
      page.drawLine({
        start: { x: left, y: top },
        end: { x: right, y: bottom },
        thickness: 0.55,
        color: blue,
      });
      continue;
    }

    if (field.source === "buyer.initials") {
      const imageHeight = Math.max(15, field.height ?? 13);
      page.drawImage(initialsPng, {
        x: field.x - 2,
        y: page.getHeight() - field.y - imageHeight + 3,
        width: Math.max(field.width + 8, 42),
        height: imageHeight + 5,
      });
      continue;
    }

    const fontSize = field.fontSize ?? 8;
    const baselineNudge = 0;
    const maxChars = Math.max(10, Math.floor(field.width / (fontSize * 0.5)));
    const lineMatch = field.id.match(/-line-(\d+)$/);
    if (lineMatch) {
      text = wrapPdfText(text, maxChars)[Number(lineMatch[1]) - 1] ?? "";
      if (!text.trim()) continue;
    }

    const lines = wrapPdfText(text, maxChars).slice(0, field.maxLines ?? Math.max(1, Math.floor((field.height ?? 14) / (fontSize + 2))));
    lines.forEach((line, index) => {
      page.drawText(line, {
        x: field.x,
        y: page.getHeight() - field.y - fontSize + baselineNudge - index * (fontSize + 2),
        size: fontSize,
        font: fillFont,
        color: blue,
        maxWidth: field.width,
        lineHeight: fontSize + 2,
      });
    });
  }

  return pdf.save();
}

function parseCsvRows(csv: string) {
  const rows: string[][] = [];
  let cell = "";
  let row: string[] = [];
  let quoted = false;

  for (let index = 0; index < csv.length; index += 1) {
    const char = csv[index];
    const next = csv[index + 1];

    if (char === '"' && quoted && next === '"') {
      cell += '"';
      index += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      row.push(cell.trim());
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

function csvEscape(value: string | number | undefined) {
  const text = String(value ?? "");
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function friendlyGenerationError(error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : fallback;
  if (/failed to fetch dynamically imported module|importing a module script failed|chunkloaderror/i.test(message)) {
    return "The app was rebuilt while this browser tab was open. Refresh OfferFlow once, then generate the PDF again.";
  }
  return message || fallback;
}

function numberFromText(value: string | number | undefined) {
  if (typeof value === "number") return value;
  const text = String(value ?? "").replaceAll(",", "");
  return Number(text.match(/-?\d+(?:\.\d+)?/)?.[0] ?? "") || 0;
}

function normalizeHeaderKey(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function cleanImportText(value: string | number | undefined) {
  return String(value ?? "")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function propertySearchText(property: Property) {
  return normalizeLookup([
    property.mlsId,
    [propertyStreetAddress(property), propertyUnitText(property), property.city, property.state ?? "FL", property.zip].filter(Boolean).join(", "),
    property.address,
    property.unit,
    property.city,
    property.county,
    property.state,
    property.zip,
    property.apn,
    property.agentName,
    property.agentEmail,
    property.agentPhone,
    property.brokerage,
    property.legalDescription,
    property.arv,
    property.mao,
    property.analysisNotes,
    property.offerSubmissionUrl,
    property.remarks,
    property.listPrice,
    ...Object.values(property.sourceRaw ?? {}),
  ].filter(Boolean).join(" "));
}

const STREET_SUFFIX_CANONICAL: Record<string, string> = {
  alley: "alley",
  aly: "alley",
  avenue: "avenue",
  ave: "avenue",
  boulevard: "boulevard",
  blvd: "boulevard",
  circle: "circle",
  cir: "circle",
  court: "court",
  ct: "court",
  drive: "drive",
  dr: "drive",
  highway: "highway",
  hwy: "highway",
  lane: "lane",
  ln: "lane",
  loop: "loop",
  parkway: "parkway",
  pkwy: "parkway",
  pass: "pass",
  path: "path",
  place: "place",
  pl: "place",
  road: "road",
  rd: "road",
  street: "street",
  st: "street",
  terrace: "terrace",
  ter: "terrace",
  trail: "trail",
  trl: "trail",
  way: "way",
};

function dedupeAdjacentStreetSuffixes(value: string) {
  const tokens = value.split(" ");
  const cleaned: string[] = [];

  for (const token of tokens) {
    const tokenHasDigits = /\d/.test(token);
    const plain = token.toLowerCase().replace(/[^a-z]/g, "");
    const previous = cleaned[cleaned.length - 1] ?? "";
    const previousHasDigits = /\d/.test(previous);
    const previousPlain = previous.toLowerCase().replace(/[^a-z]/g, "");
    const suffix = tokenHasDigits ? undefined : STREET_SUFFIX_CANONICAL[plain];
    const previousSuffix = previousHasDigits ? undefined : STREET_SUFFIX_CANONICAL[previousPlain];
    if (suffix && previousSuffix && suffix === previousSuffix) continue;
    cleaned.push(token);
  }

  return cleaned.join(" ");
}

function cleanAddressText(value: string | number | undefined) {
  return dedupeAdjacentStreetSuffixes(cleanImportText(value))
    .replace(/\s+,/g, ",")
    .replace(/,+/g, ",")
    .replace(/[,\s;:]+$/g, "")
    .trim();
}

function escapeRegExp(value = "") {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const MLS_CITY_CODE_BY_CITY: Record<string, string[]> = {
  "coral springs": ["CORALSPG", "CORALSPR"],
  "dania beach": ["DANIABCH", "DANIA"],
  "deerfield beach": ["DEERFLD", "DEERFIELD"],
  "fort lauderdale": ["FORTLAUD", "FTLAUD", "FTL"],
  davie: ["DAVIE"],
  hallandale: ["HALLAND"],
  "hallandale beach": ["HALLAND", "HALLBCH", "HALLNDLE"],
  "hillsboro beach": ["HILLSBRO"],
  homestead: ["HOMESTD"],
  hollywood: ["HOLLYWD", "HOLLYWOOD"],
  "coconut creek": ["COCOCRK"],
  "cooper city": ["COOPERCI"],
  lauderhill: ["LAUDHILL"],
  "lauderdale by the sea": ["LAUDBSEA"],
  "lauderdale lakes": ["LAUDLAKE"],
  "lighthouse point": ["LHPOINT"],
  margate: ["MARGATE"],
  miramar: ["MIRAMAR"],
  "north lauderdale": ["NLAUDER"],
  "oakland park": ["OAKLPARK", "OAKPARK", "OAKLAND"],
  parkland: ["PARKLAND"],
  "pembroke park": ["PEMBPARK"],
  "pembroke pines": ["PEMBPINE", "PEMBROKE"],
  plantation: ["PLANTATN", "PLANTATION"],
  "pompano beach": ["POMPANO", "POMPANOBCH"],
  sunrise: ["SUNRISE"],
  tamarac: ["TAMARAC"],
  weston: ["WESTON"],
  "west park": ["WSTPRK", "WESTPARK"],
  "wilton manors": ["WILTONMN"],
};

function mlsCityCodesFor(city = "") {
  const normalizedCity = cleanAddressText(city).toLowerCase();
  return MLS_CITY_CODE_BY_CITY[normalizedCity] ?? [];
}

function cleanStreetAddressForLocation(address: string | number | undefined, city = "", state = "FL", zip = "") {
  let cleaned = cleanAddressText(address);
  const cityText = cleanAddressText(city);
  const stateText = cleanAddressText(state).toUpperCase().replace("FLORIDA", "FL") || "FL";
  const zipText = cleanAddressText(zip);
  const cityCodeParts = mlsCityCodesFor(cityText);
  const removableParts = [
    zipText,
    stateText,
    stateText === "FL" ? "Florida" : "",
    ...cityCodeParts,
    cityText,
  ].filter(Boolean);

  for (let pass = 0; pass < 4; pass += 1) {
    const before = cleaned;
    for (const part of removableParts) {
      cleaned = cleaned
        .replace(new RegExp(`(?:\\s*,\\s*|\\s+)${escapeRegExp(part)}\\.?$`, "i"), "")
        .replace(new RegExp(`^${escapeRegExp(part)}\\s*,\\s*`, "i"), "")
        .trim();
    }
    cleaned = cleanAddressText(cleaned);
    if (cleaned === before) break;
  }

  return cleaned;
}

function cleanCurrencyInputValue(value = "") {
  const digits = value.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  return digits || "0";
}

function offerRunForProperty(property?: Pick<Property, "id"> | null): OfferRunScratchpad {
  return {
    ...emptyOfferRunScratchpad,
    propertyId: property?.id ?? "",
    checks: { ...emptyOfferRunChecks },
  };
}

function currencyNumberFromText(value: string | number | undefined) {
  const parsed = Number(String(value ?? "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

function fullArvFromOfferRunInput(value: string | number | undefined) {
  const parsed = currencyNumberFromText(value);
  if (!parsed) return 0;
  return parsed < 10000 ? parsed * 1000 : parsed;
}

function shortThousandsFromFullValue(value: number) {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.round(value / 1000);
}

function conservativeCleanOffer(value: number) {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.floor(value / 5000) * 5000;
}

function propertyStreetAddress(property: Pick<Property, "address">) {
  return cleanAddressText(property.address);
}

function propertyUnitText(property: Pick<Property, "address" | "unit">) {
  const unit = cleanAddressText(property.unit);
  if (!unit) return "";
  const compactAddress = normalizeLookup(propertyStreetAddress(property));
  const compactUnit = normalizeLookup(unit);
  if (compactUnit && compactAddress.includes(compactUnit)) return "";
  return unit;
}

function cleanNullableImportText(value: string | number | undefined) {
  const cleaned = cleanImportText(value);
  if (/^(?:n\/?a|none|null|no|0|-|--|not applicable)$/i.test(cleaned)) return "";
  if (/[{}[\]!:]/.test(cleaned) || /(?:associationFeeFrequency|latitude|longitude)/i.test(cleaned)) return "";
  return cleaned;
}

function cleanApnText(value: string | number | undefined) {
  const cleaned = cleanImportText(value);
  if (!cleaned || !/\d/.test(cleaned)) return "";
  if (/^(?:latitude|longitude|associationfeefrequency|association fee frequency|parcel|folio|apn|tax id)$/i.test(cleaned)) return "";
  if (/[{}[\]!:]/.test(cleaned) || cleaned.length > 45) return "";
  return cleaned;
}

function cleanBrokerageText(value: string | number | undefined) {
  return cleanImportText(value)
    .replace(/&#x27;/g, "'")
    .replace(/\b(?:last updated|updated)\b[\s\S]*$/i, "")
    .replace(/\b(?:\+?1[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}\b/g, "")
    .trim()
    .slice(0, 90);
}

function cleanLookupProperty(property: Property): Property {
  return cleanImportedProperty({
    ...property,
    hoaName: cleanNullableImportText(property.hoaName),
    apn: cleanApnText(property.apn),
    brokerage: cleanBrokerageText(property.brokerage),
  });
}

function normalizedImportRow(row: Record<string, string>) {
  return Object.fromEntries(Object.entries(row).map(([key, value]) => [normalizeHeaderKey(key), cleanImportText(value)]));
}

function valueFromRow(row: Record<string, string>, aliases: string[]) {
  const normalized = normalizedImportRow(row);
  for (const alias of aliases) {
    const value = normalized[normalizeHeaderKey(alias)];
    if (value) return value;
  }
  const aliasKeys = aliases.map(normalizeHeaderKey).filter((alias) => alias.length >= 5);
  const fuzzyMatch = Object.entries(normalized).find(([key, value]) => value && aliasKeys.some((alias) => key.includes(alias) || alias.includes(key)));
  if (fuzzyMatch) return fuzzyMatch[1];
  return "";
}

const IMPORT_COLUMN_ALIASES = {
  mlsId: ["mls id", "mls number", "mls #", "mls#", "listing id", "listing number", "listing key", "matrix unique id", "mlsnum"],
  streetNumber: ["street number", "street no", "street #"],
  compassPoint: ["compass point", "direction", "street direction", "prefix direction"],
  streetName: ["street name"],
  streetSuffix: ["street suffix", "street type", "suffix", "street sufix", "street dir suffix"],
  address: ["mls address", "property address", "street address", "address", "unparsed address", "full address", "street number street name", "complete address"],
  unit: ["unit", "unit number", "unit #", "apt", "apartment", "suite", "unit no", "unitnumber"],
  city: ["city", "municipality", "city name"],
  county: ["county", "county or parish", "county/parish"],
  state: ["state", "state or province", "province"],
  zip: ["zip", "zipcode", "zip code", "postal code", "postalcode"],
  apn: ["apn", "tax id", "taxid", "parcel number", "parcel id", "folio", "folio number", "tax folio", "tax folio no", "tax folio number", "tax id number"],
  listPrice: ["list price", "listing price", "price", "current price", "original list price", "listprice", "asking price"],
  soldPrice: ["sold price", "close price", "closed price", "sale price"],
  soldDate: ["sold date", "close date", "closed date"],
  beds: ["beds", "bedrooms", "total bedrooms", "bedrooms total", "br"],
  baths: ["baths", "bathrooms", "total baths", "bathrooms total", "total bathrooms", "ba"],
  sqft: ["sqft", "sq ft", "square feet", "living area", "living area sq ft", "building area total", "total area", "adjusted area"],
  yearBuilt: ["year built", "built", "year", "yr built"],
  dom: ["dom", "days on market", "cumulative days on market", "cdom", "cumulative dom"],
  agentName: ["listing agent", "list agent", "agent name", "listing agent name", "list agent full name", "listagentfullname", "list agent name", "la1 agent name", "la1 name"],
  agentEmail: ["listing agent email", "list agent email", "agent email", "email", "listagentemail", "la1 email", "la1 agent email"],
  agentPhone: [
    "listing agent phone",
    "list agent phone",
    "agent phone",
    "phone",
    "list agent direct phone",
    "list agent cell phone",
    "list agent mobile phone",
    "list agent preferred phone",
    "listagentphone",
    "la1 phone number",
    "la1 phone",
  ],
  brokerage: ["brokerage", "office name", "list office", "listing office", "firm", "list office name", "listofficename", "lo1 office name", "broker name"],
  legalDescription: ["legal description", "legal", "tax legal description", "legal desc", "legaldescription"],
  lot: ["lot", "lot number"],
  block: ["block", "block number"],
  addition: ["subdivision", "addition", "subdivision name", "development name"],
  hoaName: ["hoa", "association name", "hoa name", "homeowners association", "association"],
  hoaFee: ["hoa fee", "association fee", "association fee amount", "maintenance fee", "monthly hoa amount"],
  hoaFrequency: ["hoa frequency", "association fee frequency", "maintenance fee frequency"],
  arv: ["arv", "after repair value", "after-repair value", "after repaired value", "after_repair_value"],
  mao: ["mao", "max allowable offer", "maximum allowable offer", "maximum offer", "max offer"],
  analysisNotes: ["analysis notes", "deal notes", "internal notes", "private notes", "offer notes", "notes"],
  remarks: ["remarks", "public remarks", "description", "property description", "internet remarks"],
  brokerRemarks: ["broker remarks", "broker remark", "private remarks", "agent remarks"],
  status: ["status", "mls status", "standard status", "listing status"],
} satisfies Record<string, string[]>;

function importColumnRecognition(headers: string[]) {
  const known = new Set(Object.values(IMPORT_COLUMN_ALIASES).flat().map(normalizeHeaderKey));
  const recognizedColumns: string[] = [];
  const unrecognizedColumns: string[] = [];
  headers.forEach((header) => {
    const normalized = normalizeHeaderKey(header);
    if (!normalized) return;
    const recognized = known.has(normalized) || [...known].some((alias) => normalized.includes(alias) || alias.includes(normalized));
    if (recognized) recognizedColumns.push(header);
    else unrecognizedColumns.push(header);
  });
  return { recognizedColumns, unrecognizedColumns };
}

function parseAddressParts(rawAddress: string) {
  const value = cleanImportText(rawAddress);
  if (!value) return { address: "", unit: "", city: "", state: "", zip: "" };
  const commaParts = value.split(",").map((part) => part.trim()).filter(Boolean);
  if (commaParts.length >= 3) {
    const stateZip = commaParts[2].match(/\b([A-Z]{2}|Florida)\b\s*(\d{5}(?:-\d{4})?)?/i);
    return {
      address: commaParts[0],
      unit: "",
      city: commaParts[1] ?? "",
      state: stateZip?.[1]?.toUpperCase().replace("FLORIDA", "FL") ?? "",
      zip: stateZip?.[2] ?? "",
    };
  }
  const inline = value.match(/^(.+?)\s+([A-Za-z][A-Za-z .'-]+?)\s+(FL|Florida)\s+(\d{5}(?:-\d{4})?)$/i);
  if (inline) {
    return {
      address: inline[1].trim(),
      unit: "",
      city: inline[2].trim(),
      state: inline[3].toUpperCase().replace("FLORIDA", "FL"),
      zip: inline[4],
    };
  }
  return { address: value, unit: "", city: "", state: "", zip: "" };
}

function countyFromSouthFlorida(city = "", zip = "") {
  const cityKey = normalizeLookup(city);
  const cityCounty: Record<string, string> = {
    aventura: "Miami-Dade",
    "bal harbour": "Miami-Dade",
    "bay harbor islands": "Miami-Dade",
    "coral gables": "Miami-Dade",
    "cutler bay": "Miami-Dade",
    doral: "Miami-Dade",
    homestead: "Miami-Dade",
    hialeah: "Miami-Dade",
    kendall: "Miami-Dade",
    miami: "Miami-Dade",
    "miami beach": "Miami-Dade",
    "miami gardens": "Miami-Dade",
    "north miami": "Miami-Dade",
    "north miami beach": "Miami-Dade",
    "palmetto bay": "Miami-Dade",
    pinecrest: "Miami-Dade",
    "south miami": "Miami-Dade",
    sunrise: "Broward",
    "coconut creek": "Broward",
    "coral springs": "Broward",
    davie: "Broward",
    "deerfield beach": "Broward",
    "fort lauderdale": "Broward",
    hallandale: "Broward",
    "hallandale beach": "Broward",
    hollywood: "Broward",
    lauderhill: "Broward",
    margate: "Broward",
    miramar: "Broward",
    "oakland park": "Broward",
    "pembroke pines": "Broward",
    plantation: "Broward",
    "pompano beach": "Broward",
    tamarac: "Broward",
    weston: "Broward",
    "boca raton": "Palm Beach",
    "boynton beach": "Palm Beach",
    "delray beach": "Palm Beach",
    jupiter: "Palm Beach",
    lantana: "Palm Beach",
    "lake worth": "Palm Beach",
    "palm beach": "Palm Beach",
    "palm beach gardens": "Palm Beach",
    "riviera beach": "Palm Beach",
    "royal palm beach": "Palm Beach",
    wellington: "Palm Beach",
    "west palm beach": "Palm Beach",
  };
  if (cityCounty[cityKey]) return cityCounty[cityKey];
  const zipPrefix = zip.slice(0, 3);
  if (zipPrefix === "331") return "Miami-Dade";
  if (zipPrefix === "333") return "Broward";
  if (zipPrefix === "334") return "Palm Beach";
  return "";
}

function propertyStatusFromText(value: string): PropertyStatus {
  const normalized = value.toLowerCase();
  if (normalized.includes("back")) return "back-on-market";
  if (normalized.includes("pend")) return "pending";
  if (normalized.includes("sold") || normalized.includes("closed")) return "sold";
  if (normalized.includes("withdraw")) return "withdrawn";
  return "active";
}

function contactLooksLikeTitleOrEscrow(text: string, contact: { name?: string; email?: string; phone?: string }) {
  const lowerText = text.toLowerCase();
  const values = [contact.name, contact.email, contact.phone]
    .filter(Boolean)
    .map((value) => String(value).toLowerCase());
  const titleLabels = ["escrow agent", "escrow", "title agent", "title company", "closing agent", "closing company", "settlement agent"];
  const listingLabel = /(?:listing\s+agent|list\s+agent|listed\s+by)/i;
  const nearTitleLabel = values.some((value) => {
    const index = lowerText.indexOf(value);
    if (index < 0) return false;
    const context = text.slice(Math.max(0, index - 90), index + value.length + 45);
    return titleLabels.some((label) => context.toLowerCase().includes(label)) && !listingLabel.test(context);
  });
  const emailLooksLikeTitleCompany = !!contact.email && /(?:title|escrow|closing)/i.test(contact.email);
  return nearTitleLabel || emailLooksLikeTitleCompany;
}

function extractListingContactFromText(text: string) {
  const joined = text.replace(/\s+/g, " ").trim();
  const listingLabel = /(?:listing\s+agent|list\s+agent|listed\s+by|offers?\s+to|submit\s+(?:all\s+)?offers?\s+(?:via|to)|please\s+submit\s+(?:all\s+)?offers?\s+to|email\s+offers?\s+to|text\s+la|contact\s+listing\s+agent|contact\s+la|listing\s+office)/i;
  const labelIndex = joined.search(listingLabel);
  const labeledWindow = labelIndex >= 0 ? joined.slice(Math.max(0, labelIndex), labelIndex + 700) : joined.slice(0, 700);
  const submissionUrl =
    labeledWindow.match(/https?:\/\/(?:www\.)?mlsoffers\.com\/[^\s"'<>]+/i)?.[0] ??
    labeledWindow.match(/https?:\/\/[^\s"'<>]+/i)?.[0] ??
    "";
  const email =
    labeledWindow.match(/(?:listing\s+agent\s+email|list\s+agent\s+email|agent\s+email|email)\s*:?\s*([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})/i)?.[1] ??
    labeledWindow.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] ??
    "";
  const phone =
    labeledWindow.match(/(?:listing\s+agent\s+phone|list\s+agent\s+phone|agent\s+phone|phone|mobile|cell|office)\s*:?\s*((?:\+?1[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4})/i)?.[1] ??
    labeledWindow.match(/(?:\+?1[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}/)?.[0] ??
    "";
  const name =
    labeledWindow.match(/(?:listing\s+agent|list\s+agent|listed\s+by)\s*:?\s*([A-Z][A-Za-z.'-]+(?:\s+[A-Z][A-Za-z.'-]+){0,3})(?=\s+(?:email|phone|mobile|cell|office|broker|brokerage|firm)|$)/i)?.[1] ??
    labeledWindow.match(/(?:offers?\s+to|please\s+submit\s+(?:all\s+)?offers?\s+to|contact|text|call)\s+([A-Z][A-Za-z.'-]+)(?=\s+(?:at|@|\(?\d{3}|with|w\/|$))/i)?.[1] ??
    readableNameFromEmail(email) ??
    "";
  const brokerage = labeledWindow.match(/(?:brokerage|broker|office|firm)\s*:?\s*([^|,]+?)(?=\s+(?:email|phone|listing\s+agent|list\s+agent|listed\s+by)|$)/i)?.[1]?.trim() ?? "";
  const contact = { name: name.trim(), email, phone: phone.trim(), brokerage, submissionUrl };
  if (contactLooksLikeTitleOrEscrow(joined, contact)) return { name: "", email: "", phone: "", brokerage: "", submissionUrl };
  return contact;
}

function readableNameFromEmail(email = "") {
  const local = email.split("@")[0]?.trim();
  if (!local || /^(info|admin|office|offers?|transactions?|listing|agent|team|sales|contact)$/i.test(local)) return "";
  const cleaned = local
    .replace(/\+.*$/, "")
    .replace(/[._-]+/g, " ")
    .replace(/\d+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned || cleaned.length < 3) return "";
  return cleaned
    .split(" ")
    .slice(0, 3)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

function propertyFromRecord(row: Record<string, string>, fallbackId = crypto.randomUUID()): Property {
  const streetPartsAddress = [
    valueFromRow(row, IMPORT_COLUMN_ALIASES.streetNumber),
    valueFromRow(row, IMPORT_COLUMN_ALIASES.compassPoint),
    valueFromRow(row, IMPORT_COLUMN_ALIASES.streetName),
    valueFromRow(row, IMPORT_COLUMN_ALIASES.streetSuffix),
  ].filter(Boolean).join(" ");
  const fullAddress = valueFromRow(row, IMPORT_COLUMN_ALIASES.address) || streetPartsAddress;
  const parsedAddress = parseAddressParts(fullAddress);
  const city = valueFromRow(row, IMPORT_COLUMN_ALIASES.city) || parsedAddress.city;
  const zip = valueFromRow(row, IMPORT_COLUMN_ALIASES.zip) || parsedAddress.zip;
  const county = valueFromRow(row, IMPORT_COLUMN_ALIASES.county) || countyFromSouthFlorida(city, zip);
  const hoaName = cleanNullableImportText(valueFromRow(row, IMPORT_COLUMN_ALIASES.hoaName));
  const hoaFee = numberFromText(valueFromRow(row, IMPORT_COLUMN_ALIASES.hoaFee)) || undefined;
  const remarks = valueFromRow(row, IMPORT_COLUMN_ALIASES.remarks);
  const brokerRemarks = valueFromRow(row, IMPORT_COLUMN_ALIASES.brokerRemarks);
  const brokerContact = extractListingContactFromText(brokerRemarks);
  return {
    id: fallbackId,
    mlsId: valueFromRow(row, IMPORT_COLUMN_ALIASES.mlsId),
    address: cleanAddressText(parsedAddress.address || fullAddress),
    unit: valueFromRow(row, IMPORT_COLUMN_ALIASES.unit) || parsedAddress.unit,
    city,
    county,
    state: (valueFromRow(row, IMPORT_COLUMN_ALIASES.state) || parsedAddress.state || "FL").toUpperCase().replace("FLORIDA", "FL"),
    zip,
    apn: valueFromRow(row, IMPORT_COLUMN_ALIASES.apn),
    listPrice: numberFromText(valueFromRow(row, IMPORT_COLUMN_ALIASES.listPrice)),
    soldPrice: numberFromText(valueFromRow(row, IMPORT_COLUMN_ALIASES.soldPrice)) || undefined,
    soldDate: valueFromRow(row, IMPORT_COLUMN_ALIASES.soldDate),
    beds: numberFromText(valueFromRow(row, IMPORT_COLUMN_ALIASES.beds)),
    baths: numberFromText(valueFromRow(row, IMPORT_COLUMN_ALIASES.baths)) + numberFromText(valueFromRow(row, ["# half baths", "halfbaths", "#hbaths", "half baths"])) * 0.5,
    sqft: numberFromText(valueFromRow(row, IMPORT_COLUMN_ALIASES.sqft)),
    yearBuilt: numberFromText(valueFromRow(row, IMPORT_COLUMN_ALIASES.yearBuilt)),
    dom: numberFromText(valueFromRow(row, IMPORT_COLUMN_ALIASES.dom)),
    agentName: valueFromRow(row, IMPORT_COLUMN_ALIASES.agentName) || brokerContact.name,
    agentEmail: valueFromRow(row, IMPORT_COLUMN_ALIASES.agentEmail) || brokerContact.email,
    agentPhone: valueFromRow(row, IMPORT_COLUMN_ALIASES.agentPhone) || brokerContact.phone,
    brokerage: valueFromRow(row, IMPORT_COLUMN_ALIASES.brokerage) || brokerContact.brokerage,
    legalDescription: valueFromRow(row, IMPORT_COLUMN_ALIASES.legalDescription),
    lot: valueFromRow(row, IMPORT_COLUMN_ALIASES.lot),
    block: valueFromRow(row, IMPORT_COLUMN_ALIASES.block),
    addition: valueFromRow(row, IMPORT_COLUMN_ALIASES.addition),
    hoaName: hoaName || (hoaFee ? "Homeowners Association" : ""),
    hoaFee,
    hoaFrequency: valueFromRow(row, IMPORT_COLUMN_ALIASES.hoaFrequency),
    arv: numberFromText(valueFromRow(row, IMPORT_COLUMN_ALIASES.arv)) || undefined,
    mao: numberFromText(valueFromRow(row, IMPORT_COLUMN_ALIASES.mao)) || undefined,
    analysisNotes: valueFromRow(row, IMPORT_COLUMN_ALIASES.analysisNotes),
    remarks: [remarks, brokerRemarks ? `Broker remarks: ${brokerRemarks}` : ""].filter(Boolean).join("\n\n") || "Imported MLS listing.",
    status: propertyStatusFromText(valueFromRow(row, IMPORT_COLUMN_ALIASES.status)),
    offerSubmissionUrl: brokerContact.submissionUrl,
    source: brokerRemarks || valueFromRow(row, ["mls"]) === "Southeast Florida Regional" ? "DealDesk" : "MLS CSV",
    sourceRaw: row,
  };
}

function syntheticMlsCsv(rowCount: number) {
  const headers = [
    "MLS ID",
    "Property Address",
    "City",
    "County",
    "State",
    "Zip Code",
    "APN",
    "Status",
    "List Price",
    "Beds",
    "Baths",
    "SqFt",
    "Year Built",
    "DOM",
    "Listing Agent",
    "Agent Email",
    "Agent Phone",
    "Brokerage",
    "Legal Description",
    "HOA Name",
    "HOA Fee",
    "HOA Frequency",
    "Public Remarks",
  ];
  const markets = [
    { city: "Homestead", county: "Miami-Dade", zip: "33032", prefix: "A" },
    { city: "Miami", county: "Miami-Dade", zip: "33142", prefix: "A" },
    { city: "Fort Lauderdale", county: "Broward", zip: "33311", prefix: "F" },
    { city: "West Palm Beach", county: "Palm Beach", zip: "33405", prefix: "RX" },
  ];
  const rows = Array.from({ length: rowCount }, (_, index) => {
    const market = markets[index % markets.length];
    const rowNumber = 100000 + index;
    const hasHoa = index % 5 === 0;
    const price = 210000 + (index % 180) * 1500;
    return [
      `${market.prefix}${rowNumber}`,
      `${1000 + index} NW ${10 + (index % 80)}th Ave`,
      market.city,
      market.county,
      "FL",
      market.zip,
      `${index % 99}-${String(rowNumber).slice(0, 2)}-${String(rowNumber).slice(2, 4)}-${String(rowNumber).slice(4)}`,
      index % 9 === 0 ? "Back on Market" : "Active",
      price,
      2 + (index % 4),
      index % 3 === 0 ? 2.5 : 2,
      900 + (index % 1400),
      1955 + (index % 65),
      5 + (index % 160),
      `Agent ${index + 1}`,
      `agent${index + 1}@example-realty.com`,
      `(305) 555-${String(1000 + (index % 8999)).padStart(4, "0")}`,
      `${market.county} Test Realty`,
      `LOT ${index + 1}, BLOCK ${index % 30}, OFFERFLOW STRESS TEST SUBDIVISION, PUBLIC RECORDS OF ${market.county.toUpperCase()} COUNTY, FLORIDA.`,
      hasHoa ? `${market.city} HOA` : "",
      hasHoa ? 275 : "",
      hasHoa ? "Monthly" : "",
      index % 7 === 0 ? "Cash only investor special. Sold as-is." : "Imported MLS listing for OfferFlow stress testing.",
    ].map(csvEscape).join(",");
  });
  return [headers.map(csvEscape).join(","), ...rows].join("\n");
}

function fillMissingPropertyFields(current: Property, incoming: Property) {
  return {
    ...current,
    ...Object.fromEntries(
      Object.entries(incoming).filter(([, value]) => {
        if (value == null) return false;
        if (typeof value === "string") return value.trim().length > 0;
        if (typeof value === "number") return value > 0;
        return true;
      }),
    ),
    id: current.id,
    remarks: incoming.remarks?.trim() || current.remarks,
    status: incoming.status || current.status,
  } as Property;
}

function propertyIdentityKeys(property: Property) {
  const keys = new Set<string>();
  const mlsKey = normalizeLookup(property.mlsId);
  if (mlsKey) keys.add(`mls:${mlsKey}`);
  const apnKey = normalizeLookup(property.apn);
  if (apnKey) keys.add(`apn:${apnKey}`);
  const addressKey = normalizeLookup([propertyStreetAddress(property), propertyUnitText(property), property.city, property.state ?? "FL", property.zip].filter(Boolean).join(", "));
  if (addressKey) keys.add(`address:${addressKey}`);
  return [...keys];
}

function mergeProperties(current: Property[], imported: Property[]) {
  return mergePropertiesWithStats(current, imported).properties;
}

function mergePropertiesWithStats(current: Property[], imported: Property[]) {
  const rows = [...current];
  const existingKeys = new Map<string, number>();
  current.forEach((property, index) => propertyIdentityKeys(property).forEach((key) => existingKeys.set(key, index)));
  const freshIndexes = new Set<number>();
  let newCount = 0;
  let updatedCount = 0;
  imported.forEach((rawProperty) => {
    const property = cleanImportedProperty(rawProperty);
    const keys = propertyIdentityKeys(property);
    const existingIndex = keys.map((key) => existingKeys.get(key)).find((index) => index != null);
    if (existingIndex != null) {
      rows[existingIndex] = fillMissingPropertyFields(rows[existingIndex], property);
      propertyIdentityKeys(rows[existingIndex]).forEach((key) => existingKeys.set(key, existingIndex));
      updatedCount += 1;
      return;
    }
    const nextIndex = rows.length;
    rows.push(property);
    freshIndexes.add(nextIndex);
    keys.forEach((key) => existingKeys.set(key, nextIndex));
    newCount += 1;
  });
  return {
    properties: [...rows.filter((_, index) => freshIndexes.has(index)), ...rows.filter((_, index) => !freshIndexes.has(index))],
    newCount,
    updatedCount,
  };
}

function duplicatePropertyGroups(properties: Property[]) {
  const keyMap = new Map<string, Property[]>();
  properties.forEach((property) => {
    propertyIdentityKeys(property).forEach((key) => {
      const rows = keyMap.get(key) ?? [];
      rows.push(property);
      keyMap.set(key, rows);
    });
  });
  return [...keyMap.entries()]
    .filter(([, rows]) => rows.length > 1)
    .map(([key, rows]) => ({
      key,
      matchType: key.split(":")[0] || "identity",
      properties: rows,
    }));
}

function propertyImportIssues(property: Property) {
  const checks: Array<[boolean, string]> = [
    [!!property.address.trim(), "Address"],
    [!!property.city.trim(), "City"],
    [!!property.county.trim(), "County"],
    [!!property.apn?.trim(), "APN / Folio"],
    [property.listPrice > 0, "List price"],
    [!!property.agentName.trim(), "Listing agent"],
    [!!property.agentEmail.trim(), "Agent email"],
    [!!property.agentPhone.trim(), "Agent phone"],
    [!!property.brokerage?.trim(), "Brokerage"],
    [!!property.legalDescription?.trim(), "Legal description"],
  ];
  return checks.filter(([passes]) => !passes).map(([, label]) => label);
}

const SEND_GATE_ALREADY_CHECKED_CONTRACT_FIELDS = new Set(["Address", "County", "List price", "Listing agent", "Agent email"]);

function contractSendIssues(property: Property) {
  return propertyImportIssues(property).filter((issue) => !SEND_GATE_ALREADY_CHECKED_CONTRACT_FIELDS.has(issue));
}

function offerSendIssues(property: Property) {
  const contactLooksInvalid = contactLooksLikeTitleOrEscrow(`${property.agentName} ${property.agentEmail} ${property.agentPhone} ${property.remarks}`, {
    name: property.agentName,
    email: property.agentEmail,
    phone: property.agentPhone,
  });
  const checks: Array<[boolean, string]> = [
    [!!property.address.trim(), "Address"],
    [!!property.county.trim(), "County"],
    [property.listPrice > 0, "List price"],
    [!!property.agentName.trim(), "Listing agent"],
    [!!property.agentEmail.trim(), "Agent email"],
    [!emailLooksPlaceholder(property.agentEmail), "Real agent email"],
    [!contactLooksInvalid, "Listing-agent contact"],
  ];
  return [...new Set([...checks.filter(([passes]) => !passes).map(([, label]) => label), ...contractSendIssues(property)])];
}

function leadImportIssues(property: Property) {
  const checks: Array<[boolean, string]> = [
    [!!property.address.trim(), "Address"],
    [!!property.city.trim(), "City"],
    [!!property.county.trim(), "County"],
    [property.listPrice > 0, "List price"],
    [!!property.mlsId.trim(), "MLS ID"],
  ];
  return checks.filter(([passes]) => !passes).map(([, label]) => label);
}

function normalizePhoneText(value = "") {
  const digits = value.replace(/\D/g, "");
  const local = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  if (local.length === 10) return `${local.slice(0, 3)}-${local.slice(3, 6)}-${local.slice(6)}`;
  return value.trim();
}

function cleanImportedProperty(property: Property): Property {
  const city = cleanImportText(property.city);
  const zip = cleanImportText(property.zip);
  const state = cleanImportText(property.state).toUpperCase().replace("FLORIDA", "FL") || "FL";
  const hoaName = cleanNullableImportText(property.hoaName);
  return {
    ...property,
    mlsId: cleanImportText(property.mlsId),
    address: cleanStreetAddressForLocation(property.address, city, state, zip),
    unit: cleanAddressText(property.unit),
    city,
    county: cleanImportText(property.county) || countyFromSouthFlorida(city, zip),
    state,
    zip,
    apn: cleanApnText(property.apn),
    agentName: cleanImportText(property.agentName),
    agentEmail: cleanImportText(property.agentEmail).toLowerCase(),
    agentPhone: normalizePhoneText(property.agentPhone),
    brokerage: cleanBrokerageText(property.brokerage),
    legalDescription: cleanImportText(property.legalDescription),
    hoaName,
    hoaFrequency: cleanImportText(property.hoaFrequency),
    arv: Number(property.arv || 0) || undefined,
    mao: Number(property.mao || 0) || undefined,
    analysisNotes: cleanImportText(property.analysisNotes),
    remarks: cleanImportText(property.remarks) || "Imported MLS listing.",
  };
}

function isDuplicateProperty(property: Property, properties: Property[]) {
  const keys = propertyIdentityKeys(property);
  if (!keys.length) return false;
  const existingKeys = new Set(properties.flatMap(propertyIdentityKeys));
  return keys.some((key) => existingKeys.has(key));
}

function firstTextMatch(text: string, patterns: RegExp[]) {
  for (const pattern of patterns) {
    const match = text.match(pattern);
    const value = (match?.[1] ?? match?.[0])?.trim();
    if (value) return value;
  }
  return "";
}

function propertyFromLookupText(text: string, query = "") {
  const lines = text.split(/\n+/).map((line) => line.trim()).filter(Boolean);
  const joined = lines.join(" ");
  const price = firstTextMatch(joined, [/\$[\d,]{3,}/, /(?:List Price|Price)\s*:?\s*\$?([\d,]{3,})/i]);
  const beds = firstTextMatch(joined, [/(\d+(?:\.\d+)?)\s*(?:beds?|bd)\b/i, /Bedrooms?\s*:?\s*(\d+(?:\.\d+)?)/i]);
  const baths = firstTextMatch(joined, [/(\d+(?:\.\d+)?)\s*(?:baths?|ba)\b/i, /Bathrooms?\s*:?\s*(\d+(?:\.\d+)?)/i]);
  const sqft = firstTextMatch(joined, [/([\d,]+)\s*(?:sqft|sq ft|square feet)\b/i, /(?:Living Area|Building Area Total)\s*:?\s*([\d,]+)/i]);
  const yearBuilt = firstTextMatch(joined, [/(?:built|year built)\s*(?:in)?\s*(19\d{2}|20\d{2})/i]);
  const dom = firstTextMatch(joined, [/(\d+)\s*(?:dom|days on market)\b/i, /Days on Market\s*:?\s*(\d+)/i]);
  const mlsId = firstTextMatch(joined, [/\b([A-Z]{1,3}\d{6,9})\b/, /MLS\s*#?\s*:?\s*([A-Z]{1,3}\d{6,9})/i]);
  const contact = extractListingContactFromText(joined);
  const addressLine = lines.find((line) => /\d+.+\b(fl|florida)\b\s*\d{5}/i.test(line)) ?? query;
  const parsedAddress = parseAddressParts(addressLine);
  const city = parsedAddress.city || parseAddressParts(query).city;
  const zip = parsedAddress.zip || parseAddressParts(query).zip;
  const county = firstTextMatch(joined, [/(?:County|County Or Parish)\s*:?\s*([A-Za-z -]+?)(?=\s+(?:Property|MLS|APN|Folio|Tax|Beds?|Baths?)|$)/i]) || countyFromSouthFlorida(city, zip);
  const apn = firstTextMatch(joined, [/(?:APN|Parcel(?: Number| ID)?|Folio(?: Number)?|Tax ID(?: Number)?)\s*:?\s*([A-Z0-9-]{5,})/i]);
  const legalDescription = firstTextMatch(joined, [/(?:Legal Description|Tax Legal Description)\s*:?\s*(.{15,260}?)(?=\s+(?:APN|Parcel|Folio|List Price|Price|Bedrooms?|Bathrooms?|HOA|Association|Remarks)|$)/i]);
  const hoaFee = firstTextMatch(joined, [/(?:HOA Fee|Association Fee|Maintenance Fee)\s*:?\s*\$?([\d,]+)/i]);
  const hoaName = cleanNullableImportText(firstTextMatch(joined, [/(?:HOA|Association Name)\s*:?\s*([^|,\n]{3,80})/i]));
  const row = {
    "MLS ID": mlsId,
    Address: parsedAddress.address || query.split(",")[0]?.trim() || query,
    City: city,
    County: county,
    State: "FL",
    ZIP: zip,
    APN: apn,
    "List Price": price,
    Beds: beds,
    Baths: baths,
    Sqft: sqft,
    "Year Built": yearBuilt,
    DOM: dom,
    "Listing Agent": contact.name,
    "Listing Agent Email": contact.email,
    "Listing Agent Phone": contact.phone,
    Brokerage: contact.brokerage,
    "Legal Description": legalDescription,
    "HOA Name": hoaName,
    "HOA Fee": hoaFee,
    Remarks: joined.slice(0, 900),
    Status: "active",
  };
  return propertyFromRecord(row);
}

function listFromText(text: string) {
  return text
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

function templateFieldHeight(field: TemplateField) {
  if (field.height) return field.height;
  return field.source === "buyer.signature" ? 42 : 26;
}

function templateAuditWarnings(template: ContractTemplate) {
  const warnings: string[] = [];
  const seenIds = new Set<string>();
  const duplicateIds = new Set<string>();
  const pages = new Set<number>();
  const requiredSources = [
    "buyer.entityName",
    "property.address",
    "property.county",
    "property.apn",
    "property.legalDescription",
    "offer.price",
    "offer.emd",
    "contract.acceptanceDeadline",
    "contract.closingDate",
    "checkbox.cash",
    "checkbox.assignable",
    "checkbox.hoaRider",
    "contract.additionalTermsBody",
    "buyer.signature",
    "buyer.initials",
    "broker.buyerName",
    "broker.sellerName",
    "broker.sellerLicense",
  ];

  for (const field of template.fields) {
    pages.add(field.page);
    if (seenIds.has(field.id)) duplicateIds.add(field.id);
    seenIds.add(field.id);
    const height = templateFieldHeight(field);
    if (field.page < 1 || field.page > 13) warnings.push(`${field.label} is on page ${field.page}; FAR/BAR AS IS should stay within pages 1-13.`);
    if (field.width <= 0 || height <= 0) warnings.push(`${field.label} has a zero or negative box size.`);
    if (field.x < 0 || field.y < 0) warnings.push(`${field.label} has a negative coordinate.`);
    if (field.x + field.width > PDF_POINT_WIDTH || field.y + height > PDF_POINT_HEIGHT) warnings.push(`${field.label} extends outside the PDF page.`);
  }

  for (const id of duplicateIds) warnings.push(`Duplicate field id: ${id}.`);
  for (let page = 1; page <= 13; page += 1) {
    if (!pages.has(page)) warnings.push(`Page ${page} has no mapped fields.`);
  }
  for (const source of requiredSources) {
    if (!template.fields.some((field) => field.source === source)) {
      warnings.push(`Missing required source: ${fieldSourceOptions.find((option) => option.value === source)?.label ?? source}.`);
    }
  }

  return warnings;
}

function templateMapFingerprint(template: ContractTemplate) {
  const source = [
    template.id,
    template.version,
    template.fields
      .map((field) => `${field.id}:${field.source}:${field.page}:${field.x}:${field.y}:${field.width}:${templateFieldHeight(field)}:${field.fontSize ?? ""}:${field.maxLines ?? ""}`)
      .sort()
      .join("|"),
  ].join("::");
  let hash = 0;
  for (let index = 0; index < source.length; index += 1) {
    hash = Math.imul(31, hash) + source.charCodeAt(index) | 0;
  }
  return `${template.fields.length}-${Math.abs(hash).toString(36)}`;
}

function clampNumber(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function lightweightHash(source: string) {
  let hash = 0;
  for (let index = 0; index < source.length; index += 1) {
    hash = Math.imul(31, hash) + source.charCodeAt(index) | 0;
  }
  return Math.abs(hash).toString(36);
}

function listFingerprint<T>(items: T[], serialize: (item: T) => string) {
  let hash = 0;
  for (const item of items) {
    const source = serialize(item);
    for (let index = 0; index < source.length; index += 1) {
      hash = Math.imul(31, hash) + source.charCodeAt(index) | 0;
    }
  }
  return `${items.length}-${Math.abs(hash).toString(36)}`;
}

function formatUnknownError(error: unknown, fallback: string) {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object") {
    const supabaseError = error as { message?: string; code?: string; details?: string; hint?: string };
    const parts = [
      supabaseError.message,
      supabaseError.code ? `code ${supabaseError.code}` : "",
      supabaseError.details,
      supabaseError.hint ? `hint: ${supabaseError.hint}` : "",
    ].filter(Boolean);
    if (parts.length) return parts.join(" / ");
  }
  return fallback;
}

function cloudSyncBatchSize(tableName: string) {
  if (tableName === "offerflow_listings") return 100;
  if (tableName === "offerflow_generated_documents") return 100;
  if (tableName === "offerflow_send_events") return 250;
  return 500;
}

function nextFrame() {
  return new Promise<void>((resolve) => window.setTimeout(resolve, 0));
}

function runWhenIdle(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const idleWindow = window as Window & {
    requestIdleCallback?: (callback: IdleRequestCallback, options?: IdleRequestOptions) => number;
    cancelIdleCallback?: (handle: number) => void;
  };
  if (idleWindow.requestIdleCallback && idleWindow.cancelIdleCallback) {
    const handle = idleWindow.requestIdleCallback(callback, { timeout: 2500 });
    return () => idleWindow.cancelIdleCallback?.(handle);
  }
  const handle = window.setTimeout(callback, 900);
  return () => window.clearTimeout(handle);
}

const ACCESS_UNLOCK_STORAGE_KEY = "offerflow-access-unlocked";
const PARTNER_ALLOWED_VIEWS = new Set(["fire", "queue", "offers"]);

function isLocalOfferFlowHostname(hostname: string) {
  return ["localhost", "127.0.0.1", "0.0.0.0", ""].includes(hostname);
}

function initialAccessRole(): AccessRole {
  if (typeof window === "undefined") return "admin";
  return isLocalOfferFlowHostname(window.location.hostname) ? "admin" : "partner";
}

async function sha256Hex(value: string) {
  const cryptoApi = typeof window !== "undefined" ? window.crypto : undefined;
  if (!cryptoApi?.subtle) return lightweightHash(value);
  const encoded = new TextEncoder().encode(value);
  const digest = await cryptoApi.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function accessPinSaltedValue(pin: string) {
  return `offerflow-private-access-v1:${pin}`;
}

async function hashAccessPin(pin: string) {
  return sha256Hex(accessPinSaltedValue(pin));
}

function shouldPruneCloudListings(localListingCount: number, cloudListingCount?: number) {
  if (localListingCount < LOCAL_BACKUP_MIN_REAL_LISTINGS) return false;
  if (!cloudListingCount) return false;
  return localListingCount >= cloudListingCount * 0.8;
}

function App() {
  const templatePageRef = React.useRef<HTMLDivElement | null>(null);
  const mapperDragRef = React.useRef<{
    fieldId: string;
    mode: "move" | "resize";
    element: HTMLElement | null;
    offsetX: number;
    offsetY: number;
    startX: number;
    startWidth: number;
    nextX: number;
    nextY: number;
    nextWidth: number;
    raf: number;
  } | null>(null);
  const [view, setView] = React.useState("fire");
  const [properties, setProperties] = useStoredState<Property[]>("of-properties", seededProperties);
  const [buyers, setBuyers] = useStoredState<Buyer[]>("of-buyers", seededBuyers);
  const [offers, setOffers] = useStoredState<Offer[]>("of-offers", seededOffers);
  const [offerMemory, setOfferMemory] = useStoredState<OfferMemory[]>("of-offer-memory", []);
  const [generatedDocuments, setGeneratedDocuments] = useStoredState<GeneratedDocument[]>("of-generated-documents", []);
  const [sendEvents, setSendEvents] = useStoredState<SendEvent[]>("of-send-events", []);
  const [cloudSyncAudits, setCloudSyncAudits] = useStoredState<CloudSyncAudit[]>("of-cloud-sync-audits", []);
  const [queueDecisions, setQueueDecisions] = useStoredState<QueueDecision[]>("of-queue-decisions", []);
  const [agentSuppressions, setAgentSuppressions] = useStoredState<AgentSuppression[]>("of-agent-suppressions", []);
  const [importBatches, setImportBatches] = useStoredState<ImportBatch[]>("of-import-batches", []);
  const [settings, setSettings] = useStoredState<AppSettings>("of-settings", seededSettings);
  const [templates, setTemplates] = useStoredState<ContractTemplate[]>("of-templates", seededTemplates);
  const [emailTemplates, setEmailTemplates] = useStoredState<EmailTemplate[]>("of-email-templates", seededEmailTemplates);
  const [buyBox, setBuyBox] = useStoredState<BuyBox>("of-buybox", seededBuyBox);
  const [queueSession, setQueueSession] = useStoredState<QueueSession>("of-queue-session", { id: "", startedAt: "", targetPropertyIds: [] });
  const [pdfVisualReview, setPdfVisualReview] = useStoredState<PdfVisualReview | null>("of-pdf-visual-review", null);
  const [offerRun, setOfferRun] = useStoredState<OfferRunScratchpad>("of-offer-run-scratchpad", emptyOfferRunScratchpad);
  const [workflowLauncherLinks, setWorkflowLauncherLinks] = useStoredState<WorkflowLauncherLink[]>("of-workflow-launcher-links", defaultWorkflowLauncherLinks);
  const [lastVaultExportAt, setLastVaultExportAt] = useStoredState("of-last-vault-export-at", "");
  const [lastRestoreCheckpointAt, setLastRestoreCheckpointAt] = useStoredState("of-last-restore-checkpoint-at", "");
  const [lastDryRunPackageAt, setLastDryRunPackageAt] = useStoredState("of-last-dry-run-package-at", "");
  const [productionStatus, setProductionStatus] = useStoredState<ProductionStatus>("of-production-status", {});
  const [dismissedSyncReminderFingerprint, setDismissedSyncReminderFingerprint] = useStoredState("of-dismissed-sync-reminder-fingerprint", "");
  const [accessRole, setAccessRole] = React.useState<AccessRole>(() => initialAccessRole());
  const [accessPinInput, setAccessPinInput] = React.useState("");
  const [accessStatus, setAccessStatus] = React.useState<"idle" | "checking" | "error">("idle");
  const [accessMessage, setAccessMessage] = React.useState("");
  const [accessUnlockedHash, setAccessUnlockedHash] = React.useState(() =>
    typeof window === "undefined" ? "" : window.sessionStorage.getItem(ACCESS_UNLOCK_STORAGE_KEY) ?? "",
  );
  const [selectedPropertyId, setSelectedPropertyId] = React.useState(seededProperties[0].id);
  const [selectedBuyerId, setSelectedBuyerId] = React.useState(seededBuyers[0].id);
  const [selectedOfferId, setSelectedOfferId] = React.useState(seededOffers[0]?.id ?? "");
  const [selectedTemplateId, setSelectedTemplateId] = React.useState(seededTemplates[0].id);
  const [selectedTemplatePage, setSelectedTemplatePage] = React.useState(1);
  const [selectedFieldId, setSelectedFieldId] = React.useState(farBarFullFields[0].id);
  const [mapperNewSource, setMapperNewSource] = React.useState("offer.price");
  const [selectedEmailTemplateId, setSelectedEmailTemplateId] = React.useState(seededEmailTemplates[0].id);
  const [copiedOfferId, setCopiedOfferId] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [offerQuery, setOfferQuery] = React.useState("");
  const [generateFilter, setGenerateFilter] = React.useState<GenerateFilter>("all");
  const [queueFilter, setQueueFilter] = React.useState<"hot" | "ready" | "warnings" | "blocked" | "paused" | "all">("hot");
  const [queueLimit, setQueueLimit] = React.useState(25);
  const [csvText, setCsvText] = React.useState("");
  const [importDrafts, setImportDrafts] = React.useState<ImportDraft[]>([]);
  const [importReviewLimit, setImportReviewLimit] = React.useState(IMPORT_REVIEW_PAGE_SIZE);
  const [importStressSize, setImportStressSize] = React.useState(1000);
  const [importStressResult, setImportStressResult] = React.useState<ImportStressResult | null>(null);
  const [lastImportUndo, setLastImportUndo] = React.useState<ImportUndo | null>(null);
  const [importMessage, setImportMessage] = React.useState("");
  const [importPreviewMeta, setImportPreviewMeta] = React.useState<ImportPreviewMeta | null>(null);
  const [importSourceName, setImportSourceName] = React.useState("Pasted MLS CSV");
  const [propertyResultLimit, setPropertyResultLimit] = React.useState(PROPERTY_RESULT_PAGE_SIZE);
  const [vaultMessage, setVaultMessage] = React.useState("");
  const [onlineLookupOpen, setOnlineLookupOpen] = React.useState(false);
  const [lookupUrl, setLookupUrl] = React.useState("");
  const [lookupPaste, setLookupPaste] = React.useState("");
  const [lookupStatus, setLookupStatus] = React.useState<"idle" | "looking" | "ready" | "error">("idle");
  const [lookupMessage, setLookupMessage] = React.useState("");
  const [lookupResult, setLookupResult] = React.useState<OnlineLookupResult | null>(null);
  const [manualEntryOpen, setManualEntryOpen] = React.useState(false);
  const [newBuyerSignature, setNewBuyerSignature] = React.useState("Sample Buyer");
  const [newBuyerSignatureStyle, setNewBuyerSignatureStyle] = React.useState<Buyer["signatureStyle"]>("script");
  const [offerStatusFilter, setOfferStatusFilter] = React.useState<"all" | OfferStatus>("all");
  const [mlsStatusFilter, setMlsStatusFilter] = React.useState<"all" | PropertyStatus>("all");
  const [offerSort, setOfferSort] = React.useState("created-desc");
  const [contractReview, setContractReview] = React.useState<ContractReview | null>(null);
  const [contractReviewStatus, setContractReviewStatus] = React.useState<"idle" | "building" | "error">("idle");
  const [contractReviewError, setContractReviewError] = React.useState("");
  const [integrationStatus, setIntegrationStatus] = React.useState<"idle" | "sending" | "sent" | "error">("idle");
  const [integrationMessage, setIntegrationMessage] = React.useState("");
  const [ghlTestStatus, setGhlTestStatus] = React.useState<"idle" | "testing" | "ok" | "error">("idle");
  const [ghlTestMessage, setGhlTestMessage] = React.useState("");
  const [apiBridgeStatus, setApiBridgeStatus] = React.useState<"idle" | "checking" | "ok" | "error">("idle");
  const [apiBridgeMessage, setApiBridgeMessage] = React.useState("");
  const [ghlDryRunResult, setGhlDryRunResult] = React.useState<GhlDryRunResult | null>(null);
  const [safeCheckStatus, setSafeCheckStatus] = React.useState<"idle" | "running" | "done" | "error">("idle");
  const [safeCheckMessage, setSafeCheckMessage] = React.useState("");
  const [safeCheckResults, setSafeCheckResults] = React.useState<SafeCheckResult[]>([]);
  const [supabaseStatus, setSupabaseStatus] = React.useState<"idle" | "working" | "ok" | "error">("idle");
  const [supabaseMessage, setSupabaseMessage] = React.useState("");
  const [badSupabaseCallbackUrl, setBadSupabaseCallbackUrl] = React.useState("");
  const [supabaseProductionReady, setSupabaseProductionReady] = React.useState(false);
  const [backendCloudListingCount, setBackendCloudListingCount] = React.useState(0);
  const [supabaseUser, setSupabaseUser] = React.useState<User | null>(null);
  const [cloudListingSearch, setCloudListingSearch] = React.useState<CloudListingSearchState>({
    status: "idle",
    rows: [],
    total: 0,
    candidateCount: 0,
    message: "",
  });
  const [cloudSyncMessage, setCloudSyncMessage] = React.useState("");
  const [offerActionPreview, setOfferActionPreview] = React.useState<OfferActionPreview | null>(null);
  const [offerGeneratedModal, setOfferGeneratedModal] = React.useState<OfferGeneratedModal | null>(null);
  const [selectedQaScenarioId, setSelectedQaScenarioId] = React.useState(contractQaScenarios[0].id);
  const [contractQaStatus, setContractQaStatus] = React.useState<"idle" | "building" | "error">("idle");
  const [contractQaMessage, setContractQaMessage] = React.useState("");
  const [contractQaResult, setContractQaResult] = React.useState<ContractQaResult | null>(null);
  const [contractQaSummary, setContractQaSummary] = React.useState<ContractQaSummary | null>(null);
  const [editingPropertyId, setEditingPropertyId] = React.useState("");
  const [ghlSendReceipt, setGhlSendReceipt] = React.useState<GhlSendReceipt | null>(null);
  const [offerPriceManuallyEdited, setOfferPriceManuallyEdited] = React.useState(false);
  const [expandedRemarkIds, setExpandedRemarkIds] = React.useState<Set<string>>(() => new Set());
  const normalizedSupabaseSettings = React.useMemo<AppSettings>(() => ({
    ...settings,
    supabaseProjectUrl: settings.supabaseProjectUrl?.trim() || seededSettings.supabaseProjectUrl,
    supabasePublishableKey: settings.supabasePublishableKey?.trim() || seededSettings.supabasePublishableKey,
    supabaseSyncEmail: settings.supabaseSyncEmail?.trim() || seededSettings.supabaseSyncEmail,
  }), [settings]);
  const supabaseClient = React.useMemo(() => supabaseClientFromSettings(normalizedSupabaseSettings), [normalizedSupabaseSettings]);
  const contractReviewUrlRef = React.useRef("");
  const autoSyncTimerRef = React.useRef<number | undefined>(undefined);
  const autoSyncBusyRef = React.useRef(false);
  const productionSyncBusyRef = React.useRef(false);
  const productionAutoCheckRef = React.useRef("");
  const backendAutoRestoreRef = React.useRef("");
  const lastAutoSyncFingerprintRef = React.useRef("");
  const localVaultRestoreAttemptedRef = React.useRef(false);
  const localVaultSyncTimerRef = React.useRef<number | undefined>(undefined);
  const lastLocalVaultFingerprintRef = React.useRef("");
  const deferredQuery = React.useDeferredValue(query);
  const deferredOfferQuery = React.useDeferredValue(offerQuery);
  const propertyById = React.useMemo(() => new Map(properties.map((property) => [property.id, property])), [properties]);
  const buyerById = React.useMemo(() => new Map(buyers.map((buyer) => [buyer.id, buyer])), [buyers]);
  const offerById = React.useMemo(() => new Map(offers.map((offer) => [offer.id, offer])), [offers]);
  const documentById = React.useMemo(() => new Map(generatedDocuments.map((document) => [document.id, document])), [generatedDocuments]);
  const cloudPropertyById = React.useMemo(() => new Map(cloudListingSearch.rows.map((property) => [property.id, property])), [cloudListingSearch.rows]);
  const selectedProperty = propertyById.get(selectedPropertyId) ?? cloudPropertyById.get(selectedPropertyId) ?? properties[0] ?? cloudListingSearch.rows[0];
  const editingProperty = propertyById.get(editingPropertyId) ?? null;
  const selectedTemplate = templates.find((template) => template.id === selectedTemplateId) ?? templates[0];
  const selectedField = selectedTemplate?.fields.find((field) => field.id === selectedFieldId) ?? selectedTemplate?.fields[0];
  const pageFields = selectedTemplate?.fields.filter((field) => field.page === selectedTemplatePage) ?? [];
  const selectedEmailTemplate = emailTemplates.find((template) => template.id === selectedEmailTemplateId) ?? emailTemplates[0];
  const selectedTemplateFingerprint = selectedTemplate ? templateMapFingerprint(selectedTemplate) : "";
  const pdfVisualReviewCurrent = Boolean(
    pdfVisualReview &&
    selectedTemplate &&
    pdfVisualReview.templateId === selectedTemplate.id &&
    pdfVisualReview.mapFingerprint === selectedTemplateFingerprint,
  );
  const primaryBuyer = buyers.find((buyer) => buyer.id === selectedBuyerId) ?? buyers[0];
  const suggestedOffer = selectedProperty ? Math.round(selectedProperty.listPrice * (buyBox.offerPercent / 100)) : 0;
  const initialTemplateEmd = selectedTemplate?.earnestMoneyDeposit ?? primaryBuyer?.defaultEmd ?? 1000;
  const [offerDraft, setOfferDraft] = React.useState({
    price: suggestedOffer,
    priceType: "exact" as PriceType,
    emd: initialTemplateEmd,
    closingDays: CONTRACT_CLOSING_DAYS,
    inspectionDays: settings.defaultInspectionDays,
    template: settings.defaultTemplate,
    generateMode: "search" as GenerateMode,
    deliveryChannel: "email-agent" as DeliveryChannel,
    emailTemplateId: seededEmailTemplates[0].id,
    overrides: "",
    notes: "",
  });
  const activeOfferRun = offerRun.propertyId === selectedProperty?.id ? offerRun : offerRunForProperty(selectedProperty);
  const offerRunArvFull = fullArvFromOfferRunInput(activeOfferRun.chatGptArv);
  const offerRunArvShort = shortThousandsFromFullValue(offerRunArvFull);
  const offerRunSqft = Number(selectedProperty?.sqft ?? 0);
  const offerRunRehabAmount = Math.round(offerRunSqft * activeOfferRun.rehabRate);
  const offerRunRawOffer = offerRunArvFull ? (offerRunArvFull * 0.75) - offerRunRehabAmount - 15000 : 0;
  const offerRunCleanOffer = conservativeCleanOffer(offerRunRawOffer);
  const offerRunManualOffer = currencyNumberFromText(activeOfferRun.manualOffer) || offerRunCleanOffer;
  const offerRunManualOfferAtOrAboveList = Boolean(selectedProperty && selectedProperty.listPrice > 0 && offerRunManualOffer >= selectedProperty.listPrice);
  const offerRunPrompt = `${OFFER_RUN_CHATGPT_PROMPT}${activeOfferRun.zillowLink.trim() ? ` ${activeOfferRun.zillowLink.trim()}` : ""}`;
  const offerRunProgress = offerRunStepRows.filter((row) => activeOfferRun.checks[row.id]).length;
  const offerRunConditionGrade = activeOfferRun.conditionGrade ?? "dated";
  const offerRunCondition = offerRunConditionGrades.find((grade) => grade.id === offerRunConditionGrade) ?? offerRunConditionGrades[1];
  const offerRunRehabTierTooHigh = activeOfferRun.rehabRate > offerRunCondition.maxDefaultRate;
  const offerRunConditionNotes = activeOfferRun.conditionNotes ?? "";

  React.useEffect(() => {
    return () => {
      if (contractReviewUrlRef.current) URL.revokeObjectURL(contractReviewUrlRef.current);
    };
  }, []);

  React.useEffect(() => {
    if (!selectedTemplate?.pdfUrl || !primaryBuyer) return undefined;
    const signatureText = primaryBuyer.signature || primaryBuyer.signer;
    const initialsText = initialsForBuyer(primaryBuyer);
    return runWhenIdle(() => {
      void cachedPdfTemplateBytes(selectedTemplate.pdfUrl!);
      void cachedSignaturePng(signatureText, primaryBuyer.signatureStyle);
      void cachedInitialsPng(initialsText);
    });
  }, [primaryBuyer, selectedTemplate]);

  React.useEffect(() => {
    if (offerMemory.length > 0) return;
    const rememberedOffers = offers
      .filter(isTrackedOffer)
      .map((offer) => {
        const property = properties.find((item) => item.id === offer.propertyId);
        const buyer = buyers.find((item) => item.id === offer.buyerId);
        if (!property || !buyer) return undefined;
        const fullAddress = [propertyStreetAddress(property), propertyUnitText(property), property.city, property.state ?? "FL", property.zip].filter(Boolean).join(", ");
        const channel = offer.deliveryChannel ?? "email-agent";
        return {
          id: `${offer.id}-${channel}`,
          offerId: offer.id,
          propertyId: property.id,
          mlsId: property.mlsId,
          addressKey: normalizeLookup(fullAddress),
          mlsKey: normalizeLookup(property.mlsId),
          apnKey: normalizeLookup(property.apn),
          fullAddress,
          agentName: property.agentName,
          agentEmail: property.agentEmail,
          buyerName: buyer.entityName,
          offerPrice: offer.price,
          channel,
          templateName: offer.template,
          sentAt: offer.sentAt ?? offer.createdAt,
        } satisfies OfferMemory;
      })
      .filter(Boolean) as OfferMemory[];
    if (rememberedOffers.length) setOfferMemory(rememberedOffers);
  }, [buyers, offerMemory.length, offers, properties, setOfferMemory]);

  React.useEffect(() => {
    const client = supabaseClient;
    if (!client) return;
    void (async () => {
      try {
        const magicLinkUser = await captureSupabaseMagicLinkSession(client);
        if (magicLinkUser) {
          setSupabaseUser(magicLinkUser);
          setSupabaseStatus("ok");
          setSupabaseMessage("Supabase login confirmed from the magic link. You can push the vault now.");
          return;
        }
        const { data } = await client.auth.getSession();
        if (data.session?.user) {
          setSupabaseUser(data.session.user);
          return;
        }
        const userResult = await client.auth.getUser();
        setSupabaseUser(userResult.data.user ?? null);
      } catch (error) {
        setSupabaseUser(null);
        setSupabaseStatus("error");
        setSupabaseMessage(error instanceof Error ? error.message : "Could not read the Supabase magic link.");
      }
    })();
    const { data: listener } = client.auth.onAuthStateChange((_event, session) => {
      setSupabaseUser(session?.user ?? null);
    });
    return () => {
      listener.subscription.unsubscribe();
    };
  }, [supabaseClient]);

  React.useEffect(() => {
    let changed = false;
    const repaired = properties.map((property) => {
      const currentContact = {
        name: property.agentName,
        email: property.agentEmail,
        phone: property.agentPhone,
      };
      if (contactLooksLikeTitleOrEscrow(property.remarks, currentContact)) {
        changed = true;
        return {
          ...property,
          agentName: "",
          agentEmail: "",
          agentPhone: "",
          brokerage: property.brokerage && /(?:title|escrow|closing)/i.test(property.brokerage) ? "" : property.brokerage,
        };
      }
      if (property.agentName && property.agentEmail && property.agentPhone) return property;
      const contact = extractListingContactFromText(property.remarks);
      const next = {
        ...property,
        agentName: property.agentName || contact.name,
        agentEmail: property.agentEmail || contact.email,
        agentPhone: property.agentPhone || contact.phone,
        brokerage: property.brokerage || contact.brokerage,
      };
      changed = changed || next.agentName !== property.agentName || next.agentEmail !== property.agentEmail || next.agentPhone !== property.agentPhone || next.brokerage !== property.brokerage;
      return next;
    });
    if (changed) setProperties(repaired);
  }, [properties, setProperties]);

  const mapperPreviewOffer = React.useMemo<Offer>(
    () => ({
      id: "mapper-preview",
      propertyId: selectedProperty?.id ?? "",
      buyerId: primaryBuyer?.id ?? "",
      price: offerDraft.price,
      priceType: offerDraft.priceType,
      emd: offerDraft.emd,
      closingDays: offerDraft.closingDays,
      inspectionDays: offerDraft.inspectionDays,
      template: offerDraft.template,
      generateMode: offerDraft.generateMode,
      deliveryChannel: offerDraft.deliveryChannel,
      overrides: offerDraft.overrides,
      emailTemplateId: offerDraft.emailTemplateId,
      status: "draft",
      createdAt: new Date().toISOString(),
      notes: offerDraft.notes,
    }),
    [offerDraft, primaryBuyer?.id, selectedProperty?.id],
  );

  React.useEffect(() => {
    setTemplates((currentTemplates) =>
      currentTemplates.map((template) => {
        if (template.name !== "FAR/BAR AS IS" && template.id !== "template-as-is") return template;
        return {
          ...template,
          pdfFileName: "far-bar-as-is-7.pdf",
          pdfUrl: template.pdfUrl || "/templates/far-bar-as-is-7.pdf",
          formType: template.formType ?? "Purchase Contract",
          earnestMoneyDeposit: template.earnestMoneyDeposit ?? (template.emdType === "Percent of Purchase Price" ? 1 : 1000),
          emdType: template.emdType ?? "Exact Amount",
          additionalDeposit: template.additionalDeposit ?? 0,
          additionalDepositType: template.additionalDepositType ?? "Exact Amount",
          loanAmount: template.loanAmount ?? 0,
          loanAmountType: template.loanAmountType ?? "Cash / Not Applicable",
          downPaymentAmount: template.downPaymentAmount ?? 0,
          downPaymentType: template.downPaymentType ?? "Remainder of Purchase Price",
          buyerAgentCommission: template.buyerAgentCommission ?? 0,
          buyerAgentCommissionType: template.buyerAgentCommissionType ?? "Percent",
          attachments: template.attachments ?? "Buyer agent exclusion agreement if needed",
          version: "offergun-reference-map-v6",
          fields: template.version === "offergun-reference-map-v6" ? template.fields : farBarFullFields,
        };
      }),
    );
    setBuyers((currentBuyers) =>
      currentBuyers.map((buyer) => ({
        ...buyer,
        buyerType: buyer.buyerType ?? (buyer.entityName.toLowerCase().includes("llc") ? "Company" : "Individual"),
        entityName: buyer.entityName === "Sample Buyer LLC" ? "Sample Buyer" : buyer.entityName,
        signer: buyer.signer === "Sample Buyer" ? "Sample Buyer" : buyer.signer,
        defaultEmd: buyer.defaultEmd === 5000 ? 1000 : buyer.defaultEmd,
        closingDays: buyer.closingDays === 14 || !buyer.closingDays ? CONTRACT_CLOSING_DAYS : buyer.closingDays,
        signature:
          buyer.signature && !buyer.signature.toLowerCase().includes("on file") && buyer.signature !== "Sample Buyer"
            ? buyer.signature
            : buyer.signer === "Sample Buyer"
              ? "Sample Buyer"
              : buyer.signer,
        signatureStyle: buyer.signatureStyle ?? "script",
      })),
    );
    setEmailTemplates((currentTemplates) =>
      currentTemplates.map((template) => ({
        ...template,
        body: template.body
          .replaceAll("\nPOF: {{buyer.proofOfFunds}}", "")
          .replaceAll("\nProof of funds: {{buyer.proofOfFunds}}", ""),
      })),
    );
    setSettings((currentSettings) => ({
      ...currentSettings,
      sabrinaName: currentSettings.sabrinaName === "Sender" ? "Offer Sender" : currentSettings.sabrinaName,
      sabrinaEmail: currentSettings.sabrinaEmail === "sabrina@example.com" ? seededSettings.sabrinaEmail : currentSettings.sabrinaEmail,
      buyerEntity: currentSettings.buyerEntity === "Sample Buyer LLC" ? "Sample Buyer" : currentSettings.buyerEntity,
      buyerSigner: currentSettings.buyerSigner === "Sample Buyer" ? "Sample Buyer" : currentSettings.buyerSigner,
      ghlDeliveryMode: currentSettings.ghlDeliveryMode ?? "opportunity",
      ghlWebhookUrl: currentSettings.ghlWebhookUrl ?? "",
      ghlWebhookMode: currentSettings.ghlWebhookMode ?? "cors",
      ghlApiToken: currentSettings.ghlApiToken ?? "",
      ghlLocationId: currentSettings.ghlLocationId ?? "your-ghl-location-id",
      ghlPipelineName: currentSettings.ghlPipelineName ?? "offer pipeline",
      ghlStageName: currentSettings.ghlStageName ?? "Offer Sent",
      gmailComposeUrl: currentSettings.gmailComposeUrl ?? "https://mail.google.com/mail/?view=cm&fs=1",
      databaseMode:
        currentSettings.supabaseProjectUrl?.trim() || currentSettings.supabasePublishableKey?.trim()
          ? "supabase-ready"
          : (currentSettings.databaseMode ?? "local-vault"),
      supabaseProjectUrl: currentSettings.supabaseProjectUrl?.trim() || seededSettings.supabaseProjectUrl,
      supabasePublishableKey: currentSettings.supabasePublishableKey?.trim() || seededSettings.supabasePublishableKey,
      supabaseSyncEmail: currentSettings.supabaseSyncEmail?.trim() || seededSettings.supabaseSyncEmail,
      privateAccessMode: currentSettings.privateAccessMode ?? "off",
      privateAccessPinHash: currentSettings.privateAccessPinHash ?? "",
      privateAccessHint: currentSettings.privateAccessHint ?? "Admin only",
      privateAccessRequiredEmail: currentSettings.privateAccessRequiredEmail?.trim() || currentSettings.supabaseSyncEmail?.trim() || seededSettings.supabaseSyncEmail,
    }));
  }, [setBuyers, setEmailTemplates, setSettings, setTemplates]);

  const trackedOfferMemory = React.useMemo(() => offerMemory.filter(isTrackedMemory), [offerMemory]);
  const offerMemoryByKey = React.useMemo(() => {
    const map = new Map<string, OfferMemory[]>();
    const add = (key: string, record: OfferMemory) => {
      if (!key) return;
      const rows = map.get(key) ?? [];
      rows.push(record);
      map.set(key, rows);
    };
    trackedOfferMemory.forEach((record) => {
      const property = propertyById.get(record.propertyId);
      add(`address:${record.addressKey}`, record);
      add(`mls:${record.mlsKey}`, record);
      add(`apn:${record.apnKey || normalizeLookup(property?.apn)}`, record);
    });
    map.forEach((rows) => rows.sort((a, b) => b.sentAt.localeCompare(a.sentAt)));
    return map;
  }, [propertyById, trackedOfferMemory]);
  const agentSuppressionByEmail = React.useMemo(() => {
    const map = new Map<string, AgentSuppression>();
    agentSuppressions.forEach((suppression) => {
      const email = suppression.email.trim().toLowerCase();
      if (email) map.set(email, suppression);
    });
    return map;
  }, [agentSuppressions]);
  const queueDecisionByKey = React.useMemo(() => {
    const map = new Map<string, QueueDecision>();
    const add = (key: string, decision: QueueDecision) => {
      if (key && !map.has(key)) map.set(key, decision);
    };
    [...queueDecisions]
      .sort((a, b) => b.decidedAt.localeCompare(a.decidedAt))
      .forEach((decision) => {
        add(`property:${decision.propertyId}`, decision);
        add(`address:${decision.addressKey}`, decision);
        add(`mls:${decision.mlsKey}`, decision);
        add(`apn:${decision.apnKey}`, decision);
      });
    return map;
  }, [queueDecisions]);
  const today = localIsoDate();
  const buyBoxCounties = React.useMemo(() => listFromText(buyBox.counties), [buyBox.counties]);
  const buyBoxKeywords = React.useMemo(() => listFromText(buyBox.keywords), [buyBox.keywords]);
  const propertyQualityRows = React.useMemo(() => properties.map((property) => ({
      property,
      issues: offerSendIssues(property),
      contractIssues: propertyImportIssues(property),
      blockReason: sendBlockReason(property),
      suppression: suppressionForProperty(property),
      suppressionWarning: suppressionWarningForProperty(property),
      listingDataAgeDays: listingDataAgeDays(property),
      listingWarnings: listingWarningsForProperty(property),
      alreadyOffered: hasTrackedMemoryForProperty(property),
    })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [agentSuppressionByEmail, offerMemoryByKey, properties, today],
  );
  const propertyQualityReadyCount = propertyQualityRows.filter((row) => row.issues.length === 0 && !row.blockReason).length;
  const propertyQualityBlockedCount = propertyQualityRows.length - propertyQualityReadyCount;
  const propertyQualityUnsentReadyCount = propertyQualityRows.filter((row) => row.issues.length === 0 && !row.blockReason && !row.alreadyOffered).length;
  const propertyQualityWarningCount = propertyQualityRows.filter((row) => row.listingWarnings.length > 0).length;
  const propertyDuplicateGroups = React.useMemo(() => duplicatePropertyGroups(properties), [properties]);
  const propertyDuplicateCount = new Set(propertyDuplicateGroups.flatMap((group) => group.properties.slice(1).map((property) => property.id))).size;
  const propertyQualityIssueCounts = [...propertyQualityRows.reduce<Map<string, number>>((counts, row) => {
    const issues = row.blockReason ? [...row.issues, row.blockReason] : row.issues;
    issues.forEach((issue) => counts.set(issue, (counts.get(issue) ?? 0) + 1));
    return counts;
  }, new Map<string, number>())].sort((a, b) => b[1] - a[1]);

  const propertySearchIndex = React.useMemo(() => properties.map((property) => {
    const rawHaystack = [
      property.mlsId,
      fullPropertyAddress(property),
      property.address,
      property.unit,
      property.city,
      property.county,
      property.state,
      property.zip,
      property.apn,
      property.agentName,
      property.agentEmail,
      property.agentPhone,
      property.brokerage,
      property.legalDescription,
      property.arv,
      property.mao,
      property.analysisNotes,
      property.offerSubmissionUrl,
      property.remarks,
      property.listPrice,
      ...Object.values(property.sourceRaw ?? {}),
    ].filter(Boolean).join(" ");
    const normalizedHaystack = propertySearchText(property);
    return {
      property,
      lowerHaystack: rawHaystack.toLowerCase(),
      normalizedHaystack,
      compactHaystack: normalizedHaystack.replace(/\s+/g, ""),
    };
  }), [properties]);
  const searchMatchedProperties = React.useMemo(() => {
    const rawSearch = deferredQuery.trim();
    const searchTokens = rawSearch.toLowerCase().split(/\s+/).filter(Boolean);
    const normalizedSearchTokens = normalizeLookup(rawSearch).split(/\s+/).filter(Boolean);
    const compactSearch = normalizeLookup(rawSearch).replace(/\s+/g, "");
    if (!searchTokens.length && !normalizedSearchTokens.length) return properties;
    return propertySearchIndex
      .filter((row) =>
        searchTokens.every((token) => row.lowerHaystack.includes(token))
        || normalizedSearchTokens.every((token) => row.normalizedHaystack.includes(token))
        || (!!compactSearch && row.compactHaystack.includes(compactSearch)),
      )
      .map((row) => row.property);
  }, [deferredQuery, properties, propertySearchIndex]);
  const filteredProperties = React.useMemo(() => searchMatchedProperties.filter((property) => {
    if (generateFilter === "ready") return !sendBlockReason(property);
    if (generateFilter === "needs-data") return !!sendBlockReason(property);
    if (generateFilter === "warnings") return !sendBlockReason(property) && listingWarningsForProperty(property).length > 0;
    if (generateFilter === "buybox") return scoreProperty(property).score >= 60;
    if (generateFilter === "unoffered") return !hasTrackedMemoryForProperty(property);
    if (generateFilter === "offered") return hasTrackedMemoryForProperty(property);
    return true;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [buyBoxCounties, buyBoxKeywords, buyBox.maxListPrice, buyBox.minDom, generateFilter, offerMemoryByKey, searchMatchedProperties, today]);
  const hiddenByCurrentFilterCount = Math.max(0, searchMatchedProperties.length - filteredProperties.length);
  const visibleFilteredProperties = filteredProperties.slice(0, propertyResultLimit);
  const canUseCloudListingSearch = supabaseProductionReady;
  const cloudListingSearchActive = canUseCloudListingSearch && cloudListingSearch.status !== "idle" && cloudListingSearch.status !== "error";
  const displayedVisibleProperties = cloudListingSearchActive ? cloudListingSearch.rows : visibleFilteredProperties;
  const displayedResultTotal = cloudListingSearchActive ? cloudListingSearch.total : filteredProperties.length;
  const displayedSourceLabel = cloudListingSearchActive ? "production Supabase" : `${properties.length.toLocaleString()} saved listing${properties.length === 1 ? "" : "s"}`;
  const currentHostName = typeof window === "undefined" ? "" : window.location.hostname;
  const isLocalOfferFlowHost = isLocalOfferFlowHostname(currentHostName);
  const isHostedOfferFlowHost = Boolean(currentHostName && !isLocalOfferFlowHost);
  const isPartnerAccess = accessRole === "partner";
  const backendOwnerEmail = settings.supabaseSyncEmail || seededSettings.supabaseSyncEmail || settings.sabrinaEmail;
  React.useEffect(() => {
    let cancelled = false;
    if (!isHostedOfferFlowHost) {
      setAccessRole("admin");
      return undefined;
    }
    void fetch("/api/access-role", { credentials: "same-origin", cache: "no-store" })
      .then(async (response) => {
        const data = await response.json().catch(() => ({})) as { role?: AccessRole };
        if (!cancelled && response.ok && (data.role === "admin" || data.role === "partner")) {
          setAccessRole(data.role);
        }
      })
      .catch(() => {
        if (!cancelled) setAccessRole("partner");
      });
    return () => {
      cancelled = true;
    };
  }, [isHostedOfferFlowHost]);

  React.useEffect(() => {
    if (isPartnerAccess && !PARTNER_ALLOWED_VIEWS.has(view)) setView("fire");
  }, [isPartnerAccess, view]);

  React.useEffect(() => {
    if (!canUseCloudListingSearch) {
      setCloudListingSearch((current) => current.status === "idle"
        ? current
        : { status: "idle", rows: [], total: 0, candidateCount: 0, message: "" });
      return undefined;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setCloudListingSearch((current) => ({
        ...current,
        status: "loading",
        message: "Searching production Supabase...",
      }));
      try {
        const rawSearch = deferredQuery.trim();
        const needsClientFilter = generateFilter !== "all";
        const candidateLimit = needsClientFilter
          ? Math.min(1000, Math.max(PROPERTY_RESULT_PAGE_SIZE * 4, propertyResultLimit * 8))
          : propertyResultLimit;
        const params = new URLSearchParams({
          action: "search",
          ownerEmail: backendOwnerEmail,
          q: rawSearch,
          limit: String(candidateLimit),
        });
        const response = await fetch(`/api/supabase/production?${params.toString()}`);
        const data = await response.json().catch(() => ({})) as {
          ok?: boolean;
          message?: string;
          rows?: Partial<Property>[];
          total?: number;
        };
        if (!response.ok || !data.ok) throw new Error(data.message || "Production Supabase search failed.");
        const candidates = (data.rows ?? []).map((saved) => {
          return cleanImportedProperty({
            ...saved,
            id: String(saved.id || crypto.randomUUID()),
            mlsId: String(saved.mlsId ?? ""),
            address: String(saved.address ?? ""),
            city: String(saved.city ?? ""),
            county: String(saved.county ?? ""),
            state: String(saved.state ?? "FL"),
            zip: String(saved.zip ?? ""),
            apn: String(saved.apn ?? ""),
            listPrice: Number(saved.listPrice ?? 0),
            arv: Number(saved.arv ?? 0) || undefined,
            mao: Number(saved.mao ?? 0) || undefined,
            analysisNotes: String(saved.analysisNotes ?? ""),
            beds: Number(saved.beds ?? 0),
            baths: Number(saved.baths ?? 0),
            sqft: Number(saved.sqft ?? 0),
            yearBuilt: Number(saved.yearBuilt ?? 0),
            agentName: String(saved.agentName ?? ""),
            agentEmail: String(saved.agentEmail ?? ""),
            agentPhone: String(saved.agentPhone ?? ""),
            brokerage: String(saved.brokerage ?? ""),
            legalDescription: String(saved.legalDescription ?? ""),
            hoaName: String(saved.hoaName ?? ""),
            hoaFee: Number(saved.hoaFee ?? 0) || undefined,
            hoaFrequency: String(saved.hoaFrequency ?? ""),
            remarks: String(saved.remarks ?? ""),
            status: propertyStatusFromText(String(saved.status ?? "active")),
            dom: Number(saved.dom ?? 0),
            offerSubmissionUrl: saved.offerSubmissionUrl,
            source: saved.source || "Supabase",
            sourceImportedAt: saved.sourceImportedAt,
            sourceRaw: saved.sourceRaw,
          } as Property);
        });
        const rows = candidates
          .filter((property) => {
            if (generateFilter === "ready") return !sendBlockReason(property);
            if (generateFilter === "needs-data") return !!sendBlockReason(property);
            if (generateFilter === "warnings") return !sendBlockReason(property) && listingWarningsForProperty(property).length > 0;
            if (generateFilter === "buybox") return scoreProperty(property).score >= 60;
            if (generateFilter === "unoffered") return !hasTrackedMemoryForProperty(property);
            if (generateFilter === "offered") return hasTrackedMemoryForProperty(property);
            return true;
          })
          .slice(0, propertyResultLimit);
        if (cancelled) return;
        setCloudListingSearch({
          status: "ready",
          rows,
          total: data.total ?? rows.length,
          candidateCount: candidates.length,
          message: `Production search loaded ${rows.length.toLocaleString()} visible row${rows.length === 1 ? "" : "s"} from ${candidates.length.toLocaleString()} indexed candidate${candidates.length === 1 ? "" : "s"}.`,
        });
      } catch (error) {
        if (cancelled) return;
        setCloudListingSearch({
          status: "error",
          rows: [],
          total: 0,
          candidateCount: 0,
          message: error instanceof Error ? error.message : "Production Supabase search failed.",
        });
      }
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backendOwnerEmail, buyBox.maxListPrice, canUseCloudListingSearch, deferredQuery, generateFilter, offerMemoryByKey, propertyResultLimit, today]);
  const usingOnlyStarterVault = properties.length <= seededProperties.length && importBatches.length === 0;
  const hostedNeedsSupabaseDataNotice = isHostedOfferFlowHost
    && usingOnlyStarterVault
    && !supabaseProductionReady;
  const hostedDataRecoverySteps = [
    "Your large local CSV vault is still on this computer, but the live website has separate browser storage.",
    "For the live site, open Setup, sign into Supabase, run Check production tables, then Pull production DB.",
    "If Supabase is not ready yet, use the local 127.0.0.1 app for today or import the CSV again on this live domain.",
  ];
  const supabaseRedirectUrl = offerFlowSupabaseRedirectUrl();
  const supabaseRedirectOrigin = typeof window === "undefined" ? "" : window.location.origin;
  const fixedSupabaseCallbackUrl = offerFlowUrlFromBadSupabaseCallback(badSupabaseCallbackUrl);
  const alternateLocalOriginUrl = typeof window !== "undefined"
    ? `${window.location.protocol}//${window.location.hostname === "127.0.0.1" ? "localhost" : "127.0.0.1"}:${window.location.port || "5173"}${window.location.pathname}`
    : "";
  const importStats = React.useMemo(() => {
    const readyCount = importDrafts.filter((draft) => draft.issues.length === 0).length;
    const leadReadyCount = importDrafts.filter((draft) => draft.leadIssues.length === 0).length;
    return {
      readyCount,
      leadReadyCount,
      missingCount: importDrafts.length - readyCount,
      leadMissingCount: importDrafts.length - leadReadyCount,
      duplicateCount: importDrafts.filter((draft) => draft.duplicate).length,
    };
  }, [importDrafts]);
  const latestImportBatch = importBatches[0] ?? null;
  const dailyCsvWorkflowRows = [
    {
      label: "1. Export",
      status: latestImportBatch ? "done" : "current",
      detail: latestImportBatch
        ? `Latest: ${latestImportBatch.sourceName} / ${latestImportBatch.newListings.toLocaleString()} new / ${latestImportBatch.mergedListings.toLocaleString()} merged.`
        : "Export your saved DealDesk/MLS CSV with listing, agent, APN, legal, price, and HOA fields.",
    },
    {
      label: "2. Preview",
      status: importDrafts.length ? "done" : csvText.trim() ? "current" : "waiting",
      detail: importDrafts.length
        ? `${importDrafts.length.toLocaleString()} rows previewed: ${importStats.leadReadyCount.toLocaleString()} lead-ready, ${importStats.readyCount.toLocaleString()} send-ready.`
        : csvText.trim()
          ? "CSV is loaded. Preview before importing so bad rows stay visible."
          : "Upload or paste the CSV before importing.",
    },
    {
      label: "3. Import",
      status: latestImportBatch ? "done" : importStats.leadReadyCount ? "current" : "waiting",
      detail: latestImportBatch
        ? `${properties.length.toLocaleString()} saved listings in the vault.`
        : importStats.leadReadyCount
          ? `${importStats.leadReadyCount.toLocaleString()} lead rows can be imported now.`
          : "Rows need address, city, county, list price, or MLS ID before import.",
    },
    {
      label: "4. Clean",
      status: propertyQualityBlockedCount === 0 && properties.length > 0 ? "done" : propertyQualityBlockedCount > 0 ? "current" : "waiting",
      detail: propertyQualityBlockedCount
        ? `${propertyQualityBlockedCount.toLocaleString()} rows need APN/legal/contact/send fixes before firing.`
        : properties.length
          ? "No contract/send blockers in the saved database."
          : "Import rows first, then clean missing fields.",
    },
    {
      label: "5. Fire",
      status: propertyQualityUnsentReadyCount ? "current" : propertyQualityReadyCount ? "done" : "waiting",
      detail: propertyQualityUnsentReadyCount
        ? `${propertyQualityUnsentReadyCount.toLocaleString()} ready and not-yet-offered listings are available.`
        : propertyQualityReadyCount
          ? "All offer-ready rows are either already offered or filtered."
        : "No send-ready rows yet.",
    },
  ];
  const visibleImportDrafts = React.useMemo(() => {
    const needsFix = importDrafts.filter((draft) => draft.issues.length > 0);
    const ready = importDrafts.filter((draft) => draft.issues.length === 0);
    return [...needsFix.slice(0, importReviewLimit), ...ready.slice(0, Math.max(0, importReviewLimit - needsFix.length))];
  }, [importDrafts, importReviewLimit]);

  const trackedOffers = React.useMemo(() => offers.filter(isTrackedOffer), [offers]);
  const latestOffer = trackedOffers[0];
  const dailySendLimit = buyBox.dailySendLimit ?? 25;
  const weeklySendLimit = buyBox.weeklySendLimit ?? 125;
  const trackedOfferIds = React.useMemo(() => new Set(trackedOffers.map((offer) => offer.id)), [trackedOffers]);
  const weeklyVelocityStart = localIsoDate(addCalendarDays(new Date(), -6));
  const trackedSendEvents = React.useMemo(() => sendEvents.filter((event) => event.status === "sent" && isOfferSendChannel(event.channel) && trackedOfferIds.has(event.offerId)), [sendEvents, trackedOfferIds]);
  const todaySendCount = trackedSendEvents.filter((event) => localIsoDate(new Date(event.occurredAt)) === today).length;
  const weeklySendCount = trackedSendEvents.filter((event) => localIsoDate(new Date(event.occurredAt)) >= weeklyVelocityStart).length;
  const sendVelocityStatus = todaySendCount >= dailySendLimit || weeklySendCount >= weeklySendLimit ? "Limit hit" : todaySendCount >= Math.ceil(dailySendLimit * 0.8) || weeklySendCount >= Math.ceil(weeklySendLimit * 0.8) ? "Near limit" : "Healthy";
  const sentOffers = trackedOffers.length;
  const liveOffers = trackedOffers.filter((offer) => ["sent", "follow-up", "countered"].includes(offer.status)).length;
  const rememberedAddressCount = new Set(trackedOfferMemory.map((record) => record.addressKey).filter(Boolean)).size;
  const rememberedParcelCount = new Set(trackedOfferMemory.map((record) => record.apnKey || normalizeLookup(propertyById.get(record.propertyId)?.apn)).filter(Boolean)).size;
  const blockedAgentCount = agentSuppressions.filter((suppression) => suppression.status === "blocked").length;
  const uploadedDocumentCount = generatedDocuments.filter((document) => document.syncStatus === "uploaded").length;
  const databaseRowCount =
    properties.length + buyers.length + offers.length + offerMemory.length + generatedDocuments.length + sendEvents.length + cloudSyncAudits.length + queueDecisions.length + agentSuppressions.length + importBatches.length + templates.length + emailTemplates.length + (pdfVisualReview ? 1 : 0);
  const yearlyOfferTarget = 400 * 12;
  const fiveYearOfferTarget = yearlyOfferTarget * 5;
  const averagePdfBytes = generatedDocuments.length
    ? generatedDocuments.reduce((total, document) => total + document.byteSize, 0) / generatedDocuments.length
    : 350_000;
  const estimatedFiveYearPdfGb = (fiveYearOfferTarget * averagePdfBytes) / 1024 ** 3;
  const safeVaultBytes = React.useMemo(() => new Blob([
    JSON.stringify({
      properties,
      buyers,
      offers,
      offerMemory,
      generatedDocuments,
      sendEvents,
      cloudSyncAudits,
      queueDecisions,
      agentSuppressions,
      pdfVisualReview,
      importBatches,
      templates,
      emailTemplates,
      buyBox,
      settings: { ...settings, ghlApiToken: "" },
    }),
  ]).size, [agentSuppressions, buyBox, buyers, cloudSyncAudits, emailTemplates, generatedDocuments, importBatches, offerMemory, offers, pdfVisualReview, properties, queueDecisions, sendEvents, settings, templates]);
  const lastBackupAgeDays = lastVaultExportAt ? Math.floor((new Date(today).getTime() - new Date(lastVaultExportAt).getTime()) / 86_400_000) : undefined;
  const backupStatus = !lastVaultExportAt
    ? "No manual backup exported yet"
    : lastBackupAgeDays && lastBackupAgeDays > 7
      ? `Manual backup is ${lastBackupAgeDays} days old`
      : `Manual backup: ${new Date(lastVaultExportAt).toLocaleString()}`;
  const restoreCheckpointStatus = lastRestoreCheckpointAt
    ? `Restore checkpoint: ${new Date(lastRestoreCheckpointAt).toLocaleString()}`
    : "No automatic restore checkpoint yet";
  const productionSyncFingerprint = React.useMemo(() => [
    listFingerprint(properties, (property) => [
      property.id,
      property.mlsId,
      property.address,
      property.unit ?? "",
      property.city,
      property.county,
      property.zip ?? "",
      property.apn ?? "",
      property.status,
      property.listPrice,
      property.arv ?? "",
      property.mao ?? "",
      property.analysisNotes ?? "",
      property.agentName,
      property.agentEmail,
      property.agentPhone,
      property.brokerage ?? "",
      property.legalDescription ?? "",
      property.sourceImportedAt ?? "",
    ].join("|")),
    listFingerprint(buyers, (buyer) => `${buyer.id}|${buyer.entityName}|${buyer.signer}|${buyer.email}`),
    listFingerprint(trackedOffers, (offer) => `${offer.id}|${offer.propertyId}|${offer.buyerId}|${offer.price}|${offer.status}|${offer.deliveryChannel ?? ""}|${offer.sentAt ?? ""}|${offer.followUpAt ?? ""}`),
    listFingerprint(trackedOfferMemory, (memory) => `${memory.id}|${memory.offerId}|${memory.propertyId}|${memory.mlsKey}|${memory.addressKey}|${memory.apnKey ?? ""}|${memory.agentEmail}|${memory.channel}|${memory.sentAt}`),
    listFingerprint(generatedDocuments, (document) => `${document.id}|${document.offerId}|${document.fileName}|${document.byteSize}|${document.channel}|${document.syncStatus ?? ""}`),
    listFingerprint(sendEvents, (event) => `${event.id}|${event.offerId}|${event.channel}|${event.status}|${event.recipientEmail}|${event.occurredAt}`),
    listFingerprint(queueDecisions, (decision) => JSON.stringify(decision)),
    listFingerprint(importBatches, (batch) => `${batch.id}|${batch.importedAt}|${batch.totalRows}|${batch.readyRows}|${batch.newListings}|${batch.mergedListings}`),
    listFingerprint(templates, templateMapFingerprint),
    listFingerprint(emailTemplates, (template) => `${template.id}|${template.name}|${template.subject}|${lightweightHash(template.body)}`),
    lightweightHash(JSON.stringify({ buyBox, pdfVisualReview, settings: { ...settings, ghlApiToken: "", supabasePublishableKey: "" }, agentSuppressions })),
  ].join("::"), [agentSuppressions, buyBox, buyers, emailTemplates, generatedDocuments, importBatches, pdfVisualReview, properties, queueDecisions, sendEvents, settings, templates, trackedOfferMemory, trackedOffers]);
  const hasRealProductionWork = properties.length > seededProperties.length
    || importBatches.length > 0
    || trackedOffers.length > 0
    || trackedOfferMemory.length > 0
    || generatedDocuments.length > 0
    || sendEvents.length > 0;
  const cloudListingCountKnown = Math.max(backendCloudListingCount, cloudListingSearch.total, cloudListingSearch.candidateCount);
  const cloudVerifiedForCurrentVault = supabaseProductionReady
    && cloudListingCountKnown >= properties.length
    && properties.length > seededProperties.length;
  React.useEffect(() => {
    const cloudListingCount = cloudListingCountKnown;
    if (
      !supabaseProductionReady ||
      !hasRealProductionWork ||
      productionStatus.lastSyncFingerprint ||
      cloudListingCount < properties.length
    ) return;
    const verifiedAt = new Date().toISOString();
    setProductionStatus((status) => ({
      ...status,
      lastSyncAt: verifiedAt,
      lastSyncFingerprint: productionSyncFingerprint,
      lastManualMessage: `Cloud database verified with ${cloudListingCount.toLocaleString()} listings. Future local changes will show this reminder again.`,
      lastError: "",
      lastErrorAt: "",
    }));
    setDismissedSyncReminderFingerprint("");
  }, [
    cloudListingSearch.candidateCount,
    cloudListingSearch.total,
    backendCloudListingCount,
    cloudListingCountKnown,
    hasRealProductionWork,
    productionStatus.lastSyncFingerprint,
    productionSyncFingerprint,
    properties.length,
    setDismissedSyncReminderFingerprint,
    setProductionStatus,
    supabaseProductionReady,
  ]);
  const productionSyncIsCurrent = productionStatus.lastSyncFingerprint === productionSyncFingerprint;
  const needsSupabaseSyncReminder = hasRealProductionWork
    && !cloudVerifiedForCurrentVault
    && !productionSyncIsCurrent
    && dismissedSyncReminderFingerprint !== productionSyncFingerprint;
  const showSupabaseSyncReminder = needsSupabaseSyncReminder && !isPartnerAccess;
  const canRunProductionSyncNow = supabaseProductionReady && supabaseStatus !== "working";
  const supabaseSyncReminderTitle = productionStatus.lastSyncAt ? "Supabase sync needed" : "First Supabase sync needed";
  const supabaseSyncReminderDetail = productionStatus.lastSyncAt
    ? `Your browser has local changes after the last cloud sync on ${formatStatusTimestamp(productionStatus.lastSyncAt)}.`
    : "Your browser has OfferFlow data that has not been backed up to Supabase yet.";
  const supabaseSyncReminderSteps = settings.databaseMode !== "supabase-ready"
    ? [
      "Open Setup and set Database mode to Supabase-ready.",
      "Click Check backend DB. If it says the bridge is ready, you do not need a Supabase email login.",
      "Click No-login sync DB and wait for the green backend sync complete message.",
    ]
    : !supabaseProductionReady
      ? [
        "Open Setup and click Check backend DB.",
        "If it says SQL is needed, click Copy Supabase SQL and run it in Supabase once.",
        "Click Check backend DB again, then No-login sync DB.",
      ]
        : [
          "Open Setup or press Sync now from this reminder.",
          "OfferFlow will use the no-login backend database bridge.",
          "Wait for the green backend production sync complete message.",
          "After the sync, Trim local cache is optional if the browser starts feeling heavy.",
        ];
  const dueOfferRows = React.useMemo(() => trackedOffers
      .map((offer) => ({
        offer,
        property: propertyById.get(offer.propertyId),
        buyer: buyerById.get(offer.buyerId),
      }))
      .filter((row) => row.property && row.buyer && row.offer.followUpAt && row.offer.followUpAt <= today && ["sent", "follow-up", "countered"].includes(row.offer.status)),
    [buyerById, propertyById, today, trackedOffers],
  );
  const dueFollowUps = dueOfferRows.length;
  const unofferedTargets = React.useMemo(() => properties
      .filter((property) => !hasTrackedMemoryForProperty(property))
      .map((property) => ({ property, fit: scoreProperty(property) }))
      .sort((a, b) => b.fit.score - a.fit.score),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [buyBoxCounties, buyBoxKeywords, buyBox.maxListPrice, buyBox.minDom, offerMemoryByKey, properties],
  );
  const queueDataset = React.useMemo(() => {
    const rows = unofferedTargets.map((row) => {
      const blockReason = sendBlockReason(row.property);
      const suppressionWarning = suppressionWarningForProperty(row.property);
      const listingWarnings = listingWarningsForProperty(row.property);
      const queueDecision = activeQueueDecisionForProperty(row.property);
      return {
        ...row,
        blockReason,
        suppressionWarning,
        listingWarnings,
        memoryCount: memoryForProperty(row.property).length,
        queueDecision,
      };
    });
    const activeRows = rows.filter((row) => !!row.queueDecision);
    const openRows = rows.filter((row) => !row.queueDecision);
    const filteredRows = rows
      .filter((row) => {
        if (queueFilter === "paused") return !!row.queueDecision;
        if (row.queueDecision) return false;
        if (queueFilter === "hot") return !row.blockReason && row.fit.score >= 60;
        if (queueFilter === "ready") return !row.blockReason;
        if (queueFilter === "warnings") return !row.blockReason && row.listingWarnings.length > 0;
        if (queueFilter === "blocked") return !!row.blockReason;
        return true;
      })
      .slice(0, queueLimit);
    return {
      rows: filteredRows,
      activeCount: activeRows.length,
      openTargets: openRows.map((row) => ({ property: row.property, fit: row.fit })),
      readyCount: openRows.filter((row) => !row.blockReason).length,
      warningCount: openRows.filter((row) => !row.blockReason && row.listingWarnings.length > 0).length,
      hotCount: openRows.filter((row) => !row.blockReason && row.fit.score >= 60).length,
      blockedCount: openRows.filter((row) => !!row.blockReason).length,
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentSuppressionByEmail, offerMemoryByKey, queueDecisionByKey, queueFilter, queueLimit, today, unofferedTargets]);
  const queueRows = queueDataset.rows;
  const activeQueueDecisionCount = queueDataset.activeCount;
  const openQueueTargets = queueDataset.openTargets;
  const queueReadyCount = queueDataset.readyCount;
  const queueWarningCount = queueDataset.warningCount;
  const queueHotCount = queueDataset.hotCount;
  const queueBlockedCount = queueDataset.blockedCount;
  const queueActionableCount = React.useMemo(() => queueRows.filter((row) => !row.blockReason && !row.queueDecision).length, [queueRows]);
  const queueAvailableSendSlots = Math.max(0, Math.min(dailySendLimit - todaySendCount, weeklySendLimit - weeklySendCount));
  const queueTodayBatchCount = Math.min(queueActionableCount, queueAvailableSendSlots);
  const queueSessionProperties = React.useMemo(() => queueSession.targetPropertyIds
      .map((propertyId) => propertyById.get(propertyId))
      .filter((property): property is Property => Boolean(property)),
    [propertyById, queueSession.targetPropertyIds],
  );
  const queueSessionStats = React.useMemo(() => {
    const sentCount = queueSessionProperties.filter(hasTrackedMemoryForProperty).length;
    const pausedCount = queueSessionProperties.filter((property) => !!activeQueueDecisionForProperty(property)).length;
    const blockedCount = queueSessionProperties.filter((property) => !hasTrackedMemoryForProperty(property) && !activeQueueDecisionForProperty(property) && !!sendBlockReason(property)).length;
    const remaining = queueSessionProperties.filter((property) => !hasTrackedMemoryForProperty(property) && !activeQueueDecisionForProperty(property) && !sendBlockReason(property));
    return { sentCount, pausedCount, blockedCount, remaining };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentSuppressionByEmail, offerMemoryByKey, propertyById, queueDecisionByKey, queueSessionProperties, today]);
  const queueSessionSentCount = queueSessionStats.sentCount;
  const queueSessionPausedCount = queueSessionStats.pausedCount;
  const queueSessionBlockedCount = queueSessionStats.blockedCount;
  const queueSessionRemaining = queueSessionStats.remaining;
  const queueSessionNextProperty = queueSessionRemaining[0];
  const queueSessionIsActive = queueSession.targetPropertyIds.length > 0;
  const queueSessionDoneCount = queueSessionSentCount + queueSessionPausedCount;
  const queueSessionProgress = queueSession.targetPropertyIds.length
    ? Math.round((queueSessionDoneCount / queueSession.targetPropertyIds.length) * 100)
    : 0;
  const offerRows = React.useMemo(() => trackedOffers
      .map((offer) => ({
        offer,
        property: propertyById.get(offer.propertyId),
        buyer: buyerById.get(offer.buyerId),
      }))
      .filter((row) => row.property && row.buyer)
      .filter((row) => {
        const property = row.property;
        const buyer = row.buyer;
        const haystack = `${property?.mlsId} ${property?.address} ${property?.agentName} ${property?.agentEmail} ${buyer?.entityName}`.toLowerCase();
        return haystack.includes(deferredOfferQuery.toLowerCase());
      })
      .filter((row) => offerStatusFilter === "all" || row.offer.status === offerStatusFilter)
      .filter((row) => mlsStatusFilter === "all" || row.property?.status === mlsStatusFilter)
      .sort((a, b) => {
        if (offerSort === "created-asc") return a.offer.createdAt.localeCompare(b.offer.createdAt);
        if (offerSort === "price-desc") return b.offer.price - a.offer.price;
        if (offerSort === "dom-desc") return (b.property?.dom ?? 0) - (a.property?.dom ?? 0);
        return b.offer.createdAt.localeCompare(a.offer.createdAt);
      }),
    [buyerById, deferredOfferQuery, mlsStatusFilter, offerSort, offerStatusFilter, propertyById, trackedOffers],
  );
  const controlledTestOffers = React.useMemo(() => offers.filter((offer) => offer.status !== "draft" && isOfferSendChannel(offer.deliveryChannel) && isControlledTestOffer(offer)), [offers]);
  const controlledTestOfferIds = React.useMemo(() => new Set(controlledTestOffers.map((offer) => offer.id)), [controlledTestOffers]);
  const documentsByOfferId = React.useMemo(() => {
    const map = new Map<string, GeneratedDocument[]>();
    generatedDocuments.forEach((document) => {
      const rows = map.get(document.offerId) ?? [];
      rows.push(document);
      map.set(document.offerId, rows);
    });
    return map;
  }, [generatedDocuments]);
  const sendEventsByOfferId = React.useMemo(() => {
    const map = new Map<string, SendEvent[]>();
    sendEvents.forEach((event) => {
      const rows = map.get(event.offerId) ?? [];
      rows.push(event);
      map.set(event.offerId, rows);
    });
    return map;
  }, [sendEvents]);
  const controlledTestRows = React.useMemo(() => controlledTestOffers
      .map((offer) => {
        const property = propertyById.get(offer.propertyId);
        const buyer = buyerById.get(offer.buyerId);
        const documents = documentsByOfferId.get(offer.id) ?? [];
        const events = sendEventsByOfferId.get(offer.id) ?? [];
        return { offer, property, buyer, documents, events };
      })
      .filter((row) => row.property && row.buyer)
      .sort((a, b) => b.offer.createdAt.localeCompare(a.offer.createdAt)),
    [buyerById, controlledTestOffers, documentsByOfferId, propertyById, sendEventsByOfferId],
  );
  function isControlledTestSendEvent(event: SendEvent) {
    return event.controlledTest === true || controlledTestOfferIds.has(event.offerId) || /\[test\]|controlled test|offerflow safe test/i.test(`${event.subject} ${event.recipientName}`);
  }

  const controlledTestEventCount = React.useMemo(() => sendEvents.filter(isControlledTestSendEvent).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [controlledTestOfferIds, sendEvents],
  );
  const latestControlledTest = controlledTestRows[0];
  const ghlAuditRows = React.useMemo(() => sendEvents
      .filter((event) => event.channel === "gohighlevel" && event.status === "sent")
      .map((event) => ({
        event,
        offer: offerById.get(event.offerId),
        property: propertyById.get(event.propertyId),
        buyer: buyerById.get(event.buyerId),
        document: event.documentId ? documentById.get(event.documentId) : undefined,
      }))
      .sort((a, b) => b.event.occurredAt.localeCompare(a.event.occurredAt)),
    [buyerById, documentById, offerById, propertyById, sendEvents],
  );
  const latestGhlAudit = ghlAuditRows[0];
  const ghlAuditWithOpportunityCount = ghlAuditRows.filter((row) => !!row.event.ghlOpportunityId).length;
  const ghlAuditWithMessageCount = ghlAuditRows.filter((row) => !!row.event.ghlMessageId).length;
  const ghlAuditWithCrmHandoffCount = ghlAuditRows.filter((row) => !!row.event.ghlOpportunityId || row.event.ghlDeliveryMode === "webhook").length;
  function ghlProofChecksFromRecord(record: {
    contactId?: string;
    opportunityId?: string;
    conversationId?: string;
    messageId?: string;
    deliveryMode?: "webhook" | "opportunity";
    attachmentCount?: number;
    requestedFieldKeys?: string[];
    matchedFieldKeys?: string[];
    missingFieldKeys?: string[];
    persistedCustomFieldsCount?: number;
    customFieldsVerified?: boolean;
    repairedCustomFieldsCount?: number;
    payloadAudit?: GhlPayloadAudit;
  }) {
    return [
      { label: "Contact", ok: !!record.contactId || record.deliveryMode === "webhook", detail: record.contactId ?? (record.deliveryMode === "webhook" ? "GHL workflow webhook handles contact creation" : "No contact ID returned") },
      { label: "Opportunity", ok: !!record.opportunityId || record.deliveryMode === "webhook", detail: record.opportunityId ?? (record.deliveryMode === "webhook" ? "GHL workflow webhook handles opportunity creation" : "No opportunity ID returned") },
      { label: "Conversation", ok: !!record.conversationId || record.deliveryMode === "webhook", detail: record.conversationId ?? (record.deliveryMode === "webhook" ? "Workflow mode does not return a conversation ID" : "No conversation ID returned") },
      { label: "Email message", ok: !!record.messageId || record.deliveryMode === "webhook", detail: record.messageId ?? (record.deliveryMode === "webhook" ? "Workflow mode handles email/SMS" : "No message ID returned") },
      { label: "PDF attachment", ok: (record.attachmentCount ?? 0) > 0, detail: `${record.attachmentCount ?? 0} attachment${(record.attachmentCount ?? 0) === 1 ? "" : "s"}` },
      {
        label: "Custom fields",
        ok: record.customFieldsVerified === true || (record.matchedFieldKeys?.length ?? 0) > 0 || record.deliveryMode === "webhook",
        detail: record.matchedFieldKeys?.length
          ? `${record.matchedFieldKeys.length}/${record.requestedFieldKeys?.length ?? record.matchedFieldKeys.length} matched; ${record.persistedCustomFieldsCount ?? 0} persisted${record.repairedCustomFieldsCount ? `; ${record.repairedCustomFieldsCount} repaired` : ""}.`
          : record.deliveryMode === "webhook"
            ? "Workflow webhook owns custom-field mapping."
            : "No custom-field audit returned",
      },
      {
        label: "Missing fields",
        ok: !record.missingFieldKeys?.length,
        detail: record.missingFieldKeys?.length ? record.missingFieldKeys.join(", ") : "No requested GHL fields missing.",
      },
      { label: "Payload dates", ok: !!record.payloadAudit?.expiresAt && !!record.payloadAudit?.closingDate, detail: record.payloadAudit ? `Expires ${record.payloadAudit.expiresAt}; closes ${record.payloadAudit.closingDate}` : "No payload audit captured" },
    ];
  }
  const latestGhlParityChecks = latestGhlAudit
    ? ghlProofChecksFromRecord({
        contactId: latestGhlAudit.event.ghlContactId,
        opportunityId: latestGhlAudit.event.ghlOpportunityId,
        conversationId: latestGhlAudit.event.ghlConversationId,
        messageId: latestGhlAudit.event.ghlMessageId,
        deliveryMode: latestGhlAudit.event.ghlDeliveryMode,
        attachmentCount: latestGhlAudit.event.ghlAttachmentCount,
        requestedFieldKeys: latestGhlAudit.event.ghlRequestedFieldKeys,
        matchedFieldKeys: latestGhlAudit.event.ghlMatchedFieldKeys,
        missingFieldKeys: latestGhlAudit.event.ghlMissingFieldKeys,
        persistedCustomFieldsCount: latestGhlAudit.event.ghlPersistedCustomFieldsCount,
        customFieldsVerified: latestGhlAudit.event.ghlCustomFieldsVerified,
        repairedCustomFieldsCount: latestGhlAudit.event.ghlRepairedCustomFieldsCount,
        payloadAudit: latestGhlAudit.event.ghlPayloadAudit,
      })
    : [];
  const latestGhlProofPassCount = latestGhlParityChecks.filter((check) => check.ok).length;
  const latestGhlProofComplete = latestGhlParityChecks.length > 0 && latestGhlProofPassCount === latestGhlParityChecks.length;
  const controlledGhlAuditRows = ghlAuditRows.filter((row) => isControlledTestSendEvent(row.event));
  const latestControlledGhlAudit = controlledGhlAuditRows[0];
  const latestControlledGhlProofChecks = latestControlledGhlAudit
    ? ghlProofChecksFromRecord({
        contactId: latestControlledGhlAudit.event.ghlContactId,
        opportunityId: latestControlledGhlAudit.event.ghlOpportunityId,
        conversationId: latestControlledGhlAudit.event.ghlConversationId,
        messageId: latestControlledGhlAudit.event.ghlMessageId,
        deliveryMode: latestControlledGhlAudit.event.ghlDeliveryMode,
        attachmentCount: latestControlledGhlAudit.event.ghlAttachmentCount,
        requestedFieldKeys: latestControlledGhlAudit.event.ghlRequestedFieldKeys,
        matchedFieldKeys: latestControlledGhlAudit.event.ghlMatchedFieldKeys,
        missingFieldKeys: latestControlledGhlAudit.event.ghlMissingFieldKeys,
        persistedCustomFieldsCount: latestControlledGhlAudit.event.ghlPersistedCustomFieldsCount,
        customFieldsVerified: latestControlledGhlAudit.event.ghlCustomFieldsVerified,
        repairedCustomFieldsCount: latestControlledGhlAudit.event.ghlRepairedCustomFieldsCount,
        payloadAudit: latestControlledGhlAudit.event.ghlPayloadAudit,
      })
    : [];
  const latestControlledGhlProofPassCount = latestControlledGhlProofChecks.filter((check) => check.ok).length;
  const latestControlledGhlProofComplete = latestControlledGhlProofChecks.length > 0 && latestControlledGhlProofPassCount === latestControlledGhlProofChecks.length;
  const launchSafetyRows = [
    {
      label: "Template map",
      status: pdfVisualReviewCurrent ? "pass" : "warn",
      detail: pdfVisualReviewCurrent && pdfVisualReview
        ? `Approved ${new Date(pdfVisualReview.reviewedAt).toLocaleString()}`
        : "Current FAR/BAR map needs visual approval before heavy sending.",
    },
    {
      label: "Listing vault",
      status: properties.length > seededProperties.length || importBatches.length > 0 ? "pass" : "warn",
      detail: `${properties.length.toLocaleString()} saved listings / ${importBatches.length.toLocaleString()} import batch${importBatches.length === 1 ? "" : "es"}.`,
    },
    {
      label: "Send-ready rows",
      status: propertyQualityUnsentReadyCount > 0 ? "pass" : "warn",
      detail: `${propertyQualityUnsentReadyCount.toLocaleString()} ready and not-yet-offered / ${propertyQualityBlockedCount.toLocaleString()} need fixes.`,
    },
    {
      label: "GHL proof",
      status: latestControlledGhlProofComplete ? "pass" : "warn",
      detail: latestControlledGhlProofComplete
        ? `Controlled GHL proof passed ${latestControlledGhlProofPassCount}/${latestControlledGhlProofChecks.length}.`
        : "Run one controlled GHL send before going fully live.",
    },
    {
      label: "Velocity",
      status: sendVelocityStatus === "Limit hit" ? "warn" : "pass",
      detail: `${todaySendCount}/${dailySendLimit} today, ${weeklySendCount}/${weeklySendLimit} this week. ${sendVelocityStatus}.`,
    },
    {
      label: "Offer memory",
      status: "pass",
      detail: `${rememberedAddressCount.toLocaleString()} remembered address${rememberedAddressCount === 1 ? "" : "es"} and ${rememberedParcelCount.toLocaleString()} remembered parcel${rememberedParcelCount === 1 ? "" : "s"}.`,
    },
  ];
  const launchSafetyWarningCount = launchSafetyRows.filter((row) => row.status === "warn").length;
  const reportingRows = React.useMemo(() => trackedOffers
      .map((offer) => ({
        offer,
        property: propertyById.get(offer.propertyId),
        buyer: buyerById.get(offer.buyerId),
      }))
      .filter((row) => row.property && row.buyer),
    [buyerById, propertyById, trackedOffers],
  );
  const reportStatusCounts = React.useMemo(() => reportingRows.reduce<Record<string, number>>((counts, row) => {
    counts[row.offer.status] = (counts[row.offer.status] ?? 0) + 1;
    return counts;
  }, {}), [reportingRows]);
  const reportChannelCounts = React.useMemo(() => reportingRows.reduce<Record<string, number>>((counts, row) => {
    const channel = row.offer.deliveryChannel ?? "unknown";
    counts[channel] = (counts[channel] ?? 0) + 1;
    return counts;
  }, {}), [reportingRows]);
  const reportCountyCounts = React.useMemo(() => [...reportingRows.reduce<Map<string, number>>((counts, row) => {
    const county = row.property?.county || "Unknown";
    counts.set(county, (counts.get(county) ?? 0) + 1);
    return counts;
  }, new Map<string, number>())].sort((a, b) => b[1] - a[1]).slice(0, 5), [reportingRows]);
  const reportAgentCounts = React.useMemo(() => [...reportingRows.reduce<Map<string, number>>((counts, row) => {
    const agent = row.property?.agentName || "Unknown agent";
    counts.set(agent, (counts.get(agent) ?? 0) + 1);
    return counts;
  }, new Map<string, number>())].sort((a, b) => b[1] - a[1]).slice(0, 5), [reportingRows]);
  const sevenDaysAgoIso = React.useMemo(() => {
    const value = new Date(today);
    value.setDate(value.getDate() - 6);
    return value.toISOString().slice(0, 10);
  }, [today]);
  const offersLastSevenDays = React.useMemo(() => reportingRows.filter((row) => row.offer.createdAt.slice(0, 10) >= sevenDaysAgoIso).length, [reportingRows, sevenDaysAgoIso]);
  const totalOfferValue = React.useMemo(() => reportingRows.reduce((total, row) => total + row.offer.price, 0), [reportingRows]);
  const acceptedOrCountered = React.useMemo(() => reportingRows.filter((row) => ["accepted", "countered"].includes(row.offer.status)).length, [reportingRows]);
  const averageDiscount = React.useMemo(() =>
    trackedOffers.length === 0
      ? 0
      : Math.round(
          trackedOffers.reduce((total, offer) => {
            const property = propertyById.get(offer.propertyId);
            return property ? total + offer.price / property.listPrice : total;
          }, 0) / trackedOffers.length * 100,
        ),
    [propertyById, trackedOffers],
  );

  function offerFileName(property: Property) {
    return `${property.mlsId}-${propertyStreetAddress(property).replaceAll(" ", "-")}-contract.pdf`;
  }

  function fullPropertyAddress(property: Property) {
    return [propertyStreetAddress(property), propertyUnitText(property), property.city, property.state ?? "FL", property.zip].filter(Boolean).join(", ");
  }

  function formatStatusTimestamp(value?: string) {
    if (!value) return "Not yet";
    return new Date(value).toLocaleString([], {
      month: "numeric",
      day: "numeric",
      year: "2-digit",
      hour: "numeric",
      minute: "2-digit",
    });
  }

  const recentProductionActivity = React.useMemo(() => [
      ...cloudSyncAudits.map((audit) => ({
        id: `sync-${audit.id}`,
        at: audit.syncedAt,
        title: `${audit.mode === "autosync" ? "Autosync" : "Manual sync"} to Supabase`,
        detail: `${audit.listingCount} listings / ${audit.offerCount} offers / ${audit.memoryCount} memory rows / schema ${audit.schemaVersion}`,
      })),
      ...generatedDocuments.map((document) => {
        const property = propertyById.get(document.propertyId);
        return {
          id: `document-${document.id}`,
          at: document.generatedAt,
          title: `PDF generated: ${property ? fullPropertyAddress(property) : document.fileName}`,
          detail: `${deliveryLabel(document.channel)} / ${document.syncStatus === "uploaded" ? "uploaded to Supabase" : document.syncStatus}`,
        };
      }),
      ...sendEvents.map((event) => {
        const property = propertyById.get(event.propertyId);
        return {
          id: `event-${event.id}`,
          at: event.occurredAt,
          title: `${deliveryLabel(event.channel)} ${labelFromSlug(event.status)}`,
          detail: `${property ? fullPropertyAddress(property) : event.recipientEmail} / ${event.recipientEmail}`,
        };
      }),
    ]
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, 5),
    [cloudSyncAudits, generatedDocuments, propertyById, sendEvents],
  );

  function memoryKeysForProperty(property: Property) {
    return {
      addressKey: normalizeLookup(fullPropertyAddress(property)),
      mlsKey: normalizeLookup(property.mlsId),
      apnKey: normalizeLookup(property.apn),
    };
  }

  function memoryForProperty(property: Property) {
    const keys = memoryKeysForProperty(property);
    const records = new Map<string, OfferMemory>();
    offerMemoryByKey.get(`address:${keys.addressKey}`)?.forEach((record) => records.set(record.id, record));
    if (keys.mlsKey) offerMemoryByKey.get(`mls:${keys.mlsKey}`)?.forEach((record) => records.set(record.id, record));
    if (keys.apnKey) offerMemoryByKey.get(`apn:${keys.apnKey}`)?.forEach((record) => records.set(record.id, record));
    return [...records.values()].sort((a, b) => b.sentAt.localeCompare(a.sentAt));
  }

  function hasTrackedMemoryForProperty(property: Property) {
    const keys = memoryKeysForProperty(property);
    return !!offerMemoryByKey.get(`address:${keys.addressKey}`)?.length || (!!keys.mlsKey && !!offerMemoryByKey.get(`mls:${keys.mlsKey}`)?.length) || (!!keys.apnKey && !!offerMemoryByKey.get(`apn:${keys.apnKey}`)?.length);
  }

  function samePropertyMemoryKeys(a: Property, b: Property) {
    const left = memoryKeysForProperty(a);
    const right = memoryKeysForProperty(b);
    return left.addressKey === right.addressKey || (!!left.mlsKey && left.mlsKey === right.mlsKey) || (!!left.apnKey && left.apnKey === right.apnKey);
  }

  function queueDecisionForProperty(property: Property) {
    const keys = memoryKeysForProperty(property);
    return queueDecisionByKey.get(`property:${property.id}`)
      ?? queueDecisionByKey.get(`address:${keys.addressKey}`)
      ?? (keys.mlsKey ? queueDecisionByKey.get(`mls:${keys.mlsKey}`) : undefined)
      ?? (keys.apnKey ? queueDecisionByKey.get(`apn:${keys.apnKey}`) : undefined);
  }

  function activeQueueDecisionForProperty(property: Property) {
    const decision = queueDecisionForProperty(property);
    if (!decision) return undefined;
    if (decision.status === "review-later" && decision.resumeAt && decision.resumeAt <= today) return undefined;
    return decision;
  }

  function saveQueueDecision(property: Property, status: QueueDecision["status"]) {
    const keys = memoryKeysForProperty(property);
    const decidedAt = new Date().toISOString();
    const decision: QueueDecision = {
      id: `${property.id}-${status}-${decidedAt}`,
      propertyId: property.id,
      addressKey: keys.addressKey,
      mlsKey: keys.mlsKey,
      apnKey: keys.apnKey,
      fullAddress: fullPropertyAddress(property),
      status,
      note: status === "skipped" ? "Skipped from queue" : "Review later",
      decidedAt,
      resumeAt: status === "review-later" ? nextFollowUpDate(buyBox.followUpDays) : undefined,
    };
    setQueueDecisions([decision, ...queueDecisions.filter((item) => item.addressKey !== keys.addressKey && (!keys.mlsKey || item.mlsKey !== keys.mlsKey) && (!keys.apnKey || item.apnKey !== keys.apnKey))]);
  }

  function removeQueueDecision(property: Property) {
    const keys = memoryKeysForProperty(property);
    setQueueDecisions(queueDecisions.filter((item) => item.propertyId !== property.id && item.addressKey !== keys.addressKey && (!keys.mlsKey || item.mlsKey !== keys.mlsKey) && (!keys.apnKey || item.apnKey !== keys.apnKey)));
  }

  function rememberOfferSend(property: Property, buyer: Buyer, offer: Offer, channel: DeliveryChannel) {
    const keys = memoryKeysForProperty(property);
    const sentAt = new Date().toISOString();
    const record: OfferMemory = {
      id: `${offer.id}-${channel}`,
      offerId: offer.id,
      propertyId: property.id,
      mlsId: property.mlsId,
      addressKey: keys.addressKey,
      mlsKey: keys.mlsKey,
      apnKey: keys.apnKey,
      fullAddress: fullPropertyAddress(property),
      agentName: property.agentName,
      agentEmail: property.agentEmail,
      buyerName: buyer.entityName,
      offerPrice: offer.price,
      channel,
      templateName: offer.template,
      sentAt,
    };
    setOfferMemory((records) => [record, ...records.filter((item) => item.id !== record.id)]);
    return record;
  }

  function localDocumentRecord(property: Property, buyer: Buyer, offer: Offer, channel: DeliveryChannel, pdfBase64: string, generatedAt = new Date().toISOString()): GeneratedDocument {
    return {
      id: `${offer.id}-${channel}-pdf`,
      offerId: offer.id,
      propertyId: property.id,
      buyerId: buyer.id,
      fileName: offerFileName(property),
      channel,
      byteSize: base64ToPdfBlob(pdfBase64).size,
      mimeType: "application/pdf",
      generatedAt,
      syncStatus: "local",
    };
  }

  async function saveGeneratedDocumentToSupabase(document: GeneratedDocument, pdfBase64: string): Promise<GeneratedDocument> {
    const client = supabaseClientFromSettings({
      ...settings,
      supabaseProjectUrl: settings.supabaseProjectUrl?.trim() || seededSettings.supabaseProjectUrl,
      supabasePublishableKey: settings.supabasePublishableKey?.trim() || seededSettings.supabasePublishableKey,
    });
    if (!client) return document;
    const { data } = await client.auth.getSession();
    const user = data.session?.user;
    if (!user) return document;

    const storageBucket = "offerflow-contracts";
    const storagePath = `${user.id}/${document.offerId}/${document.fileName}`;
    const nextDocument = { ...document, storageBucket, storagePath };
    try {
      const { error: uploadError } = await client.storage
        .from(storageBucket)
        .upload(storagePath, base64ToPdfBlob(pdfBase64), { contentType: "application/pdf", upsert: true });
      if (uploadError) throw uploadError;
      const uploadedDocument: GeneratedDocument = { ...nextDocument, syncStatus: "uploaded", syncError: "" };
      const { error: tableError } = await client.from("offerflow_generated_documents").upsert({
        user_id: user.id,
        id: uploadedDocument.id,
        offer_id: uploadedDocument.offerId,
        property_id: uploadedDocument.propertyId,
        buyer_id: uploadedDocument.buyerId,
        file_name: uploadedDocument.fileName,
        storage_bucket: uploadedDocument.storageBucket,
        storage_path: uploadedDocument.storagePath,
        mime_type: uploadedDocument.mimeType,
        byte_size: uploadedDocument.byteSize,
        generated_at: uploadedDocument.generatedAt,
        channel: uploadedDocument.channel,
        data: uploadedDocument,
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id,id" });
      if (tableError) return { ...uploadedDocument, syncStatus: "metadata-only" as const, syncError: tableError.message };
      return uploadedDocument;
    } catch (error) {
      return {
        ...nextDocument,
        syncStatus: "metadata-only" as const,
        syncError: error instanceof Error ? error.message : "Could not upload PDF to Supabase Storage.",
      };
    }
  }

  async function recordGeneratedDocument(property: Property, buyer: Buyer, offer: Offer, channel: DeliveryChannel, pdfBase64: string) {
    const localDocument = localDocumentRecord(property, buyer, offer, channel, pdfBase64);
    const savedDocument = await saveGeneratedDocumentToSupabase(localDocument, pdfBase64);
    setGeneratedDocuments((documents) => [savedDocument, ...documents.filter((document) => document.id !== savedDocument.id)]);
    return savedDocument;
  }

  function recordSendEvent(property: Property, buyer: Buyer, offer: Offer, channel: DeliveryChannel, status: SendEvent["status"], documentId?: string, receipt?: GhlSendReceipt) {
    const occurredAt = new Date().toISOString();
    const event: SendEvent = {
      id: `${offer.id}-${channel}-${status}-${occurredAt}`,
      offerId: offer.id,
      propertyId: property.id,
      buyerId: buyer.id,
      channel,
      recipientName: property.agentName,
      recipientEmail: property.agentEmail,
      subject: offer.emailSubject ?? offerSubject(property),
      status,
      documentId,
      ghlContactId: receipt?.contactId,
      ghlOpportunityId: receipt?.opportunityId,
      ghlConversationId: receipt?.conversationId,
      ghlMessageId: receipt?.messageId,
      ghlPipelineName: receipt?.pipelineName,
      ghlStageName: receipt?.stageName,
      ghlDeliveryMode: receipt?.deliveryMode,
      ghlAttachmentCount: receipt?.attachmentCount,
      ghlPayloadAudit: receipt?.payloadAudit,
      ghlRequestedFieldKeys: receipt?.requestedFieldKeys,
      ghlMatchedFieldKeys: receipt?.matchedFieldKeys,
      ghlMissingFieldKeys: receipt?.missingFieldKeys,
      ghlPersistedCustomFieldsCount: receipt?.persistedCustomFieldsCount,
      ghlCustomFieldsVerified: receipt?.customFieldsVerified,
      ghlRepairedCustomFieldsCount: receipt?.repairedCustomFieldsCount,
      controlledTest: receipt?.controlledTest === true || isControlledTestOffer(offer),
      occurredAt,
    };
    setSendEvents((events) => [event, ...events]);
    return event;
  }

  function gmailComposeHref(property: Property, buyer: Buyer, offer: Offer) {
    const base = settings.gmailComposeUrl || "https://mail.google.com/mail/?view=cm&fs=1";
    const url = new URL(base);
    url.searchParams.set("to", property.agentEmail);
    url.searchParams.set("su", offer.emailSubject ?? offerSubject(property));
    url.searchParams.set("body", offer.emailBody ?? offerEmail(property, buyer, offer, settings));
    return url.toString();
  }

  function smsBody(property: Property, offer: Offer) {
    return `Hi ${property.agentName}, The buyer submitted a cash offer for ${propertyStreetAddress(property)}. Offer: ${currency.format(offer.price)}, EMD: ${currency.format(offer.emd)}, close: ${offer.closingDays} days. Please confirm receipt.`;
  }

  function suppressionForProperty(property: Property) {
    const email = property.agentEmail.trim().toLowerCase();
    if (!email) return undefined;
    return agentSuppressionByEmail.get(email);
  }

  function suppressionDetail(suppression?: AgentSuppression) {
    if (!suppression) return "";
    return `${labelFromSlug(suppression.status)} agent: ${labelFromSlug(suppression.reason)}${suppression.note ? ` / ${suppression.note}` : ""}`;
  }

  function suppressionWarningForProperty(property: Property) {
    const suppression = suppressionForProperty(property);
    if (suppression?.status !== "watch") return "";
    return suppressionDetail(suppression);
  }

  function listingDataAgeDays(property: Property) {
    if (!property.sourceImportedAt) return undefined;
    const importedAtMs = new Date(property.sourceImportedAt).getTime();
    const todayMs = new Date(today).getTime();
    if (!Number.isFinite(importedAtMs)) return undefined;
    return Math.max(0, Math.floor((todayMs - importedAtMs) / 86_400_000));
  }

  function listingFreshnessWarningForProperty(property: Property) {
    const ageDays = listingDataAgeDays(property);
    if (ageDays === undefined || ageDays <= LISTING_STALE_WARNING_DAYS) return "";
    return `MLS data is ${ageDays} days old. Re-check status, price, DOM, and listing-agent details before sending.`;
  }

  function listingStatusWarningForProperty(property: Property) {
    if (property.status === "active" || property.status === "back-on-market") return "";
    return `MLS status is ${statusLabel(property.status)}. Verify this listing is still offerable before sending.`;
  }

  function listingWarningsForProperty(property: Property) {
    return [listingFreshnessWarningForProperty(property), listingStatusWarningForProperty(property), suppressionWarningForProperty(property)].filter(Boolean);
  }

  function sendBlockReason(property: Property) {
    const contactLooksInvalid = contactLooksLikeTitleOrEscrow(`${property.agentName} ${property.agentEmail} ${property.agentPhone} ${property.remarks}`, {
      name: property.agentName,
      email: property.agentEmail,
      phone: property.agentPhone,
    });
    if (!property.address.trim()) return "Add the property address before sending.";
    if (!property.county.trim()) return "Add the property county before sending.";
    if (property.listPrice <= 0) return "Add the list price before sending.";
    if (!property.agentName.trim()) return "Add the listing agent name before sending.";
    if (!property.agentEmail.trim()) return "Add the listing agent email before sending.";
    if (emailLooksPlaceholder(property.agentEmail)) return "Replace the placeholder/test listing agent email before sending.";
    if (contactLooksInvalid) return "Verify the contact is the listing agent, not title/escrow, before sending.";
    const contractIssue = contractSendIssues(property)[0];
    if (contractIssue) return `Complete contract field before sending: ${contractIssue}.`;
    const suppression = suppressionForProperty(property);
    if (suppression?.status === "blocked") return `Agent suppressed: ${suppression.reason}. ${suppression.note || "Remove from suppression list before sending."}`;
    return "";
  }

  function offerPriceAtOrAboveList(property: Property, offer: Pick<Offer, "price">) {
    const listPrice = Number(property.listPrice);
    const offerPrice = Number(offer.price);
    return Number.isFinite(listPrice) && listPrice > 0 && Number.isFinite(offerPrice) && offerPrice >= listPrice;
  }

  function hardSendBlockReasons(property: Property, offer: Pick<Offer, "price">, options: { controlledTest?: boolean } = {}) {
    const reasons: string[] = [];
    const listPrice = Number(property.listPrice);
    const offerPrice = Number(offer.price);
    if (!Number.isFinite(offerPrice) || offerPrice <= 0) {
      reasons.push("Enter the manual offer price before sending.");
    } else if (offerPriceAtOrAboveList(property, offer)) {
      reasons.push(`Offer price ${currency.format(offerPrice)} is at or above the ${currency.format(listPrice)} list price. Maintainer rule is no offers at 100% of asking or higher; lower the manual offer before GHL.`);
    }
    if (!options.controlledTest) {
      const duplicateMemory = memoryForProperty(property);
      if (duplicateMemory.length) {
        const latest = duplicateMemory[0];
        reasons.push(`Duplicate offer blocked: OfferFlow already remembers ${duplicateMemory.length} prior send${duplicateMemory.length === 1 ? "" : "s"} for this address, MLS ID, or APN. Latest: ${new Date(latest.sentAt).toLocaleString()} at ${currency.format(latest.offerPrice)}.`);
      }
    }
    return reasons;
  }

  function hardSendBlockMessage(property: Property, offer: Pick<Offer, "price">, options: { controlledTest?: boolean } = {}) {
    return hardSendBlockReasons(property, offer, options).join(" ");
  }

  function recentAgentMemory(property: Property) {
    const agentEmail = property.agentEmail.trim().toLowerCase();
    if (!agentEmail) return [];
    const todayMs = new Date(today).getTime();
    return trackedOfferMemory
      .filter((record) => record.agentEmail.trim().toLowerCase() === agentEmail)
      .map((record) => ({
        record,
        ageDays: Math.max(0, Math.floor((todayMs - new Date(record.sentAt).getTime()) / 86_400_000)),
      }))
      .filter((row) => Number.isFinite(row.ageDays) && row.ageDays <= 30)
      .sort((a, b) => a.ageDays - b.ageDays);
  }

  function offerPreflightChecks(property: Property, buyer: Buyer, offer: Offer) {
    const acceptanceDeadline = isoContractDateForOffer(offer, OFFER_ACCEPTANCE_DAYS);
    const closingDate = isoContractDateForOffer(offer, CONTRACT_CLOSING_DAYS);
    const expectedClosingDate = isoContractDateForOffer({ ...offer, createdAt: offer.createdAt }, CONTRACT_CLOSING_DAYS);
    const offerTemplate = templates.find((item) => item.name === offer.template) ?? selectedTemplate;
    const offerTemplateReviewed = Boolean(
      pdfVisualReview &&
      offerTemplate &&
      pdfVisualReview.templateId === offerTemplate.id &&
      pdfVisualReview.mapFingerprint === templateMapFingerprint(offerTemplate),
    );
    const offerTemplateWarnings = offerTemplate ? templateAuditWarnings(offerTemplate) : ["No offer template selected."];
    const agentMemory = recentAgentMemory(property);
    const agentSevenDayCount = agentMemory.filter((row) => row.ageDays <= 7).length;
    const lastAgentTouch = agentMemory[0];
    const duplicateMemory = memoryForProperty(property);
    const suppression = suppressionForProperty(property);
    const missingContractFields = contractSendIssues(property);
    const template = emailTemplates.find((item) => item.id === offer.emailTemplateId);
    const emailChecks = emailDeliverabilityChecksFor(property, buyer, offer, template).map((check) => ({
      label: `Email ${check.label.toLowerCase()}`,
      status: check.ok ? "ok" as const : "warn" as const,
      detail: check.detail,
    }));
    const checks: PreflightCheck[] = [
      ...emailChecks,
      {
        label: "Contract fields",
        status: missingContractFields.length ? "warn" : "ok",
        detail: missingContractFields.length ? `Missing: ${missingContractFields.join(", ")}` : "APN, legal description, brokerage, and agent phone are ready.",
      },
      {
        label: "Template approval",
        status: offerTemplateReviewed ? "ok" : "warn",
        detail: offerTemplateReviewed && pdfVisualReview
          ? `${offerTemplate?.name ?? offer.template} approved ${new Date(pdfVisualReview.reviewedAt).toLocaleString()}.`
          : `${offerTemplate?.name ?? offer.template} needs visual approval after the latest field-map changes.`,
      },
      {
        label: "PDF field map",
        status: offerTemplateWarnings.length ? "warn" : "ok",
        detail: offerTemplateWarnings.length ? `${offerTemplateWarnings.length} template warning${offerTemplateWarnings.length === 1 ? "" : "s"}: ${offerTemplateWarnings.slice(0, 2).join("; ")}` : `${offerTemplate?.fields.length ?? 0} mapped fields ready.`,
      },
      {
        label: "Acceptance deadline",
        status: acceptanceDeadline === isoContractDateForOffer(offer, 2) ? "ok" : "warn",
        detail: `${acceptanceDeadline} (48 hours from send date)`,
      },
      {
        label: "Closing date",
        status: closingDate === expectedClosingDate && offer.closingDays === CONTRACT_CLOSING_DAYS ? "ok" : "warn",
        detail: `${closingDate} (${CONTRACT_CLOSING_DAYS} days from send date)`,
      },
      {
        label: "Earnest money",
        status: offer.emd > 0 ? "ok" : "warn",
        detail: currency.format(offer.emd),
      },
      {
        label: "HOA addendum",
        status: propertyHasHoa(property) ? "warn" : "ok",
        detail: propertyHasHoa(property) ? "HOA detected; addendum checkbox will be marked" : "No HOA detected; addendum checkbox stays blank",
      },
      {
        label: "Listing contact",
        status: contactLooksLikeTitleOrEscrow(`${property.agentName} ${property.agentEmail} ${property.agentPhone} ${property.remarks}`, {
          name: property.agentName,
          email: property.agentEmail,
          phone: property.agentPhone,
        }) || emailLooksPlaceholder(property.agentEmail)
          ? "warn"
          : "ok",
        detail: emailLooksPlaceholder(property.agentEmail) ? `${property.agentName} / ${property.agentEmail || "missing email"} looks like test or placeholder data` : `${property.agentName} / ${property.agentEmail}`,
      },
      {
        label: "Listing freshness",
        status: listingFreshnessWarningForProperty(property) ? "warn" : "ok",
        detail: listingFreshnessWarningForProperty(property) || (property.sourceImportedAt ? `MLS data imported ${listingDataAgeDays(property) ?? 0} day${(listingDataAgeDays(property) ?? 0) === 1 ? "" : "s"} ago.` : "No MLS import timestamp on this listing."),
      },
      {
        label: "MLS status",
        status: listingStatusWarningForProperty(property) ? "warn" : "ok",
        detail: listingStatusWarningForProperty(property) || `${statusLabel(property.status)} listing.`,
      },
      {
        label: "Suppression list",
        status: suppression ? "warn" : "ok",
        detail: suppression ? `${suppression.status.toUpperCase()}: ${suppression.reason}${suppression.note ? ` / ${suppression.note}` : ""}` : "Agent is not suppressed.",
      },
      {
        label: "Prior offer memory",
        status: duplicateMemory.length ? "stop" : "ok",
        detail: duplicateMemory.length
          ? `${duplicateMemory.length} prior send${duplicateMemory.length === 1 ? "" : "s"} remembered for this address, MLS ID, or APN. Live resend is blocked.`
          : "No prior sends remembered for this address, MLS ID, or APN.",
      },
      {
        label: "Agent frequency",
        status: agentSevenDayCount >= 3 || (lastAgentTouch?.ageDays ?? 99) <= 1 ? "warn" : "ok",
        detail: agentMemory.length
          ? `${agentSevenDayCount} send${agentSevenDayCount === 1 ? "" : "s"} to this agent in 7 days; latest ${lastAgentTouch?.ageDays === 0 ? "today" : `${lastAgentTouch?.ageDays} day${lastAgentTouch?.ageDays === 1 ? "" : "s"} ago`}.`
          : "No recent sends remembered for this agent.",
      },
      {
        label: "Send velocity",
        status: todaySendCount + 1 > dailySendLimit || weeklySendCount + 1 > weeklySendLimit ? "warn" : "ok",
        detail: `${todaySendCount + 1}/${dailySendLimit} today after this send; ${weeklySendCount + 1}/${weeklySendLimit} in 7 days.`,
      },
      {
        label: "Buyer signature",
        status: buyer.signature.trim() && buyer.signer.trim() ? "ok" : "warn",
        detail: `${buyer.signer} using ${buyer.signatureStyle ?? "script"} signature`,
      },
      {
        label: "Offer math",
        status: property.listPrice > 0 && offer.price > 0 && offer.price < property.listPrice ? "ok" : "stop",
        detail: offerPriceAtOrAboveList(property, offer)
          ? `${currency.format(offer.price)} vs ${currency.format(property.listPrice)} list. Hard stop: no 100% of asking or higher.`
          : `${currency.format(offer.price)} vs ${currency.format(property.listPrice)} list`,
      },
    ];
    return checks;
  }

  function offerPriceForProperty(property: Property) {
    if (offerPriceManuallyEdited) return Number(offerDraft.price);
    return Math.round(property.listPrice * (buyBox.offerPercent / 100));
  }

  function earnestMoneyForOffer(property: Property) {
    const template = templates.find((item) => item.name === offerDraft.template) ?? selectedTemplate;
    const configured = Number(template?.earnestMoneyDeposit ?? offerDraft.emd ?? primaryBuyer?.defaultEmd ?? 1000);
    if (template?.emdType === "Percent of Purchase Price") {
      return Math.round(offerPriceForProperty(property) * (configured / 100));
    }
    return configured;
  }

  function ghlPayload(property: Property, buyer: Buyer, offer: Offer, pdfBase64?: string) {
    const offerCreatedAt = offer.createdAt || new Date().toISOString();
    const subject = offer.emailSubject ?? offerSubject(property);
    const emailBody = offer.emailBody ?? offerEmail(property, buyer, offer, settings);
    const acceptanceDeadline = isoContractDateForOffer(offer, OFFER_ACCEPTANCE_DAYS);
    const closingDate = isoContractDateForOffer(offer, CONTRACT_CLOSING_DAYS);
    const inspectionEndDate = isoContractDateForOffer(offer, offer.inspectionDays);
    const offergunContactShape = {
      id: offer.id,
      user_id: "offerflow-local",
      buyer_name: buyer.entityName,
      created_at: offerCreatedAt,
      list_price: property.listPrice,
      list_price_formatted: plainNumber.format(property.listPrice),
      offer_price: offer.price,
      offer_price_formatted: plainNumber.format(offer.price),
      emd: offer.emd,
      emd_formatted: currency.format(offer.emd),
      inspection_days: offer.inspectionDays,
      closing_days: offer.closingDays,
      offer_expires_at: acceptanceDeadline,
      closing_date: closingDate,
      inspection_period_end_date: inspectionEndDate,
      listing_agent_email: property.agentEmail,
      listing_id: property.id,
      mls_id: property.mlsId,
      template_name: "FL Purchase Agreement",
      template_id: "far-bar-as-is-7",
      buyer_id: buyer.id,
      mode: offer.deliveryChannel ?? "gohighlevel",
      full_address: fullPropertyAddress(property),
      address: propertyStreetAddress(property),
      city: property.city,
      unit: property.unit ?? "",
      state: property.state ?? "FL",
      zip: property.zip ?? "",
      county: property.county,
      listing_agent_name: property.agentName,
      listing_agent_phone: property.agentPhone,
      listing_agent_firm: property.brokerage ?? "",
      manual_listing_blob: null,
      notes: offer.notes || null,
      offer_status: "offer_sent",
      price_type: offer.priceType ?? null,
      email_subject: subject,
      ghl_opportunity_id: null,
      ghl_pipeline_id: null,
    };

    return {
      source: "OfferFlow",
      action: "send_offer",
      createdAt: offerCreatedAt,
      offergunContactShape,
      sender: {
        name: settings.sabrinaName,
        email: settings.sabrinaEmail,
        replyTo: settings.sabrinaEmail,
        phone: settings.sabrinaPhone || seededSettings.sabrinaPhone,
        title: settings.sabrinaTitle || "LICENSED REAL ESTATE AGENT",
        brokerage: settings.sabrinaBrokerage || "PRESTIGE GLOBAL REALTY",
        tagline: settings.sabrinaTagline || "\"Your trusted partner in South Florida real estate.\"",
      },
      contact: {
        name: property.agentName,
        email: property.agentEmail,
        phone: property.agentPhone,
        company: property.brokerage ?? "",
      },
      property: {
        id: property.id,
        mlsId: property.mlsId,
        fullAddress: offergunContactShape.full_address,
        address: propertyStreetAddress(property),
        unit: propertyUnitText(property),
        city: property.city,
        county: property.county,
        state: property.state ?? "FL",
        zip: property.zip ?? "",
        apn: property.apn ?? "",
        legalDescription: property.legalDescription ?? "",
        hoaName: property.hoaName ?? "",
        hoaDetected: propertyHasHoa(property),
        brokerage: property.brokerage ?? "",
        listPrice: property.listPrice,
        arv: property.arv ?? 0,
        mao: property.mao ?? 0,
        analysisNotes: property.analysisNotes ?? "",
        beds: property.beds,
        baths: property.baths,
        sqft: property.sqft,
        status: property.status,
        dom: property.dom,
        remarks: property.remarks,
      },
      buyer: {
        id: buyer.id,
        type: buyer.buyerType ?? "Individual",
        name: buyer.entityName,
        signer: buyer.signer,
        email: buyer.email,
      },
      offer: {
        id: offer.id,
        price: offer.price,
        priceFormatted: currency.format(offer.price),
        emd: offer.emd,
        emdFormatted: currency.format(offer.emd),
        closingDays: offer.closingDays,
        inspectionDays: offer.inspectionDays,
        expiresAt: acceptanceDeadline,
        closingDate,
        inspectionEndDate,
        template: offer.template,
        templateName: offer.template,
        deliveryChannel: offer.deliveryChannel,
        status: offer.status,
        createdAt: offerCreatedAt,
        followUpAt: offer.followUpAt ?? "",
        notes: offer.notes,
      },
      message: {
        subject,
        emailBody,
        smsBody: smsBody(property, offer),
      },
      contract: pdfBase64
        ? {
            fileName: offerFileName(property),
            mimeType: "application/pdf",
            base64: pdfBase64,
          }
        : undefined,
    };
  }

  function ghlPayloadAudit(payload: ReturnType<typeof ghlPayload>): GhlPayloadAudit {
    return {
      source: payload.source,
      action: payload.action,
      subject: payload.message.subject,
      contactName: payload.contact.name,
      contactEmail: payload.contact.email,
      propertyAddress: payload.property.fullAddress,
      mlsId: payload.property.mlsId,
      county: payload.property.county,
      listPrice: payload.property.listPrice,
      offerPrice: payload.offer.price,
      earnestMoney: payload.offer.emd,
      expiresAt: payload.offer.expiresAt,
      closingDate: payload.offer.closingDate,
      inspectionEndDate: payload.offer.inspectionEndDate,
      templateName: payload.offer.templateName,
      hasPdf: !!payload.contract?.base64,
    };
  }

  async function runGhlSendSafetyCheck(property: Property, buyer: Buyer, offer: Offer, options: { controlledTest?: boolean } = {}) {
    const response = await fetch("/api/ghl/send-offer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        settings: {
          apiToken: settings.ghlApiToken?.trim(),
          locationId: settings.ghlLocationId?.trim(),
          pipelineName: settings.ghlPipelineName?.trim(),
          stageName: settings.ghlStageName?.trim(),
        },
        payload: ghlPayload(property, buyer, offer),
        controlledTest: !!options.controlledTest,
        safetyCheckOnly: true,
      }),
    });
    const result = (await response.json().catch(() => ({}))) as { message?: string };
    if (!response.ok) throw new Error(result.message ?? "GHL send safety check failed.");
  }

  async function runProductionDuplicateMemoryCheck(property: Property, buyer: Buyer, offer: Offer, options: { controlledTest?: boolean } = {}) {
    if (options.controlledTest) return;
    const response = await fetch("/api/supabase/production", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "duplicate_check",
        ownerEmail: settings.supabaseSyncEmail || seededSettings.supabaseSyncEmail,
        payload: ghlPayload(property, buyer, offer),
      }),
    });
    const result = (await response.json().catch(() => ({}))) as { ok?: boolean; duplicate?: boolean; message?: string };
    if (!response.ok || result.duplicate || result.ok === false) {
      throw new Error(result.message ?? "Production duplicate shield could not verify this property. Send is locked until the production memory check passes.");
    }
  }

  function ghlFieldPreviewValue(value: unknown) {
    if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
    if (typeof value === "boolean") return value ? "Yes" : "No";
    return value == null ? "" : String(value).trim();
  }

  function isConditionallyBlankGhlDetail(row: GhlOpportunityFieldPreview) {
    return ["offer_pipeline_unit", "property_unit", "hoa_name", "arv", "mao", "analysis_notes"].includes(row.field);
  }

  function opportunityFieldPreviewRows(payload: ReturnType<typeof ghlPayload>): GhlOpportunityFieldPreview[] {
    const shape = payload.offergunContactShape;
    const requiredEntries: Array<[string, string, unknown]> = [
      ["offer_pipeline_listing_agent_firm", "Listing agent firm", shape.listing_agent_firm],
      ["offer_pipeline_listing_agent_phone", "Listing agent phone", shape.listing_agent_phone],
      ["offer_pipeline_county", "County", shape.county],
      ["offer_pipeline_template_name", "Template name", shape.template_name],
      ["offer_pipeline_mls_id", "MLS ID", shape.mls_id],
      ["offer_pipeline_listing_agent_name", "Listing agent name", shape.listing_agent_name],
      ["offer_pipeline_list_price", "List price", shape.list_price],
      ["offer_pipeline_buyer_name", "Buyer name", shape.buyer_name],
      ["offer_pipeline_list_price_formatted", "List price formatted", shape.list_price_formatted],
      ["offer_pipeline_listing_agent_email", "Listing agent email", shape.listing_agent_email],
      ["offer_pipeline_zip", "ZIP", shape.zip],
      ["offer_pipeline_state", "State", shape.state],
      ["offer_pipeline_address", "Street address", shape.address],
      ["offer_pipeline_full_address", "Full address", shape.full_address],
      ["offer_pipeline_city", "City", shape.city],
      ["offer_pipeline_offer_price_formatted", "Offer price formatted", shape.offer_price_formatted],
      ["offer_pipeline_offer_price", "Offer price", shape.offer_price],
    ];
    const detailEntries: Array<[string, string, unknown]> = [
      ["property_address", "Property address", payload.property.fullAddress],
      ["property_street_address", "Property street address", payload.property.address],
      ["offer_pipeline_unit", "Unit", shape.unit],
      ["property_unit", "Property unit", payload.property.unit],
      ["property_city", "Property city", payload.property.city],
      ["property_state", "Property state", payload.property.state],
      ["property_zip", "Property ZIP", payload.property.zip],
      ["property_county", "Property county", payload.property.county],
      ["apn_folio", "APN / folio", payload.property.apn],
      ["legal_description", "Legal description", payload.property.legalDescription],
      ["listing_status", "Listing status", payload.property.status],
      ["days_on_market", "Days on market", payload.property.dom],
      ["hoa_status", "HOA status", payload.property.hoaDetected ? "HOA detected" : "No HOA detected"],
      ["hoa_name", "HOA name", payload.property.hoaName],
      ["listing_agent", "Listing agent", payload.contact.name],
      ["listing_agent_email", "Listing agent email", payload.contact.email],
      ["listing_agent_phone", "Listing agent phone", payload.contact.phone],
      ["listing_brokerage", "Listing brokerage", payload.contact.company],
      ["offer_price", "Offer price", payload.offer.price],
      ["list_price", "List price", payload.property.listPrice],
      ["arv", "ARV", payload.property.arv],
      ["mao", "MAO", payload.property.mao],
      ["analysis_notes", "Analysis notes", payload.property.analysisNotes],
      ["earnest_deposit", "Earnest deposit", payload.offer.emd],
      ["offer_expiration_date", "Offer expiration date", payload.offer.expiresAt],
      ["close_of_escrow", "Close of escrow", payload.offer.closingDate],
      ["inspection_period_end_date", "Inspection period end date", payload.offer.inspectionEndDate],
      ["inspection_days", "Inspection days", payload.offer.inspectionDays],
      ["closing_days", "Closing days", payload.offer.closingDays],
      ["bedrooms", "Bedrooms", payload.property.beds],
      ["bathrooms", "Bathrooms", payload.property.baths],
      ["square_footage", "Square footage", payload.property.sqft],
      ["buyer_name", "Buyer name", payload.buyer.name],
      ["email_subject", "Email subject", payload.message.subject],
      [
        "additional_terms",
        "Additional terms",
        [
          "Buyer waives appraisal contingency.",
          `Earnest Money Timing: Buyer's Initial Deposit of ${contractMoney.format(Math.max(0, Number(payload.offer.emd) || 0))} is due within three (3) business days after the inspection period expires.`,
        ].join("\n"),
      ],
    ];
    const toPreview = (group: GhlOpportunityFieldPreview["group"], required: boolean) => ([field, label, rawValue]: [string, string, unknown]) => {
      const value = ghlFieldPreviewValue(rawValue);
      return {
        group,
        field,
        label,
        value,
        required,
        status: value ? "ready" : "missing",
      } satisfies GhlOpportunityFieldPreview;
    };
    return [
      ...requiredEntries.map(toPreview("required", true)),
      ...detailEntries.map(toPreview("detail", false)),
    ];
  }

  function ghlPreviewRowsForCurrentDraft() {
    const dryRunProperty = dryRunReadyProperty();
    if (!dryRunProperty || !primaryBuyer) return [] as GhlOpportunityFieldPreview[];
    const offer = buildOfferDraft(dryRunProperty, primaryBuyer, "draft", "gohighlevel");
    return opportunityFieldPreviewRows(ghlPayload(dryRunProperty, primaryBuyer, offer));
  }

  function buildOfferDraft(property: Property, buyer: Buyer, status: OfferStatus = "draft", deliveryChannel: DeliveryChannel = offerDraft.deliveryChannel) {
    const now = new Date().toISOString();
    const emailTemplate = emailTemplates.find((template) => template.id === offerDraft.emailTemplateId) ?? selectedEmailTemplate;
    const renderedEmail = emailTemplate
      ? renderEmailTemplate(emailTemplate, property, buyer, offerDraft, settings)
      : undefined;
    const usesOfferPipelinePrimaryCopy = emailTemplate?.id === "email-clean-cash";
    const emailSubject = usesOfferPipelinePrimaryCopy
      ? offerSubject(property)
      : deliverabilitySubject(renderedEmail?.subject, property);
    const emailBody = usesOfferPipelinePrimaryCopy
      ? offergunPrimaryBody(property, settings)
      : deliverabilityBody(renderedEmail?.body, property, offerDraft, settings);
    return {
      id: crypto.randomUUID(),
      propertyId: property.id,
      buyerId: buyer.id,
      price: offerPriceForProperty(property),
      priceType: offerDraft.priceType,
      emd: earnestMoneyForOffer(property),
      closingDays: CONTRACT_CLOSING_DAYS,
      inspectionDays: Number(offerDraft.inspectionDays),
      template: offerDraft.template,
      generateMode: offerDraft.generateMode,
      deliveryChannel,
      overrides: offerDraft.overrides,
      emailTemplateId: emailTemplate?.id,
      emailSubject,
      emailBody,
      notes: offerDraft.notes,
      status,
      createdAt: now,
      sentAt: status === "sent" ? now : undefined,
    } satisfies Offer;
  }

  async function openContractReview(property: Property, buyer: Buyer, offer: Offer) {
    setContractReviewStatus("building");
    setContractReviewError("");
    try {
      const template = templates.find((item) => item.name === offer.template) ?? templates[0];
      const pdfBytes = await buildContractPdf(template, property, buyer, offer, settings);
      const pdfBuffer = new ArrayBuffer(pdfBytes.byteLength);
      new Uint8Array(pdfBuffer).set(pdfBytes);
      const url = URL.createObjectURL(new Blob([pdfBuffer], { type: "application/pdf" }));
      const pdfBase64 = arrayBufferToBase64(pdfBuffer);
      if (contractReviewUrlRef.current) URL.revokeObjectURL(contractReviewUrlRef.current);
      contractReviewUrlRef.current = url;
      setContractReview({
        url,
        pdfBase64,
        fileName: offerFileName(property),
        offer,
        property,
        buyer,
        generatedAt: new Date().toISOString(),
      });
      setContractReviewStatus("idle");
    } catch (error) {
      setContractReviewStatus("error");
      setContractReviewError(friendlyGenerationError(error, "Could not generate contract preview."));
    }
  }

  async function buildContractBase64(property: Property, buyer: Buyer, offer: Offer) {
    const template = templates.find((item) => item.name === offer.template) ?? templates[0];
    const pdfBytes = await buildContractPdf(template, property, buyer, offer, settings);
    const pdfBuffer = new ArrayBuffer(pdfBytes.byteLength);
    new Uint8Array(pdfBuffer).set(pdfBytes);
    return arrayBufferToBase64(pdfBuffer);
  }

  function buildContractQaOffer(property: Property, buyer: Buyer, offerPrice: number) {
    const now = new Date().toISOString();
    return {
      id: `qa-offer-${property.id}-${now.replace(/[^0-9]/g, "")}`,
      propertyId: property.id,
      buyerId: buyer.id,
      price: offerPrice,
      priceType: "exact",
      emd: selectedTemplate?.earnestMoneyDeposit ?? buyer.defaultEmd ?? 1000,
      closingDays: CONTRACT_CLOSING_DAYS,
      inspectionDays: settings.defaultInspectionDays,
      template: selectedTemplate?.name ?? settings.defaultTemplate,
      generateMode: "manual",
      deliveryChannel: "download",
      emailTemplateId: selectedEmailTemplateId,
      status: "draft",
      createdAt: now,
      notes: "Internal PDF QA only. Do not send.",
    } satisfies Offer;
  }

  function templateHasSource(template: ContractTemplate, source: string, page?: number) {
    return template.fields.some((field) => field.source === source && (page ? field.page === page : true));
  }

  function contractQaChecks(property: Property, buyer: Buyer, offer: Offer, expectedHoa: boolean, template: ContractTemplate) {
    const buyerBrokerName = valueForSource("broker.buyerName", property, buyer, offer, settings);
    const buyerBrokerOffice = valueForSource("broker.buyerLicense", property, buyer, offer, settings);
    const listingBrokerName = valueForSource("broker.sellerName", property, buyer, offer, settings);
    const listingBrokerOffice = valueForSource("broker.sellerLicense", property, buyer, offer, settings);
    const additionalTerms = valueForSource("contract.additionalTermsBody", property, buyer, offer, settings);
    const hoaMarked = valueForSource("checkbox.hoaRider", property, buyer, offer, settings) === "X";
    const expectedAcceptanceDate = contractDateForOffer(offer, OFFER_ACCEPTANCE_DAYS);
    const expectedClosingDate = contractDateForOffer(offer, CONTRACT_CLOSING_DAYS);
    const expectedInspectionDate = contractDateForOffer(offer, offer.inspectionDays);
    const mappedPage13Sources = ["broker.buyerName", "broker.buyerLicense", "broker.sellerName", "broker.sellerLicense"].filter((source) => templateHasSource(template, source, 13));
    const mappedCoreSources = ["property.address", "property.county", "property.apn", "property.legalDescription"].filter((source) => templateHasSource(template, source));
    const additionalTermsHasWrongDeposit = offer.emd !== 5000 && /\$\s*_?5,?000/i.test(additionalTerms);

    return [
      {
        label: "Effective date updates daily",
        status: valueForSource("contract.effectiveDate", property, buyer, offer, settings) === formatContractDate(offerContractBaseDate(offer)) && templateHasSource(template, "contract.effectiveDate") ? "ok" : "warn",
        detail: `${formatContractDate(offerContractBaseDate(offer))} from the offer create/send date.`,
      },
      {
        label: "Acceptance deadline",
        status: valueForSource("contract.acceptanceDeadline", property, buyer, offer, settings) === expectedAcceptanceDate && templateHasSource(template, "contract.acceptanceDeadline") ? "ok" : "warn",
        detail: `${expectedAcceptanceDate} (48 hours from ${formatContractDate(offerContractBaseDate(offer))})`,
      },
      {
        label: "Closing date",
        status: valueForSource("contract.closingDate", property, buyer, offer, settings) === expectedClosingDate && templateHasSource(template, "contract.closingDate") ? "ok" : "warn",
        detail: `${expectedClosingDate} (${CONTRACT_CLOSING_DAYS} days from send date)`,
      },
      {
        label: "Inspection end date",
        status: valueForSource("offer.inspectionDate", property, buyer, offer, settings) === expectedInspectionDate && templateHasSource(template, "offer.inspectionDate") ? "ok" : "warn",
        detail: `${expectedInspectionDate} (${offer.inspectionDays} days from send date)`,
      },
      {
        label: "EMD in contract terms",
        status: additionalTerms.includes(contractMoney.format(offer.emd)) && !additionalTermsHasWrongDeposit && templateHasSource(template, "contract.additionalTermsBody", 12) ? "ok" : "warn",
        detail: `${currency.format(offer.emd)} must appear in the page 12 deposit timing clause; stale $5,000 text must not remain.`,
      },
      {
        label: "HOA rider checkbox",
        status: hoaMarked === expectedHoa && templateHasSource(template, "checkbox.hoaRider", 11) ? "ok" : "warn",
        detail: expectedHoa ? "HOA present; page 11 checkbox should be marked." : "No real HOA detected; page 11 checkbox should stay blank.",
      },
      {
        label: "Address / county / APN",
        status: propertyStreetAddress(property) && property.county && property.apn && property.legalDescription && mappedCoreSources.length === 4 ? "ok" : "warn",
        detail: `${propertyStreetAddress(property)} / ${property.county} / ${property.apn || "APN missing"} / ${mappedCoreSources.length}/4 core property fields mapped`,
      },
      {
        label: "Page 13 broker details",
        status: buyerBrokerName.split(/\s+/).length >= 2 && buyerBrokerOffice && listingBrokerName && listingBrokerOffice && mappedPage13Sources.length === 4 ? "ok" : "warn",
        detail: `${buyerBrokerName || "buyer broker missing"} / ${buyerBrokerOffice || "buyer office missing"} / ${listingBrokerName || "listing agent missing"} / ${listingBrokerOffice || "listing office missing"} / ${mappedPage13Sources.length}/4 page 13 fields mapped`,
      },
      {
        label: "Buyer signature and initials",
        status: Boolean((buyer.signature || buyer.signer).trim()) && templateHasSource(template, "buyer.signature") && templateHasSource(template, "buyer.initials") ? "ok" : "warn",
        detail: `${buyer.signature || buyer.signer}; signature and page initials boxes must both be mapped.`,
      },
      {
        label: "Full 13-page map",
        status: template.fields.length >= farBarFullFields.length ? "ok" : "warn",
        detail: `${template.fields.length} mapped boxes across ${new Set(template.fields.map((field) => field.page)).size} pages.`,
      },
    ] satisfies ContractQaResult["checks"];
  }

  async function buildContractQaResult(scenario: (typeof contractQaScenarios)[number]) {
    const buyer = primaryBuyer ?? seededBuyers[0];
    const template = selectedTemplate ?? seededTemplates[0];
    const generatedAt = new Date().toISOString();
    const property = { ...scenario.property, id: `${scenario.property.id}-${generatedAt.replace(/[^0-9]/g, "")}` };
    const offer = buildContractQaOffer(property, buyer, scenario.offerPrice);
    const pdfBytes = await buildContractPdf(template, property, buyer, offer, settings);
    const pdfBuffer = new ArrayBuffer(pdfBytes.byteLength);
    new Uint8Array(pdfBuffer).set(pdfBytes);
    return {
      scenarioName: scenario.name,
      pdfBase64: arrayBufferToBase64(pdfBuffer),
      fileName: `qa-${scenario.id}-far-bar-contract.pdf`,
      property,
      buyer,
      offer,
      generatedAt,
      checks: contractQaChecks(property, buyer, offer, scenario.expectedHoa, template),
      templateWarnings: templateAuditWarnings(template),
    } satisfies ContractQaResult;
  }

  async function runContractQa() {
    const scenario = contractQaScenarios.find((item) => item.id === selectedQaScenarioId) ?? contractQaScenarios[0];
    setContractQaStatus("building");
    setContractQaMessage("");
    try {
      const result = await buildContractQaResult(scenario);
      const warningCount = result.checks.filter((check) => check.status === "warn").length + result.templateWarnings.length;
      setContractQaResult(result);
      setContractQaSummary({
        scenarioCount: 1,
        passedCount: warningCount ? 0 : 1,
        warningCount,
        checkedAt: new Date().toISOString(),
      });
      setContractQaStatus("idle");
      setContractQaMessage(`QA generated for ${scenario.name}. This did not log or send an offer.`);
    } catch (error) {
      setContractQaStatus("error");
      setContractQaMessage(friendlyGenerationError(error, "Could not generate QA contract."));
    }
  }

  async function runAllContractQa() {
    setContractQaStatus("building");
    setContractQaMessage("Running all PDF QA scenarios...");
    try {
      const results: ContractQaResult[] = [];
      for (const scenario of contractQaScenarios) {
        results.push(await buildContractQaResult(scenario));
      }
      const firstIssue = results.find((result) => result.checks.some((check) => check.status === "warn") || result.templateWarnings.length > 0);
      setContractQaResult(firstIssue ?? results[0]);
      setContractQaStatus("idle");
      const warningCount = results.reduce((total, result) => total + result.checks.filter((check) => check.status === "warn").length + result.templateWarnings.length, 0);
      const passedCount = results.filter((result) => result.checks.every((check) => check.status === "ok") && result.templateWarnings.length === 0).length;
      setContractQaSummary({
        scenarioCount: results.length,
        passedCount,
        warningCount,
        checkedAt: new Date().toISOString(),
      });
      setContractQaMessage(
        warningCount
          ? `Ran ${results.length} QA scenarios and found ${warningCount} warning${warningCount === 1 ? "" : "s"}. Showing the first scenario that needs attention.`
          : `All ${results.length} PDF QA scenarios passed. No offers were logged or sent.`,
      );
    } catch (error) {
      setContractQaStatus("error");
      setContractQaMessage(friendlyGenerationError(error, "Could not run all PDF QA scenarios."));
    }
  }

  function openContractQaPdf() {
    if (!contractQaResult?.pdfBase64) return;
    const url = URL.createObjectURL(base64ToPdfBlob(contractQaResult.pdfBase64));
    window.open(url, "_blank", "noopener,noreferrer");
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  function downloadContractQaPdf() {
    if (!contractQaResult?.pdfBase64) return;
    downloadBlob(contractQaResult.fileName, base64ToPdfBlob(contractQaResult.pdfBase64));
  }

  function markContractQaVisuallyReviewed() {
    if (!contractQaResult || !selectedTemplate) return;
    const warningCount = contractQaResult.checks.filter((check) => check.status === "warn").length + contractQaResult.templateWarnings.length + (contractQaSummary?.warningCount ?? 0);
    if (warningCount > 0) {
      setContractQaStatus("error");
      setContractQaMessage("Visual signoff is locked until all PDF QA warnings are cleared.");
      return;
    }
    const reviewedAt = new Date().toISOString();
    const review: PdfVisualReview = {
      reviewedAt,
      templateId: selectedTemplate.id,
      templateName: selectedTemplate.name,
      templateVersion: selectedTemplate.version,
      mapFingerprint: templateMapFingerprint(selectedTemplate),
      scenarioName: contractQaResult.scenarioName,
      fileName: contractQaResult.fileName,
      reviewer: "OfferFlow operator",
      note: "Rendered PDF was opened/reviewed after automated QA passed. No real offer was sent by this signoff.",
      qaCheckedAt: contractQaSummary?.checkedAt,
    };
    setPdfVisualReview(review);
    setContractQaStatus("idle");
    setContractQaMessage(`Visual PDF review saved for ${selectedTemplate.name} at ${new Date(reviewedAt).toLocaleString()}.`);
  }

  function approveCurrentTemplateMap(note = "Checkbox placement approved after visual review after visual review.") {
    if (!selectedTemplate) return;
    const reviewedAt = new Date().toISOString();
    const review: PdfVisualReview = {
      reviewedAt,
      templateId: selectedTemplate.id,
      templateName: selectedTemplate.name,
      templateVersion: selectedTemplate.version,
      mapFingerprint: templateMapFingerprint(selectedTemplate),
      scenarioName: contractQaResult?.scenarioName ?? "Manual template map approval",
      fileName: contractQaResult?.fileName ?? selectedTemplate.pdfFileName,
      reviewer: "Reviewer",
      note,
      qaCheckedAt: contractQaSummary?.checkedAt,
    };
    setPdfVisualReview(review);
    const snapshot: VaultSnapshot = {
      ...createVaultSnapshot(),
      exportedAt: reviewedAt,
      pdfVisualReview: review,
    };
    void saveLocalBackendVault("template map visual approval", snapshot);
    setContractQaStatus("idle");
    setContractQaMessage(`Approved and locked ${selectedTemplate.name} field map at ${new Date(reviewedAt).toLocaleString()}.`);
  }

  function clearCurrentTemplateMapApproval() {
    if (!pdfVisualReview) return;
    const clearedAt = new Date().toISOString();
    setPdfVisualReview(null);
    const snapshot: VaultSnapshot = {
      ...createVaultSnapshot(),
      exportedAt: clearedAt,
      pdfVisualReview: null,
    };
    void saveLocalBackendVault("template map approval cleared", snapshot);
    setContractQaMessage("Template map approval was cleared. Bulk FAR/BAR map import is available again.");
  }

  function exportPdfVisualReviewChecklist() {
    if (!contractQaResult || !selectedTemplate) return;
    const headers = ["item", "status", "detail"];
    const rows = [
      ["template", selectedTemplate.name, `${selectedTemplate.pdfFileName} / ${selectedTemplate.version}`],
      ["mapFingerprint", templateMapFingerprint(selectedTemplate), `${selectedTemplate.fields.length} mapped fields`],
      ["scenario", contractQaResult.scenarioName, contractQaResult.fileName],
      ["visualReview", pdfVisualReviewCurrent ? "current" : "pending", pdfVisualReview?.reviewedAt ? `Last reviewed ${new Date(pdfVisualReview.reviewedAt).toLocaleString()}` : "No current visual signoff"],
      ...contractQaResult.checks.map((check) => [check.label, check.status, check.detail]),
      ...contractQaResult.templateWarnings.map((warning) => ["Map warning", "warn", warning]),
      ["operatorReminder", "manual", "Open the PDF and visually inspect pages 1, 2, 11, 12, and 13 before marking reviewed."],
    ];
    downloadText("offerflow-pdf-visual-review-checklist.csv", [headers.map(csvEscape).join(","), ...rows.map((row) => row.map(csvEscape).join(","))].join("\n"), "text/csv");
  }

  function closeContractReview() {
    if (contractReviewUrlRef.current) URL.revokeObjectURL(contractReviewUrlRef.current);
    contractReviewUrlRef.current = "";
    setContractReview(null);
    setContractReviewStatus("idle");
    setContractReviewError("");
  }

  async function openSendPreview(property: Property, buyer: Buyer, channel: "gmail" | "gohighlevel", sourceOffer?: Offer) {
    const blockReason = sendBlockReason(property);
    if (blockReason) {
      setIntegrationStatus("error");
      setIntegrationMessage(blockReason);
      return;
    }
    selectProperty(property);
    const draftOffer = buildOfferDraft(property, buyer, "draft", channel);
    const offer = sourceOffer
      ? {
          ...draftOffer,
          price: sourceOffer.price,
          priceType: sourceOffer.priceType,
          emd: sourceOffer.emd,
          closingDays: sourceOffer.closingDays,
          inspectionDays: sourceOffer.inspectionDays,
          template: sourceOffer.template,
          generateMode: sourceOffer.generateMode,
          overrides: sourceOffer.overrides,
          emailTemplateId: sourceOffer.emailTemplateId,
          emailSubject: sourceOffer.emailSubject ?? draftOffer.emailSubject,
          emailBody: sourceOffer.emailBody ?? draftOffer.emailBody,
          notes: sourceOffer.notes,
        }
      : draftOffer;
    const hardBlockMessage = hardSendBlockMessage(property, offer);
    if (hardBlockMessage) {
      setIntegrationStatus("error");
      setIntegrationMessage(hardBlockMessage);
      return;
    }
    setIntegrationStatus("sending");
    setIntegrationMessage("Checking production duplicate shield before opening the preview...");
    try {
      await runProductionDuplicateMemoryCheck(property, buyer, offer);
    } catch (error) {
      setIntegrationStatus("error");
      setIntegrationMessage(error instanceof Error ? error.message : "Production duplicate shield failed.");
      return;
    }
    if (channel === "gohighlevel") {
      setIntegrationMessage("Checking GHL for existing opportunities before opening the preview...");
      try {
        await runGhlSendSafetyCheck(property, buyer, offer);
      } catch (error) {
        setIntegrationStatus("error");
        setIntegrationMessage(error instanceof Error ? error.message : "GHL send safety check failed.");
        return;
      }
    }
    setIntegrationStatus("idle");
    setIntegrationMessage("");
    setContractReviewStatus("building");
    try {
      const pdfBase64 = await buildContractBase64(property, buyer, offer);
      const previewDocument = localDocumentRecord(property, buyer, offer, channel, pdfBase64);
      setOfferActionPreview({
        channel,
        title: channel === "gmail" ? "Gmail Preview" : "GoHighLevel Preview",
        sendLabel: channel === "gmail" ? "Generate & Send via Gmail" : "Generate & Send via GoHighLevel",
        property,
        buyer,
        offer,
        to: property.agentEmail,
        subject: offer.emailSubject ?? offerSubject(property),
        body: offerEmail(property, buyer, offer, settings),
        pdfBase64,
        pdfFileName: previewDocument.fileName,
        pdfByteSize: previewDocument.byteSize,
        preflightChecks: offerPreflightChecks(property, buyer, offer),
        ghlFieldRows: channel === "gohighlevel" ? opportunityFieldPreviewRows(ghlPayload(property, buyer, offer)) : undefined,
        duplicateMemory: memoryForProperty(property),
        acknowledgedDuplicate: false,
        controlledTest: false,
        testRecipient: settings.sabrinaEmail,
      });
      setContractReviewStatus("idle");
    } catch (error) {
      setContractReviewStatus("error");
      setContractReviewError(friendlyGenerationError(error, "Could not generate offer preview."));
    }
  }

  async function openGeneratedOffer(property: Property, buyer: Buyer, channel: DeliveryChannel, title?: string) {
    if (channel !== "download") {
      const blockReason = sendBlockReason(property);
      if (blockReason) {
        setIntegrationStatus("error");
        setIntegrationMessage(blockReason);
        return;
      }
    }
    selectProperty(property);
    const isManualPackage = channel === "download" || channel === "email-agent";
    const offer = buildOfferDraft(property, buyer, isManualPackage ? "draft" : "sent", channel);
    setContractReviewStatus("building");
    try {
      const pdfBase64 = await buildContractBase64(property, buyer, offer);
      const document = await recordGeneratedDocument(property, buyer, offer, channel, pdfBase64);
      if (!isManualPackage && !offers.some((item) => item.id === offer.id)) setOffers([offer, ...offers]);
      if (!isManualPackage) rememberOfferSend(property, buyer, offer, channel);
      recordSendEvent(property, buyer, offer, channel, isManualPackage ? "generated" : "sent", document.id);
      setSelectedOfferId(offer.id);
      setOfferGeneratedModal({
        title: title ?? "Offer Generated",
        detail: `Offer PDF for ${fullPropertyAddress(property)} at the price of ${currency.format(offer.price)} has been generated. Click below to download the PDF or copy listing agent details.`,
        property,
        buyer,
        offer,
        pdfBase64,
      });
      setContractReviewStatus("idle");
    } catch (error) {
      setContractReviewStatus("error");
      setContractReviewError(friendlyGenerationError(error, "Could not generate offer."));
    }
  }

  async function confirmOfferAction() {
    if (!offerActionPreview) return;
    const preview = offerActionPreview;
    const controlledTest = !!preview.controlledTest;
    const subject = controlledTest && !/^\[TEST\]/i.test(preview.subject.trim()) ? `[TEST] ${preview.subject.trim()}` : preview.subject;
    const body = controlledTest && !/^CONTROLLED TEST/i.test(preview.body.trim())
      ? `CONTROLLED TEST - do not forward or treat as a live offer.\n\n${preview.body}`
      : preview.body;
    const sentAt = new Date().toISOString();
    const offer = {
      ...preview.offer,
      emailSubject: subject,
      emailBody: body,
      status: "sent" as OfferStatus,
      sentAt,
      notes: controlledTest ? `${preview.offer.notes}\nControlled real-test send redirected to ${preview.to}.`.trim() : preview.offer.notes,
    };
    const hardBlockMessage = hardSendBlockMessage(preview.property, offer, { controlledTest });
    if (hardBlockMessage) {
      setIntegrationStatus("error");
      setIntegrationMessage(hardBlockMessage);
      setOfferActionPreview({
        ...preview,
        offer,
        preflightChecks: offerPreflightChecks(preview.property, preview.buyer, offer),
      });
      return;
    }
    setIntegrationStatus("sending");
    setIntegrationMessage("Rechecking production duplicate shield right before send...");
    try {
      await runProductionDuplicateMemoryCheck(preview.property, preview.buyer, offer, { controlledTest });
    } catch (error) {
      setIntegrationStatus("error");
      setIntegrationMessage(error instanceof Error ? error.message : "Production duplicate shield failed.");
      setOfferActionPreview({
        ...preview,
        offer,
        preflightChecks: offerPreflightChecks(preview.property, preview.buyer, offer),
      });
      return;
    }
    const sendProperty = {
      ...preview.property,
      agentName: controlledTest ? "OfferFlow Safe Test" : preview.property.agentName,
      agentEmail: preview.to.trim() || preview.property.agentEmail,
      brokerage: controlledTest ? "Controlled Test Inbox" : preview.property.brokerage,
    };
    const pdfBase64 = await buildContractBase64(sendProperty, preview.buyer, offer);
    const document = await recordGeneratedDocument(sendProperty, preview.buyer, offer, preview.channel === "gmail" ? "gmail" : "gohighlevel", pdfBase64);
    if (preview.channel === "gmail") {
      if (!offers.some((item) => item.id === offer.id)) setOffers([offer, ...offers]);
      openGmailCompose(sendProperty, preview.buyer, offer, document, { remember: !controlledTest });
      setOfferActionPreview(null);
    } else {
      const receipt = await sendOfferToGhl(sendProperty, preview.buyer, offer, pdfBase64, document, { remember: !controlledTest, controlledTest });
      if (receipt) {
        if (!offers.some((item) => item.id === offer.id)) setOffers([offer, ...offers]);
        setOfferActionPreview(null);
      }
    }
  }

  async function sendOfferToGhl(property: Property, buyer: Buyer, offer: Offer, pdfBase64?: string, document?: GeneratedDocument, options: { remember?: boolean; controlledTest?: boolean } = {}): Promise<GhlSendReceipt | undefined> {
    const hardBlockMessage = hardSendBlockMessage(property, offer, { controlledTest: !!options.controlledTest });
    if (hardBlockMessage) {
      setIntegrationStatus("error");
      setIntegrationMessage(hardBlockMessage);
      return undefined;
    }
    const deliveryMode = settings.ghlDeliveryMode ?? "opportunity";

    if (deliveryMode === "webhook" && !settings.ghlWebhookUrl?.trim()) {
      setIntegrationStatus("error");
      setIntegrationMessage("Add your GHL workflow webhook URL in Setup first, or switch Setup to opportunity mode.");
      return undefined;
    }

    setIntegrationStatus("sending");
    setIntegrationMessage(deliveryMode === "opportunity" ? "Creating GHL contact, opportunity, conversation, and offer email. If this browser is missing setup fields, the backend will use its saved local setup." : "Generating contract and sending offer payload to GHL...");

    try {
      const contractBase64 = pdfBase64 ?? (await buildContractBase64(property, buyer, offer));
      const payload = ghlPayload(property, buyer, offer, contractBase64);
      const payloadAudit = ghlPayloadAudit(payload);
      let receipt: GhlSendReceipt;
      let serverMemoryWarning = "";

      if (deliveryMode === "opportunity") {
        const response = await fetch("/api/ghl/send-offer", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            settings: {
              apiToken: settings.ghlApiToken?.trim(),
              locationId: settings.ghlLocationId?.trim(),
              pipelineName: settings.ghlPipelineName?.trim(),
              stageName: settings.ghlStageName?.trim(),
            },
            payload,
            controlledTest: !!options.controlledTest,
          }),
        });
        const result = (await response.json().catch(() => ({}))) as {
          message?: string;
          contactId?: string;
          opportunityId?: string;
          conversationId?: string;
          messageId?: string;
          attachmentUrls?: string[];
          pipeline?: { name?: string };
          stage?: { name?: string };
          opportunity?: { name?: string };
          opportunityCustomFieldsCount?: number;
          opportunityCustomFieldsApplied?: boolean;
          requestedFieldKeys?: string[];
          matchedFieldKeys?: string[];
          missingFieldKeys?: string[];
          persistedCustomFieldsCount?: number;
          customFieldsVerified?: boolean;
          repairedCustomFieldsCount?: number;
          serverMemoryWarning?: string;
        };
        if (!response.ok) throw new Error(result.message ?? "GHL opportunity creation failed.");
        serverMemoryWarning = result.serverMemoryWarning ?? "";
        receipt = {
          contactId: result.contactId,
          opportunityId: result.opportunityId,
          conversationId: result.conversationId,
          messageId: result.messageId,
          attachmentCount: result.attachmentUrls?.length ?? 0,
          attachmentUrls: result.attachmentUrls ?? [],
          pipelineName: result.pipeline?.name ?? settings.ghlPipelineName ?? "offer pipeline",
          stageName: result.stage?.name ?? settings.ghlStageName ?? "Offer Sent",
          deliveryMode,
          opportunityName: result.opportunity?.name ?? opportunityNameForOffer(property, offer),
          opportunityCustomFieldsCount: result.opportunityCustomFieldsCount ?? 0,
          opportunityCustomFieldsApplied: result.opportunityCustomFieldsApplied,
          requestedFieldKeys: result.requestedFieldKeys ?? [],
          matchedFieldKeys: result.matchedFieldKeys ?? [],
          missingFieldKeys: result.missingFieldKeys ?? [],
          persistedCustomFieldsCount: result.persistedCustomFieldsCount ?? 0,
          customFieldsVerified: result.customFieldsVerified,
          repairedCustomFieldsCount: result.repairedCustomFieldsCount ?? 0,
          payloadAudit,
          propertyAddress: fullPropertyAddress(property),
          agentName: property.agentName,
          agentEmail: property.agentEmail,
          offerPrice: offer.price,
          sentAt: new Date().toISOString(),
          controlledTest: !!options.controlledTest,
        };
      } else {
        await fetch(settings.ghlWebhookUrl!.trim(), {
          method: "POST",
          mode: settings.ghlWebhookMode === "no-cors" ? "no-cors" : "cors",
          headers: settings.ghlWebhookMode === "no-cors" ? { "Content-Type": "text/plain;charset=UTF-8" } : { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        receipt = {
          attachmentCount: contractBase64 ? 1 : 0,
          pipelineName: "GHL workflow webhook",
          stageName: "Workflow handled",
          deliveryMode,
          opportunityName: opportunityNameForOffer(property, offer),
          payloadAudit,
          propertyAddress: fullPropertyAddress(property),
          agentName: property.agentName,
          agentEmail: property.agentEmail,
          offerPrice: offer.price,
          sentAt: new Date().toISOString(),
          controlledTest: !!options.controlledTest,
        };
      }

      setGhlSendReceipt(receipt);
      setIntegrationStatus("sent");
      setIntegrationMessage(
        [
          deliveryMode === "opportunity"
            ? `Sent through GHL: contact updated, opportunity placed in ${settings.ghlPipelineName} / ${settings.ghlStageName}, and offer email queued with the PDF.`
            : "Sent to GHL workflow. Your CRM should handle email/SMS from there.",
          serverMemoryWarning ? `Production memory warning: ${serverMemoryWarning}` : "",
        ].filter(Boolean).join(" "),
      );
      const memory = options.remember !== false ? rememberOfferSend(property, buyer, offer, "gohighlevel") : undefined;
      const sendEvent = recordSendEvent(property, buyer, offer, "gohighlevel", "sent", document?.id, receipt);
      void syncOfferActivityViaBackend({ offer, memory, document, sendEvent });
      if (offer.status !== "draft") updateOffer(offer.id, { deliveryChannel: "gohighlevel", sentAt: new Date().toISOString() });
      return receipt;
    } catch (error) {
      setIntegrationStatus("error");
      setIntegrationMessage(error instanceof Error ? error.message : "GHL send failed.");
      return undefined;
    }
  }

  function openGmailCompose(property: Property, buyer: Buyer, offer: Offer, document?: GeneratedDocument, options: { remember?: boolean } = {}) {
    window.open(gmailComposeHref(property, buyer, offer), "_blank", "noopener,noreferrer");
    setIntegrationStatus("sent");
    setIntegrationMessage("Opened Gmail compose. Gmail does not allow local apps to attach the PDF without OAuth/backend.");
    const memory = options.remember !== false ? rememberOfferSend(property, buyer, offer, "gmail") : undefined;
    const sendEvent = recordSendEvent(property, buyer, offer, "gmail", "opened-compose", document?.id);
    void syncOfferActivityViaBackend({ offer, memory, document, sendEvent });
  }

  function downloadGeneratedOfferPdf(modal: OfferGeneratedModal) {
    if (!modal.pdfBase64) return;
    downloadBlob(offerFileName(modal.property), base64ToPdfBlob(modal.pdfBase64));
    setIntegrationStatus("sent");
    setIntegrationMessage(`Downloaded ${offerFileName(modal.property)}.`);
    recordSendEvent(modal.property, modal.buyer, modal.offer, "download", "downloaded", `${modal.offer.id}-download-pdf`);
  }

  function openGeneratedOfferPdf(modal: OfferGeneratedModal) {
    if (!modal.pdfBase64) return;
    const url = URL.createObjectURL(base64ToPdfBlob(modal.pdfBase64));
    window.open(url, "_blank", "noopener,noreferrer");
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  function ensurePropertyInLocalVault(property: Property) {
    if (propertyById.has(property.id)) return;
    setProperties((currentProperties) => mergeProperties(currentProperties, [property]));
  }

  function selectProperty(property: Property) {
    ensurePropertyInLocalVault(property);
    const switchingProperty = property.id !== selectedPropertyId;
    setSelectedPropertyId(property.id);
    if (switchingProperty) {
      setOfferDraft((draft) => ({
        ...draft,
        price: Math.round(property.listPrice * (buyBox.offerPercent / 100)),
      }));
      setOfferPriceManuallyEdited(false);
      setOfferRun((current) => current.propertyId === property.id ? current : offerRunForProperty(property));
    }
  }

  function updateProperty(id: string, update: Partial<Property>) {
    setProperties((currentProperties) => {
      let changed = false;
      const nextProperties = currentProperties.map((property) => {
        if (property.id !== id) return property;
        const hasRealChange = Object.entries(update).some(([key, value]) => property[key as keyof Property] !== value);
        if (!hasRealChange) return property;
        changed = true;
        return { ...property, ...update };
      });
      return changed ? nextProperties : currentProperties;
    });
    setCloudListingSearch((current) => ({
      ...current,
      rows: current.rows.map((property) => {
        if (property.id !== id) return property;
        const hasRealChange = Object.entries(update).some(([key, value]) => property[key as keyof Property] !== value);
        return hasRealChange ? { ...property, ...update } : property;
      }),
    }));
  }

  async function upsertProductionListing(property: Property) {
    if (!supabaseProductionReady) return;
    try {
      const response = await fetch("/api/supabase/production", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "upsert_listing",
          ownerEmail: settings.supabaseSyncEmail || seededSettings.supabaseSyncEmail,
          property,
        }),
      });
      const data = await response.json().catch(() => ({})) as { ok?: boolean; message?: string };
      if (!response.ok || !data.ok) throw new Error(data.message || "Production listing update failed.");
      setSupabaseStatus((current) => current === "working" ? current : "ok");
      setSupabaseMessage(data.message || "Production listing details updated.");
    } catch (error) {
      setSupabaseStatus("error");
      setSupabaseMessage(error instanceof Error ? error.message : "Production listing update failed.");
    }
  }

  async function syncOfferActivityViaBackend(payload: {
    offer: Offer;
    memory?: OfferMemory;
    document?: GeneratedDocument;
    sendEvent: SendEvent;
  }) {
    if (payload.sendEvent.controlledTest) return;
    const ownerEmail = settings.supabaseSyncEmail || seededSettings.supabaseSyncEmail;
    if (!ownerEmail) return;
    try {
      const syncChunk = async (chunkKey: string, items: Record<string, unknown>[]) => {
        if (!items.length) return;
        const response = await fetch("/api/supabase/production", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "sync_chunk",
            ownerEmail,
            chunkKey,
            items,
          }),
        });
        const data = await response.json().catch(() => ({})) as { ok?: boolean; message?: string };
        if (!response.ok || !data.ok) throw new Error(data.message || "Offer activity cloud sync failed.");
      };
      await syncChunk("offers", [payload.offer as unknown as Record<string, unknown>]);
      if (payload.memory) await syncChunk("offerMemory", [payload.memory as unknown as Record<string, unknown>]);
      if (payload.document) await syncChunk("generatedDocuments", [payload.document as unknown as Record<string, unknown>]);
      await syncChunk("sendEvents", [payload.sendEvent as unknown as Record<string, unknown>]);
      const syncedAt = new Date().toISOString();
      setCloudSyncMessage(`Live offer memory synced at ${new Date(syncedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.`);
      setProductionStatus((status) => ({
        ...status,
        lastManualMessage: `Latest offer activity synced live for duplicate warnings at ${new Date(syncedAt).toLocaleString()}.`,
        lastError: "",
        lastErrorAt: "",
      }));
    } catch (error) {
      const message = formatUnknownError(error, "Offer sent locally, but live offer memory did not sync.");
      setCloudSyncMessage(message);
      setProductionStatus((status) => ({
        ...status,
        lastErrorAt: new Date().toISOString(),
        lastError: message,
      }));
    }
  }

  function editPropertyFromForm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingProperty) return;
    const data = new FormData(event.currentTarget);
    const rawCity = cleanImportText(String(data.get("city") || ""));
    const rawState = cleanImportText(String(data.get("state") || "FL")).toUpperCase().replace("FLORIDA", "FL") || "FL";
    const rawZip = cleanImportText(String(data.get("zip") || ""));
    const updatedProperty = cleanImportedProperty({
      ...editingProperty,
      mlsId: String(data.get("mlsId") || ""),
      address: cleanStreetAddressForLocation(String(data.get("address") || ""), rawCity, rawState, rawZip),
      unit: String(data.get("unit") || ""),
      city: rawCity,
      county: String(data.get("county") || ""),
      state: rawState,
      zip: rawZip,
      apn: String(data.get("apn") || ""),
      listPrice: Number(data.get("listPrice") || 0),
      beds: Number(data.get("beds") || 0),
      baths: Number(data.get("baths") || 0),
      sqft: Number(data.get("sqft") || 0),
      yearBuilt: Number(data.get("yearBuilt") || 0),
      dom: Number(data.get("dom") || 0),
      agentName: String(data.get("agentName") || ""),
      agentEmail: String(data.get("agentEmail") || ""),
      agentPhone: String(data.get("agentPhone") || ""),
      brokerage: String(data.get("brokerage") || ""),
      legalDescription: String(data.get("legalDescription") || ""),
      hoaName: String(data.get("hoaName") || ""),
      hoaFee: Number(data.get("hoaFee") || 0) || undefined,
      hoaFrequency: String(data.get("hoaFrequency") || ""),
      arv: Number(data.get("arv") || 0) || undefined,
      mao: Number(data.get("mao") || 0) || undefined,
      analysisNotes: String(data.get("analysisNotes") || ""),
      remarks: String(data.get("remarks") || ""),
      status: propertyStatusFromText(String(data.get("status") || editingProperty.status)),
    });
    const update: Partial<Property> = updatedProperty;
    updateProperty(editingProperty.id, update);
    setSelectedPropertyId(editingProperty.id);
    setQuery(String(updatedProperty.address || updatedProperty.mlsId || ""));
    setEditingPropertyId("");
    setImportMessage("Updated listing details for contract generation and queued the cloud save.");
    void upsertProductionListing(updatedProperty);
  }

  function addProperty(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const property: Property = {
      id: crypto.randomUUID(),
      mlsId: String(data.get("mlsId")),
      address: String(data.get("address")),
      unit: String(data.get("unit") || ""),
      city: String(data.get("city")),
      county: String(data.get("county")),
      state: String(data.get("state") || "FL"),
      zip: String(data.get("zip") || ""),
      apn: String(data.get("apn") || ""),
      listPrice: Number(data.get("listPrice")),
      soldPrice: Number(data.get("soldPrice") || 0) || undefined,
      soldDate: String(data.get("soldDate") || ""),
      beds: Number(data.get("beds")),
      baths: Number(data.get("baths")),
      sqft: Number(data.get("sqft")),
      yearBuilt: Number(data.get("yearBuilt")),
      agentName: String(data.get("agentName")),
      agentEmail: String(data.get("agentEmail")),
      agentPhone: String(data.get("agentPhone")),
      brokerage: String(data.get("brokerage") || ""),
      legalDescription: String(data.get("legalDescription") || ""),
      lot: String(data.get("lot") || ""),
      block: String(data.get("block") || ""),
      addition: String(data.get("addition") || ""),
      hoaName: String(data.get("hoaName") || ""),
      hoaFee: Number(data.get("hoaFee") || 0) || undefined,
      hoaFrequency: String(data.get("hoaFrequency") || ""),
      arv: Number(data.get("arv") || 0) || undefined,
      mao: Number(data.get("mao") || 0) || undefined,
      analysisNotes: String(data.get("analysisNotes") || ""),
      remarks: String(data.get("remarks")),
      status: String(data.get("status") || "active") as PropertyStatus,
      dom: Number(data.get("dom")),
      source: "Manual entry",
      sourceImportedAt: new Date().toISOString(),
    };
    setProperties([property, ...properties]);
    setSelectedPropertyId(property.id);
    event.currentTarget.reset();
  }

  function addManualEntryProperty(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const property: Property = {
      id: crypto.randomUUID(),
      mlsId: String(data.get("mlsId") || ""),
      address: String(data.get("address") || ""),
      unit: String(data.get("unit") || ""),
      city: String(data.get("city") || ""),
      county: String(data.get("county") || ""),
      state: String(data.get("state") || "FL"),
      zip: String(data.get("zip") || ""),
      apn: String(data.get("apn") || ""),
      listPrice: Number(data.get("listPrice") || 0),
      beds: Number(data.get("beds") || 0),
      baths: Number(data.get("baths") || 0),
      sqft: Number(data.get("sqft") || 0),
      yearBuilt: Number(data.get("yearBuilt") || 0),
      agentName: String(data.get("agentName") || ""),
      agentEmail: String(data.get("agentEmail") || ""),
      agentPhone: String(data.get("agentPhone") || ""),
      brokerage: String(data.get("brokerage") || ""),
      legalDescription: String(data.get("legalDescription") || ""),
      hoaName: String(data.get("hoaName") || ""),
      hoaFee: Number(data.get("hoaFee") || 0) || undefined,
      hoaFrequency: String(data.get("hoaFrequency") || ""),
      arv: Number(data.get("arv") || 0) || undefined,
      mao: Number(data.get("mao") || 0) || undefined,
      analysisNotes: String(data.get("analysisNotes") || ""),
      remarks: String(data.get("remarks") || "Manual entry listing."),
      status: propertyStatusFromText(String(data.get("status") || "active")),
      dom: Number(data.get("dom") || 0),
      source: "Manual entry",
      sourceImportedAt: new Date().toISOString(),
    };
    const merged = mergeProperties(properties, [property]);
    setProperties(merged);
    const savedProperty = merged.find((item) => {
      return samePropertyMemoryKeys(item, property);
    }) ?? property;
    setSelectedPropertyId(savedProperty.id);
    setQuery(savedProperty.address || savedProperty.mlsId);
    setOfferDraft((draft) => ({
      ...draft,
      generateMode: "manual",
      price: Math.round((savedProperty.listPrice || 0) * (buyBox.offerPercent / 100)),
    }));
    setOfferPriceManuallyEdited(false);
    setManualEntryOpen(false);
    setImportMessage("Saved manual entry into the listing database.");
  }

  function importCsv(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    previewCsvImport();
  }

  function previewCsvImport() {
    const rows = parseCsvRows(csvText);
    const [headers, ...records] = rows;
    if (!headers || records.length === 0) {
      setImportDrafts([]);
      setImportPreviewMeta(null);
      setImportReviewLimit(IMPORT_REVIEW_PAGE_SIZE);
      setImportMessage("Paste or upload CSV rows with headers first.");
      return;
    }
    const normalizedHeaders = headers.map((header) => header.trim());
    const existingKeys = new Set(properties.flatMap(propertyIdentityKeys));
    const incomingKeys = new Set<string>();
    const allDrafts = records.map((record, index) => {
      const row = Object.fromEntries(normalizedHeaders.map((header, index) => [header, record[index] ?? ""]));
      const property = cleanImportedProperty(propertyFromRecord(row));
      const identityKeys = propertyIdentityKeys(property);
      const duplicateReason = identityKeys.some((key) => existingKeys.has(key))
        ? "existing"
        : identityKeys.some((key) => incomingKeys.has(key))
          ? "same-file"
          : undefined;
      identityKeys.forEach((key) => incomingKeys.add(key));
      return {
        id: crypto.randomUUID(),
        rowNumber: index + 2,
        property,
        issues: offerSendIssues(property),
        leadIssues: leadImportIssues(property),
        duplicate: !!duplicateReason,
        duplicateReason,
      } satisfies ImportDraft;
    });
    const drafts = allDrafts.filter((draft) => draft.property.address || draft.property.mlsId);
    const columnRecognition = importColumnRecognition(normalizedHeaders);
    setImportDrafts(drafts);
    setImportPreviewMeta({
      totalRows: records.length,
      parsedRows: drafts.length,
      skippedRows: allDrafts.length - drafts.length,
      recognizedColumns: columnRecognition.recognizedColumns,
      unrecognizedColumns: columnRecognition.unrecognizedColumns,
    });
    setImportReviewLimit(IMPORT_REVIEW_PAGE_SIZE);
    const readyCount = drafts.filter((draft) => draft.issues.length === 0).length;
    const leadReadyCount = drafts.filter((draft) => draft.leadIssues.length === 0).length;
    const missingCount = drafts.length - readyCount;
    const duplicateCount = drafts.filter((draft) => draft.duplicate).length;
    const sameFileDuplicateCount = drafts.filter((draft) => draft.duplicateReason === "same-file").length;
    const skippedNote = columnRecognition.unrecognizedColumns.length
      ? ` ${columnRecognition.unrecognizedColumns.length.toLocaleString()} column${columnRecognition.unrecognizedColumns.length === 1 ? "" : "s"} were left as extra/unmapped.`
      : "";
    const duplicateNote = sameFileDuplicateCount ? `, including ${sameFileDuplicateCount.toLocaleString()} same-file duplicate${sameFileDuplicateCount === 1 ? "" : "s"} that will merge into one listing` : "";
    setImportMessage(`Previewed ${drafts.length.toLocaleString()} usable row${drafts.length === 1 ? "" : "s"} from ${records.length.toLocaleString()} CSV row${records.length === 1 ? "" : "s"}: ${leadReadyCount.toLocaleString()} lead-ready, ${readyCount.toLocaleString()} send-ready, ${missingCount.toLocaleString()} need send fixes, ${duplicateCount.toLocaleString()} update/merge row${duplicateCount === 1 ? "" : "s"}${duplicateNote}.${skippedNote}`);
  }

  function runImportStress(rowCountInput = importStressSize) {
    const rowCount = clampNumber(rowCountInput, 100, 10000);
    const csv = syntheticMlsCsv(rowCount);
    const start = new Date();
    const rows = parseCsvRows(csv);
    const [headers, ...records] = rows;
    const normalizedHeaders = (headers ?? []).map((header) => header.trim());
    const existingKeys = new Set(properties.flatMap(propertyIdentityKeys));
    const incomingKeys = new Set<string>();
    let parsedRows = 0;
    let readyRows = 0;
    let duplicateRows = 0;
    let missingRows = 0;

    records.forEach((record) => {
      const row = Object.fromEntries(normalizedHeaders.map((header, index) => [header, record[index] ?? ""]));
      const property = propertyFromRecord(row);
      if (!property.address && !property.mlsId) return;
      parsedRows += 1;
      const identityKeys = propertyIdentityKeys(property);
      const duplicate = identityKeys.some((key) => existingKeys.has(key) || incomingKeys.has(key));
      identityKeys.forEach((key) => incomingKeys.add(key));
      if (duplicate) duplicateRows += 1;
      const issues = offerSendIssues(property);
      if (issues.length) missingRows += 1;
      else readyRows += 1;
    });

    const result = {
      rowCount,
      parsedRows,
      readyRows,
      duplicateRows,
      missingRows,
      durationMs: new Date().getTime() - start.getTime(),
      csvBytes: new Blob([csv]).size,
    } satisfies ImportStressResult;
    return result;
  }

  function stressTestCsvImport() {
    const result = runImportStress();
    setImportStressResult(result);
    setImportMessage(`Stress-tested ${result.rowCount.toLocaleString()} synthetic MLS rows in ${result.durationMs.toLocaleString()}ms. No listings were imported.`);
  }

  function loadStressCsvIntoImporter() {
    const rowCount = clampNumber(importStressSize, 100, 10000);
    setCsvText(syntheticMlsCsv(rowCount));
    setImportSourceName(`Synthetic ${rowCount.toLocaleString()} row MLS CSV`);
    setImportDrafts([]);
    setImportPreviewMeta(null);
    setImportReviewLimit(IMPORT_REVIEW_PAGE_SIZE);
    setImportMessage(`Loaded ${rowCount.toLocaleString()} synthetic MLS rows into the importer. Preview before importing.`);
  }

  function updateImportDraft(id: string, update: Partial<Property>) {
    setImportDrafts((drafts) =>
      drafts.map((draft) => {
        if (draft.id !== id) return draft;
        const property = { ...draft.property, ...update };
        return {
          ...draft,
          property,
          issues: offerSendIssues(property),
          leadIssues: leadImportIssues(property),
          duplicate: isDuplicateProperty(property, properties),
          duplicateReason: isDuplicateProperty(property, properties) ? "existing" : undefined,
        };
      }),
    );
  }

  function cleanListingDatabase() {
    let changedCount = 0;
    const cleaned = properties.map((property) => {
      const next = cleanImportedProperty(property);
      if (JSON.stringify(next) !== JSON.stringify(property)) changedCount += 1;
      return next;
    });
    setProperties(cleaned);
    setImportMessage(
      changedCount
        ? `Cleaned ${changedCount.toLocaleString()} listing${changedCount === 1 ? "" : "s"}: trimmed fields, normalized phones/emails, filled obvious South Florida county/state defaults, and cleared empty HOA values.`
        : "Listings already look normalized.",
    );
  }

  function mergeDuplicateListings() {
    const beforeCount = properties.length;
    const mergeResult = mergePropertiesWithStats([], properties);
    const merged = mergeResult.properties;
    const removedCount = beforeCount - merged.length;
    setProperties(merged);
    setImportMessage(
      removedCount
        ? `Merged ${removedCount.toLocaleString()} duplicate listing row${removedCount === 1 ? "" : "s"} using MLS ID, APN/folio, and full-address keys. Kept the first listing ID so existing offer memory stays stable.`
        : "No duplicate listings found by MLS ID, APN/folio, or full address.",
    );
    if (selectedPropertyId && !merged.some((property) => property.id === selectedPropertyId)) {
      setSelectedPropertyId(merged[0]?.id ?? "");
    }
  }

  function commitImportDrafts() {
    const importableDrafts = importDrafts.filter((draft) => draft.leadIssues.length === 0);
    const blocked = importDrafts.filter((draft) => draft.leadIssues.length > 0);
    const sendReadyCount = importableDrafts.filter((draft) => draft.issues.length === 0).length;
    if (!importableDrafts.length) {
      setImportMessage(`No importable rows yet. Fix ${blocked.length.toLocaleString()} row${blocked.length === 1 ? "" : "s"} first. Required for lead import: address, city, county, list price, and MLS ID.`);
      return;
    }
    const previousCount = properties.length;
    const importedAt = new Date().toISOString();
    const imported = importableDrafts.map((draft) => ({ ...draft.property, sourceImportedAt: importedAt }));
    const mergeResult = mergePropertiesWithStats(properties, imported);
    const merged = mergeResult.properties;
    const newCount = Math.max(0, merged.length - previousCount, mergeResult.newCount);
    const updatedCount = mergeResult.updatedCount;
    const importBatchId = crypto.randomUUID();
    const batch: ImportBatch = {
      id: importBatchId,
      sourceName: importSourceName || "MLS CSV import",
      importedAt,
      totalRows: importPreviewMeta?.totalRows ?? importDrafts.length,
      parsedRows: importPreviewMeta?.parsedRows ?? importDrafts.length,
      readyRows: sendReadyCount,
      blockedRows: blocked.length,
      skippedRows: importPreviewMeta?.skippedRows ?? 0,
      newListings: newCount,
      mergedListings: updatedCount,
      existingDuplicateRows: importableDrafts.filter((draft) => draft.duplicateReason === "existing").length,
      sameFileDuplicateRows: importableDrafts.filter((draft) => draft.duplicateReason === "same-file").length,
      unrecognizedColumns: importPreviewMeta?.unrecognizedColumns ?? [],
    };
    setLastImportUndo({
      properties,
      importedRows: imported.length,
      at: importedAt,
      importBatchId,
    });
    setProperties(merged);
    const remainingSendFixes = importableDrafts.filter((draft) => draft.issues.length > 0);
    if (blocked.length || remainingSendFixes.length) {
      setImportDrafts([...blocked, ...remainingSendFixes]);
      setImportReviewLimit(IMPORT_REVIEW_PAGE_SIZE);
    } else {
      setCsvText("");
      setImportDrafts([]);
      setImportPreviewMeta(null);
      setImportReviewLimit(IMPORT_REVIEW_PAGE_SIZE);
    }
    setImportMessage(`Imported ${imported.length.toLocaleString()} lead row${imported.length === 1 ? "" : "s"} from ${batch.sourceName}; ${sendReadyCount.toLocaleString()} can send by email now. Enrich missing agent email/contact/contract fields on the remaining rows before firing offers.`);
    setImportBatches([batch, ...importBatches].slice(0, 50));
    setGenerateFilter("all");
    setPropertyResultLimit(PROPERTY_RESULT_PAGE_SIZE);
    if (imported[0]) {
      const incomingKeys = new Set(propertyIdentityKeys(imported[0]));
      const savedProperty = merged.find((property) => propertyIdentityKeys(property).some((key) => incomingKeys.has(key)));
      if (savedProperty) {
        setSelectedPropertyId(savedProperty.id);
        setQuery(propertyStreetAddress(savedProperty) || savedProperty.mlsId);
      }
    }
  }

  function undoLastImport() {
    if (!lastImportUndo) return;
    setProperties(lastImportUndo.properties);
    if (lastImportUndo.importBatchId) setImportBatches(importBatches.filter((batch) => batch.id !== lastImportUndo.importBatchId));
    setLastImportUndo(null);
    setImportDrafts([]);
    setImportPreviewMeta(null);
    setCsvText("");
    setImportReviewLimit(IMPORT_REVIEW_PAGE_SIZE);
    setImportSourceName("Pasted MLS CSV");
    setImportMessage(`Undid the last import from ${new Date(lastImportUndo.at).toLocaleString()} and restored the previous ${lastImportUndo.properties.length.toLocaleString()} listing database row${lastImportUndo.properties.length === 1 ? "" : "s"}.`);
  }

  function downloadPropertyCsvTemplate() {
    const headers = [
      "mlsId",
      "address",
      "unit",
      "city",
      "county",
      "state",
      "zip",
      "apn",
      "status",
      "listPrice",
      "beds",
      "baths",
      "sqft",
      "yearBuilt",
      "dom",
      "agentName",
      "agentEmail",
      "agentPhone",
      "brokerage",
      "legalDescription",
      "hoaName",
      "hoaFee",
      "hoaFrequency",
      "arv",
      "mao",
      "analysisNotes",
      "remarks",
    ];
    const sample = [
      "A11753074",
      "25616 SW 143rd Path",
      "",
      "Homestead",
      "Miami-Dade",
      "FL",
      "33032",
      "30-69-27-036-1730",
      "Active",
      "439000",
      "4",
      "3.5",
      "1398",
      "2022",
      "434",
      "Example Agent",
      "agent@example.com",
      "305-000-0000",
      "Example Realty Corp",
      "CITY/MUNI/TWP:UNINCORPORATED COUNTY SEC/TWN/RNG/MER:SEC 27 TWN 56S RNG 39E PARADISE ONE PB 175-084 T-24117 LOT 8 BLK 20",
      "",
      "",
      "",
      "510000",
      "280000",
      "Needs light cosmetic rehab; confirm rental comps before raising MAO.",
      "Imported MLS listing.",
    ];
    downloadText("offerflow-mls-import-template.csv", [headers.map(csvEscape).join(","), sample.map(csvEscape).join(",")].join("\n"), "text/csv");
  }

  function exportDailyCsvWorkflow() {
    const headers = ["Step", "Status", "Current Detail"];
    const requiredColumns = [
      ["Required column", "Preferred MLS/DealDesk field"],
      ["MLS ID", "MLS Number / MLS# / ML#"],
      ["Street address", "Street Address or Address Line"],
      ["City", "City Name / City"],
      ["County", "County"],
      ["ZIP", "Zip Code / Zip"],
      ["List price", "Current List Price / List Price"],
      ["Beds", "Bedrooms"],
      ["Baths", "Bathrooms plus computed half baths"],
      ["Sqft", "SqFt Liv Area / Square Footage"],
      ["Year built", "Year Built"],
      ["DOM", "DOM / Agent Days on Market"],
      ["Agent name", "List Agent Name / Listing Agent's Name"],
      ["Agent email", "List Agent Email / Agent Email Address"],
      ["Agent phone", "List Agent Phone / Agent Phone"],
      ["Office", "List Office Name / Office Name"],
      ["APN / Folio", "Folio Number / APN/Folio/Parcel Number"],
      ["Legal description", "Legal Description"],
      ["HOA", "Association/HOA Name / Management Company"],
      ["Remarks", "Public Remarks / Remarks"],
    ];
    const workflowRows = dailyCsvWorkflowRows.map((row) => [row.label, row.status, row.detail]);
    const lines = [
      headers.map(csvEscape).join(","),
      ...workflowRows.map((row) => row.map(csvEscape).join(",")),
      "",
      ...requiredColumns.map((row) => row.map(csvEscape).join(",")),
    ];
    downloadText(`offerflow-daily-csv-workflow-${new Date().toISOString().slice(0, 10)}.csv`, lines.join("\n"), "text/csv");
  }

  function exportLaunchSafetyChecklist() {
    const headers = ["Safety Gate", "Status", "Detail"];
    const rows = [
      ...launchSafetyRows.map((row) => [row.label, row.status, row.detail]),
      ["Hard send gate", "enabled", "OfferFlow blocks missing address, county, list price, listing agent, real agent email, APN, brokerage, legal description, and listing-agent phone."],
      ["Duplicate send gate", "enabled", "Prior address, MLS ID, or APN memory requires acknowledgement before live resend."],
      ["Warning gate", "enabled", "Pre-send warnings require acknowledgement before Gmail or GHL can send."],
      ["Confirmation gate", "enabled", "Live send remains locked until the property street address is typed exactly."],
    ];
    downloadText(`offerflow-launch-safety-${new Date().toISOString().slice(0, 10)}.csv`, [headers.map(csvEscape).join(","), ...rows.map((row) => row.map(csvEscape).join(","))].join("\n"), "text/csv");
  }

  async function importCsvFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setCsvText(await file.text());
    setImportSourceName(file.name);
    setImportDrafts([]);
    setImportPreviewMeta(null);
    setImportReviewLimit(IMPORT_REVIEW_PAGE_SIZE);
    setImportMessage(`Loaded ${file.name}. Preview it before importing.`);
    event.target.value = "";
  }

  function createVaultSnapshot(): VaultSnapshot {
    return {
      exportedAt: new Date().toISOString(),
      app: "OfferFlow",
      version: 3,
      properties,
      buyers,
      offers,
      offerMemory,
      generatedDocuments,
      sendEvents,
      queueDecisions,
      agentSuppressions,
      importBatches,
      pdfVisualReview,
      settings: { ...settings, ghlApiToken: "", supabasePublishableKey: "" },
      templates,
      emailTemplates,
      buyBox,
    };
  }

  function applyVaultSnapshot(snapshot: VaultSnapshotInput) {
    if (Array.isArray(snapshot.properties)) setProperties(mergeProperties(properties, snapshot.properties));
    if (Array.isArray(snapshot.buyers)) setBuyers([...snapshot.buyers, ...buyers.filter((buyer) => !snapshot.buyers?.some((item) => item.id === buyer.id))]);
    if (Array.isArray(snapshot.offers)) setOffers([...snapshot.offers, ...offers.filter((offer) => !snapshot.offers?.some((item) => item.id === offer.id))]);
    if (Array.isArray(snapshot.offerMemory)) setOfferMemory([...snapshot.offerMemory, ...offerMemory.filter((record) => !snapshot.offerMemory?.some((item) => item.id === record.id))]);
    if (Array.isArray(snapshot.generatedDocuments)) {
      setGeneratedDocuments([...snapshot.generatedDocuments, ...generatedDocuments.filter((document) => !snapshot.generatedDocuments?.some((item) => item.id === document.id))]);
    }
    if (Array.isArray(snapshot.sendEvents)) setSendEvents([...snapshot.sendEvents, ...sendEvents.filter((event) => !snapshot.sendEvents?.some((item) => item.id === event.id))]);
    if (Array.isArray(snapshot.cloudSyncAudits)) {
      setCloudSyncAudits([...snapshot.cloudSyncAudits, ...cloudSyncAudits.filter((audit) => !snapshot.cloudSyncAudits?.some((item) => item.id === audit.id))].slice(0, 100));
    }
    if (Array.isArray(snapshot.queueDecisions)) {
      setQueueDecisions([...snapshot.queueDecisions, ...queueDecisions.filter((decision) => !snapshot.queueDecisions?.some((item) => item.id === decision.id))]);
    }
    if (Array.isArray(snapshot.agentSuppressions)) {
      setAgentSuppressions([...snapshot.agentSuppressions, ...agentSuppressions.filter((suppression) => !snapshot.agentSuppressions?.some((item) => item.id === suppression.id))]);
    }
    if (Array.isArray(snapshot.importBatches)) {
      setImportBatches([...snapshot.importBatches, ...importBatches.filter((batch) => !snapshot.importBatches?.some((item) => item.id === batch.id))].slice(0, 100));
    }
    if ("pdfVisualReview" in snapshot) setPdfVisualReview(snapshot.pdfVisualReview ?? null);
    if (Array.isArray(snapshot.templates)) setTemplates(snapshot.templates);
    if (Array.isArray(snapshot.emailTemplates)) setEmailTemplates(snapshot.emailTemplates);
    if (snapshot.buyBox) setBuyBox(snapshot.buyBox);
    if (snapshot.settings) {
      setSettings({
        ...settings,
        ...snapshot.settings,
        ghlApiToken: settings.ghlApiToken,
        supabasePublishableKey: settings.supabasePublishableKey,
      });
    }
  }

  function exportDataVault() {
    const exportedAt = new Date().toISOString();
    const snapshot = {
      ...createVaultSnapshot(),
      exportedAt,
      note: "Safe backup. Private tokens are intentionally excluded.",
    };
    downloadText(`offerflow-vault-${exportedAt.slice(0, 10)}.json`, JSON.stringify(snapshot, null, 2), "application/json");
    setLastVaultExportAt(exportedAt);
    setVaultMessage("Exported safe data vault backup without private tokens.");
  }

  async function saveRestoreCheckpoint(reason: string) {
    const checkpointAt = new Date().toISOString();
    const snapshot = {
      ...createVaultSnapshot(),
      exportedAt: checkpointAt,
      note: `Automatic restore checkpoint before ${reason}. Private tokens are intentionally excluded.`,
    };
    await writeIndexedDbState("of-restore-checkpoint", JSON.stringify(snapshot));
    setLastRestoreCheckpointAt(checkpointAt);
    return checkpointAt;
  }

  async function exportRestoreCheckpoint() {
    try {
      const snapshot = await readIndexedDbState<VaultSnapshot & { note?: string }>("of-restore-checkpoint");
      if (!snapshot) {
        setVaultMessage("No automatic restore checkpoint exists yet. Pull from Supabase or export the vault first.");
        return;
      }
      const exportedAt = snapshot.exportedAt || new Date().toISOString();
      downloadText(`offerflow-restore-checkpoint-${exportedAt.slice(0, 10)}.json`, JSON.stringify(snapshot, null, 2), "application/json");
      setVaultMessage(`Downloaded restore checkpoint from ${new Date(exportedAt).toLocaleString()}.`);
    } catch (error) {
      setVaultMessage(error instanceof Error ? error.message : "Could not export restore checkpoint.");
    }
  }

  async function importDataVaultFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const snapshot = JSON.parse(await file.text()) as {
        properties?: Property[];
        buyers?: Buyer[];
        offers?: Offer[];
        offerMemory?: OfferMemory[];
        generatedDocuments?: GeneratedDocument[];
        sendEvents?: SendEvent[];
        cloudSyncAudits?: CloudSyncAudit[];
        queueDecisions?: QueueDecision[];
        agentSuppressions?: AgentSuppression[];
        settings?: Partial<AppSettings>;
        templates?: ContractTemplate[];
        emailTemplates?: EmailTemplate[];
        buyBox?: BuyBox;
        pdfVisualReview?: PdfVisualReview | null;
      };
      applyVaultSnapshot(snapshot);
      setVaultMessage(`Imported ${file.name}. Private token kept from current setup.`);
    } catch (error) {
      setVaultMessage(error instanceof Error ? error.message : "Could not import vault file.");
    } finally {
      event.target.value = "";
    }
  }

  async function saveLocalBackendVault(reason = "manual", snapshotOverride?: VaultSnapshot) {
    try {
      const snapshot = snapshotOverride ?? createVaultSnapshot();
      const response = await fetch("/api/local-vault", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason, snapshot }),
      });
      const data = await response.json().catch(() => ({})) as { message?: string; backedUpAt?: string; listingCount?: number };
      if (!response.ok) throw new Error(data.message || "Shared local backup failed.");
      setVaultMessage(`Shared local backup saved: ${(data.listingCount ?? snapshot.properties.length).toLocaleString()} listings at ${new Date(data.backedUpAt || snapshot.exportedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.`);
      return true;
    } catch (error) {
      setVaultMessage(error instanceof Error ? error.message : "Could not save shared local backup.");
      return false;
    }
  }

  async function restoreLocalBackendVault(auto = false) {
    try {
      const response = await fetch("/api/local-vault");
      const data = await response.json().catch(() => ({})) as {
        message?: string;
        snapshot?: VaultSnapshotInput | null;
        backedUpAt?: string | null;
        listingCount?: number;
      };
      if (!response.ok) throw new Error(data.message || "Shared local backup is not available.");
      const snapshot = data.snapshot;
      const snapshotListingCount = Array.isArray(snapshot?.properties) ? snapshot.properties.length : 0;
      if (!snapshot || snapshotListingCount === 0) {
        if (!auto) setVaultMessage("No shared local backup exists yet. Import the CSV once, then OfferFlow will keep one automatically.");
        return false;
      }
      if (snapshotListingCount <= properties.length && auto) return false;
      const checkpointAt = await saveRestoreCheckpoint("shared local backend restore");
      applyVaultSnapshot(snapshot);
      setLastRestoreCheckpointAt(checkpointAt);
      setVaultMessage(`Restored shared local backup: ${snapshotListingCount.toLocaleString()} listings from ${data.backedUpAt ? new Date(data.backedUpAt).toLocaleString() : "local backend"}.`);
      return true;
    } catch (error) {
      if (!auto) setVaultMessage(error instanceof Error ? error.message : "Could not restore shared local backup.");
      return false;
    }
  }

  React.useEffect(() => {
    if (localVaultRestoreAttemptedRef.current) return;
    const restoreTimer = window.setTimeout(() => {
      if (localVaultRestoreAttemptedRef.current) return;
      localVaultRestoreAttemptedRef.current = true;
      void restoreLocalBackendVault(true);
    }, 1600);
    return () => window.clearTimeout(restoreTimer);
    // Restore intentionally waits for IndexedDB hydration, then repairs starter-only browser vaults.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [properties.length]);

  React.useEffect(() => {
    const hasRealVault = properties.length >= LOCAL_BACKUP_MIN_REAL_LISTINGS || offers.some(isTrackedOffer);
    if (!hasRealVault) return undefined;
    const snapshot = createVaultSnapshot();
    const fingerprint = JSON.stringify(snapshot);
    if (lastLocalVaultFingerprintRef.current === fingerprint) return undefined;
    if (localVaultSyncTimerRef.current) window.clearTimeout(localVaultSyncTimerRef.current);
    localVaultSyncTimerRef.current = window.setTimeout(() => {
      void (async () => {
        try {
          const response = await fetch("/api/local-vault", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ reason: "autosave", snapshot }),
          });
          if (response.ok) lastLocalVaultFingerprintRef.current = fingerprint;
        } catch {
          // The manual Export vault and Supabase backup stay available if the local bridge is offline.
        }
      })();
    }, 1200);
    return () => {
      if (localVaultSyncTimerRef.current) window.clearTimeout(localVaultSyncTimerRef.current);
    };
    // createVaultSnapshot intentionally captures the latest render state for a debounced local backend backup.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentSuppressions, buyBox, buyers, cloudSyncAudits, emailTemplates, generatedDocuments, importBatches, offerMemory, offers, pdfVisualReview, properties, queueDecisions, sendEvents, settings, templates]);

  function configuredSupabaseClient(): SupabaseClient | null {
    if (!supabaseClient) {
      setSupabaseStatus("error");
      setSupabaseMessage("Add your Supabase project URL and publishable key in Setup first.");
      return null;
    }
    return supabaseClient;
  }

  async function refreshSupabaseSession(client = configuredSupabaseClient(), showMessages = true) {
    if (!client) return null;
    if (showMessages) {
      setSupabaseStatus("working");
      setSupabaseMessage("Checking Supabase login...");
    }
    try {
      const magicLinkUser = await captureSupabaseMagicLinkSession(client);
      if (magicLinkUser) {
        setSupabaseUser(magicLinkUser);
        if (showMessages) {
          setSupabaseStatus("ok");
          setSupabaseMessage(`Supabase login confirmed for ${magicLinkUser.email}. You can check production tables now.`);
        }
        return magicLinkUser;
      }
      const sessionResult = await client.auth.getSession();
      if (sessionResult.data.session?.user) {
        setSupabaseUser(sessionResult.data.session.user);
        if (showMessages) {
          setSupabaseStatus("ok");
          setSupabaseMessage(`Supabase login confirmed for ${sessionResult.data.session.user.email}. You can check production tables now.`);
        }
        return sessionResult.data.session.user;
      }
      const { data, error } = await client.auth.getUser();
      if (error) throw error;
      if (data.user) {
        setSupabaseUser(data.user);
        if (showMessages) {
          setSupabaseStatus("ok");
          setSupabaseMessage(`Supabase login confirmed for ${data.user.email}. You can check production tables now.`);
        }
        return data.user;
      }
      setSupabaseUser(null);
      if (showMessages) {
        setSupabaseStatus("error");
        setSupabaseMessage("Supabase is not signed in yet. Click Send login link, open the newest Supabase email in this same browser, then click Check Supabase login again.");
      }
      return null;
    } catch (error) {
      setSupabaseUser(null);
      if (showMessages) {
        setSupabaseStatus("error");
        setSupabaseMessage(error instanceof Error ? error.message : "Could not read the Supabase login session.");
      }
      return null;
    }
  }

  async function sendSupabaseMagicLink() {
    const client = configuredSupabaseClient();
    if (!client) return;
    const email = (settings.supabaseSyncEmail || seededSettings.supabaseSyncEmail || settings.sabrinaEmail).trim();
    if (!email) {
      setSupabaseStatus("error");
      setSupabaseMessage("Add a Supabase login email first.");
      return;
    }
    setSupabaseStatus("working");
    const redirectTo = offerFlowSupabaseRedirectUrl();
    setSupabaseMessage(`Sending Supabase login link. Redirect should return to ${redirectTo}.`);
    const { error } = await client.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: redirectTo },
    });
    if (error) {
      setSupabaseStatus("error");
      setSupabaseMessage(error.message);
      return;
    }
    setSupabaseStatus("ok");
    setSupabaseMessage(`Login link sent to ${email}. Open it in this browser. If it opens localhost:3000, paste that bad URL into the Supabase callback fixer below.`);
  }

  async function copySupabaseRedirectUrl() {
    try {
      await navigator.clipboard.writeText(supabaseRedirectUrl);
      setSupabaseStatus("ok");
      setSupabaseMessage(`Copied redirect URL: ${supabaseRedirectUrl}`);
    } catch {
      setSupabaseStatus("error");
      setSupabaseMessage(`Copy failed. Add this URL manually in Supabase Auth Redirect URLs: ${supabaseRedirectUrl}`);
    }
  }

  function openFixedSupabaseCallback() {
    if (!fixedSupabaseCallbackUrl) {
      setSupabaseStatus("error");
      setSupabaseMessage("Paste the full localhost:3000 Supabase callback URL first.");
      return;
    }
    window.location.href = fixedSupabaseCallbackUrl;
  }

  async function checkSupabaseVaultTable() {
    const client = configuredSupabaseClient();
    if (!client) return;
    setSupabaseStatus("working");
    setSupabaseMessage("Checking Supabase vault table...");
    const { error } = await client.from("app_vaults").select("vault_key").limit(1);
    if (error) {
      setSupabaseStatus("error");
      setSupabaseMessage(`Supabase table check failed: ${error.message}`);
      return;
    }
    setSupabaseStatus("ok");
    setSupabaseMessage("Supabase table is installed and responding. Log in before pushing or pulling the vault.");
  }

  async function upsertCloudRows(
    tableName: string,
    rows: Record<string, unknown>[],
    onConflict = "user_id,id",
    onProgress?: (progress: CloudSyncProgress) => void,
  ) {
    const client = configuredSupabaseClient();
    if (!client || rows.length === 0) return;
    const batchSize = cloudSyncBatchSize(tableName);
    for (let index = 0; index < rows.length; index += batchSize) {
      const batch = rows.slice(index, index + batchSize);
      const { error } = await client.from(tableName).upsert(batch, { onConflict });
      if (error) {
        throw new Error(`${tableName} sync failed on rows ${index + 1}-${Math.min(index + batch.length, rows.length)} of ${rows.length}: ${formatUnknownError(error, "Supabase upsert failed.")}`);
      }
      onProgress?.({ tableName, syncedRows: Math.min(index + batch.length, rows.length), totalRows: rows.length });
      await nextFrame();
    }
  }

  async function deleteGeneratedOnlyCloudRows(client: SupabaseClient, userId: string) {
    const results = await Promise.all([
      client.from("offerflow_offers").delete().eq("user_id", userId).in("delivery_channel", ["download", "email-agent"]),
      client.from("offerflow_offers").delete().eq("user_id", userId).eq("status", "draft"),
      client.from("offerflow_offer_memory").delete().eq("user_id", userId).in("channel", ["download", "email-agent"]),
    ]);
    const firstError = results.find((result) => result.error)?.error;
    if (firstError) throw firstError;
  }

  async function pruneObsoleteCloudListings(client: SupabaseClient, userId: string, currentListingIds: Set<string>): Promise<CloudPruneResult> {
    if (currentListingIds.size === 0) return { deletedListings: 0 };
    const cloudIds: string[] = [];
    let deletedListings = 0;
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await client
        .from("offerflow_listings")
        .select("id")
        .eq("user_id", userId)
        .order("id", { ascending: true })
        .range(offset, offset + 999);
      if (error) {
        throw new Error(`Production listing prune scan failed: ${formatUnknownError(error, "Supabase select failed.")}`);
      }
      cloudIds.push(...(data ?? [])
        .map((row) => String((row as { id?: string }).id ?? ""))
        .filter(Boolean));
      if (!data || data.length < 1000) break;
      await nextFrame();
    }
    const staleIds = cloudIds.filter((id) => !currentListingIds.has(id));
    for (let index = 0; index < staleIds.length; index += 100) {
      const batch = staleIds.slice(index, index + 100);
      const { error: deleteError } = await client.from("offerflow_listings").delete().eq("user_id", userId).in("id", batch);
      if (deleteError) {
        throw new Error(`Production listing prune failed: ${formatUnknownError(deleteError, "Supabase delete failed.")}`);
      }
      deletedListings += batch.length;
    }
    return { deletedListings };
  }

  function productionRowsForUser(userId: string) {
    const now = new Date().toISOString();
    const productionOffers = offers.filter(isTrackedOffer);
    const productionOfferIds = new Set(productionOffers.map((offer) => offer.id));
    const productionMemory = offerMemory.filter((memory) => isTrackedMemory(memory) && productionOfferIds.has(memory.offerId));
    const listingRows = properties.map((property) => ({
      user_id: userId,
      id: property.id,
      mls_id: property.mlsId,
      address_key: memoryKeysForProperty(property).addressKey,
      apn: property.apn ?? "",
      full_address: fullPropertyAddress(property),
      city: property.city,
      county: property.county,
      zip: property.zip ?? "",
      status: property.status,
      list_price: property.listPrice,
      arv: property.arv ?? null,
      mao: property.mao ?? null,
      analysis_notes: property.analysisNotes ?? "",
      agent_name: property.agentName,
      agent_email: property.agentEmail,
      agent_phone: property.agentPhone,
      brokerage: property.brokerage ?? "",
      legal_description: property.legalDescription ?? "",
      search_text: propertySearchText(property),
      data: property,
      updated_at: now,
    }));
    const buyerRows = buyers.map((buyer) => ({
      user_id: userId,
      id: buyer.id,
      entity_name: buyer.entityName,
      signer: buyer.signer,
      email: buyer.email,
      data: buyer,
      updated_at: now,
    }));
    const offerRows = productionOffers.map((offer) => ({
      user_id: userId,
      id: offer.id,
      property_id: offer.propertyId,
      buyer_id: offer.buyerId,
      offer_price: offer.price,
      status: offer.status,
      delivery_channel: offer.deliveryChannel ?? "",
      sent_at: offer.sentAt ?? null,
      follow_up_at: offer.followUpAt ?? null,
      data: offer,
      updated_at: now,
    }));
    const memoryRows = productionMemory.map((memory) => ({
      user_id: userId,
      id: memory.id,
      offer_id: memory.offerId,
      property_id: memory.propertyId,
      mls_id: memory.mlsId,
      address_key: memory.addressKey,
      mls_key: memory.mlsKey,
      apn_key: memory.apnKey ?? "",
      full_address: memory.fullAddress,
      agent_email: memory.agentEmail,
      channel: memory.channel,
      sent_at: memory.sentAt,
      data: memory,
      updated_at: now,
    }));
    const templateRows = templates.map((template) => ({
      user_id: userId,
      id: template.id,
      name: template.name,
      form_type: template.formType ?? "",
      field_count: template.fields.length,
      data: template,
      updated_at: now,
    }));
    const emailTemplateRows = emailTemplates.map((template) => ({
      user_id: userId,
      id: template.id,
      name: template.name,
      subject: template.subject,
      data: template,
      updated_at: now,
    }));
    const documentRows = generatedDocuments.map((document) => ({
      user_id: userId,
      id: document.id,
      offer_id: document.offerId,
      property_id: document.propertyId,
      buyer_id: document.buyerId,
      file_name: document.fileName,
      storage_bucket: document.storageBucket ?? "",
      storage_path: document.storagePath ?? "",
      mime_type: document.mimeType,
      byte_size: document.byteSize,
      generated_at: document.generatedAt,
      channel: document.channel,
      data: document,
      updated_at: now,
    }));
    const sendEventRows = sendEvents.map((event) => ({
      user_id: userId,
      id: event.id,
      offer_id: event.offerId,
      property_id: event.propertyId,
      buyer_id: event.buyerId,
      channel: event.channel,
      status: event.status,
      recipient_email: event.recipientEmail,
      occurred_at: event.occurredAt,
      data: event,
      updated_at: now,
    }));
    const settingsRows = [
      {
        user_id: userId,
        id: "settings",
        data: { ...settings, ghlApiToken: "", supabasePublishableKey: "" },
        updated_at: now,
      },
      {
        user_id: userId,
        id: "buy_box",
        data: buyBox,
        updated_at: now,
      },
      {
        user_id: userId,
        id: "queue_decisions",
        data: queueDecisions,
        updated_at: now,
      },
      {
        user_id: userId,
        id: "agent_suppressions",
        data: agentSuppressions,
        updated_at: now,
      },
      {
        user_id: userId,
        id: "import_batches",
        data: importBatches,
        updated_at: now,
      },
      {
        user_id: userId,
        id: "cloud_sync_audits",
        data: cloudSyncAudits,
        updated_at: now,
      },
      {
        user_id: userId,
        id: "pdf_visual_review",
        data: pdfVisualReview ?? {},
        updated_at: now,
      },
    ];
    return { listingRows, buyerRows, offerRows, memoryRows, templateRows, emailTemplateRows, documentRows, sendEventRows, settingsRows };
  }

  async function safeSupabaseProductionCheck(onProgress?: (message: string) => void) {
    const client = configuredSupabaseClient();
    if (!client) throw new Error("Supabase URL/key are not configured.");
    onProgress?.("Checking Supabase login for production tables...");
    const user = await refreshSupabaseSession(client, false);
    if (!user) {
      throw new Error("Log in with Supabase before checking production tables.");
    }
    onProgress?.(`Login confirmed for ${user.email}. Checking production tables...`);
    const tableChecks = [
      { tableName: "offerflow_listings", select: "id,mls_id,address_key,apn,full_address,city,county,zip,arv,mao,analysis_notes,agent_email,agent_phone,brokerage,legal_description,search_text" },
      { tableName: "offerflow_buyers", select: "id,entity_name,email" },
      { tableName: "offerflow_offers", select: "id,property_id,buyer_id,delivery_channel,sent_at" },
      { tableName: "offerflow_offer_memory", select: "id,address_key,mls_key,apn_key,agent_email,sent_at" },
      { tableName: "offerflow_contract_templates", select: "id,name,field_count" },
      { tableName: "offerflow_email_templates", select: "id,name,subject" },
      { tableName: "offerflow_generated_documents", select: "id,offer_id,storage_path,byte_size" },
      { tableName: "offerflow_send_events", select: "id,offer_id,channel,recipient_email,occurred_at" },
      { tableName: "offerflow_settings", select: "id,data" },
    ];
    for (const { tableName, select } of tableChecks) {
      onProgress?.(`Checking ${tableName}...`);
      const { error } = await client.from(tableName).select(select).limit(1);
      if (error) {
        throw new Error(`Production schema needs the latest ${tableName} setup: ${error.message}. Run docs/supabase-vault-schema.sql in Supabase SQL Editor.`);
      }
    }
    onProgress?.("Checking OfferFlow schema version...");
    const { data: schemaVersion, error: schemaVersionError } = await client
      .from("offerflow_schema_versions")
      .select("version")
      .eq("id", "production")
      .maybeSingle();
    if (schemaVersionError) {
      throw new Error(`Production schema version check failed: ${schemaVersionError.message}. Run docs/supabase-vault-schema.sql in Supabase SQL Editor.`);
    }
    if (schemaVersion?.version !== REQUIRED_SUPABASE_SCHEMA_VERSION) {
      throw new Error(`Production schema is not current. Expected ${REQUIRED_SUPABASE_SCHEMA_VERSION}, found ${schemaVersion?.version ?? "nothing"}. Run the latest Supabase SQL from OfferFlow.`);
    }
    onProgress?.("Checking Supabase PDF storage bucket...");
    const { error: storageError } = await client.storage.from("offerflow-contracts").list(user.id, { limit: 1 });
    if (storageError) {
      throw new Error(`Supabase Storage bucket is not ready: ${storageError.message}`);
    }
    return `${tableChecks.length} tables, schema ${REQUIRED_SUPABASE_SCHEMA_VERSION}, APN/ARV/MAO indexes, and offerflow-contracts storage are ready.`;
  }

  async function checkSupabaseProductionTables() {
    if (!configuredSupabaseClient()) return;
    setSupabaseStatus("working");
    setSupabaseMessage("Checking production tables and storage bucket...");
    try {
      const detail = await safeSupabaseProductionCheck((message) => {
        setSupabaseMessage(message);
      });
      setSupabaseStatus("ok");
      setSupabaseProductionReady(true);
      setSupabaseMessage(detail);
    } catch (error) {
      setSupabaseStatus("error");
      setSupabaseProductionReady(false);
      setSupabaseMessage(error instanceof Error ? error.message : "Production Supabase table check failed.");
    }
  }

  React.useEffect(() => {
    if (settings.databaseMode !== "supabase-ready" || !supabaseUser || !productionStatus.lastSyncAt || supabaseProductionReady) return;
    const autoCheckKey = `${supabaseUser.id}-${productionStatus.lastSyncAt}-${REQUIRED_SUPABASE_SCHEMA_VERSION}`;
    if (productionAutoCheckRef.current === autoCheckKey) return;
    productionAutoCheckRef.current = autoCheckKey;
    void (async () => {
      try {
        const detail = await safeSupabaseProductionCheck();
        setSupabaseProductionReady(true);
        setSupabaseStatus((current) => current === "error" ? current : "ok");
        setSupabaseMessage((current) => current || detail);
      } catch (error) {
        setSupabaseProductionReady(false);
        setSupabaseStatus("error");
        setSupabaseMessage(formatUnknownError(error, "Production Supabase table check failed."));
      }
    })();
    // safeSupabaseProductionCheck intentionally reads the current Supabase settings/session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productionStatus.lastSyncAt, settings.databaseMode, supabaseProductionReady, supabaseUser]);

  async function copySupabaseSql() {
    setSupabaseStatus("working");
    setSupabaseMessage("Copying Supabase SQL...");
    try {
      const response = await fetch("/supabase-vault-schema.sql");
      if (!response.ok) throw new Error("Could not load /supabase-vault-schema.sql.");
      await navigator.clipboard.writeText(await response.text());
      setSupabaseStatus("ok");
      setSupabaseMessage(`Copied Supabase SQL ${REQUIRED_SUPABASE_SCHEMA_VERSION}. Paste it into Supabase SQL Editor, run it, then click Check production tables.`);
    } catch (error) {
      setSupabaseStatus("error");
      setSupabaseMessage(error instanceof Error ? error.message : "Could not copy Supabase SQL.");
    }
  }

  async function syncProductionToSupabase({ silent = false }: { silent?: boolean } = {}) {
    if (isPartnerAccess) {
      if (!silent) {
        setSupabaseStatus("error");
        setSupabaseMessage("Partner access can send offers, but full Supabase sync is admin-only.");
      }
      return false;
    }
    const client = configuredSupabaseClient();
    if (!client) return false;
    if (productionSyncBusyRef.current) {
      const message = "A production Supabase sync is already running. Wait for it to finish before starting another one.";
      if (silent) {
        setCloudSyncMessage(`Autosync paused: ${message}`);
      } else {
        setSupabaseStatus("working");
        setSupabaseMessage(message);
      }
      return false;
    }
    if (!supabaseProductionReady) {
      const message = "Run Check production tables successfully before syncing the normalized production database.";
      if (silent) {
        setCloudSyncMessage(`Autosync paused: ${message}`);
      } else {
        setSupabaseStatus("error");
        setSupabaseMessage(message);
      }
      return false;
    }
    productionSyncBusyRef.current = true;
    if (!silent) {
      setSupabaseStatus("working");
      setSupabaseMessage("Syncing normalized production tables to Supabase...");
    }
    try {
      const user = await refreshSupabaseSession(client, false);
      if (!user) {
        const message = "Log in with Supabase before syncing production tables.";
        if (silent) {
          setCloudSyncMessage(`Autosync paused: ${message}`);
        } else {
          setSupabaseStatus("error");
          setSupabaseMessage(message);
        }
        return false;
      }
      const showProgress = (message: string) => {
        if (silent) {
          setCloudSyncMessage(message);
        } else {
          setSupabaseMessage(message);
        }
      };
      const progressFor = (label: string) => ({ tableName, syncedRows, totalRows }: CloudSyncProgress) => {
        showProgress(`${label}: ${syncedRows.toLocaleString()} of ${totalRows.toLocaleString()} rows synced to ${tableName}...`);
      };
      const rows = productionRowsForUser(user.id);
      const existingCloudListingCount = cloudListingSearch.total || properties.length;
      showProgress("Cleaning generated-only draft/download rows from Supabase...");
      await deleteGeneratedOnlyCloudRows(client, user.id);
      await nextFrame();
      await upsertCloudRows("offerflow_listings", rows.listingRows, "user_id,id", progressFor("Listings"));
      let pruneResult: CloudPruneResult = { deletedListings: 0 };
      if (shouldPruneCloudListings(rows.listingRows.length, existingCloudListingCount)) {
        showProgress("Reconciling stale production listing rows...");
        pruneResult = await pruneObsoleteCloudListings(client, user.id, new Set(rows.listingRows.map((row) => String(row.id))));
      }
      await upsertCloudRows("offerflow_buyers", rows.buyerRows, "user_id,id", progressFor("Buyers"));
      await upsertCloudRows("offerflow_offers", rows.offerRows, "user_id,id", progressFor("Offers"));
      await upsertCloudRows("offerflow_offer_memory", rows.memoryRows, "user_id,id", progressFor("Offer memory"));
      await upsertCloudRows("offerflow_contract_templates", rows.templateRows, "user_id,id", progressFor("Contract templates"));
      await upsertCloudRows("offerflow_email_templates", rows.emailTemplateRows, "user_id,id", progressFor("Email templates"));
      await upsertCloudRows("offerflow_generated_documents", rows.documentRows, "user_id,id", progressFor("Generated documents"));
      await upsertCloudRows("offerflow_send_events", rows.sendEventRows, "user_id,id", progressFor("Send events"));
      await upsertCloudRows("offerflow_settings", rows.settingsRows, "user_id,id", progressFor("Settings"));
      const syncedAt = new Date().toISOString();
      const audit: CloudSyncAudit = {
        id: crypto.randomUUID(),
        syncedAt,
        mode: silent ? "autosync" : "manual",
        schemaVersion: REQUIRED_SUPABASE_SCHEMA_VERSION,
        listingCount: rows.listingRows.length,
        offerCount: rows.offerRows.length,
        memoryCount: rows.memoryRows.length,
        documentCount: rows.documentRows.length,
        sendEventCount: rows.sendEventRows.length,
        templateCount: rows.templateRows.length + rows.emailTemplateRows.length,
        settingsRowCount: rows.settingsRows.length,
      };
      const nextCloudSyncAudits = [audit, ...cloudSyncAudits].slice(0, 100);
      await upsertCloudRows("offerflow_settings", [{
        user_id: user.id,
        id: "cloud_sync_audits",
        data: nextCloudSyncAudits,
        updated_at: syncedAt,
      }], "user_id,id", progressFor("Sync audit"));
      setCloudSyncAudits(nextCloudSyncAudits);
      const pruneMessage = pruneResult.deletedListings ? ` Pruned ${pruneResult.deletedListings.toLocaleString()} stale cloud listing row${pruneResult.deletedListings === 1 ? "" : "s"}.` : "";
      const message = `Production sync complete: ${rows.listingRows.length} listings, ${rows.offerRows.length} sent offers, ${rows.memoryRows.length} address-memory rows, ${importBatches.length} import batches, ${generatedDocuments.length} documents, ${sendEvents.length} send events.${pruneMessage}`;
      setProductionStatus((status) => ({
        ...status,
        lastSyncAt: syncedAt,
        lastSyncFingerprint: productionSyncFingerprint,
        lastManualMessage: message,
        lastError: "",
        lastErrorAt: "",
      }));
      if (!silent) {
        setSupabaseStatus("ok");
        setSupabaseMessage(message);
      } else {
        setCloudSyncMessage(`Autosynced to Supabase at ${new Date(syncedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.`);
      }
      return true;
    } catch (error) {
      const message = formatUnknownError(error, "Production Supabase sync failed.");
      setProductionStatus((status) => ({
        ...status,
        lastErrorAt: new Date().toISOString(),
        lastError: message,
      }));
      if (silent) {
        setCloudSyncMessage(`Autosync failed: ${message}`);
      } else {
        setSupabaseStatus("error");
        setSupabaseMessage(message);
      }
      return false;
    } finally {
      productionSyncBusyRef.current = false;
    }
  }

  async function pushProductionToSupabase() {
    await syncProductionToSupabase();
  }

  function exportProductionSyncPreview() {
    const rows = productionRowsForUser("preview-user");
    const syncRows = [
      ["schemaVersion", REQUIRED_SUPABASE_SCHEMA_VERSION, "Required Supabase schema before sync."],
      ["offerflow_listings", rows.listingRows.length, "Listings, including APN, ARV, MAO, and analysis notes."],
      ["offerflow_buyers", rows.buyerRows.length, "Buyer/signer records."],
      ["offerflow_offers", rows.offerRows.length, "Tracked sent/live offers only; draft/download-only rows are excluded."],
      ["offerflow_offer_memory", rows.memoryRows.length, "Address, MLS, APN, agent, and send-history memory."],
      ["offerflow_contract_templates", rows.templateRows.length, "Mapped FAR/BAR templates and field boxes."],
      ["offerflow_email_templates", rows.emailTemplateRows.length, "Email subject/body templates."],
      ["offerflow_generated_documents", rows.documentRows.length, "Generated PDF metadata; files upload to private storage when logged in."],
      ["offerflow_send_events", rows.sendEventRows.length, "GHL/Gmail/send audit events."],
      ["offerflow_settings", rows.settingsRows.length, "Settings, buy box, queue decisions, suppressions, and import batches without private tokens."],
      ["import_batches", importBatches.length, "MLS import history saved inside offerflow_settings/import_batches."],
      ["pdf_visual_review", pdfVisualReview ? "1" : "0", "Final human visual signoff for the current contract map."],
      ["generated_pdf_storage_forecast_gb_5yr", estimatedFiveYearPdfGb.toFixed(2), "Estimated PDF storage at current PDF size and target offer volume."],
    ];
    const headers = ["item", "countOrValue", "detail"];
    downloadText(
      "offerflow-production-sync-preview.csv",
      [headers.join(","), ...syncRows.map((row) => row.map(csvEscape).join(","))].join("\n"),
      "text/csv",
    );
  }

  function exportCloudSyncAudits() {
    const headers = ["syncedAt", "mode", "schemaVersion", "listings", "offers", "memoryRows", "documents", "sendEvents", "templates", "settingsRows"];
    const rows = cloudSyncAudits.map((audit) => [
      audit.syncedAt,
      audit.mode,
      audit.schemaVersion,
      audit.listingCount,
      audit.offerCount,
      audit.memoryCount,
      audit.documentCount,
      audit.sendEventCount,
      audit.templateCount,
      audit.settingsRowCount,
    ]);
    downloadText("offerflow-cloud-sync-audit.csv", [headers.map(csvEscape).join(","), ...rows.map((row) => row.map(csvEscape).join(","))].join("\n"), "text/csv");
  }

  React.useEffect(() => {
    if (settings.databaseMode !== "supabase-ready" || !supabaseUser) return undefined;
    if (lastAutoSyncFingerprintRef.current === productionSyncFingerprint) return undefined;
    if (autoSyncTimerRef.current) window.clearTimeout(autoSyncTimerRef.current);
    setCloudSyncMessage("Autosync queued for Supabase...");
    autoSyncTimerRef.current = window.setTimeout(() => {
      void (async () => {
        if (autoSyncBusyRef.current) return;
        autoSyncBusyRef.current = true;
        try {
          const synced = await syncProductionToSupabase({ silent: true });
          if (synced) {
            lastAutoSyncFingerprintRef.current = productionSyncFingerprint;
            setCloudSyncMessage(`Autosynced to Supabase at ${new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.`);
          }
        } finally {
          autoSyncBusyRef.current = false;
        }
      })();
    }, 1500);
    return () => {
      if (autoSyncTimerRef.current) window.clearTimeout(autoSyncTimerRef.current);
    };
    // syncProductionToSupabase intentionally reads the latest render state when the debounce fires.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productionSyncFingerprint, settings.databaseMode, supabaseUser]);

  async function pullProductionFromSupabase() {
    const client = configuredSupabaseClient();
    if (!client) return;
    if (!supabaseProductionReady) {
      setSupabaseStatus("error");
      setSupabaseMessage("Run Check production tables successfully before pulling the normalized production database.");
      return;
    }
    setSupabaseStatus("working");
    setSupabaseMessage("Loading normalized production tables from Supabase...");
    const user = await refreshSupabaseSession(client, false);
    if (!user) {
      setSupabaseStatus("error");
      setSupabaseMessage("Log in with Supabase before loading production tables.");
      return;
    }
    try {
      setSupabaseMessage(`Login confirmed for ${user.email}. Saving restore checkpoint before pulling production data...`);
      const checkpointAt = await saveRestoreCheckpoint("production Supabase pull");
      setSupabaseMessage("Restore checkpoint saved. Reading production tables from Supabase...");
      const [listingResult, buyerResult, offerResult, memoryResult, documentResult, sendEventResult, templateResult, emailTemplateResult, settingsResult] = await Promise.all([
        client.from("offerflow_listings").select("data").eq("user_id", user.id),
        client.from("offerflow_buyers").select("data").eq("user_id", user.id),
        client.from("offerflow_offers").select("data").eq("user_id", user.id),
        client.from("offerflow_offer_memory").select("data").eq("user_id", user.id),
        client.from("offerflow_generated_documents").select("data").eq("user_id", user.id),
        client.from("offerflow_send_events").select("data").eq("user_id", user.id),
        client.from("offerflow_contract_templates").select("data").eq("user_id", user.id),
        client.from("offerflow_email_templates").select("data").eq("user_id", user.id),
        client.from("offerflow_settings").select("id,data").eq("user_id", user.id),
      ]);
      const results = [listingResult, buyerResult, offerResult, memoryResult, documentResult, sendEventResult, templateResult, emailTemplateResult, settingsResult];
      const firstError = results.find((result) => result.error)?.error;
      if (firstError) throw firstError;
      const readData = <T,>(rows: unknown) => ((rows ?? []) as { data: T }[]).map((row) => row.data).filter(Boolean);
      const settingsRows = (settingsResult.data ?? []) as { id: string; data: unknown }[];
      const cloudSettings = settingsRows.find((row) => row.id === "settings")?.data as Partial<AppSettings> | undefined;
      const cloudBuyBox = settingsRows.find((row) => row.id === "buy_box")?.data as BuyBox | undefined;
      const cloudQueueDecisions = settingsRows.find((row) => row.id === "queue_decisions")?.data as QueueDecision[] | undefined;
      const cloudAgentSuppressions = settingsRows.find((row) => row.id === "agent_suppressions")?.data as AgentSuppression[] | undefined;
      const cloudImportBatches = settingsRows.find((row) => row.id === "import_batches")?.data as ImportBatch[] | undefined;
      const cloudSyncAuditRows = settingsRows.find((row) => row.id === "cloud_sync_audits")?.data as CloudSyncAudit[] | undefined;
      const cloudPdfVisualReviewRaw = settingsRows.find((row) => row.id === "pdf_visual_review")?.data;
      const cloudPdfVisualReview = cloudPdfVisualReviewRaw && typeof cloudPdfVisualReviewRaw === "object" && "reviewedAt" in cloudPdfVisualReviewRaw
        ? cloudPdfVisualReviewRaw as PdfVisualReview
        : null;
      const cloudOffers = readData<Offer>(offerResult.data).filter(isTrackedOffer);
      const cloudOfferIds = new Set(cloudOffers.map((offer) => offer.id));
      const cloudMemory = readData<OfferMemory>(memoryResult.data).filter((memory) => isTrackedMemory(memory) && cloudOfferIds.has(memory.offerId));
      const cloudListings = readData<Property>(listingResult.data);
      const cloudBuyers = readData<Buyer>(buyerResult.data);
      const cloudDocuments = readData<GeneratedDocument>(documentResult.data);
      const cloudSendEvents = readData<SendEvent>(sendEventResult.data);
      const cloudTemplates = readData<ContractTemplate>(templateResult.data);
      const cloudEmailTemplates = readData<EmailTemplate>(emailTemplateResult.data);
      setSupabaseMessage(`Loaded ${cloudListings.length} listings, ${cloudOffers.length} offers, ${cloudMemory.length} memory rows, ${cloudDocuments.length} documents, and ${cloudSendEvents.length} send events. Applying to OfferFlow...`);
      applyVaultSnapshot({
        properties: cloudListings,
        buyers: cloudBuyers,
        offers: cloudOffers,
        offerMemory: cloudMemory,
        generatedDocuments: cloudDocuments,
        sendEvents: cloudSendEvents,
        cloudSyncAudits: Array.isArray(cloudSyncAuditRows) ? cloudSyncAuditRows : [],
        queueDecisions: Array.isArray(cloudQueueDecisions) ? cloudQueueDecisions : [],
        agentSuppressions: Array.isArray(cloudAgentSuppressions) ? cloudAgentSuppressions : [],
        importBatches: Array.isArray(cloudImportBatches) ? cloudImportBatches : [],
        pdfVisualReview: cloudPdfVisualReview ?? undefined,
        templates: cloudTemplates,
        emailTemplates: cloudEmailTemplates,
        settings: cloudSettings,
        buyBox: cloudBuyBox,
      });
      setSupabaseStatus("ok");
      const pulledAt = new Date().toISOString();
      const message = `Production DB pull complete: ${cloudListings.length} listings, ${cloudOffers.length} offers, ${cloudMemory.length} memory rows, ${cloudDocuments.length} documents, ${cloudSendEvents.length} send events. Restore checkpoint saved first at ${new Date(checkpointAt).toLocaleString()}.`;
      setProductionStatus((status) => ({
        ...status,
        lastPullAt: pulledAt,
        lastPullMessage: message,
        lastError: "",
        lastErrorAt: "",
      }));
      setSupabaseMessage(message);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not load production Supabase tables.";
      setProductionStatus((status) => ({
        ...status,
        lastErrorAt: new Date().toISOString(),
        lastError: message,
      }));
      setSupabaseStatus("error");
      setSupabaseMessage(message);
    }
  }

  async function checkBackendProductionBridge() {
    setSupabaseStatus("working");
    setSupabaseMessage("Checking no-login backend production database bridge...");
    try {
      const response = await fetch(`/api/supabase/production?action=status&ownerEmail=${encodeURIComponent(settings.supabaseSyncEmail || seededSettings.supabaseSyncEmail || "")}`);
      const data = await response.json().catch(() => ({})) as { ok?: boolean; message?: string; listingCount?: number; schemaReady?: boolean };
      if (!response.ok || !data.ok) throw new Error(data.message || "Backend production bridge is not ready.");
      setBackendCloudListingCount(data.listingCount ?? 0);
      setSupabaseProductionReady(Boolean(data.schemaReady));
      setSupabaseStatus("ok");
      setSupabaseMessage(`${data.message || "Backend production bridge is ready."} Cloud has ${(data.listingCount ?? 0).toLocaleString()} listings.`);
    } catch (error) {
      setSupabaseStatus("error");
      setSupabaseMessage(error instanceof Error ? error.message : "Could not check backend production bridge.");
    }
  }

  async function syncProductionViaBackend() {
    if (isPartnerAccess) {
      setSupabaseStatus("error");
      setSupabaseMessage("Partner access can send offers, but full production sync is admin-only. Live offer memory still syncs after each send.");
      return;
    }
    setSupabaseStatus("working");
    setSupabaseMessage("Syncing through the no-login backend database bridge in safe chunks...");
    try {
      const ownerEmail = settings.supabaseSyncEmail || seededSettings.supabaseSyncEmail;
      const postBridge = async <T extends { ok?: boolean; message?: string }>(body: Record<string, unknown>) => {
        const response = await fetch("/api/supabase/production", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ownerEmail, ...body }),
        });
        const data = await response.json().catch(() => ({})) as T;
        if (!response.ok || !data.ok) throw new Error(data.message || "Backend production sync failed.");
        return data;
      };
      const syncChunk = async (chunkKey: string, items: Record<string, unknown>[], label: string, chunkSize = 200) => {
        if (!items.length) return 0;
        let syncedRows = 0;
        for (let index = 0; index < items.length; index += chunkSize) {
          const batch = items.slice(index, index + chunkSize);
          setSupabaseMessage(`${label}: syncing ${Math.min(index + batch.length, items.length).toLocaleString()} of ${items.length.toLocaleString()} rows through backend bridge...`);
          const data = await postBridge<{ ok?: boolean; message?: string; syncedRows?: number }>({
            action: "sync_chunk",
            chunkKey,
            items: batch,
          });
          syncedRows += data.syncedRows ?? batch.length;
          await nextFrame();
        }
        return syncedRows;
      };
      const snapshot = createVaultSnapshot();
      const productionOffers = offers.filter(isTrackedOffer);
      const productionOfferIds = new Set(productionOffers.map((offer) => offer.id));
      const productionMemory = offerMemory.filter((memory) => isTrackedMemory(memory) && productionOfferIds.has(memory.offerId));
      await syncChunk("properties", properties as unknown as Record<string, unknown>[], "Listings", 150);
      await syncChunk("buyers", buyers as unknown as Record<string, unknown>[], "Buyers", 200);
      await syncChunk("offers", productionOffers as unknown as Record<string, unknown>[], "Offers", 200);
      await syncChunk("offerMemory", productionMemory as unknown as Record<string, unknown>[], "Offer memory", 200);
      await syncChunk("templates", templates as unknown as Record<string, unknown>[], "Contract templates", 100);
      await syncChunk("emailTemplates", emailTemplates as unknown as Record<string, unknown>[], "Email templates", 100);
      await syncChunk("generatedDocuments", generatedDocuments as unknown as Record<string, unknown>[], "Generated documents", 100);
      await syncChunk("sendEvents", sendEvents as unknown as Record<string, unknown>[], "Send events", 200);
      setSupabaseMessage("Settings and import history: syncing through backend bridge...");
      await postBridge({
        action: "sync_chunk",
        chunkKey: "settings",
        snapshot: {
          settings: snapshot.settings,
          buyBox: snapshot.buyBox,
          queueDecisions: snapshot.queueDecisions,
          agentSuppressions: snapshot.agentSuppressions,
          importBatches: snapshot.importBatches,
          cloudSyncAudits: snapshot.cloudSyncAudits,
          pdfVisualReview: snapshot.pdfVisualReview,
        },
      });
      setSupabaseMessage("Reconciling stale production listing rows...");
      const pruneData = await postBridge<{ ok?: boolean; message?: string; deletedListings?: number; listingCount?: number }>({
        action: "prune_listings",
        listingIds: properties.map((property) => property.id),
      });
      setBackendCloudListingCount(pruneData.listingCount ?? properties.length);
      const syncedAt = new Date().toISOString();
      const pruneMessage = pruneData.deletedListings ? ` Pruned ${pruneData.deletedListings.toLocaleString()} stale cloud listing row${pruneData.deletedListings === 1 ? "" : "s"}.` : "";
      const message = `Backend production sync complete: ${properties.length.toLocaleString()} listings, ${productionOffers.length.toLocaleString()} offers, ${productionMemory.length.toLocaleString()} memory rows.${pruneMessage}`;
      setProductionStatus((status) => ({
        ...status,
        lastSyncAt: syncedAt,
        lastSyncFingerprint: productionSyncFingerprint,
        lastManualMessage: message,
        lastError: "",
        lastErrorAt: "",
      }));
      setSupabaseProductionReady(true);
      setSupabaseStatus("ok");
      setSupabaseMessage(message);
    } catch (error) {
      setSupabaseStatus("error");
      setSupabaseMessage(error instanceof Error ? error.message : "Backend production sync failed.");
    }
  }

  async function pullProductionViaBackend() {
    setSupabaseStatus("working");
    setSupabaseMessage("Pulling from the no-login backend production database bridge...");
    try {
      const checkpointAt = await saveRestoreCheckpoint("backend production DB pull");
      const response = await fetch("/api/supabase/production", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "pull",
          ownerEmail: settings.supabaseSyncEmail || seededSettings.supabaseSyncEmail,
        }),
      });
      const data = await response.json().catch(() => ({})) as { ok?: boolean; message?: string; snapshot?: VaultSnapshotInput; listingCount?: number };
      if (!response.ok || !data.ok || !data.snapshot) throw new Error(data.message || "Backend production pull failed.");
      setBackendCloudListingCount(data.listingCount ?? (Array.isArray(data.snapshot.properties) ? data.snapshot.properties.length : 0));
      applyVaultSnapshot(data.snapshot);
      const pulledAt = new Date().toISOString();
      const message = `${data.message || "Backend production pull complete."} Restore checkpoint saved first at ${new Date(checkpointAt).toLocaleString()}.`;
      setLastRestoreCheckpointAt(checkpointAt);
      setProductionStatus((status) => ({
        ...status,
        lastPullAt: pulledAt,
        lastPullMessage: message,
        lastError: "",
        lastErrorAt: "",
      }));
      setSupabaseProductionReady(true);
      setSupabaseStatus("ok");
      setSupabaseMessage(message);
    } catch (error) {
      setSupabaseStatus("error");
      setSupabaseMessage(error instanceof Error ? error.message : "Backend production pull failed.");
    }
  }

  React.useEffect(() => {
    const restoreKey = `${backendOwnerEmail}:${properties.length}`;
    if (backendAutoRestoreRef.current === restoreKey) return undefined;
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const params = new URLSearchParams({
            action: "status",
            ownerEmail: backendOwnerEmail,
          });
          const response = await fetch(`/api/supabase/production?${params.toString()}`);
          const data = await response.json().catch(() => ({})) as {
            ok?: boolean;
            message?: string;
            schemaReady?: boolean;
            listingCount?: number;
          };
          const cloudListingCount = data.listingCount ?? 0;
          if (!response.ok || !data.ok || !data.schemaReady) return;
          backendAutoRestoreRef.current = restoreKey;
          setBackendCloudListingCount(cloudListingCount);
          setSupabaseProductionReady(true);
          if (cloudListingCount <= properties.length) {
            setSupabaseStatus((current) => current === "working" ? current : "ok");
            setSupabaseMessage((current) => current || `Cloud database is connected with ${cloudListingCount.toLocaleString()} listings.`);
            return;
          }
          setSupabaseStatus("working");
          setSupabaseMessage(`Cloud database has ${cloudListingCount.toLocaleString()} listings and this browser has ${properties.length.toLocaleString()}. Restoring the full cloud vault...`);
          await pullProductionViaBackend();
        } catch (error) {
          setSupabaseStatus("error");
          setSupabaseMessage(formatUnknownError(error, "Could not auto-restore the production database."));
        }
      })();
    }, 900);
    return () => window.clearTimeout(timer);
    // pullProductionViaBackend intentionally repairs stale/partial browser caches from the full backend database once per page load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backendOwnerEmail, properties.length, supabaseProductionReady]);

  function trimLocalListingCache() {
    if (!supabaseProductionReady || !productionStatus.lastSyncAt) {
      setSupabaseStatus("error");
      setSupabaseMessage("Sync production DB to Supabase first. After the cloud has the full database, OfferFlow can trim the browser cache safely.");
      return;
    }
    const beforeCount = properties.length;
    const keepIds = new Set<string>();
    if (selectedPropertyId) keepIds.add(selectedPropertyId);
    offers.forEach((offer) => keepIds.add(offer.propertyId));
    offerMemory.forEach((memory) => keepIds.add(memory.propertyId));
    queueSession.targetPropertyIds.forEach((propertyId) => keepIds.add(propertyId));
    [...properties]
      .sort((a, b) => (b.sourceImportedAt ?? "").localeCompare(a.sourceImportedAt ?? ""))
      .slice(0, 250)
      .forEach((property) => keepIds.add(property.id));
    const kept = properties.filter((property) => keepIds.has(property.id));
    if (kept.length === beforeCount) {
      setSupabaseStatus("ok");
      setSupabaseMessage(`Local cache already compact: ${beforeCount.toLocaleString()} listing${beforeCount === 1 ? "" : "s"} kept. Supabase remains the full source of truth.`);
      return;
    }
    setProperties(kept);
    if (selectedPropertyId && !kept.some((property) => property.id === selectedPropertyId)) {
      setSelectedPropertyId(kept[0]?.id ?? "");
    }
    setCloudListingSearch((current) => ({ ...current, status: "idle", rows: [], total: 0, candidateCount: 0, message: "" }));
    setSupabaseStatus("ok");
    setSupabaseMessage(`Trimmed local listing cache from ${beforeCount.toLocaleString()} to ${kept.length.toLocaleString()} rows. Full listing history stays searchable in Supabase.`);
  }

  function reconcileSendMemory() {
    const nextOffers = offers.filter(isTrackedOffer);
    const nextOfferIds = new Set(nextOffers.map((offer) => offer.id));
    const nextMemory = offerMemory.filter((memory) => isTrackedMemory(memory) && nextOfferIds.has(memory.offerId));
    const removedOfferCount = offers.length - nextOffers.length;
    const removedMemoryCount = offerMemory.length - nextMemory.length;
    setOffers(nextOffers);
    setOfferMemory(nextMemory);
    setVaultMessage(
      removedOfferCount || removedMemoryCount
        ? `Reconciled send memory: removed ${removedOfferCount} generated/test offer row${removedOfferCount === 1 ? "" : "s"} and ${removedMemoryCount} generated/test memory row${removedMemoryCount === 1 ? "" : "s"}.`
        : "Send memory is clean. Only Gmail and GoHighLevel sends are counted as real offers.",
    );
  }

  async function pushVaultToSupabase() {
    const client = configuredSupabaseClient();
    if (!client) return;
    setSupabaseStatus("working");
    setSupabaseMessage("Saving OfferFlow vault to Supabase...");
    const user = await refreshSupabaseSession(client);
    if (!user) {
      setSupabaseStatus("error");
      setSupabaseMessage("Supabase is connected, but you are not logged in yet. Send/open the magic link first.");
      return;
    }
    const { error } = await client.from("app_vaults").upsert({
      user_id: user.id,
      vault_key: "main",
      data: createVaultSnapshot(),
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id,vault_key" });
    if (error) {
      setSupabaseStatus("error");
      setSupabaseMessage(error.message);
      return;
    }
    setSupabaseStatus("ok");
    setSupabaseMessage("Supabase vault saved. This is now backed up outside the browser.");
  }

  async function pullVaultFromSupabase() {
    const client = configuredSupabaseClient();
    if (!client) return;
    setSupabaseStatus("working");
    setSupabaseMessage("Loading legacy OfferFlow vault backup from Supabase...");
    const user = await refreshSupabaseSession(client, false);
    if (!user) {
      setSupabaseStatus("error");
      setSupabaseMessage("Log in with the Supabase magic link before loading cloud data.");
      return;
    }
    const { data, error } = await client
      .from("app_vaults")
      .select("data, updated_at")
      .eq("user_id", user.id)
      .eq("vault_key", "main")
      .maybeSingle();
    if (error) {
      setSupabaseStatus("error");
      setSupabaseMessage(error.message);
      return;
    }
    if (!data?.data) {
      setSupabaseStatus("error");
      setSupabaseMessage("No legacy Supabase vault backup found yet. For the normal production database restore, use Pull production DB.");
      return;
    }
    setSupabaseMessage(`Legacy vault found from ${new Date(String(data.updated_at)).toLocaleString()}. Saving restore checkpoint before applying it...`);
    const checkpointAt = await saveRestoreCheckpoint("Supabase vault pull");
    applyVaultSnapshot(data.data as VaultSnapshotInput);
    setSupabaseStatus("ok");
    setSupabaseMessage(`Loaded Supabase vault from ${new Date(String(data.updated_at)).toLocaleString()}. Restore checkpoint saved first at ${new Date(checkpointAt).toLocaleString()}.`);
  }

  async function signOutSupabase() {
    const client = configuredSupabaseClient();
    if (!client) return;
    await client.auth.signOut();
    setSupabaseUser(null);
    setSupabaseProductionReady(false);
    setSupabaseStatus("ok");
    setSupabaseMessage("Signed out of Supabase on this browser.");
  }

  async function lookupListingOnline(source: "url" | "web-search" | "pasted-text") {
    const queryText = query || selectedProperty?.address || "";
    setLookupStatus("looking");
    setLookupMessage(source === "url" ? "Reading listing URL..." : source === "web-search" ? "Searching online for a readable listing page..." : "Parsing pasted listing text...");
    setLookupResult(null);
    try {
      let result: OnlineLookupResult;
      if (source === "url" || source === "web-search") {
        const response = await fetch("/api/listing-lookup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: source === "url" ? lookupUrl : "", query: queryText }),
        });
        const data = (await response.json().catch(() => ({}))) as { property?: Property; confidence?: number; notes?: string[]; message?: string };
        if (!response.ok || !data.property) throw new Error(data.message ?? "Online lookup did not return listing details.");
        result = { property: cleanLookupProperty(data.property), confidence: data.confidence ?? 50, notes: data.notes ?? [], source, sourceUrl: source === "url" ? lookupUrl : undefined };
        const firstPassIssues = lookupReviewIssues(result.property);
        if (source === "url" && firstPassIssues.length && queryText) {
          setLookupMessage("URL lookup was incomplete. Trying a second address search for listing-agent details...");
          const fallbackResponse = await fetch("/api/listing-lookup", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url: "", query: queryText }),
          });
          const fallbackData = (await fallbackResponse.json().catch(() => ({}))) as { property?: Property; confidence?: number; notes?: string[]; message?: string };
          if (fallbackResponse.ok && fallbackData.property && !lookupReviewIssues(fallbackData.property).length) {
            result = {
              property: cleanLookupProperty(fallbackData.property),
              confidence: fallbackData.confidence ?? result.confidence,
              notes: [
                "URL lookup was incomplete, so OfferFlow used a stronger address search result.",
                ...result.notes,
                ...(fallbackData.notes ?? []),
              ],
              source,
              sourceUrl: lookupUrl,
            };
          }
        }
      } else {
        const property = propertyFromLookupText(lookupPaste, queryText);
        if (!property.address && !property.mlsId) throw new Error("Paste the visible listing facts first, then parse again.");
        result = { property: cleanLookupProperty(property), confidence: 58, notes: ["Parsed from pasted public listing text. Review before saving."], source: "pasted-text" };
      }
      setLookupResult(result);
      setLookupStatus("ready");
      const requiredIssues = lookupReviewIssues(result.property);
      setLookupMessage(
        requiredIssues.length
          ? `Found a partial listing match with ${result.confidence}% confidence. Fix ${requiredIssues.join(", ")} before saving.`
          : `Found a send-ready listing match with ${result.confidence}% confidence. Review it before saving.`,
      );
    } catch (error) {
      setLookupStatus("error");
      setLookupMessage(error instanceof Error ? error.message : "Lookup failed.");
    }
  }

  function lookupReviewIssues(property: Property) {
    return [
      !property.address ? "address" : "",
      !property.city ? "city" : "",
      !property.zip ? "zip" : "",
      !property.listPrice ? "list price" : "",
      !property.mlsId ? "MLS ID" : "",
      !property.agentName ? "listing agent name" : "",
      !property.agentEmail ? "listing agent email" : "",
    ].filter(Boolean);
  }

  async function retryLookupWithAddressSearch() {
    const queryText = lookupResult ? fullPropertyAddress(lookupResult.property) : query || selectedProperty?.address || "";
    setLookupUrl("");
    setQuery(queryText);
    await lookupListingOnline("web-search");
  }

  async function runEnhancedAddressLookup() {
    setLookupUrl("");
    setLookupPaste("");
    setLookupResult(null);
    const queryText = query || selectedProperty?.address || "";
    setQuery(queryText);
    await lookupListingOnline("web-search");
  }

  function clearLookupReview() {
    setLookupResult(null);
    setLookupMessage("");
    setLookupStatus("idle");
    setLookupUrl("");
    setLookupPaste("");
  }

  function saveLookupResult() {
    if (!lookupResult) return;
    const property = cleanLookupProperty({
      ...lookupResult.property,
      sourceImportedAt: new Date().toISOString(),
    });
    const requiredIssues = lookupReviewIssues(property);
    if (requiredIssues.length) {
      setLookupStatus("error");
      setLookupMessage(`This lookup is not safe to save yet. Add/fix: ${requiredIssues.join(", ")}.`);
      return;
    }
    const merged = mergeProperties(properties, [property]);
    setProperties(merged);
    const savedProperty = merged.find((candidate) => {
      return samePropertyMemoryKeys(candidate, property);
    });
    setSelectedPropertyId(savedProperty?.id ?? property.id);
    setQuery(property.address || property.mlsId);
    setOnlineLookupOpen(false);
    setLookupMessage("");
    setLookupResult(null);
    setImportMessage("Saved online lookup result into the listing database.");
  }

  function updateLookupProperty(update: Partial<Property>) {
    if (!lookupResult) return;
    const nextResult = {
      ...lookupResult,
      property: {
        ...cleanLookupProperty(lookupResult.property),
        ...update,
      },
    };
    nextResult.property = cleanLookupProperty(nextResult.property);
    setLookupResult(nextResult);
    const requiredIssues = lookupReviewIssues(nextResult.property);
    if (requiredIssues.length) {
      setLookupStatus("ready");
      setLookupMessage(`Review/fix before saving: ${requiredIssues.join(", ")}.`);
    } else {
      setLookupStatus("ready");
      setLookupMessage(`Listing is send-ready with ${nextResult.confidence}% confidence. Review once more before saving.`);
    }
  }

  function startFirstQueueOffer() {
    const next = queueRows.find((row) => !row.blockReason && !row.queueDecision) ?? queueRows[0];
    if (!next) return;
    selectProperty(next.property);
    setQuery(next.property.address || next.property.mlsId);
    setView("fire");
  }

  function startQueueSession(limit = queueActionableCount, respectVelocityLimit = false) {
    const targetRows = queueRows.filter((row) => !row.blockReason && !row.queueDecision);
    const targets = targetRows.slice(0, Math.max(0, limit)).map((row) => row.property.id);
    if (!targets.length) {
      setIntegrationStatus("error");
      setIntegrationMessage(respectVelocityLimit ? "Daily or weekly send limit is already reached. Raise the Buy Box send limits if you intentionally want a larger batch." : "No send-ready listings are available in this queue view.");
      return;
    }
    const startedAt = new Date().toISOString();
    setQueueSession({
      id: crypto.randomUUID(),
      startedAt,
      targetPropertyIds: targets,
    });
    setIntegrationStatus("sent");
    setIntegrationMessage(`Loaded ${targets.length.toLocaleString()} listing${targets.length === 1 ? "" : "s"} into the send session.`);
  }

  function startTodayQueueSession() {
    startQueueSession(queueTodayBatchCount, true);
  }

  function clearQueueSession() {
    setQueueSession({ id: "", startedAt: "", targetPropertyIds: [] });
  }

  function openQueueSessionProperty(property = queueSessionNextProperty) {
    if (!property) return;
    selectProperty(property);
    setQuery(property.address || property.mlsId);
    setView("fire");
  }

  function previewQueueSessionSend(channel: "gmail" | "gohighlevel", property = queueSessionNextProperty) {
    if (!property || !primaryBuyer) return;
    void openSendPreview(property, primaryBuyer, channel);
  }

  function previewNextQueueSessionAfterReceipt(channel: "gmail" | "gohighlevel") {
    setGhlSendReceipt(null);
    const next = queueSessionNextProperty;
    if (!next) {
      setView("queue");
      return;
    }
    previewQueueSessionSend(channel, next);
  }

  function pauseQueueSessionProperty(property = queueSessionNextProperty) {
    if (!property) return;
    saveQueueDecision(property, "review-later");
  }

  function skipQueueSessionProperty(property = queueSessionNextProperty) {
    if (!property) return;
    saveQueueDecision(property, "skipped");
  }

  function downloadQueueCsv() {
    const headers = [
      "rank",
      "score",
      "readiness",
      "blockReason",
      "missingSendFields",
      "missingContractFields",
      "sendWarning",
      "listingWarnings",
      "listingDataAgeDays",
      "agentSuppressionStatus",
      "agentSuppressionReason",
      "agentSuppressionNote",
      "queueDecision",
      "resumeAt",
      "address",
      "mlsId",
      "county",
      "apn",
      "listPrice",
      "arv",
      "mao",
      "analysisNotes",
      "offerPrice",
      "dom",
      "agentName",
      "agentEmail",
      "agentPhone",
      "brokerage",
      "fitReasons",
    ];
    const rows = queueRows.map((row, index) => [
      index + 1,
      row.fit.score,
      row.queueDecision ? labelFromSlug(row.queueDecision.status) : row.blockReason ? "Needs data" : "Ready",
      row.blockReason,
      offerSendIssues(row.property).join("; "),
      propertyImportIssues(row.property).join("; "),
      row.suppressionWarning,
      row.listingWarnings.join("; "),
      listingDataAgeDays(row.property) ?? "",
      suppressionForProperty(row.property)?.status ?? "",
      suppressionForProperty(row.property)?.reason ?? "",
      suppressionForProperty(row.property)?.note ?? "",
      row.queueDecision?.status ?? "",
      row.queueDecision?.resumeAt ?? "",
      fullPropertyAddress(row.property),
      row.property.mlsId,
      row.property.county,
      row.property.apn,
      row.property.listPrice,
      row.property.arv ?? "",
      row.property.mao ?? "",
      row.property.analysisNotes ?? "",
      offerPriceForProperty(row.property),
      row.property.dom,
      row.property.agentName,
      row.property.agentEmail,
      row.property.agentPhone,
      row.property.brokerage,
      row.fit.reasons,
    ]);
    downloadText("offerflow-daily-queue.csv", [headers.map(csvEscape).join(","), ...rows.map((row) => row.map(csvEscape).join(","))].join("\n"), "text/csv");
  }

  function downloadQueueSessionCsv() {
    if (!queueSessionIsActive) return;
    const headers = [
      "sessionStartedAt",
      "status",
      "address",
      "mlsId",
      "apn",
      "agentName",
      "agentEmail",
      "listPrice",
      "arv",
      "mao",
      "analysisNotes",
      "offerPrice",
      "blockReason",
      "sendWarning",
      "listingWarnings",
      "listingDataAgeDays",
      "agentSuppressionStatus",
      "agentSuppressionReason",
      "agentSuppressionNote",
      "queueDecision",
      "resumeAt",
    ];
    const rows = queueSessionProperties.map((property) => {
      const decision = activeQueueDecisionForProperty(property);
      const blockReason = sendBlockReason(property);
      const suppression = suppressionForProperty(property);
      const status = hasTrackedMemoryForProperty(property)
        ? "Sent/opened"
        : decision
          ? labelFromSlug(decision.status)
          : blockReason
            ? "Blocked"
            : "Remaining";
      return [
        queueSession.startedAt,
        status,
        fullPropertyAddress(property),
        property.mlsId,
        property.apn,
        property.agentName,
        property.agentEmail,
        property.listPrice,
        property.arv ?? "",
        property.mao ?? "",
        property.analysisNotes ?? "",
        offerPriceForProperty(property),
        blockReason,
        suppressionWarningForProperty(property),
        listingWarningsForProperty(property).join("; "),
        listingDataAgeDays(property) ?? "",
        suppression?.status ?? "",
        suppression?.reason ?? "",
        suppression?.note ?? "",
        decision?.status ?? "",
        decision?.resumeAt ?? "",
      ];
    });
    downloadText(`offerflow-session-${(queueSession.startedAt || new Date().toISOString()).slice(0, 10)}.csv`, [headers.map(csvEscape).join(","), ...rows.map((row) => row.map(csvEscape).join(","))].join("\n"), "text/csv");
  }

  function exportOffersCsv() {
    const headers = [
      "createdAt",
      "offerStatus",
      "mlsStatus",
      "followUpAt",
      "generateMode",
      "deliveryChannel",
      "priceMethod",
      "mlsId",
      "address",
      "apn",
      "dom",
      "agentName",
      "agentEmail",
      "agentPhone",
      "listPrice",
      "arv",
      "mao",
      "analysisNotes",
      "offerPrice",
      "offerToList",
      "soldPrice",
      "soldDate",
      "buyer",
      "template",
      "emailSubject",
      "notes",
    ];
    const rows = offerRows.map(({ offer, property, buyer }) => {
      return [
        offer.createdAt,
        offer.status,
        property?.status,
        offer.followUpAt ?? "",
        offer.generateMode ?? "search",
        deliveryLabel(offer.deliveryChannel),
        priceTypeLabel(offer.priceType),
        property?.mlsId,
        property?.address,
        property?.apn,
        property?.dom,
        property?.agentName,
        property?.agentEmail,
        property?.agentPhone,
        property?.listPrice,
        property?.arv,
        property?.mao,
        property?.analysisNotes,
        offer.price,
        property ? `${Math.round((offer.price / property.listPrice) * 100)}%` : "",
        property?.soldPrice,
        property?.soldDate,
        buyer?.entityName,
        offer.template,
        offer.emailSubject,
        offer.notes,
      ].map(csvEscape);
    });
    downloadText("offerflow-offers.csv", [headers.map(csvEscape).join(","), ...rows.map((row) => row.join(","))].join("\n"), "text/csv");
  }

  function exportControlledTestsCsv() {
    const headers = [
      "createdAt",
      "channel",
      "status",
      "subject",
      "testRecipientName",
      "testRecipientEmail",
      "address",
      "mlsId",
      "apn",
      "offerPrice",
      "buyer",
      "pdfCount",
      "eventCount",
      "ghlProofStatus",
      "ghlProofPassed",
      "ghlProofTotal",
      "ghlContactId",
      "ghlOpportunityId",
      "ghlMessageId",
      "notes",
    ];
    const rows = controlledTestRows.map(({ offer, property, buyer, documents, events }) => {
      const ghlEvent = events.find((event) => event.channel === "gohighlevel" && event.status === "sent");
      const proofChecks = ghlEvent ? ghlProofChecksFromRecord({
        contactId: ghlEvent.ghlContactId,
        opportunityId: ghlEvent.ghlOpportunityId,
        conversationId: ghlEvent.ghlConversationId,
        messageId: ghlEvent.ghlMessageId,
        deliveryMode: ghlEvent.ghlDeliveryMode,
        attachmentCount: ghlEvent.ghlAttachmentCount,
        requestedFieldKeys: ghlEvent.ghlRequestedFieldKeys,
        matchedFieldKeys: ghlEvent.ghlMatchedFieldKeys,
        missingFieldKeys: ghlEvent.ghlMissingFieldKeys,
        persistedCustomFieldsCount: ghlEvent.ghlPersistedCustomFieldsCount,
        customFieldsVerified: ghlEvent.ghlCustomFieldsVerified,
        repairedCustomFieldsCount: ghlEvent.ghlRepairedCustomFieldsCount,
        payloadAudit: ghlEvent.ghlPayloadAudit,
      }) : [];
      const proofPassed = proofChecks.filter((check) => check.ok).length;
      return [
        offer.createdAt,
        deliveryLabel(offer.deliveryChannel),
        offer.status,
        offer.emailSubject ?? "",
        events[0]?.recipientName ?? "",
        events[0]?.recipientEmail ?? "",
        property?.address ?? "",
        property?.mlsId ?? "",
        property?.apn ?? "",
        offer.price,
        buyer?.entityName ?? "",
        documents.length,
        events.length,
        proofChecks.length ? proofPassed === proofChecks.length ? "passed" : "needs_review" : "no_ghl_send",
        proofPassed,
        proofChecks.length,
        ghlEvent?.ghlContactId ?? "",
        ghlEvent?.ghlOpportunityId ?? "",
        ghlEvent?.ghlMessageId ?? "",
        offer.notes,
      ];
    });
    downloadText("offerflow-controlled-tests.csv", [headers.map(csvEscape).join(","), ...rows.map((row) => row.map(csvEscape).join(","))].join("\n"), "text/csv");
  }

  function exportGhlAuditCsv() {
    const headers = [
      "occurredAt",
      "controlledTest",
      "address",
      "mlsId",
      "apn",
      "agentName",
      "agentEmail",
      "buyer",
      "offerPrice",
      "subject",
      "pipeline",
      "stage",
      "contactId",
      "opportunityId",
      "conversationId",
      "messageId",
      "attachmentCount",
      "documentId",
      "payloadHasPdf",
      "expiresAt",
      "closingDate",
      "inspectionEndDate",
      "proofStatus",
      "proofPassed",
      "proofTotal",
      "requestedFieldCount",
      "matchedFieldCount",
      "missingFieldKeys",
      "persistedCustomFieldCount",
      "customFieldsVerified",
      "repairedCustomFieldCount",
    ];
    const rows = ghlAuditRows.map(({ event, property, buyer, offer, document }) => {
      const proofChecks = ghlProofChecksFromRecord({
        contactId: event.ghlContactId,
        opportunityId: event.ghlOpportunityId,
        conversationId: event.ghlConversationId,
        messageId: event.ghlMessageId,
        deliveryMode: event.ghlDeliveryMode,
        attachmentCount: event.ghlAttachmentCount,
        requestedFieldKeys: event.ghlRequestedFieldKeys,
        matchedFieldKeys: event.ghlMatchedFieldKeys,
        missingFieldKeys: event.ghlMissingFieldKeys,
        persistedCustomFieldsCount: event.ghlPersistedCustomFieldsCount,
        customFieldsVerified: event.ghlCustomFieldsVerified,
        repairedCustomFieldsCount: event.ghlRepairedCustomFieldsCount,
        payloadAudit: event.ghlPayloadAudit,
      });
      const proofPassed = proofChecks.filter((check) => check.ok).length;
      return [
        event.occurredAt,
        isControlledTestSendEvent(event) ? "yes" : "no",
        property ? fullPropertyAddress(property) : event.ghlPayloadAudit?.propertyAddress ?? "",
        property?.mlsId ?? event.ghlPayloadAudit?.mlsId ?? "",
        property?.apn ?? "",
        event.recipientName,
        event.recipientEmail,
        buyer?.entityName ?? "",
        offer?.price ?? event.ghlPayloadAudit?.offerPrice ?? "",
        event.subject ?? "",
        event.ghlPipelineName ?? "",
        event.ghlStageName ?? "",
        event.ghlContactId ?? "",
        event.ghlOpportunityId ?? "",
        event.ghlConversationId ?? "",
        event.ghlMessageId ?? "",
        event.ghlAttachmentCount ?? "",
        document?.id ?? event.documentId ?? "",
        event.ghlPayloadAudit?.hasPdf ? "yes" : "no",
        event.ghlPayloadAudit?.expiresAt ?? "",
        event.ghlPayloadAudit?.closingDate ?? "",
        event.ghlPayloadAudit?.inspectionEndDate ?? "",
        proofPassed === proofChecks.length ? "passed" : "needs_review",
        proofPassed,
        proofChecks.length,
        event.ghlRequestedFieldKeys?.length ?? "",
        event.ghlMatchedFieldKeys?.length ?? "",
        event.ghlMissingFieldKeys?.join("; ") ?? "",
        event.ghlPersistedCustomFieldsCount ?? "",
        event.ghlCustomFieldsVerified === undefined ? "" : event.ghlCustomFieldsVerified ? "yes" : "no",
        event.ghlRepairedCustomFieldsCount ?? "",
      ];
    });
    downloadText("offerflow-ghl-audit.csv", [headers.map(csvEscape).join(","), ...rows.map((row) => row.map(csvEscape).join(","))].join("\n"), "text/csv");
  }

  function copyLatestGhlAudit() {
    if (!latestGhlAudit) return;
    const { event, offer, property, buyer, document } = latestGhlAudit;
    const proofChecks = ghlProofChecksFromRecord({
      contactId: event.ghlContactId,
      opportunityId: event.ghlOpportunityId,
      conversationId: event.ghlConversationId,
      messageId: event.ghlMessageId,
      deliveryMode: event.ghlDeliveryMode,
      attachmentCount: event.ghlAttachmentCount,
      requestedFieldKeys: event.ghlRequestedFieldKeys,
      matchedFieldKeys: event.ghlMatchedFieldKeys,
      missingFieldKeys: event.ghlMissingFieldKeys,
      persistedCustomFieldsCount: event.ghlPersistedCustomFieldsCount,
      customFieldsVerified: event.ghlCustomFieldsVerified,
      repairedCustomFieldsCount: event.ghlRepairedCustomFieldsCount,
      payloadAudit: event.ghlPayloadAudit,
    });
    void navigator.clipboard.writeText(JSON.stringify({
      occurredAt: event.occurredAt,
      proof: {
        status: proofChecks.every((check) => check.ok) ? "passed" : "needs_review",
        passed: proofChecks.filter((check) => check.ok).length,
        total: proofChecks.length,
        checks: proofChecks,
      },
      contactId: event.ghlContactId,
      opportunityId: event.ghlOpportunityId,
      conversationId: event.ghlConversationId,
      messageId: event.ghlMessageId,
      pipeline: event.ghlPipelineName,
      stage: event.ghlStageName,
      attachmentCount: event.ghlAttachmentCount,
      customFields: {
        requested: event.ghlRequestedFieldKeys,
        matched: event.ghlMatchedFieldKeys,
        missing: event.ghlMissingFieldKeys,
        persistedCount: event.ghlPersistedCustomFieldsCount,
        verified: event.ghlCustomFieldsVerified,
        repairedCount: event.ghlRepairedCustomFieldsCount,
      },
      subject: event.subject,
      recipient: {
        name: event.recipientName,
        email: event.recipientEmail,
      },
      property: property ? {
        address: fullPropertyAddress(property),
        mlsId: property.mlsId,
        apn: property.apn,
        county: property.county,
      } : undefined,
      buyer: buyer?.entityName,
      offer: offer ? {
        id: offer.id,
        price: offer.price,
        emd: offer.emd,
        template: offer.template,
      } : undefined,
      document: document ? {
        id: document.id,
        fileName: document.fileName,
        syncStatus: document.syncStatus,
        storagePath: document.storagePath,
      } : undefined,
      payloadAudit: event.ghlPayloadAudit,
    }, null, 2));
    setIntegrationStatus("sent");
    setIntegrationMessage("Copied the latest GHL audit JSON.");
  }

  function downloadLatestGhlAudit() {
    if (!latestGhlAudit) return;
    const { event, offer, property, buyer, document } = latestGhlAudit;
    const proofChecks = ghlProofChecksFromRecord({
      contactId: event.ghlContactId,
      opportunityId: event.ghlOpportunityId,
      conversationId: event.ghlConversationId,
      messageId: event.ghlMessageId,
      deliveryMode: event.ghlDeliveryMode,
      attachmentCount: event.ghlAttachmentCount,
      requestedFieldKeys: event.ghlRequestedFieldKeys,
      matchedFieldKeys: event.ghlMatchedFieldKeys,
      missingFieldKeys: event.ghlMissingFieldKeys,
      persistedCustomFieldsCount: event.ghlPersistedCustomFieldsCount,
      customFieldsVerified: event.ghlCustomFieldsVerified,
      repairedCustomFieldsCount: event.ghlRepairedCustomFieldsCount,
      payloadAudit: event.ghlPayloadAudit,
    });
    const passed = proofChecks.filter((check) => check.ok).length;
    const auditPackage = {
      exportedAt: new Date().toISOString(),
      liveApproval: "not_granted_by_export",
      occurredAt: event.occurredAt,
      proof: {
        status: passed === proofChecks.length ? "passed" : "needs_review",
        passed,
        total: proofChecks.length,
        checks: proofChecks,
      },
      ids: {
        contactId: event.ghlContactId,
        opportunityId: event.ghlOpportunityId,
        conversationId: event.ghlConversationId,
        messageId: event.ghlMessageId,
      },
      crm: {
        pipeline: event.ghlPipelineName,
        stage: event.ghlStageName,
        deliveryMode: event.ghlDeliveryMode,
        attachmentCount: event.ghlAttachmentCount,
      },
      customFields: {
        requested: event.ghlRequestedFieldKeys,
        matched: event.ghlMatchedFieldKeys,
        missing: event.ghlMissingFieldKeys,
        persistedCount: event.ghlPersistedCustomFieldsCount,
        verified: event.ghlCustomFieldsVerified,
        repairedCount: event.ghlRepairedCustomFieldsCount,
      },
      subject: event.subject,
      recipient: {
        name: event.recipientName,
        email: event.recipientEmail,
      },
      property: property ? {
        address: fullPropertyAddress(property),
        mlsId: property.mlsId,
        apn: property.apn,
        county: property.county,
      } : undefined,
      buyer: buyer?.entityName,
      offer: offer ? {
        id: offer.id,
        price: offer.price,
        emd: offer.emd,
        template: offer.template,
      } : undefined,
      document: document ? {
        id: document.id,
        fileName: document.fileName,
        syncStatus: document.syncStatus,
        storagePath: document.storagePath,
      } : undefined,
      payloadAudit: event.ghlPayloadAudit,
    };
    const addressSlug = (property ? fullPropertyAddress(property) : event.recipientEmail).replaceAll(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "latest-ghl-audit";
    downloadText(`offerflow-latest-ghl-audit-${event.occurredAt.slice(0, 10)}-${addressSlug}.json`, JSON.stringify(auditPackage, null, 2), "application/json");
    setIntegrationStatus("sent");
    setIntegrationMessage("Downloaded the latest GHL audit proof package.");
  }

  function ghlReceiptProofPackage(receipt: GhlSendReceipt, proofChecks: ReturnType<typeof ghlProofChecksFromRecord>) {
    const passed = proofChecks.filter((check) => check.ok).length;
    return {
      exportedAt: new Date().toISOString(),
      liveApproval: "not_granted_by_export",
      proof: {
        status: passed === proofChecks.length ? "passed" : "needs_review",
        passed,
        total: proofChecks.length,
        checks: proofChecks,
      },
      receipt,
      controlledTest: receipt.controlledTest === true,
      summary: {
        propertyAddress: receipt.propertyAddress,
        agentName: receipt.agentName,
        agentEmail: receipt.agentEmail,
        offerPrice: receipt.offerPrice,
        sentAt: receipt.sentAt,
        pipelineName: receipt.pipelineName,
        stageName: receipt.stageName,
        contactId: receipt.contactId,
        opportunityId: receipt.opportunityId,
        conversationId: receipt.conversationId,
        messageId: receipt.messageId,
        attachmentCount: receipt.attachmentCount,
        requestedFieldCount: receipt.requestedFieldKeys?.length ?? 0,
        matchedFieldCount: receipt.matchedFieldKeys?.length ?? 0,
        missingFieldKeys: receipt.missingFieldKeys ?? [],
        persistedCustomFieldsCount: receipt.persistedCustomFieldsCount ?? 0,
        customFieldsVerified: receipt.customFieldsVerified === true,
        repairedCustomFieldsCount: receipt.repairedCustomFieldsCount ?? 0,
      },
    };
  }

  function copyGhlReceiptProof(receipt: GhlSendReceipt, proofChecks: ReturnType<typeof ghlProofChecksFromRecord>) {
    void navigator.clipboard.writeText(JSON.stringify(ghlReceiptProofPackage(receipt, proofChecks), null, 2));
    setIntegrationStatus("sent");
    setIntegrationMessage("Copied the GHL receipt proof package.");
  }

  function downloadGhlReceiptProof(receipt: GhlSendReceipt, proofChecks: ReturnType<typeof ghlProofChecksFromRecord>) {
    const addressSlug = receipt.propertyAddress.replaceAll(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "ghl-receipt";
    const sentSlug = receipt.sentAt.slice(0, 10);
    downloadText(`offerflow-ghl-receipt-${sentSlug}-${addressSlug}.json`, JSON.stringify(ghlReceiptProofPackage(receipt, proofChecks), null, 2), "application/json");
    setIntegrationStatus("sent");
    setIntegrationMessage("Downloaded the GHL receipt proof package.");
  }

  function exportOfferReportCsv() {
    const headers = ["section", "label", "value"];
    const rows: Array<Array<string | number>> = [
      ["summary", "offers_sent", sentOffers],
      ["summary", "live_follow_up", liveOffers],
      ["summary", "due_follow_up", dueFollowUps],
      ["summary", "avg_offer_to_list_percent", averageDiscount],
      ["summary", "offers_last_7_days", offersLastSevenDays],
      ["summary", "today_sends", todaySendCount],
      ["summary", "daily_send_limit", dailySendLimit],
      ["summary", "weekly_sends", weeklySendCount],
      ["summary", "weekly_send_limit", weeklySendLimit],
      ["summary", "send_velocity_status", sendVelocityStatus],
      ["summary", "total_offer_value", totalOfferValue],
      ["summary", "accepted_or_countered", acceptedOrCountered],
      ...Object.entries(reportStatusCounts).map(([label, value]) => ["status", labelFromSlug(label), value] as Array<string | number>),
      ...Object.entries(reportChannelCounts).map(([label, value]) => ["channel", deliveryLabel(label as DeliveryChannel), value] as Array<string | number>),
      ...reportCountyCounts.map(([label, value]) => ["county", label, value] as Array<string | number>),
      ...reportAgentCounts.map(([label, value]) => ["agent", label, value] as Array<string | number>),
    ];
    downloadText("offerflow-performance-report.csv", [headers.map(csvEscape).join(","), ...rows.map((row) => row.map(csvEscape).join(","))].join("\n"), "text/csv");
  }

  function exportFollowUpsCsv() {
    const headers = ["followUpAt", "offerStatus", "address", "mlsId", "agentName", "agentEmail", "agentPhone", "offerPrice", "emailBody"];
    const rows = dueOfferRows.map((row) => {
      const property = row.property!;
      return [
        row.offer.followUpAt ?? "",
        row.offer.status,
        fullPropertyAddress(property),
        property.mlsId,
        property.agentName,
        property.agentEmail,
        property.agentPhone,
        row.offer.price,
        followUpEmail(property, row.offer),
      ];
    });
    downloadText("offerflow-followups-due.csv", [headers.map(csvEscape).join(","), ...rows.map((row) => row.map(csvEscape).join(","))].join("\n"), "text/csv");
  }

  function exportPropertyQualityCsv() {
    const headers = [
      "readiness",
      "missingFields",
      "sendWarning",
      "listingWarnings",
      "listingDataAgeDays",
      "sourceImportedAt",
      "alreadyOffered",
      "agentSuppressionStatus",
      "agentSuppressionReason",
      "agentSuppressionNote",
      "address",
      "mlsId",
      "county",
      "apn",
      "listPrice",
      "agentName",
      "agentEmail",
      "agentPhone",
      "brokerage",
    ];
    const rows = propertyQualityRows.map((row) => {
      const missingFields = row.blockReason ? [...row.issues, row.blockReason] : row.issues;
      return [
        row.issues.length === 0 && !row.blockReason ? "Ready" : "Needs data",
        missingFields.join("; "),
        row.suppressionWarning,
        row.listingWarnings.join("; "),
        row.listingDataAgeDays ?? "",
        row.property.sourceImportedAt ?? "",
        row.alreadyOffered ? "Yes" : "No",
        row.suppression?.status ?? "",
        row.suppression?.reason ?? "",
        row.suppression?.note ?? "",
        fullPropertyAddress(row.property),
        row.property.mlsId,
        row.property.county,
        row.property.apn,
        row.property.listPrice,
        row.property.agentName,
        row.property.agentEmail,
        row.property.agentPhone,
        row.property.brokerage,
      ];
    });
    downloadText("offerflow-listing-data-quality.csv", [headers.map(csvEscape).join(","), ...rows.map((row) => row.map(csvEscape).join(","))].join("\n"), "text/csv");
  }

  function exportListingEnrichmentCsv() {
    const enrichmentRows = propertyQualityRows.filter((row) => row.issues.length > 0 || row.blockReason || row.contractIssues.length > 0);
    const headers = [
      "priority",
      "sendReady",
      "missingSendFields",
      "missingContractFields",
      "blockReason",
      "address",
      "streetAddress",
      "city",
      "county",
      "state",
      "zip",
      "mlsId",
      "apn",
      "listPrice",
      "agentName",
      "agentEmail",
      "agentPhone",
      "brokerage",
      "legalDescription",
      "hoaName",
      "hoaFee",
      "source",
      "sourceImportedAt",
      "remarks",
    ];
    const rows = enrichmentRows.map((row) => {
      const property = row.property;
      const missingSendFields = [...new Set(row.blockReason ? [...row.issues, row.blockReason] : row.issues)];
      const missingContractFields = [...new Set(row.contractIssues)];
      return [
        row.issues.some((issue) => /agent email|real agent email/i.test(issue)) || /email/i.test(row.blockReason ?? "") ? "Email/contact first" : "Contract data",
        row.issues.length === 0 && !row.blockReason ? "Yes" : "No",
        missingSendFields.join("; "),
        missingContractFields.join("; "),
        row.blockReason ?? "",
        fullPropertyAddress(property),
        propertyStreetAddress(property),
        property.city,
        property.county,
        property.state ?? "FL",
        property.zip,
        property.mlsId,
        property.apn,
        property.listPrice,
        property.agentName,
        property.agentEmail,
        property.agentPhone,
        property.brokerage,
        property.legalDescription,
        property.hoaName,
        property.hoaFee,
        property.source,
        property.sourceImportedAt ?? "",
        property.remarks,
      ];
    });
    downloadText("offerflow-listings-to-enrich.csv", [headers.map(csvEscape).join(","), ...rows.map((row) => row.map(csvEscape).join(","))].join("\n"), "text/csv");
    setImportMessage(`Exported ${enrichmentRows.length.toLocaleString()} listing${enrichmentRows.length === 1 ? "" : "s"} that need enrichment before clean offer sending.`);
  }

  function exportSendReadyListingsCsv() {
    const sendReadyRows = propertyQualityRows.filter((row) => row.issues.length === 0 && !row.blockReason && !row.alreadyOffered);
    const headers = [
      "address",
      "streetAddress",
      "unit",
      "city",
      "county",
      "state",
      "zip",
      "mlsId",
      "apn",
      "listPrice",
      "suggestedOffer",
      "agentName",
      "agentEmail",
      "agentPhone",
      "brokerage",
      "arv",
      "mao",
      "analysisNotes",
      "sendWarning",
      "listingWarnings",
      "listingDataAgeDays",
      "sourceImportedAt",
      "agentSuppressionStatus",
      "agentSuppressionReason",
      "agentSuppressionNote",
      "remarks",
      "source",
    ];
    const rows = sendReadyRows.map((row) => {
      const property = row.property;
      const suggestedOffer = Math.round(property.listPrice * (buyBox.offerPercent / 100));
      return [
        fullPropertyAddress(property),
        propertyStreetAddress(property),
        propertyUnitText(property),
        property.city,
        property.county,
        property.state ?? "FL",
        property.zip,
        property.mlsId,
        property.apn,
        property.listPrice,
        suggestedOffer,
        property.agentName,
        property.agentEmail,
        property.agentPhone,
        property.brokerage,
        property.arv,
        property.mao,
        property.analysisNotes,
        row.suppressionWarning,
        row.listingWarnings.join("; "),
        row.listingDataAgeDays ?? "",
        property.sourceImportedAt ?? "",
        row.suppression?.status ?? "",
        row.suppression?.reason ?? "",
        row.suppression?.note ?? "",
        property.remarks,
        property.source,
      ];
    });
    downloadText("offerflow-send-ready-unoffered-listings.csv", [headers.map(csvEscape).join(","), ...rows.map((row) => row.map(csvEscape).join(","))].join("\n"), "text/csv");
    setImportMessage(`Exported ${sendReadyRows.length.toLocaleString()} send-ready, not-yet-offered listing${sendReadyRows.length === 1 ? "" : "s"}.`);
  }

  function exportDuplicateListingsCsv() {
    const headers = ["duplicateKey", "matchType", "action", "address", "mlsId", "apn", "county", "listPrice", "agentName", "agentEmail", "brokerage"];
    const rows = propertyDuplicateGroups.flatMap((group) =>
      group.properties.map((property, index) => [
        group.key,
        group.matchType,
        index === 0 ? "merge target" : "merge into target",
        fullPropertyAddress(property),
        property.mlsId,
        property.apn,
        property.county,
        property.listPrice,
        property.agentName,
        property.agentEmail,
        property.brokerage,
      ]),
    );
    downloadText("offerflow-duplicate-listings.csv", [headers.map(csvEscape).join(","), ...rows.map((row) => row.map(csvEscape).join(","))].join("\n"), "text/csv");
  }

  function exportImportHistoryCsv() {
    const headers = ["importedAt", "sourceName", "totalRows", "parsedRows", "readyRows", "blockedRows", "skippedRows", "newListings", "mergedListings", "existingDuplicateRows", "sameFileDuplicateRows", "unrecognizedColumns"];
    const rows = importBatches.map((batch) => [
      batch.importedAt,
      batch.sourceName,
      batch.totalRows,
      batch.parsedRows,
      batch.readyRows,
      batch.blockedRows,
      batch.skippedRows,
      batch.newListings,
      batch.mergedListings,
      batch.existingDuplicateRows,
      batch.sameFileDuplicateRows,
      batch.unrecognizedColumns.join("; "),
    ]);
    downloadText("offerflow-import-history.csv", [headers.map(csvEscape).join(","), ...rows.map((row) => row.map(csvEscape).join(","))].join("\n"), "text/csv");
  }

  function emailDeliverabilityChecksFor(property: Property, buyer: Buyer, offer: Offer, template?: EmailTemplate) {
    const rendered = template
      ? renderEmailTemplate(template, property, buyer, offer, settings)
      : { subject: offerSubject(property), body: offerEmail(property, buyer, offer, settings) };
    const subject = template?.id === "email-clean-cash" ? offerSubject(property) : deliverabilitySubject(offer.emailSubject ?? rendered.subject, property);
    const body = template?.id === "email-clean-cash" ? offergunPrimaryBody(property, settings) : deliverabilityBody(offer.emailBody ?? rendered.body, property, offer, settings);
    const spamWords = ["guaranteed", "risk-free", "act now", "urgent", "free money", "winner", "cash bonus"].filter((word) => body.toLowerCase().includes(word));
    const exclamationCount = (body.match(/!/g) ?? []).length;
    const upperChars = body.replace(/[^A-Z]/g, "").length;
    const letterChars = body.replace(/[^A-Za-z]/g, "").length || 1;
    const upperRatio = upperChars / letterChars;
    const senderEmailDomain = settings.sabrinaEmail.split("@")[1]?.toLowerCase() ?? "";
    const rawStreetAddress = cleanImportText(property.address);
    const cleanStreetAddress = propertyStreetAddress(property);
    const checks = [
      {
        label: "Property address format",
        ok: Boolean(cleanStreetAddress && !/[,\s;:]+$/.test(cleanStreetAddress)),
        detail: rawStreetAddress !== cleanStreetAddress ? `Cleaned to: ${cleanStreetAddress}` : cleanStreetAddress,
      },
      {
        label: "Subject format",
        ok: /^offer for /i.test(subject) && subject.includes(cleanStreetAddress),
        detail: /^offer for /i.test(subject) ? subject : "Use: Offer for {property address}.",
      },
      {
        label: "Subject length",
        ok: subject.length > 8 && subject.length <= 78,
        detail: `${subject.length} characters. Keep it short and address-specific.`,
      },
      {
        label: "Plain-language body",
        ok: body.length >= 120 && spamWords.length === 0 && exclamationCount <= 1 && upperRatio < 0.18,
        detail: spamWords.length ? `Review possible spam words: ${spamWords.join(", ")}.` : "Copy is calm, specific, and not hype-heavy.",
      },
      {
        label: "Attachment context",
        ok: /attached|offer/i.test(body),
        detail: /attached/i.test(body) ? "Mentions the attached offer." : "Make clear the offer PDF is attached.",
      },
      {
        label: "Sender identity",
        ok: settings.sabrinaName === "Offer Sender" && settings.sabrinaEmail.includes("@"),
        detail: `${settings.sabrinaName} / ${settings.sabrinaEmail}`,
      },
      {
        label: "Reply path",
        ok: Boolean(settings.sabrinaEmail.includes("@") && !/(?:noreply|no-reply|donotreply)/i.test(settings.sabrinaEmail)),
        detail: senderEmailDomain ? `Replies route to ${settings.sabrinaEmail}.` : "Add Sender's real reply-to email in Setup.",
      },
      {
        label: "Signature block",
        ok: body.includes(settings.sabrinaName) || body.includes("{{sender.signature}}"),
        detail: "GHL renders Sender's compact HTML signature; Gmail preview uses the configured sender signature.",
      },
    ];
    return checks;
  }

  function emailDeliverabilityRows(template = selectedEmailTemplate) {
    const property = selectedProperty ?? seededProperties[0];
    const buyer = primaryBuyer ?? seededBuyers[0];
    const offer = buildOfferDraft(property, buyer, "draft", "gmail");
    return emailDeliverabilityChecksFor(property, buyer, offer, template);
  }

  function privateAccessReadiness() {
    const mode = settings.privateAccessMode ?? "off";
    const requiredEmail = String(settings.privateAccessRequiredEmail || settings.supabaseSyncEmail || seededSettings.supabaseSyncEmail || "").trim().toLowerCase();
    if (mode === "pin") {
      return {
        done: Boolean(settings.privateAccessPinHash),
        detail: settings.privateAccessPinHash
          ? `App PIN is set. Hint: ${settings.privateAccessHint || "private"}.`
          : "Set a private app PIN in Setup before launch.",
      };
    }
    if (mode === "supabase-auth") {
      const hasSupabaseSetup = Boolean(settings.supabaseProjectUrl?.trim() && settings.supabasePublishableKey?.trim());
      const signedInEmail = supabaseUser?.email?.trim().toLowerCase() ?? "";
      return {
        done: hasSupabaseSetup && Boolean(requiredEmail) && (!signedInEmail || signedInEmail === requiredEmail),
        detail: hasSupabaseSetup
          ? `Hosted launch should require Supabase login for ${requiredEmail || "the allowed account"}.`
          : "Add Supabase URL/key before using Supabase-auth access.",
      };
    }
    return {
      done: false,
      detail: "Choose PIN or Supabase-auth private access in Setup before live deployment.",
    };
  }

  function launchReadinessRows() {
    const sendReadyCount = properties.filter((property) => !sendBlockReason(property)).length;
    const templateWarnings = selectedTemplate ? templateAuditWarnings(selectedTemplate) : ["No selected template."];
    const hasSupabaseSetup = Boolean(settings.supabaseProjectUrl?.trim() && settings.supabasePublishableKey?.trim());
    const hasGhlSetup = Boolean((settings.ghlDeliveryMode === "webhook" && settings.ghlWebhookUrl?.trim()) || (settings.ghlLocationId?.trim() && settings.ghlPipelineName?.trim() && settings.ghlStageName?.trim()));
    const hasPrivateGhlToken = Boolean(settings.ghlApiToken?.trim()) || ghlTestStatus === "ok";
    const hasRealListings = Boolean(properties.length > seededProperties.length || importPreviewMeta?.parsedRows);
    const hasImportStressPass = Boolean(importStressResult && importStressResult.parsedRows >= 1000 && importStressResult.readyRows > 0);
    const hasQaRun = Boolean(contractQaSummary && contractQaSummary.scenarioCount === contractQaScenarios.length);
    const hasQaPass = Boolean(hasQaRun && contractQaSummary?.warningCount === 0);
    const hasQaVisualAccepted = Boolean(hasQaRun && contractQaSummary && contractQaSummary.warningCount > 0 && pdfVisualReviewCurrent);
    const hasGhlDryRun = Boolean(ghlDryRunResult && ghlTestStatus === "ok");
    const hasLocalDryRunPackage = Boolean(lastDryRunPackageAt);
    const ghlFieldRows = ghlPreviewRowsForCurrentDraft();
    const hasGhlFieldMapReady = ghlFieldRows.length > 0 && ghlFieldRows.filter((row) => row.required).every((row) => row.status === "ready");
    const hasGhlSendParity = latestGhlParityChecks.length > 0 && latestGhlParityChecks.every((check) => check.ok);
    const hasControlledEndToEnd = latestControlledGhlProofComplete;
    const hasCrmHandoff = hasGhlSetup && (ghlAuditRows.length === 0 || ghlAuditWithCrmHandoffCount === ghlAuditRows.length);
    const emailReady = emailDeliverabilityRows().every((row) => row.ok);
    const privateAccess = privateAccessReadiness();
    return [
      {
        label: "Contract PDF QA",
        done: hasQaPass || hasQaVisualAccepted,
        detail: hasQaPass
          ? `${contractQaSummary?.passedCount}/${contractQaScenarios.length} PDF QA scenarios passed with the current map.`
          : hasQaVisualAccepted
            ? `${contractQaSummary?.warningCount} automated warning${contractQaSummary?.warningCount === 1 ? "" : "s"} accepted by current visual PDF approval.`
          : contractQaSummary
            ? `${contractQaSummary.passedCount}/${contractQaScenarios.length} PDF QA scenarios passed; ${contractQaSummary.warningCount} warning${contractQaSummary.warningCount === 1 ? "" : "s"} remain. Run all scenarios in Templates.`
            : "Run all PDF QA scenarios in Templates: no-HOA, HOA, Broward/APN, and junk-HOA parser guard.",
      },
      {
        label: "Template map health",
        done: templateWarnings.length === 0,
        detail: templateWarnings.length === 0 ? `${selectedTemplate.fields.length} mapped boxes are inside the 13-page contract.` : `${templateWarnings.length} map warning${templateWarnings.length === 1 ? "" : "s"} to review.`,
      },
      {
        label: "Final PDF visual review",
        done: pdfVisualReviewCurrent,
        detail: pdfVisualReviewCurrent && pdfVisualReview
          ? `Current ${pdfVisualReview.templateName} map visually reviewed ${new Date(pdfVisualReview.reviewedAt).toLocaleString()} using ${pdfVisualReview.scenarioName}.`
          : "Open/download the rendered QA contract, inspect all 13 pages, then mark the current map visually reviewed in Templates.",
      },
      {
        label: "Send-ready listing data",
        done: sendReadyCount > 0,
        detail: `${sendReadyCount.toLocaleString()} listing${sendReadyCount === 1 ? "" : "s"} pass the real send gate; ${propertyQualityWarningCount.toLocaleString()} have freshness/status/watch warnings to review before firing.`,
      },
      {
        label: "Large MLS import path",
        done: hasImportStressPass,
        detail: hasImportStressPass ? `${importStressResult?.parsedRows.toLocaleString()} rows stress-tested in ${importStressResult?.durationMs.toLocaleString()}ms.` : "Run the MLS Intake stress test at 1,000+ rows.",
      },
      {
        label: "Real MLS import sample",
        done: hasRealListings,
        detail: hasRealListings ? `${properties.length.toLocaleString()} listings in the vault.` : "Import a real MLS CSV batch before production use.",
      },
      {
        label: "Supabase credentials",
        done: hasSupabaseSetup,
        detail: hasSupabaseSetup ? "Project URL and publishable key are saved." : "Add Supabase URL/key in Setup.",
      },
      {
        label: "Supabase production schema",
        done: supabaseProductionReady,
        detail: supabaseProductionReady
          ? `Schema ${REQUIRED_SUPABASE_SCHEMA_VERSION} and private PDF storage checked.`
          : `Run the latest SQL, then check production tables. Required schema: ${REQUIRED_SUPABASE_SCHEMA_VERSION}.`,
      },
      {
        label: "GHL private integration",
        done: hasGhlSetup && hasPrivateGhlToken,
        detail: hasGhlSetup && hasPrivateGhlToken ? `${settings.ghlPipelineName ?? "Pipeline"} / ${settings.ghlStageName ?? "Stage"} configured.` : "Save GHL token/location/pipeline/stage locally.",
      },
      {
        label: "Deployable API bridge",
        done: apiBridgeStatus === "ok",
        detail: apiBridgeStatus === "ok"
          ? apiBridgeMessage || "GHL send/test/dry-run and online listing lookup serverless routes are responding."
          : "Click Check API bridge before relying on deployed GHL/listing lookup routes.",
      },
      {
        label: "GHL opportunity dry run",
        done: hasGhlDryRun,
        detail: hasGhlDryRun ? `${ghlDryRunResult?.requiredOfferPipelineCount ?? 0} offer pipeline fields mapped.` : "Run dry-run GHL offer fields. It creates nothing and sends nothing.",
      },
      {
        label: "GHL opportunity field values",
        done: hasGhlFieldMapReady,
        detail: hasGhlFieldMapReady
          ? `${ghlFieldRows.filter((row) => row.required).length} required offer pipeline-style field values are ready.`
          : "Open Setup and review the GHL opportunity field map before live sending.",
      },
      {
        label: "Local dry-run package",
        done: hasLocalDryRunPackage,
        detail: hasLocalDryRunPackage ? `Last exported ${new Date(lastDryRunPackageAt).toLocaleString()}.` : "Export the no-send package to inspect property data, dates, email copy, GHL payload, and warnings.",
      },
      {
        label: "GHL send audit parity",
        done: hasGhlSendParity,
        detail: hasGhlSendParity
          ? "Latest GHL send returned contact, opportunity, conversation, message, PDF, and payload-date audit."
          : latestGhlParityChecks.length
            ? `${latestGhlParityChecks.filter((check) => !check.ok).length} GHL parity item${latestGhlParityChecks.filter((check) => !check.ok).length === 1 ? "" : "s"} need review.`
            : "Run a controlled GHL send before launch so OfferFlow can verify CRM parity.",
      },
      {
        label: "CRM follow-up ownership",
        done: hasCrmHandoff,
        detail: hasCrmHandoff ? "OfferFlow only hands the offer to GHL; your CRM owns follow-up from there." : "Confirm GHL opportunity/webhook handoff before relying on CRM-owned follow-up.",
      },
      {
        label: "Email deliverability",
        done: emailReady,
        detail: emailReady ? "Subject, body, sender identity, and signature pass local QA." : "Review Email Templates deliverability QA before the next real send.",
      },
      {
        label: "Private app access",
        done: privateAccess.done,
        detail: privateAccess.detail,
      },
      {
        label: "Send throttle",
        done: dailySendLimit > 0 && weeklySendLimit > 0 && todaySendCount < dailySendLimit && weeklySendCount < weeklySendLimit,
        detail: `${todaySendCount}/${dailySendLimit} today and ${weeklySendCount}/${weeklySendLimit} in the last 7 days.`,
      },
      {
        label: "Safe end-to-end test",
        done: hasControlledEndToEnd,
        detail: hasControlledEndToEnd
          ? `Controlled GHL test passed: ${latestControlledGhlProofPassCount}/${latestControlledGhlProofChecks.length} proof checks, PDF attached, opportunity/message IDs captured.`
          : "Run one controlled test offer from preview -> PDF -> GHL -> inbox verification before launch.",
      },
      {
        label: "Live deployment",
        done: false,
        detail: hasControlledEndToEnd
          ? "Only remaining launch gate: your explicit go-live approval. No live deployment happens automatically."
          : "Do not deploy until the controlled end-to-end test passes.",
      },
    ];
  }

  function exportLaunchChecklist() {
    const headers = ["Status", "Item", "Detail"];
    const rows = launchReadinessRows().map((row) => [row.done ? "Done" : "Pending", row.label, row.detail]);
    downloadText("offerflow-launch-readiness.csv", [headers.map(csvEscape).join(","), ...rows.map((row) => row.map(csvEscape).join(","))].join("\n"), "text/csv");
  }

  function exportDeployChecklist() {
    const readinessRows = launchReadinessRows();
    const doneCount = readinessRows.filter((row) => row.done).length;
    const rows = [
      ["launch_gate", "Pending", "A maintainer must explicitly approve go-live before deployment."],
      ["readiness_score", `${doneCount}/${readinessRows.length}`, "Launch board completion at export time."],
      ["schema_version", REQUIRED_SUPABASE_SCHEMA_VERSION, "Required Supabase production schema version."],
      ["vercel_framework", "vite", "Use vercel.json included in this repo."],
      ["vercel_build_command", "npm run build", "Build command configured for production."],
      ["vercel_output_directory", "dist", "Static app output directory."],
      ["hosted_access_guard", "Required", "middleware.ts protects the hosted app when OFFERFLOW_ACCESS_USER and OFFERFLOW_ACCESS_PASSWORD are set."],
      ["env_OFFERFLOW_ACCESS_USER", "Required before sharing URL", "Set a private hosted username in Vercel environment variables."],
      ["env_OFFERFLOW_ACCESS_PASSWORD", "Required before sharing URL", "Set a strong private hosted password in Vercel environment variables; do not store it in browser setup."],
      ["env_OFFERFLOW_GHL_TOKEN", "Required", "Set in Vercel/server environment only. Do not expose in browser code or CSV exports."],
      ["env_OFFERFLOW_GHL_LOCATION_ID", settings.ghlLocationId || "Required", "GHL location ID."],
      ["env_OFFERFLOW_GHL_PIPELINE", settings.ghlPipelineName || "offer pipeline", "GHL pipeline name."],
      ["env_OFFERFLOW_GHL_STAGE", settings.ghlStageName || "Offer Sent", "GHL stage name."],
      ["supabase_project_url", settings.supabaseProjectUrl ? "Saved locally" : "Missing", "Supabase project URL must be saved in OfferFlow setup."],
      ["supabase_publishable_key", settings.supabasePublishableKey ? "Saved locally" : "Missing", "Supabase publishable key must be saved in OfferFlow setup."],
      ["supabase_sql", "Run before sync", "Run docs/supabase-vault-schema.sql or the app's downloaded SQL in Supabase SQL Editor."],
      ["pre_live_test", latestControlledGhlProofComplete ? "Passed" : "Pending", "One controlled GHL send with PDF/opportunity/message/inbox proof."],
      ...readinessRows.map((row) => [`launch_${row.label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "")}`, row.done ? "Done" : "Pending", row.detail]),
    ];
    const headers = ["item", "statusOrValue", "detail"];
    downloadText("offerflow-deploy-checklist.csv", [headers.join(","), ...rows.map((row) => row.map(csvEscape).join(","))].join("\n"), "text/csv");
  }

  function preLiveBlockerRows() {
    return launchReadinessRows().filter((row) => !row.done && row.label !== "Live deployment");
  }

  function exportPreLiveBlockers() {
    const headers = ["Blocker", "Detail"];
    const rows = preLiveBlockerRows();
    downloadText(
      "offerflow-pre-live-blockers.csv",
      [headers.join(","), ...rows.map((row) => [row.label, row.detail].map(csvEscape).join(","))].join("\n"),
      "text/csv",
    );
  }

  function launchSequenceRows() {
    const readinessRows = launchReadinessRows();
    const readinessDone = readinessRows.filter((row) => row.done).length;
    const safeChecksRan = safeCheckResults.length > 0;
    const safeFailures = safeCheckResults.filter((row) => row.status === "fail").length;
    const safeWarnings = safeCheckResults.filter((row) => row.status === "warn").length;
    const safeChecksClean = safeChecksRan && safeFailures === 0 && safeWarnings === 0;
    const safeChecksUsable = safeChecksRan && safeFailures === 0;
    const hasControlledEndToEnd = readinessRows.some((row) => row.label === "Safe end-to-end test" && row.done);
    return [
      {
        label: "1. Safe checks",
        status: safeChecksClean ? "done" : safeChecksUsable ? "current" : "current",
        detail: safeChecksClean
          ? "Non-sending checks are clean."
          : safeChecksUsable
            ? `${safeWarnings} warning${safeWarnings === 1 ? "" : "s"} remain; no failures.`
            : "Run PDF QA, GHL dry-run, Supabase check, and import stress without sending.",
        action: "Run safe checks",
      },
      {
        label: "2. Real end-to-end test",
        status: hasControlledEndToEnd ? "done" : safeChecksUsable ? "current" : "locked",
        detail: hasControlledEndToEnd
          ? "Controlled real GHL test passed with PDF, opportunity, message, custom fields, and payload-date proof."
          : safeChecksUsable
          ? "Next: one controlled test offer from import to GHL/email, only with your explicit approval."
          : "Locked until safe checks run without failures.",
        action: "Needs approval",
      },
      {
        label: "3. Go live",
        status: hasControlledEndToEnd ? "current" : "locked",
        detail: hasControlledEndToEnd
          ? `Ready for your explicit go-live approval. ${readinessDone} of ${readinessRows.length} readiness items are complete.`
          : `Locked. ${readinessDone} of ${readinessRows.length} readiness items are currently complete.`,
        action: "Deploy last",
      },
    ];
  }

  function ghlSettingsPayload(appSettings = settings) {
    return {
      apiToken: appSettings.ghlApiToken?.trim() ?? "",
      locationId: appSettings.ghlLocationId?.trim() ?? "",
      pipelineName: appSettings.ghlPipelineName?.trim() ?? "",
      stageName: appSettings.ghlStageName?.trim() ?? "",
    };
  }

  async function saveLocalGhlSetup(appSettings: AppSettings) {
    const ghlSettings = ghlSettingsPayload(appSettings);
    if (!ghlSettings.locationId || !ghlSettings.pipelineName || !ghlSettings.stageName) {
      setGhlTestStatus("error");
      setGhlTestMessage("Setup saved in the browser. Add GHL location, pipeline, and stage to enable the private integration.");
      return;
    }

    setGhlTestStatus("testing");
    setGhlTestMessage("Saving GHL setup to the local backend. If the token box is blank, the backend will keep using its saved token.");
    try {
      const response = await fetch("/api/local-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: ghlSettings }),
      });
      const data = (await response.json().catch(() => ({}))) as { message?: string };
      if (!response.ok) throw new Error(data.message ?? "Could not save local GHL setup.");
      setGhlTestStatus("ok");
      setGhlTestMessage(data.message ?? "GHL setup saved to the local backend.");
    } catch (error) {
      setGhlTestStatus("error");
      setGhlTestMessage(error instanceof Error ? error.message : "Could not save local GHL setup.");
    }
  }

  async function saveSettings(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const privateAccessPin = String(data.get("privateAccessPin") || "").trim();
    const privateAccessMode = String(data.get("privateAccessMode") || "off") as AppSettings["privateAccessMode"];
    const privateAccessPinHash = privateAccessPin ? await hashAccessPin(privateAccessPin) : (settings.privateAccessPinHash ?? "");
    const previousSupabaseUrl = settings.supabaseProjectUrl?.trim() || seededSettings.supabaseProjectUrl;
    const previousSupabaseKey = settings.supabasePublishableKey?.trim() || seededSettings.supabasePublishableKey;
    const nextSupabaseUrl = String(data.get("supabaseProjectUrl") || settings.supabaseProjectUrl || seededSettings.supabaseProjectUrl);
    const nextSupabaseKey = String(data.get("supabasePublishableKey") || settings.supabasePublishableKey || seededSettings.supabasePublishableKey);
    const nextSettings = {
      sabrinaName: String(data.get("sabrinaName")),
      sabrinaEmail: String(data.get("sabrinaEmail")),
      sabrinaPhone: String(data.get("sabrinaPhone") || "(555) 010-0000"),
      sabrinaTitle: String(data.get("sabrinaTitle") || "LICENSED REAL ESTATE AGENT"),
      sabrinaBrokerage: String(data.get("sabrinaBrokerage") || "PRESTIGE GLOBAL REALTY"),
      sabrinaTagline: String(data.get("sabrinaTagline") || "\"Your trusted partner in South Florida real estate.\""),
      buyerEntity: String(data.get("buyerEntity")),
      buyerSigner: String(data.get("buyerSigner")),
      defaultTemplate: String(data.get("defaultTemplate")),
      defaultOfferPercent: Number(data.get("defaultOfferPercent")),
      defaultInspectionDays: Number(data.get("defaultInspectionDays")),
      mlsSource: String(data.get("mlsSource")),
      databaseMode: String(data.get("databaseMode") || "local-vault") as AppSettings["databaseMode"],
      supabaseProjectUrl: nextSupabaseUrl,
      supabasePublishableKey: nextSupabaseKey,
      supabaseSyncEmail: String(data.get("supabaseSyncEmail") || settings.supabaseSyncEmail || seededSettings.supabaseSyncEmail),
      ghlDeliveryMode: String(data.get("ghlDeliveryMode") || "opportunity") as AppSettings["ghlDeliveryMode"],
      ghlWebhookUrl: String(data.get("ghlWebhookUrl") || ""),
      ghlWebhookMode: String(data.get("ghlWebhookMode") || "cors") as AppSettings["ghlWebhookMode"],
      ghlApiToken: String(data.get("ghlApiToken") || settings.ghlApiToken || ""),
      ghlLocationId: String(data.get("ghlLocationId") || "your-ghl-location-id"),
      ghlPipelineName: String(data.get("ghlPipelineName") || "offer pipeline"),
      ghlStageName: String(data.get("ghlStageName") || "Offer Sent"),
      gmailComposeUrl: String(data.get("gmailComposeUrl") || "https://mail.google.com/mail/?view=cm&fs=1"),
      privateAccessMode,
      privateAccessPinHash,
      privateAccessHint: String(data.get("privateAccessHint") || "Admin only"),
      privateAccessRequiredEmail: String(data.get("privateAccessRequiredEmail") || settings.supabaseSyncEmail || seededSettings.supabaseSyncEmail),
    } satisfies AppSettings;
    nextSettings.databaseMode =
      nextSettings.supabaseProjectUrl.trim() && nextSettings.supabasePublishableKey.trim()
        ? "supabase-ready"
        : (String(data.get("databaseMode") || "local-vault") as AppSettings["databaseMode"]);
    setSettings(nextSettings);
    if (privateAccessPinHash && privateAccessPin) {
      window.sessionStorage.setItem(ACCESS_UNLOCK_STORAGE_KEY, privateAccessPinHash);
      setAccessUnlockedHash(privateAccessPinHash);
    }
    if (nextSupabaseUrl.trim() !== previousSupabaseUrl || nextSupabaseKey.trim() !== previousSupabaseKey) {
      setSupabaseProductionReady(false);
    }
    setVaultMessage(
      nextSettings.privateAccessMode === "pin" && !nextSettings.privateAccessPinHash
        ? "Setup saved. Add a private app PIN before launch."
        : "Setup saved.",
    );
    void saveLocalGhlSetup(nextSettings);
  }

  async function testGhlConnection() {
    setGhlTestStatus("testing");
    setGhlTestMessage("Testing GHL pipeline access. No contacts or messages will be created. Backend saved setup can be used if this browser is missing fields.");
    try {
      const response = await fetch("/api/ghl/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: ghlSettingsPayload() }),
      });
      const data = (await response.json().catch(() => ({}))) as { message?: string };
      if (!response.ok) throw new Error(data.message ?? "Could not connect to GHL.");
      setGhlTestStatus("ok");
      setGhlTestMessage(data.message ?? "GHL connection looks good.");
    } catch (error) {
      setGhlTestStatus("error");
      setGhlTestMessage(error instanceof Error ? error.message : "GHL connection test failed.");
    }
  }

  async function performApiBridgeHealthCheck() {
    const response = await fetch("/api/health");
    const data = (await response.json().catch(() => ({}))) as {
      ok?: boolean;
      runtime?: string;
      schemaVersion?: string;
      routes?: string[];
      message?: string;
    };
    if (!response.ok || !data.ok) throw new Error(data.message ?? "API bridge health check failed.");
    const routeCount = Array.isArray(data.routes) ? data.routes.length : 0;
    return {
      detail: `API bridge healthy: ${data.runtime ?? "unknown"} runtime, schema ${data.schemaVersion ?? REQUIRED_SUPABASE_SCHEMA_VERSION}, ${routeCount} routes.`,
      routeCount,
      runtime: data.runtime ?? "unknown",
      schemaVersion: data.schemaVersion ?? REQUIRED_SUPABASE_SCHEMA_VERSION,
    };
  }

  async function checkApiBridgeHealth() {
    setApiBridgeStatus("checking");
    setApiBridgeMessage("Checking OfferFlow API bridge...");
    try {
      const result = await performApiBridgeHealthCheck();
      setApiBridgeStatus("ok");
      setApiBridgeMessage(result.detail);
    } catch (error) {
      setApiBridgeStatus("error");
      setApiBridgeMessage(error instanceof Error ? error.message : "API bridge health check failed.");
    }
  }

  function dryRunReadyProperty() {
    return (selectedProperty && !sendBlockReason(selectedProperty))
      ? selectedProperty
      : properties.find((property) => !sendBlockReason(property));
  }

  async function performGhlOfferDryRun() {
    const dryRunProperty = dryRunReadyProperty();
    if (!dryRunProperty || !primaryBuyer) {
      throw new Error("No email-ready listing is available for the GHL dry run. Add a property address, county, list price, and listing-agent email first.");
    }
    const offer = buildOfferDraft(dryRunProperty, primaryBuyer, "draft", "gohighlevel");
    const response = await fetch("/api/ghl/dry-run-offer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        settings: ghlSettingsPayload(),
        payload: ghlPayload(dryRunProperty, primaryBuyer, offer),
      }),
    });
    const data = (await response.json().catch(() => ({}))) as {
      message?: string;
      matchedCount?: number;
      requiredOfferPipelineCount?: number;
      detailFieldCount?: number;
      missingDetailKeys?: string[];
      pipeline?: GhlDryRunResult["pipeline"];
      stage?: GhlDryRunResult["stage"];
      opportunityName?: string;
      monetaryValue?: number;
    };
    if (!response.ok) throw new Error(data.message ?? "GHL offer dry run failed.");
    return {
      result: {
        pipeline: data.pipeline,
        stage: data.stage,
        matchedCount: data.matchedCount,
        requiredOfferPipelineCount: data.requiredOfferPipelineCount,
        detailFieldCount: data.detailFieldCount,
        missingDetailKeys: data.missingDetailKeys,
        opportunityName: data.opportunityName,
        monetaryValue: data.monetaryValue,
      } satisfies GhlDryRunResult,
      message: `${data.message ?? "GHL dry run passed."}${data.missingDetailKeys?.length ? ` Optional missing detail fields: ${data.missingDetailKeys.join(", ")}.` : ""}`,
      property: dryRunProperty,
    };
  }

  async function dryRunGhlOfferMapping() {
    const dryRunProperty = dryRunReadyProperty();
    if (!dryRunProperty || !primaryBuyer) {
      setGhlTestStatus("error");
      setGhlTestMessage("No email-ready listing is available for the GHL dry run. Add address, county, list price, and listing-agent email first.");
      return;
    }

    setGhlTestStatus("testing");
    setGhlDryRunResult(null);
    setGhlTestMessage(`Dry-running GHL opportunity mapping for ${dryRunProperty.address}. No email, SMS, PDF, contact, or opportunity will be created.`);
    try {
      const dryRun = await performGhlOfferDryRun();
      setGhlDryRunResult(dryRun.result);
      setGhlTestStatus("ok");
      setGhlTestMessage(dryRun.message);
    } catch (error) {
      setGhlTestStatus("error");
      setGhlTestMessage(error instanceof Error ? error.message : "GHL offer dry run failed.");
    }
  }

  function copyGhlPreviewPayload() {
    const dryRunProperty = dryRunReadyProperty();
    if (!dryRunProperty || !primaryBuyer) {
      setGhlTestStatus("error");
      setGhlTestMessage("No email-ready listing is available to copy a GHL payload preview.");
      return;
    }
    const offer = buildOfferDraft(dryRunProperty, primaryBuyer, "draft", "gohighlevel");
    void navigator.clipboard.writeText(JSON.stringify(ghlPayload(dryRunProperty, primaryBuyer, offer), null, 2));
    setGhlTestStatus("ok");
    setGhlTestMessage(`Copied GHL payload preview for ${dryRunProperty.address}. Token and private setup are not included.`);
  }

  function copyGhlOpportunityFieldMap() {
    const rows = ghlPreviewRowsForCurrentDraft();
    if (!rows.length) {
      setGhlTestStatus("error");
      setGhlTestMessage("No email-ready listing is available to copy the GHL opportunity field map.");
      return;
    }
    const headers = ["Group", "Required", "Status", "Field", "Label", "Value"];
    const csvRows = rows.map((row) => [row.group, row.required ? "yes" : "no", row.status, row.field, row.label, row.value]);
    void navigator.clipboard.writeText([headers.map(csvEscape).join(","), ...csvRows.map((row) => row.map(csvEscape).join(","))].join("\n"));
    setGhlTestStatus("ok");
    setGhlTestMessage(`Copied ${rows.length} GHL opportunity field rows. Use this to compare against the offer pipeline opportunity details.`);
  }

  function exportGhlOpportunityFieldMap() {
    const rows = ghlPreviewRowsForCurrentDraft();
    if (!rows.length) {
      setGhlTestStatus("error");
      setGhlTestMessage("No email-ready listing is available to export the GHL opportunity field map.");
      return;
    }
    const headers = ["Group", "Required", "Status", "Field", "Label", "Value"];
    const csvRows = rows.map((row) => [row.group, row.required ? "yes" : "no", row.status, row.field, row.label, row.value]);
    downloadText("offerflow-ghl-opportunity-field-map.csv", [headers.map(csvEscape).join(","), ...csvRows.map((row) => row.map(csvEscape).join(","))].join("\n"), "text/csv");
    setGhlTestStatus("ok");
    setGhlTestMessage(`Exported ${rows.length} GHL opportunity field rows. No send occurred.`);
  }

  function exportLocalDryRunPackage() {
    const dryRunProperty = dryRunReadyProperty();
    if (!dryRunProperty || !primaryBuyer) {
      setGhlTestStatus("error");
      setGhlTestMessage("No email-ready listing is available to export a local dry-run package.");
      return;
    }

    const offer = buildOfferDraft(dryRunProperty, primaryBuyer, "draft", "gohighlevel");
    const payload = ghlPayload(dryRunProperty, primaryBuyer, offer);
    const preflightChecks = offerPreflightChecks(dryRunProperty, primaryBuyer, offer);
    const template = templates.find((item) => item.name === offer.template) ?? selectedTemplate;
    const duplicateMemory = memoryForProperty(dryRunProperty).slice(0, 10);
    const exportedAt = new Date().toISOString();
    const packageContents = {
      summary: {
        generatedAt: exportedAt,
        mode: "local-dry-run-no-send",
        safe: "No email, SMS, PDF handoff, GHL contact, GHL opportunity, Supabase row, or offer memory was created.",
        selectedPropertyId: dryRunProperty.id,
        selectedBuyerId: primaryBuyer.id,
      },
      property: {
        id: dryRunProperty.id,
        mlsId: dryRunProperty.mlsId,
        fullAddress: fullPropertyAddress(dryRunProperty),
        streetAddress: dryRunProperty.address,
        unit: dryRunProperty.unit ?? "",
        city: dryRunProperty.city,
        state: dryRunProperty.state ?? "FL",
        zip: dryRunProperty.zip ?? "",
        county: dryRunProperty.county,
        apn: dryRunProperty.apn ?? "",
        legalDescription: dryRunProperty.legalDescription ?? "",
        listPrice: dryRunProperty.listPrice,
        hoaDetected: propertyHasHoa(dryRunProperty),
        hoaName: dryRunProperty.hoaName ?? "",
        agentName: dryRunProperty.agentName,
        agentEmail: dryRunProperty.agentEmail,
        agentPhone: dryRunProperty.agentPhone,
        brokerage: dryRunProperty.brokerage ?? "",
        missingFields: propertyImportIssues(dryRunProperty),
      },
      buyer: {
        id: primaryBuyer.id,
        entityName: primaryBuyer.entityName,
        signer: primaryBuyer.signer,
        email: primaryBuyer.email,
        defaultEmd: primaryBuyer.defaultEmd,
        closingDays: primaryBuyer.closingDays,
        signatureStyle: primaryBuyer.signatureStyle ?? "script",
      },
      contract: {
        templateId: template?.id ?? "",
        templateName: template?.name ?? offer.template,
        mappedFieldCount: template?.fields.length ?? 0,
        earnestMoneyDeposit: offer.emd,
        acceptanceDeadline: isoContractDateForOffer(offer, OFFER_ACCEPTANCE_DAYS),
        closingDate: isoContractDateForOffer(offer, CONTRACT_CLOSING_DAYS),
        inspectionEndDate: isoContractDateForOffer(offer, offer.inspectionDays),
        templateWarnings: template ? templateAuditWarnings(template) : ["No selected template found."],
      },
      email: {
        subject: payload.message.subject,
        body: payload.message.emailBody,
        smsBody: payload.message.smsBody,
      },
      ghl: {
        deliveryMode: settings.ghlDeliveryMode ?? "opportunity",
        locationId: settings.ghlLocationId ?? "",
        pipelineName: settings.ghlPipelineName ?? "offer pipeline",
        stageName: settings.ghlStageName ?? "Offer Sent",
        payloadAudit: ghlPayloadAudit(payload),
        opportunityFieldMap: opportunityFieldPreviewRows(payload),
        payload,
      },
      checks: {
        preflight: preflightChecks,
        duplicateMemory,
      },
    };

    downloadText(
      `offerflow-dry-run-${dryRunProperty.address.replaceAll(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "listing"}.json`,
      JSON.stringify(packageContents, null, 2),
      "application/json",
    );
    setLastDryRunPackageAt(exportedAt);
    setGhlTestStatus("ok");
    setGhlTestMessage(`Exported local dry-run package for ${dryRunProperty.address}. No send occurred and no records were created.`);
  }

  async function runSafePrelaunchChecks() {
    setSafeCheckStatus("running");
    setSafeCheckMessage("Running safe pre-launch checks. Nothing will be sent.");
    setSafeCheckResults([]);
    const results: SafeCheckResult[] = [];
    const pushResult = (result: SafeCheckResult) => {
      results.push(result);
      setSafeCheckResults([...results]);
    };

    try {
      const qaResults: ContractQaResult[] = [];
      for (const scenario of contractQaScenarios) {
        qaResults.push(await buildContractQaResult(scenario));
      }
      const warningCount = qaResults.reduce((total, result) => total + result.checks.filter((check) => check.status === "warn").length + result.templateWarnings.length, 0);
      const firstIssue = qaResults.find((result) => result.checks.some((check) => check.status === "warn") || result.templateWarnings.length > 0);
      setContractQaResult(firstIssue ?? qaResults[0]);
      setContractQaSummary({
        scenarioCount: qaResults.length,
        passedCount: qaResults.filter((result) => result.checks.every((check) => check.status === "ok") && result.templateWarnings.length === 0).length,
        warningCount,
        checkedAt: new Date().toISOString(),
      });
      pushResult({
        id: "pdf-qa",
        label: "PDF contract QA",
        status: warningCount && !pdfVisualReviewCurrent ? "warn" : "pass",
        detail: warningCount
          ? pdfVisualReviewCurrent
            ? `${warningCount} automated warning${warningCount === 1 ? "" : "s"} accepted by current visual PDF approval.`
            : `${warningCount} warning${warningCount === 1 ? "" : "s"} across ${qaResults.length} scenarios.`
          : `All ${qaResults.length} contract scenarios passed.`,
      });
      pushResult({
        id: "pdf-visual-review",
        label: "Final PDF visual review",
        status: pdfVisualReviewCurrent ? "pass" : "warn",
        detail: pdfVisualReviewCurrent && pdfVisualReview
          ? `Current map visually reviewed ${new Date(pdfVisualReview.reviewedAt).toLocaleString()}.`
          : "Automated checks passed, but the current rendered PDF map still needs visual signoff in Templates.",
      });
    } catch (error) {
      pushResult({
        id: "pdf-qa",
        label: "PDF contract QA",
        status: "fail",
        detail: error instanceof Error ? error.message : "PDF QA failed.",
      });
    }

    try {
      const stress = runImportStress(Math.max(1000, importStressSize));
      setImportStressResult(stress);
      pushResult({
        id: "import-stress",
        label: "MLS import stress",
        status: stress.parsedRows >= 1000 && stress.readyRows > 0 ? "pass" : "warn",
        detail: `${stress.parsedRows.toLocaleString()} rows parsed in ${stress.durationMs.toLocaleString()}ms; ${stress.readyRows.toLocaleString()} ready.`,
      });
    } catch (error) {
      pushResult({
        id: "import-stress",
        label: "MLS import stress",
        status: "fail",
        detail: error instanceof Error ? error.message : "MLS import stress test failed.",
      });
    }

    try {
      const result = await performApiBridgeHealthCheck();
      setApiBridgeStatus("ok");
      setApiBridgeMessage(result.detail);
      pushResult({
        id: "api-bridge",
        label: "API bridge health",
        status: "pass",
        detail: result.detail,
      });
    } catch (error) {
      setApiBridgeStatus("error");
      setApiBridgeMessage(error instanceof Error ? error.message : "API bridge health check failed.");
      pushResult({
        id: "api-bridge",
        label: "API bridge health",
        status: "fail",
        detail: error instanceof Error ? error.message : "API bridge health check failed.",
      });
    }

    try {
      const fieldRows = ghlPreviewRowsForCurrentDraft();
      if (!fieldRows.length) throw new Error("No email-ready listing is available for the GHL opportunity field map.");
      const requiredRows = fieldRows.filter((row) => row.required);
      const missingRequired = requiredRows.filter((row) => row.status === "missing");
      const detailRows = fieldRows.filter((row) => !row.required);
      const missingDetail = detailRows.filter((row) => row.status === "missing" && !isConditionallyBlankGhlDetail(row));
      pushResult({
        id: "ghl-field-map",
        label: "GHL opportunity field map",
        status: missingRequired.length ? "fail" : missingDetail.length ? "warn" : "pass",
        detail: missingRequired.length
          ? `${missingRequired.length} required field${missingRequired.length === 1 ? "" : "s"} missing: ${missingRequired.map((row) => row.field).join(", ")}.`
          : missingDetail.length
            ? `${requiredRows.length}/${requiredRows.length} required ready; ${missingDetail.length} optional detail field${missingDetail.length === 1 ? "" : "s"} missing.`
            : `${requiredRows.length} required fields and ${detailRows.length} detail fields have values.`,
      });
    } catch (error) {
      pushResult({
        id: "ghl-field-map",
        label: "GHL opportunity field map",
        status: "fail",
        detail: error instanceof Error ? error.message : "GHL opportunity field map could not be checked.",
      });
    }

    try {
      const privateAccess = privateAccessReadiness();
      pushResult({
        id: "private-access",
        label: "Private app access",
        status: privateAccess.done ? "pass" : "warn",
        detail: privateAccess.detail,
      });
    } catch (error) {
      pushResult({
        id: "private-access",
        label: "Private app access",
        status: "warn",
        detail: error instanceof Error ? error.message : "Private access could not be checked.",
      });
    }

    try {
      const dryRun = await performGhlOfferDryRun();
      setGhlDryRunResult(dryRun.result);
      setGhlTestStatus("ok");
      setGhlTestMessage(dryRun.message);
      pushResult({
        id: "ghl-dry-run",
        label: "GHL dry run",
        status: "pass",
        detail: `${dryRun.result.requiredOfferPipelineCount ?? 0} offer pipeline fields mapped for ${dryRun.property.address}. No GHL records were created.`,
      });
    } catch (error) {
      setGhlTestStatus("error");
      setGhlTestMessage(error instanceof Error ? error.message : "GHL offer dry run failed.");
      pushResult({
        id: "ghl-dry-run",
        label: "GHL dry run",
        status: "warn",
        detail: error instanceof Error ? error.message : "GHL dry run could not complete.",
      });
    }

    try {
      const detail = await safeSupabaseProductionCheck();
      setSupabaseStatus("ok");
      setSupabaseProductionReady(true);
      setSupabaseMessage(detail);
      pushResult({
        id: "supabase",
        label: "Supabase production schema",
        status: "pass",
        detail,
      });
    } catch (error) {
      setSupabaseStatus("error");
      setSupabaseProductionReady(false);
      setSupabaseMessage(error instanceof Error ? error.message : "Supabase production check failed.");
      pushResult({
        id: "supabase",
        label: "Supabase production schema",
        status: "warn",
        detail: error instanceof Error ? error.message : "Supabase production check could not complete.",
      });
    }

    const failures = results.filter((result) => result.status === "fail").length;
    const warnings = results.filter((result) => result.status === "warn").length;
    setSafeCheckStatus(failures ? "error" : "done");
    setSafeCheckMessage(
      failures
        ? `Safe pre-launch checks finished with ${failures} failure${failures === 1 ? "" : "s"} and ${warnings} warning${warnings === 1 ? "" : "s"}.`
        : warnings
          ? `Safe pre-launch checks finished with ${warnings} warning${warnings === 1 ? "" : "s"}. No real offers were sent.`
          : "Safe pre-launch checks passed. No real offers were sent.",
    );
  }

  function exportSafeCheckReport() {
    const headers = ["Status", "Check", "Detail"];
    const rows = [
      ["INFO", "Generated at", new Date().toLocaleString()],
      ["INFO", "Live approval", "Not granted. This report is non-sending only."],
      ["INFO", "Real offer status", "No real offer is created by safe checks."],
      ...safeCheckResults.map((row) => [row.status.toUpperCase(), row.label, row.detail]),
    ];
    downloadText("offerflow-safe-prelaunch-checks.csv", [headers.map(csvEscape).join(","), ...rows.map((row) => row.map(csvEscape).join(","))].join("\n"), "text/csv");
  }

  function exportControlledTestPlan() {
    const property = dryRunReadyProperty() ?? properties.find((row) => !sendBlockReason(row));
    const buyer = primaryBuyer ?? buyers[0];
    if (!property || !buyer) {
      setSafeCheckStatus("error");
      setSafeCheckMessage("No send-ready listing and buyer are available for a controlled test plan.");
      return;
    }
    const offer = buildOfferDraft(property, buyer, "draft", "gohighlevel");
    const safeFailures = safeCheckResults.filter((row) => row.status === "fail").length;
    const safeWarnings = safeCheckResults.filter((row) => row.status === "warn").length;
    const rows = [
      ["live_approval", "NO", "A maintainer must explicitly approve before any real live send or deployment."],
      ["controlled_test_required", "YES", "Use the preview checkbox: Controlled real test: send only to my test inbox."],
      ["safe_checks", safeCheckResults.length ? `${safeCheckResults.length} checks run` : "Not run", `${safeFailures} failures / ${safeWarnings} warnings.`],
      ["test_recipient", settings.sabrinaEmail, "Preview redirects to this address when controlled test mode is enabled."],
      ["property", fullPropertyAddress(property), "Use this only as the controlled test listing unless a maintainer picks another one."],
      ["mls_id", property.mlsId, "MLS ID for the planned controlled test."],
      ["agent_email_live", property.agentEmail, "Do not use for controlled test unless live approval is explicitly granted."],
      ["subject_test", `[TEST] ${offerSubject(property)}`, "Subject must be marked as a test."],
      ["offer_price", currency.format(offer.price), "Generated from current OfferFlow buy box / offer settings."],
      ["emd", currency.format(offer.emd), "Must match the PDF and page 12 additional terms."],
      ["expiration", contractDateForOffer(offer, OFFER_ACCEPTANCE_DAYS), "48 hours from generated offer date."],
      ["closing", contractDateForOffer(offer, CONTRACT_CLOSING_DAYS), "25 days from generated offer date."],
      ["ghl_pipeline", settings.ghlPipelineName ?? "offer pipeline", "Controlled test should still create the GHL opportunity in the configured pipeline."],
      ["ghl_stage", settings.ghlStageName ?? "Offer Sent", "Controlled test should still create the GHL opportunity in the configured stage."],
      ["expected_memory", "No real address memory", "Controlled tests stay excluded from warning-triangle memory."],
      ["expected_receipt", "Contact, opportunity, conversation/message, PDF, custom-field proof", "Verify these in the GHL receipt modal after the controlled test."],
    ];
    downloadText("offerflow-controlled-test-plan.csv", ["item,value,detail", ...rows.map((row) => row.map(csvEscape).join(","))].join("\n"), "text/csv");
    setSafeCheckStatus("done");
    setSafeCheckMessage(`Exported controlled test plan for ${fullPropertyAddress(property)}. No send occurred.`);
  }

  function addTemplate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const template: ContractTemplate = {
      id: crypto.randomUUID(),
      name: String(data.get("name")),
      pdfFileName: String(data.get("pdfFileName")),
      pdfUrl: String(data.get("pdfUrl") || ""),
      version: String(data.get("version")) || "v1",
      formType: "Purchase Contract",
      earnestMoneyDeposit: 1000,
      emdType: "Exact Amount",
      additionalDeposit: 0,
      additionalDepositType: "Exact Amount",
      loanAmount: 0,
      loanAmountType: "Cash / Not Applicable",
      downPaymentAmount: 0,
      downPaymentType: "Remainder of Purchase Price",
      buyerAgentCommission: 0,
      buyerAgentCommissionType: "Percent",
      attachments: "",
      fields: starterFields.map((field) => ({ ...field, id: crypto.randomUUID() })),
    };
    setTemplates([template, ...templates]);
    setSelectedTemplateId(template.id);
    event.currentTarget.reset();
  }

  function updateTemplate(update: Partial<ContractTemplate>) {
    if (!selectedTemplate) return;
    setTemplates(templates.map((template) => (template.id === selectedTemplate.id ? { ...template, ...update } : template)));
    if (typeof update.earnestMoneyDeposit === "number") {
      setOfferDraft((draft) => ({ ...draft, emd: update.earnestMoneyDeposit ?? draft.emd }));
    }
  }

  function updateTemplateField(id: string, update: Partial<TemplateField>) {
    if (!selectedTemplate) return;
    setTemplates(
      templates.map((template) =>
        template.id === selectedTemplate.id
          ? {
              ...template,
              fields: template.fields.map((field) => (field.id === id ? { ...field, ...update } : field)),
            }
          : template,
      ),
    );
  }

  function moveTemplateFieldBy(id: string, deltaX: number, deltaY: number) {
    if (!selectedTemplate) return;
    const field = selectedTemplate.fields.find((item) => item.id === id);
    if (!field) return;
    const height = templateFieldHeight(field);
    updateTemplateField(id, {
      x: Number(clampNumber(field.x + deltaX, 0, PDF_POINT_WIDTH - field.width).toFixed(2)),
      y: Number(clampNumber(field.y + deltaY, 0, PDF_POINT_HEIGHT - height).toFixed(2)),
    });
  }

  function resizeTemplateFieldBy(id: string, deltaWidth: number, deltaHeight: number) {
    if (!selectedTemplate) return;
    const field = selectedTemplate.fields.find((item) => item.id === id);
    if (!field) return;
    const currentHeight = templateFieldHeight(field);
    updateTemplateField(id, {
      width: Number(clampNumber(field.width + deltaWidth, 4, PDF_POINT_WIDTH - field.x).toFixed(2)),
      height: Number(clampNumber(currentHeight + deltaHeight, 4, PDF_POINT_HEIGHT - field.y).toFixed(2)),
    });
  }

  function applyCheckboxPreset(size: number) {
    if (!selectedField) return;
    updateTemplateField(selectedField.id, {
      width: size,
      height: size,
    });
  }

  function addTemplateField(source = mapperNewSource) {
    if (!selectedTemplate) return;
    const option = fieldSourceOptions.find((item) => item.value === source);
    const field: TemplateField = {
      id: crypto.randomUUID(),
      label: option?.label ?? "New field",
      source,
      page: selectedTemplatePage,
      x: 118,
      y: 118,
      width: source === "buyer.signature" ? 170 : 150,
      height: source === "buyer.signature" ? 42 : 26,
    };
    updateTemplate({ fields: [...selectedTemplate.fields, field] });
    setSelectedFieldId(field.id);
  }

  function duplicateTemplateField() {
    if (!selectedTemplate || !selectedField) return;
    const field: TemplateField = {
      ...selectedField,
      id: crypto.randomUUID(),
      label: `${selectedField.label} copy`,
      x: clampNumber(selectedField.x + 16, 0, 612 - selectedField.width),
      y: clampNumber(selectedField.y + 16, 0, 792 - templateFieldHeight(selectedField)),
    };
    updateTemplate({ fields: [...selectedTemplate.fields, field] });
    setSelectedFieldId(field.id);
    setSelectedTemplatePage(field.page);
  }

  function deleteTemplateField(id = selectedField?.id) {
    if (!selectedTemplate || !id) return;
    const nextFields = selectedTemplate.fields.filter((field) => field.id !== id);
    updateTemplate({ fields: nextFields });
    const nextSelected = nextFields.find((field) => field.page === selectedTemplatePage) ?? nextFields[0];
    if (nextSelected) {
      setSelectedFieldId(nextSelected.id);
      setSelectedTemplatePage(nextSelected.page);
    } else {
      setSelectedFieldId("");
    }
  }

  function clearTemplatePage() {
    if (!selectedTemplate) return;
    const nextFields = selectedTemplate.fields.filter((field) => field.page !== selectedTemplatePage);
    updateTemplate({ fields: nextFields });
    const nextSelected = nextFields[0];
    if (nextSelected) {
      setSelectedFieldId(nextSelected.id);
      setSelectedTemplatePage(nextSelected.page);
    } else {
      setSelectedFieldId("");
    }
  }

  function clearTemplateFields() {
    if (!selectedTemplate) return;
    updateTemplate({ fields: [] });
    setSelectedFieldId("");
  }

  function restoreStarterFields() {
    if (!selectedTemplate) return;
    if (pdfVisualReviewCurrent) {
      window.alert("This FAR/BAR map is visually approved and locked. Clear the approval first if you intentionally want to overwrite all box placements.");
      return;
    }
    const restored = farBarFullFields.map((field) => ({ ...field, id: crypto.randomUUID() }));
    updateTemplate({ fields: restored, version: "offergun-reference-map-v5" });
    setSelectedFieldId(restored[0]?.id ?? "");
    setSelectedTemplatePage(restored[0]?.page ?? 1);
  }

  function mapperBoxText(field: TemplateField) {
    if (!selectedProperty || !primaryBuyer) return field.label;
    const value = valueForSource(field.source, selectedProperty, primaryBuyer, mapperPreviewOffer, settings).trim();
    return value || field.label;
  }

  function startMapperDrag(event: React.PointerEvent<HTMLElement>, field: TemplateField, mode: "move" | "resize") {
    event.preventDefault();
    event.stopPropagation();
    setSelectedFieldId(field.id);
    setSelectedTemplatePage(field.page);
    const pageRect = templatePageRef.current?.getBoundingClientRect();
    if (!pageRect) return;
    const element = mode === "resize" ? event.currentTarget.parentElement as HTMLElement | null : event.currentTarget;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    mapperDragRef.current = {
      fieldId: field.id,
      mode,
      element,
      offsetX: event.clientX - pageRect.left - field.x,
      offsetY: event.clientY - pageRect.top - field.y,
      startX: event.clientX,
      startWidth: field.width,
      nextX: field.x,
      nextY: field.y,
      nextWidth: field.width,
      raf: 0,
    };
  }

  function moveMapperField(event: React.PointerEvent<HTMLElement>) {
    const drag = mapperDragRef.current;
    const pageRect = templatePageRef.current?.getBoundingClientRect();
    if (!drag || !pageRect) return;

    const field = selectedTemplate.fields.find((item) => item.id === drag.fieldId);
    if (!field) return;

    if (drag.mode === "resize") {
      drag.nextWidth = Math.round(clampNumber(drag.startWidth + event.clientX - drag.startX, 4, PDF_POINT_WIDTH - field.x));
      if (!drag.raf) {
        drag.raf = window.requestAnimationFrame(() => {
          if (drag.element) drag.element.style.width = `${drag.nextWidth}px`;
          drag.raf = 0;
        });
      }
      return;
    }

    const height = templateFieldHeight(field);
    drag.nextX = Math.round(clampNumber(event.clientX - pageRect.left - drag.offsetX, 0, PDF_POINT_WIDTH - field.width));
    drag.nextY = Math.round(clampNumber(event.clientY - pageRect.top - drag.offsetY, 0, PDF_POINT_HEIGHT - height));
    if (!drag.raf) {
      drag.raf = window.requestAnimationFrame(() => {
        if (drag.element) {
          drag.element.style.left = `${drag.nextX}px`;
          drag.element.style.top = `${drag.nextY}px`;
        }
        drag.raf = 0;
      });
    }
  }

  function stopMapperDrag() {
    const drag = mapperDragRef.current;
    if (!drag) return;
    if (drag.raf) window.cancelAnimationFrame(drag.raf);
    if (drag.mode === "resize") {
      updateTemplateField(drag.fieldId, { width: drag.nextWidth });
    } else {
      updateTemplateField(drag.fieldId, { x: drag.nextX, y: drag.nextY });
    }
    mapperDragRef.current = null;
  }

  function selectMapperPage(nextPage: number) {
    const page = clampNumber(nextPage, 1, 13);
    setSelectedTemplatePage(page);
    const fieldOnPage = selectedTemplate.fields.find((field) => field.page === page);
    if (fieldOnPage) setSelectedFieldId(fieldOnPage.id);
  }

  function exportTemplateJson() {
    if (!selectedTemplate) return;
    downloadText(
      `${selectedTemplate.name.replaceAll(" ", "-")}-field-map.json`,
      JSON.stringify(selectedTemplate, null, 2),
      "application/json",
    );
  }

  function addEmailTemplate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const template: EmailTemplate = {
      id: crypto.randomUUID(),
      name: String(data.get("name")),
      subject: String(data.get("subject")),
      body: String(data.get("body")),
    };
    setEmailTemplates([template, ...emailTemplates]);
    setSelectedEmailTemplateId(template.id);
    event.currentTarget.reset();
  }

  function updateEmailTemplate(update: Partial<EmailTemplate>) {
    if (!selectedEmailTemplate) return;
    setEmailTemplates(emailTemplates.map((template) => (template.id === selectedEmailTemplate.id ? { ...template, ...update } : template)));
  }

  function scoreProperty(property: Property) {
    let score = 0;
    const reasons: string[] = [];
    const remarks = property.remarks.toLowerCase();
    const countyMatch = buyBoxCounties.some((county) => property.county.toLowerCase().includes(county));
    const keywordHits = buyBoxKeywords.filter((keyword) => remarks.includes(keyword));

    if (countyMatch) {
      score += 30;
      reasons.push("county");
    }
    if (keywordHits.length > 0) {
      score += Math.min(35, keywordHits.length * 12);
      reasons.push(keywordHits.slice(0, 2).join(", "));
    }
    if (property.listPrice <= buyBox.maxListPrice) {
      score += 20;
      reasons.push("price");
    }
    if (property.dom >= buyBox.minDom || property.status === "back-on-market") {
      score += 15;
      reasons.push(property.status === "back-on-market" ? "back on market" : "DOM");
    }

    return {
      score: Math.min(100, score),
      reasons: reasons.length ? reasons.join(" + ") : "outside buy box",
    };
  }

  function togglePropertyRemarks(propertyId: string) {
    setExpandedRemarkIds((current) => {
      const next = new Set(current);
      if (next.has(propertyId)) {
        next.delete(propertyId);
      } else {
        next.add(propertyId);
      }
      return next;
    });
  }

  function saveBuyBox(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBuyBox({
      counties: String(data.get("counties")),
      keywords: String(data.get("keywords")),
      maxListPrice: Number(data.get("maxListPrice")),
      minDom: Number(data.get("minDom")),
      offerPercent: Number(data.get("offerPercent")),
      followUpDays: Number(data.get("followUpDays")),
      dailySendLimit: Number(data.get("dailySendLimit") || 25),
      weeklySendLimit: Number(data.get("weeklySendLimit") || 125),
    });
  }

  function addAgentSuppression(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") || "").trim().toLowerCase();
    if (!email) return;
    const status = String(data.get("status") || "blocked") as AgentSuppression["status"];
    const reason = String(data.get("reason") || "manual") as AgentSuppression["reason"];
    const suppression: AgentSuppression = {
      id: email,
      email,
      name: String(data.get("name") || "").trim(),
      brokerage: String(data.get("brokerage") || "").trim(),
      status,
      reason,
      note: String(data.get("note") || "").trim(),
      createdAt: new Date().toISOString(),
    };
    setAgentSuppressions([suppression, ...agentSuppressions.filter((item) => item.email.trim().toLowerCase() !== email)]);
    event.currentTarget.reset();
  }

  function suppressAgentFromProperty(property: Property, status: AgentSuppression["status"] = "watch", reason: AgentSuppression["reason"] = "manual", note = "Added from listing") {
    const email = property.agentEmail.trim().toLowerCase();
    if (!email) return;
    const suppression: AgentSuppression = {
      id: email,
      email,
      name: property.agentName,
      brokerage: property.brokerage,
      status,
      reason,
      note,
      createdAt: new Date().toISOString(),
    };
    setAgentSuppressions([suppression, ...agentSuppressions.filter((item) => item.email.trim().toLowerCase() !== email)]);
  }

  function removeAgentSuppression(email: string) {
    const normalized = email.trim().toLowerCase();
    setAgentSuppressions(agentSuppressions.filter((item) => item.email.trim().toLowerCase() !== normalized));
  }

  function exportAgentSuppressionsCsv() {
    const headers = ["status", "reason", "email", "name", "brokerage", "note", "createdAt"];
    const rows = agentSuppressions.map((item) => [item.status, item.reason, item.email, item.name ?? "", item.brokerage ?? "", item.note, item.createdAt]);
    downloadText("offerflow-agent-suppressions.csv", [headers.map(csvEscape).join(","), ...rows.map((row) => row.map(csvEscape).join(","))].join("\n"), "text/csv");
  }

  function updateOffer(id: string, update: Partial<Offer>) {
    setOffers(offers.map((offer) => (offer.id === id ? { ...offer, ...update } : offer)));
  }

  async function copyEmail(property: Property, buyer: Buyer, offer: Offer) {
    await navigator.clipboard.writeText(offerEmail(property, buyer, offer, settings));
    setCopiedOfferId(offer.id);
    window.setTimeout(() => setCopiedOfferId(""), 1600);
  }

  async function copyPreviewEmailBody() {
    if (!offerActionPreview) return;
    await navigator.clipboard.writeText(offerActionPreview.body);
    setCopiedOfferId(`preview-body-${offerActionPreview.offer.id}`);
    window.setTimeout(() => setCopiedOfferId(""), 1600);
  }

  async function copyPreviewEmailField(field: "to" | "subject") {
    if (!offerActionPreview) return;
    await navigator.clipboard.writeText(field === "to" ? offerActionPreview.to : offerActionPreview.subject);
    setCopiedOfferId(`preview-${field}-${offerActionPreview.offer.id}`);
    window.setTimeout(() => setCopiedOfferId(""), 1600);
  }

  function downloadPreviewPdf() {
    if (!offerActionPreview?.pdfBase64) return;
    downloadBlob(offerActionPreview.pdfFileName ?? offerFileName(offerActionPreview.property), base64ToPdfBlob(offerActionPreview.pdfBase64));
  }

  function downloadPacket(property: Property, buyer: Buyer, offer: Offer) {
    downloadText(
      `${property.mlsId}-${propertyStreetAddress(property).replaceAll(" ", "-")}-offer-packet.html`,
      packetHtml(property, buyer, offer),
      "text/html",
    );
  }

  async function downloadContractPdf(property: Property, buyer: Buyer, offer: Offer) {
    const template = templates.find((item) => item.name === offer.template) ?? templates[0];
    const pdfBytes = await buildContractPdf(template, property, buyer, offer, settings);
    const pdfBuffer = new ArrayBuffer(pdfBytes.byteLength);
    new Uint8Array(pdfBuffer).set(pdfBytes);
    downloadBlob(
      offerFileName(property),
      new Blob([pdfBuffer], { type: "application/pdf" }),
    );
  }

  function addBuyer(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const buyer: Buyer = {
      id: crypto.randomUUID(),
      buyerType: String(data.get("buyerType") || "Individual") as Buyer["buyerType"],
      entityName: String(data.get("entityName")),
      signer: String(data.get("signer")),
      email: String(data.get("email")),
      defaultEmd: Number(data.get("defaultEmd")),
      closingDays: CONTRACT_CLOSING_DAYS,
      signature: String(data.get("signature")) || String(data.get("signer")),
      signatureStyle: String(data.get("signatureStyle") || "script") as Buyer["signatureStyle"],
    };
    setBuyers([buyer, ...buyers]);
    setSelectedBuyerId(buyer.id);
    event.currentTarget.reset();
    setNewBuyerSignature("Sample Buyer");
    setNewBuyerSignatureStyle("script");
  }

  function updatePropertyMoneyNote(property: Property, field: "arv" | "mao", value: string) {
    const parsed = Number(value);
    const nextValue = Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
    if ((property[field] ?? undefined) === nextValue) return;
    updateProperty(property.id, { [field]: nextValue });
  }

  function updatePropertyAnalysisNote(property: Property, value: string) {
    const nextValue = value.trim();
    if ((property.analysisNotes ?? "") === nextValue) return;
    updateProperty(property.id, { analysisNotes: nextValue });
  }

  function blurOnEnter(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") event.currentTarget.blur();
  }

  function updateOfferRun(update: Partial<OfferRunScratchpad>) {
    setOfferRun((current) => {
      const base = current.propertyId === selectedProperty?.id ? current : offerRunForProperty(selectedProperty);
      return {
        ...base,
        ...update,
        propertyId: selectedProperty?.id ?? base.propertyId,
        checks: {
          ...base.checks,
          ...(update.checks ?? {}),
        },
      };
    });
  }

  function updateOfferRunCheck(id: OfferRunCheckId, checked: boolean) {
    updateOfferRun({ checks: { ...activeOfferRun.checks, [id]: checked } });
  }

  function resetOfferRunForSelectedProperty() {
    setOfferRun(offerRunForProperty(selectedProperty));
  }

  function offerRunReadbackText() {
    const property = selectedProperty;
    const rawMath = offerRunArvFull
      ? `${plainNumber.format(offerRunArvFull)} * 0.75 - ${plainNumber.format(offerRunRehabAmount)} - 15000 = ${plainNumber.format(Math.round(offerRunRawOffer))}`
      : "ARV missing";
    return [
      `Property: ${property ? fullPropertyAddress(property) : "No property selected"}`,
      `MLS ID: ${property?.mlsId || "Missing"}`,
      `Zillow link: ${activeOfferRun.zillowLink || "Missing"}`,
      `RPR PDF file: ${activeOfferRun.rprPdfPath || "Missing"}`,
      `ChatGPT prompt: ${offerRunPrompt}`,
      `ChatGPT ARV: ${offerRunArvFull ? currency.format(offerRunArvFull) : "Missing"}`,
      `OfferFlow ARV entry: ${offerRunArvShort || "Missing"}`,
      "OfferFlow MAO entry: blank",
      `Sqft: ${offerRunSqft ? plainNumber.format(offerRunSqft) : "Missing"}`,
      `Photo condition: ${offerRunCondition.label} (${offerRunCondition.rateRange})`,
      `Photo evidence: ${offerRunConditionNotes.trim() || "Missing"}`,
      `Rehab: $${activeOfferRun.rehabRate}/sqft = ${currency.format(offerRunRehabAmount)}`,
      offerRunRehabTierTooHigh ? `Rehab warning: selected tier is above the photo grade. $60+ needs clear major-repair evidence.` : "",
      `Math: ${rawMath}`,
      `Manual offer: ${offerRunManualOffer ? currency.format(offerRunManualOffer) : "Missing"}`,
      offerRunManualOfferAtOrAboveList && selectedProperty ? `Hard stop: manual offer is at/above list (${currency.format(selectedProperty.listPrice)}). Lower before staging/GHL.` : "",
      `Expected GHL preview: ${offerRunManualOffer ? currency.format(offerRunManualOffer) : "Missing"}`,
      "Send status: not sent",
    ].filter(Boolean).join("\n");
  }

  async function copyOfferRunPrompt() {
    await navigator.clipboard.writeText(offerRunPrompt);
    setCopiedOfferId("offer-run-prompt");
    window.setTimeout(() => setCopiedOfferId(""), 1600);
  }

  async function copyOfferRunReadback() {
    await navigator.clipboard.writeText(offerRunReadbackText());
    setCopiedOfferId("offer-run-readback");
    window.setTimeout(() => setCopiedOfferId(""), 1600);
  }

  function applyOfferRunMathToOfferFlow() {
    if (!selectedProperty) return;
    if (!offerRunArvFull || !offerRunManualOffer) {
      setIntegrationStatus("error");
      setIntegrationMessage("Add the ChatGPT ARV and manual offer math before staging OfferFlow entries.");
      return;
    }
    if (offerRunManualOfferAtOrAboveList) {
      setIntegrationStatus("error");
      setIntegrationMessage(`Manual offer ${currency.format(offerRunManualOffer)} is at or above the ${currency.format(selectedProperty.listPrice)} list price. Maintainer rule is no 100% of asking or higher; lower the manual offer before staging.`);
      return;
    }
    const analysisNotes = [
      "Manual ARV workflow",
      activeOfferRun.zillowLink ? `Zillow: ${activeOfferRun.zillowLink}` : "",
      activeOfferRun.rprPdfPath ? `RPR PDF: ${activeOfferRun.rprPdfPath}` : "",
      `ChatGPT ARV: ${currency.format(offerRunArvFull)}`,
      `Photo condition: ${offerRunCondition.label} (${offerRunCondition.rateRange})`,
      offerRunConditionNotes.trim() ? `Photo evidence: ${offerRunConditionNotes.trim()}` : "Photo evidence: not written",
      `Rehab: $${activeOfferRun.rehabRate}/sqft x ${plainNumber.format(offerRunSqft)} sqft = ${currency.format(offerRunRehabAmount)}`,
      offerRunRehabTierTooHigh ? "Rehab tier warning: selected tier exceeds the visible-photo grade; confirm major-repair evidence before using it." : "",
      `Math: ${plainNumber.format(offerRunArvFull)} * 0.75 - ${plainNumber.format(offerRunRehabAmount)} - 15000 = ${plainNumber.format(Math.round(offerRunRawOffer))}`,
      `Manual offer: ${currency.format(offerRunManualOffer)}`,
      "MAO intentionally blank.",
    ].filter(Boolean).join("\n");
    updateProperty(selectedProperty.id, {
      arv: offerRunArvShort,
      mao: undefined,
      analysisNotes,
    });
    setOfferDraft((draft) => ({
      ...draft,
      price: offerRunManualOffer,
      priceType: "exact",
    }));
    setOfferPriceManuallyEdited(true);
    updateOfferRun({
      manualOffer: String(offerRunManualOffer),
      checks: {
        ...activeOfferRun.checks,
        rehab: true,
        math: true,
        offerflow: true,
      },
    });
    setIntegrationStatus("idle");
    setIntegrationMessage(`Staged ${currency.format(offerRunManualOffer)} offer, ARV ${offerRunArvShort}, and blank MAO for ${selectedProperty.mlsId}.`);
  }

  function renderListingAnalysisInputs(property: Property, compact = false) {
    return (
      <div className={`listing-analysis${compact ? " compact" : ""}`} onClick={(event) => event.stopPropagation()}>
        <label>
          <span>ARV</span>
          <div className="money-mini">
            <span>$</span>
            <input
              type="number"
              inputMode="numeric"
              min="0"
              placeholder="0"
              defaultValue={property.arv ?? ""}
              onBlur={(event) => updatePropertyMoneyNote(property, "arv", event.target.value)}
              onKeyDown={blurOnEnter}
            />
          </div>
        </label>
        <label>
          <span>MAO</span>
          <div className="money-mini">
            <span>$</span>
            <input
              type="number"
              inputMode="numeric"
              min="0"
              placeholder="0"
              defaultValue={property.mao ?? ""}
              onBlur={(event) => updatePropertyMoneyNote(property, "mao", event.target.value)}
              onKeyDown={blurOnEnter}
            />
          </div>
        </label>
        <label className="analysis-note">
          <span>Notes</span>
          <input
            defaultValue={property.analysisNotes ?? ""}
            placeholder="Repairs, dispo, seller/agent notes"
            onBlur={(event) => updatePropertyAnalysisNote(property, event.target.value)}
            onKeyDown={blurOnEnter}
          />
        </label>
      </div>
    );
  }

  const privateAccessMode = settings.privateAccessMode ?? "off";
  const appAccessLocked = privateAccessMode === "pin" && Boolean(settings.privateAccessPinHash) && accessUnlockedHash !== settings.privateAccessPinHash;

  function switchView(nextView: string) {
    setView(isPartnerAccess && !PARTNER_ALLOWED_VIEWS.has(nextView) ? "fire" : nextView);
  }

  function updateWorkflowLauncherLink(id: string, url: string) {
    setWorkflowLauncherLinks((links) => links.map((link) => (link.id === id ? { ...link, url } : link)));
  }

  function openWorkflowLauncherLink(link: WorkflowLauncherLink) {
    const url = link.url.trim();
    if (!url) return;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function openWorkflowLauncherSet() {
    workflowLauncherLinks
      .filter((link) => link.url.trim())
      .forEach((link, index) => {
        window.setTimeout(() => openWorkflowLauncherLink(link), index * 90);
      });
  }

  function resetWorkflowLauncherLinks() {
    setWorkflowLauncherLinks(defaultWorkflowLauncherLinks);
  }

  async function unlockOfferFlowAccess(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!settings.privateAccessPinHash) return;
    setAccessStatus("checking");
    setAccessMessage("");
    const attemptedHash = await hashAccessPin(accessPinInput.trim());
    if (attemptedHash === settings.privateAccessPinHash) {
      window.sessionStorage.setItem(ACCESS_UNLOCK_STORAGE_KEY, attemptedHash);
      setAccessUnlockedHash(attemptedHash);
      setAccessPinInput("");
      setAccessStatus("idle");
      setAccessMessage("");
      return;
    }
    setAccessStatus("error");
    setAccessMessage("That PIN did not match.");
  }

  function lockOfferFlowAccess() {
    window.sessionStorage.removeItem(ACCESS_UNLOCK_STORAGE_KEY);
    setAccessUnlockedHash("");
  }

  if (appAccessLocked) {
    return (
      <main className="access-lock-screen">
        <section className="access-lock-card">
          <div className="brand-mark">
            <Flame size={22} />
          </div>
          <p className="eyebrow">Private OfferFlow</p>
          <h1>Enter your app PIN</h1>
          <p>This keeps the local offer desk covered while we finish the hosted launch setup.</p>
          <form onSubmit={unlockOfferFlowAccess}>
            <Label label="PIN">
              <input
                autoFocus
                type="password"
                value={accessPinInput}
                onChange={(event) => setAccessPinInput(event.target.value)}
                placeholder={settings.privateAccessHint || "Private PIN"}
              />
            </Label>
            <button className="primary" disabled={accessStatus === "checking" || !accessPinInput.trim()}>
              <ShieldAlert size={18} /> {accessStatus === "checking" ? "Checking..." : "Unlock OfferFlow"}
            </button>
          </form>
          {accessMessage && <span className="inline-error">{accessMessage}</span>}
        </section>
      </main>
    );
  }

  return (
    <main>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <Flame size={22} />
          </div>
          <div>
            <strong>OfferFlow</strong>
            <span>South Florida</span>
          </div>
        </div>
        <nav>
          <button className={view === "fire" ? "active" : ""} onClick={() => switchView("fire")}>
            <Send size={18} /> Fire Offer
          </button>
          <button className={view === "queue" ? "active" : ""} onClick={() => switchView("queue")}>
            <ListTodo size={18} /> Queue
          </button>
          <button className={view === "offers" ? "active" : ""} onClick={() => switchView("offers")}>
            <ClipboardList size={18} /> Offer Desk
          </button>
          {!isPartnerAccess && (
            <>
              <button className={view === "properties" ? "active" : ""} onClick={() => switchView("properties")}>
                <Home size={18} /> MLS Intake
              </button>
              <button className={view === "buyers" ? "active" : ""} onClick={() => switchView("buyers")}>
                <UserRound size={18} /> Buyers
              </button>
              <button className={view === "templates" ? "active" : ""} onClick={() => switchView("templates")}>
                <FileText size={18} /> Templates
              </button>
              <button className={view === "emails" ? "active" : ""} onClick={() => switchView("emails")}>
                <Mail size={18} /> Email Templates
              </button>
              <button className={view === "automation" ? "active" : ""} onClick={() => switchView("automation")}>
                <Settings size={18} /> Buy Box
              </button>
              <button className={view === "setup" ? "active" : ""} onClick={() => switchView("setup")}>
                <Database size={18} /> Setup
              </button>
            </>
          )}
          {privateAccessMode === "pin" && settings.privateAccessPinHash && (
            <button onClick={lockOfferFlowAccess}>
              <ShieldAlert size={18} /> Lock App
            </button>
          )}
        </nav>
        {isPartnerAccess && (
          <div className="side-note partner-note">
            <ShieldAlert size={18} />
            <span>Partner send-only mode. Admin setup, templates, imports, and sync are hidden.</span>
          </div>
        )}
        <div className="side-note">
          <CheckCircle2 size={18} />
          <span>Local MVP mode. Bridge, Postmark, and PDF APIs can plug in next.</span>
        </div>
      </aside>

      <section className="content">
        <header className="topbar">
          <div>
            <p>Offer desk</p>
            <h1>{view === "fire" ? "Create and send cash offers fast" : titleForView(view)}</h1>
          </div>
          <button className="primary" onClick={() => switchView("fire")}>
            <Plus size={18} /> New Offer
          </button>
        </header>

        {view !== "fire" && (
          <section className="metrics">
            <Metric icon={<FileSignature />} label="Offers sent" value={sentOffers.toString()} />
            <Metric icon={<BadgeDollarSign />} label="Avg. offer/list" value={`${averageDiscount || 64}%`} />
            <Metric icon={<Building2 />} label="Velocity today" value={`${todaySendCount}/${dailySendLimit}`} />
            <Metric icon={<CalendarDays />} label="GHL handoffs" value={ghlAuditWithCrmHandoffCount.toString()} />
          </section>
        )}

        {hostedNeedsSupabaseDataNotice && (
          <section className="sync-reminder-toast hosted-data-notice" aria-live="polite">
            <div className="sync-reminder-icon">
              <Database size={19} />
            </div>
            <div className="sync-reminder-copy">
              <strong>Hosted app needs Supabase data</strong>
              <span>This live domain only has the starter browser cache loaded. Your imported leads did not disappear; they are in the local app/shared vault or Supabase.</span>
              <ol>
                {hostedDataRecoverySteps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>
            <div className="sync-reminder-actions">
              <button type="button" className="secondary" onClick={() => switchView("setup")}>
                Open Setup
              </button>
              <button type="button" className="secondary" onClick={() => void sendSupabaseMagicLink()} disabled={supabaseStatus === "working"}>
                Send login link
              </button>
              <button type="button" className="og-blue" onClick={() => void refreshSupabaseSession()} disabled={supabaseStatus === "working"}>
                Check login
              </button>
            </div>
          </section>
        )}

        {showSupabaseSyncReminder && (
          <section className="sync-reminder-toast" aria-live="polite">
            <div className="sync-reminder-icon">
              <Database size={19} />
            </div>
            <div className="sync-reminder-copy">
              <strong>{supabaseSyncReminderTitle}</strong>
              <span>{supabaseSyncReminderDetail}</span>
              <ol>
                {supabaseSyncReminderSteps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>
            <div className="sync-reminder-actions">
              <button type="button" className="secondary" onClick={() => switchView("setup")}>
                Open Setup
              </button>
              <button type="button" className="og-blue" onClick={() => void syncProductionViaBackend()} disabled={!canRunProductionSyncNow}>
                Sync now
              </button>
              <button type="button" className="ghost-button" onClick={() => setDismissedSyncReminderFingerprint(productionSyncFingerprint)}>
                Dismiss until changes
              </button>
            </div>
          </section>
        )}

        {view === "fire" && selectedProperty && primaryBuyer && (
          <section className="generate-workspace">
            <aside className="generate-controls">
              <section className="workflow-launcher" aria-label="Workflow launcher">
                <div className="workflow-launcher-head">
                  <div>
                    <p>Workflow Launcher</p>
                    <h2>Offer tabs</h2>
                  </div>
                  <button type="button" className="og-blue" onClick={openWorkflowLauncherSet}>
                    <ArrowRight size={15} /> Open all
                  </button>
                </div>
                <div className="workflow-launcher-list">
                  {workflowLauncherLinks.map((link) => (
                    <div className="workflow-launcher-row" key={link.id}>
                      <span>
                        {workflowLauncherIcon(link.kind)}
                        <b>{link.label}</b>
                      </span>
                      <div className="workflow-launcher-url">
                        <input
                          aria-label={`${link.label} URL`}
                          value={link.url}
                          onChange={(event) => updateWorkflowLauncherLink(link.id, event.target.value)}
                        />
                        <button
                          type="button"
                          className="icon-button"
                          title={`Open ${link.label}`}
                          onClick={() => openWorkflowLauncherLink(link)}
                          disabled={!link.url.trim()}
                        >
                          <ArrowRight size={15} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <button type="button" className="secondary wide" onClick={resetWorkflowLauncherLinks}>
                  <Trash2 size={15} /> Reset links
                </button>
              </section>
              <Label label="Template">
                <select value={offerDraft.template} onChange={(event) => {
                  const nextTemplate = templates.find((template) => template.name === event.target.value);
                  setOfferDraft({ ...offerDraft, template: event.target.value, emd: nextTemplate?.earnestMoneyDeposit ?? offerDraft.emd });
                }}>
                  {templates.map((template) => (
                    <option key={template.id} value={template.name}>{template.name}</option>
                  ))}
                </select>
              </Label>
              <Label label="Buyer">
                <select value={primaryBuyer.id} onChange={(event) => {
                  const nextBuyer = buyers.find((buyer) => buyer.id === event.target.value);
                  const templateEmd = templates.find((template) => template.name === offerDraft.template)?.earnestMoneyDeposit;
                  setSelectedBuyerId(event.target.value);
                  if (nextBuyer) setOfferDraft({ ...offerDraft, emd: templateEmd ?? nextBuyer.defaultEmd, closingDays: CONTRACT_CLOSING_DAYS });
                }}>
                  {buyers.map((buyer) => (
                    <option key={buyer.id} value={buyer.id}>{buyer.entityName}</option>
                  ))}
                </select>
              </Label>
              <div className="generate-price-row">
                <Label label="Offer Price">
                  <div className="money-input">
                    <span>$</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={String(Number(offerDraft.price) || 0)}
                      onFocus={(event) => event.currentTarget.select()}
                      onChange={(event) => {
                        const cleaned = cleanCurrencyInputValue(event.target.value);
                        setOfferPriceManuallyEdited(true);
                        setOfferDraft({ ...offerDraft, price: Number(cleaned) });
                      }}
                    />
                  </div>
                </Label>
                <Label label="Price Type">
                  <select value={offerDraft.priceType} onChange={(event) => setOfferDraft({ ...offerDraft, priceType: event.target.value as PriceType })}>
                    <option value="exact">Exact Price</option>
                    <option value="percent-of-list">% of List Price</option>
                    <option value="max-price">Max Price</option>
                  </select>
                </Label>
              </div>
              <div className="offer-run-helper">
                <div className="offer-run-head">
                  <div>
                    <p>Run Helper</p>
                    <h2>{selectedProperty?.mlsId || "No listing"}</h2>
                  </div>
                  <span>{offerRunProgress}/{offerRunStepRows.length}</span>
                </div>
                <div className="offer-run-subject">
                  <strong>{selectedProperty ? fullPropertyAddress(selectedProperty) : "Select a property"}</strong>
                  <small>{offerRunSqft ? `${plainNumber.format(offerRunSqft)} sqft` : "Sqft missing"} / OfferFlow ARV {offerRunArvShort || "-"}</small>
                </div>
                <div className="offer-run-fields">
                  <Label label="Sheet row">
                    <input value={activeOfferRun.sheetRow} onChange={(event) => updateOfferRun({ sheetRow: event.target.value })} placeholder="Row or note" />
                  </Label>
                  <Label label="Zillow link">
                    <input value={activeOfferRun.zillowLink} onChange={(event) => updateOfferRun({ zillowLink: event.target.value })} placeholder="https://www.zillow.com/..." />
                  </Label>
                  <Label label="RPR PDF file">
                    <input value={activeOfferRun.rprPdfPath} onChange={(event) => updateOfferRun({ rprPdfPath: event.target.value })} placeholder="/path/to/Property.pdf" />
                  </Label>
                  <Label label="Photo grade">
                    <select value={offerRunConditionGrade} onChange={(event) => {
                      const nextGrade = event.target.value as OfferRunConditionGrade;
                      const grade = offerRunConditionGrades.find((item) => item.id === nextGrade);
                      updateOfferRun({
                        conditionGrade: nextGrade,
                        rehabRate: Math.min(activeOfferRun.rehabRate, grade?.maxDefaultRate ?? activeOfferRun.rehabRate),
                      });
                    }}>
                      {offerRunConditionGrades.map((grade) => (
                        <option key={grade.id} value={grade.id}>{grade.label} / {grade.rateRange}</option>
                      ))}
                    </select>
                  </Label>
                  <Label label="Photo evidence">
                    <input
                      value={offerRunConditionNotes}
                      onChange={(event) => updateOfferRun({ conditionNotes: event.target.value })}
                      placeholder="What the photos prove: dated kitchen, livable baths, roof issue, pool repair, etc."
                    />
                  </Label>
                  <Label label="ChatGPT ARV">
                    <div className="money-mini">
                      <span>$</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={activeOfferRun.chatGptArv}
                        onChange={(event) => updateOfferRun({ chatGptArv: cleanCurrencyInputValue(event.target.value) })}
                        placeholder="535000"
                      />
                    </div>
                  </Label>
                  <Label label="Rehab tier">
                    <select value={activeOfferRun.rehabRate} onChange={(event) => updateOfferRun({ rehabRate: Number(event.target.value) })}>
                      {OFFER_RUN_REHAB_RATES.map((rate) => (
                        <option key={rate} value={rate}>${rate}/sqft</option>
                      ))}
                    </select>
                  </Label>
                  <Label label="Manual offer">
                    <div className="money-mini">
                      <span>$</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={activeOfferRun.manualOffer}
                        onChange={(event) => updateOfferRun({ manualOffer: cleanCurrencyInputValue(event.target.value) })}
                        placeholder={offerRunCleanOffer ? String(offerRunCleanOffer) : "330000"}
                      />
                    </div>
                  </Label>
                </div>
                <div className={`offer-run-rehab-guidance${offerRunRehabTierTooHigh ? " warn" : ""}${offerRunManualOfferAtOrAboveList ? " stop" : ""}`}>
                  <strong>{offerRunCondition.label}: {offerRunCondition.rateRange}</strong>
                  <span>{offerRunCondition.cue}</span>
                  {offerRunRehabTierTooHigh && <small>Selected rehab is above the photo grade. Do not use $60+ unless the photos/report clearly prove major repairs.</small>}
                  {offerRunManualOfferAtOrAboveList && selectedProperty && <small>Hard stop: {currency.format(offerRunManualOffer)} is at/above the {currency.format(selectedProperty.listPrice)} list price. Lower it before staging.</small>}
                </div>
                <div className="offer-run-math">
                  <span><b>Rehab</b>{currency.format(offerRunRehabAmount)}</span>
                  <span><b>Raw</b>{offerRunRawOffer ? currency.format(Math.round(offerRunRawOffer)) : "-"}</span>
                  <span><b>Clean</b>{offerRunManualOffer ? currency.format(offerRunManualOffer) : "-"}</span>
                </div>
                <div className="offer-run-actions">
                  <button type="button" className="secondary" onClick={() => void copyOfferRunPrompt()}>
                    <Copy size={15} /> {copiedOfferId === "offer-run-prompt" ? "Copied" : "Prompt"}
                  </button>
                  <button type="button" className="og-blue" onClick={applyOfferRunMathToOfferFlow} disabled={!selectedProperty || !offerRunArvFull || !offerRunManualOffer || offerRunManualOfferAtOrAboveList} title={offerRunManualOfferAtOrAboveList ? "Lower the manual offer below list before staging." : "Stage OfferFlow entries"}>
                    <BadgeDollarSign size={15} /> Stage
                  </button>
                  <button type="button" className="secondary" onClick={() => void copyOfferRunReadback()}>
                    <ClipboardList size={15} /> {copiedOfferId === "offer-run-readback" ? "Copied" : "Audit"}
                  </button>
                  <button type="button" className="secondary" onClick={resetOfferRunForSelectedProperty}>
                    <Trash2 size={15} /> Reset
                  </button>
                </div>
                <div className="offer-run-checks">
                  {offerRunStepRows.map((row) => (
                    <label className={activeOfferRun.checks[row.id] ? "checked" : ""} key={row.id}>
                      <input
                        type="checkbox"
                        checked={activeOfferRun.checks[row.id]}
                        onChange={(event) => updateOfferRunCheck(row.id, event.target.checked)}
                      />
                      <span>{row.label}</span>
                    </label>
                  ))}
                </div>
              </div>
              {!isPartnerAccess && (
                <button className="og-blue wide" onClick={() => switchView("templates")}>
                  Add a Buyer Agent Excl. Agreement <ArrowRight size={14} />
                </button>
              )}
              <Label label="Email Template">
                <select value={offerDraft.emailTemplateId} onChange={(event) => {
                  setSelectedEmailTemplateId(event.target.value);
                  setOfferDraft({ ...offerDraft, emailTemplateId: event.target.value });
                }}>
                  {emailTemplates.map((template) => (
                    <option key={template.id} value={template.id}>{template.name}</option>
                  ))}
                </select>
              </Label>
              <div className="override-compact">
                <button onClick={() => setOfferDraft({ ...offerDraft, overrides: offerDraft.overrides ? "" : "Escrow agent: \nSpecial terms: " })}>
                  Override Fields ({offerDraft.overrides.trim() ? 1 : 0})
                </button>
                {offerDraft.overrides && (
                  <textarea value={offerDraft.overrides} onChange={(event) => setOfferDraft({ ...offerDraft, overrides: event.target.value })} />
                )}
              </div>
              <div className={`launch-safety-panel ${launchSafetyWarningCount ? "has-warnings" : "clean"}`}>
                <div className="mini-head">
                  {launchSafetyWarningCount ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
                  <strong>Launch safety checks</strong>
                  <span>{launchSafetyWarningCount ? `${launchSafetyWarningCount} warning${launchSafetyWarningCount === 1 ? "" : "s"}` : "clean"}</span>
                </div>
                <div className="launch-safety-list">
                  {launchSafetyRows.map((row) => (
                    <span className={row.status} key={row.label}>
                      {row.status === "pass" ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
                      <b>{row.label}</b>
                      <small>{row.detail}</small>
                    </span>
                  ))}
                </div>
                <button type="button" className="secondary wide" onClick={exportLaunchSafetyChecklist}>
                  <Download size={16} /> Export safety checklist
                </button>
              </div>
            </aside>

            <section className="generate-results">
              <Label label="Property, MLS ID, APN, agent, or brokerage">
                <div className="generate-search">
                  <Search size={16} />
                  <input value={query} onChange={(event) => {
                    setQuery(event.target.value);
                    setPropertyResultLimit(PROPERTY_RESULT_PAGE_SIZE);
                  }} placeholder="Search address, MLS ID, APN, agent, email, brokerage..." />
                  <button className="og-blue">Search</button>
                </div>
              </Label>
              <p className="result-count">
                Showing {displayedVisibleProperties.length.toLocaleString()} of {displayedResultTotal.toLocaleString()} search result{displayedResultTotal === 1 ? "" : "s"} from {displayedSourceLabel}
                {!cloudListingSearchActive && hiddenByCurrentFilterCount > 0 ? ` (${hiddenByCurrentFilterCount.toLocaleString()} hidden by ${labelFromSlug(generateFilter)} filter)` : ""}
              </p>
              {canUseCloudListingSearch && (
                <div className={cloudListingSearch.status === "error" ? "search-filter-notice vault-warning" : "search-filter-notice cloud-search-notice"}>
                  {cloudListingSearch.status === "loading" ? <Loader2 size={15} className="spin" /> : cloudListingSearch.status === "error" ? <AlertTriangle size={15} /> : <Database size={15} />}
                  <span>
                    {cloudListingSearch.status === "error"
                      ? `Supabase search is falling back to local results: ${cloudListingSearch.message}`
                      : cloudListingSearch.message || "Production Supabase search is on. OfferFlow is only loading the listings shown on this page."}
                  </span>
                  <button type="button" className="secondary" onClick={() => void checkSupabaseProductionTables()}>
                    Check cloud
                  </button>
                </div>
              )}
              {!cloudListingSearchActive && usingOnlyStarterVault && (
                <div className="search-filter-notice vault-warning">
                  <AlertTriangle size={15} />
                  <span>
                    This browser origin only has the starter vault loaded. If the CSV was imported on the other local URL, use that URL or pull/sync from Supabase before searching.
                  </span>
                  {alternateLocalOriginUrl && (
                    <button type="button" className="secondary" onClick={() => { window.location.href = alternateLocalOriginUrl; }}>
                      Try other local vault
                    </button>
                  )}
                  <button type="button" className="secondary" onClick={() => switchView("setup")}>
                    Open Setup
                  </button>
                </div>
              )}
              {!cloudListingSearchActive && hiddenByCurrentFilterCount > 0 && (
                <div className="search-filter-notice">
                  <AlertTriangle size={15} />
                  <span>
                    {searchMatchedProperties.length.toLocaleString()} listing{searchMatchedProperties.length === 1 ? "" : "s"} match this search, but the current filter is hiding {hiddenByCurrentFilterCount.toLocaleString()} of them.
                  </span>
                  <button type="button" className="secondary" onClick={() => { setGenerateFilter("all"); setPropertyResultLimit(PROPERTY_RESULT_PAGE_SIZE); }}>
                    Show all matches
                  </button>
                  <button type="button" className="secondary" onClick={() => { setGenerateFilter("needs-data"); setPropertyResultLimit(PROPERTY_RESULT_PAGE_SIZE); }}>
                    Show needs data
                  </button>
                </div>
              )}
              <div className="generate-filter-row">
                <button type="button" className={generateFilter === "all" ? "og-blue" : "secondary"} onClick={() => { setGenerateFilter("all"); setPropertyResultLimit(PROPERTY_RESULT_PAGE_SIZE); }}>All listings</button>
                <button type="button" className={generateFilter === "ready" ? "og-blue" : "secondary"} onClick={() => { setGenerateFilter("ready"); setPropertyResultLimit(PROPERTY_RESULT_PAGE_SIZE); }}>Send-ready</button>
                <button type="button" className={generateFilter === "needs-data" ? "og-blue" : "secondary"} onClick={() => { setGenerateFilter("needs-data"); setPropertyResultLimit(PROPERTY_RESULT_PAGE_SIZE); }}>Needs data</button>
                <button type="button" className={generateFilter === "warnings" ? "og-blue" : "secondary"} onClick={() => { setGenerateFilter("warnings"); setPropertyResultLimit(PROPERTY_RESULT_PAGE_SIZE); }}>Warnings</button>
                <button type="button" className={generateFilter === "buybox" ? "og-blue" : "secondary"} onClick={() => { setGenerateFilter("buybox"); setPropertyResultLimit(PROPERTY_RESULT_PAGE_SIZE); }}>Buy-box matches</button>
                <button type="button" className={generateFilter === "unoffered" ? "og-blue" : "secondary"} onClick={() => { setGenerateFilter("unoffered"); setPropertyResultLimit(PROPERTY_RESULT_PAGE_SIZE); }}>Not yet offered</button>
                <button type="button" className={generateFilter === "offered" ? "og-blue" : "secondary"} onClick={() => { setGenerateFilter("offered"); setPropertyResultLimit(PROPERTY_RESULT_PAGE_SIZE); }}>Already offered</button>
              </div>
              <div className="og-result-list">
                {displayedVisibleProperties.length === 0 && (
                  <div className="search-empty-card">
                    <EmptyState
                      title={properties.length ? "No saved listings match this search" : "No saved listings loaded here"}
                      detail={properties.length
                        ? "OfferFlow searched MLS ID, APN, address, agent, brokerage, and the original CSV row. Clear the search or change the filter if the listing should be in this vault."
                        : "Import the MLS CSV, pull from Supabase, or switch to the local URL where the CSV was imported."}
                    />
                    <div className="search-empty-actions">
                      {query.trim() && (
                        <button type="button" className="secondary" onClick={() => { setQuery(""); setPropertyResultLimit(PROPERTY_RESULT_PAGE_SIZE); }}>
                          Clear search
                        </button>
                      )}
                      {generateFilter !== "all" && (
                        <button type="button" className="secondary" onClick={() => { setGenerateFilter("all"); setPropertyResultLimit(PROPERTY_RESULT_PAGE_SIZE); }}>
                          Show all listings
                        </button>
                      )}
                      {alternateLocalOriginUrl && (
                        <button type="button" className="secondary" onClick={() => { window.location.href = alternateLocalOriginUrl; }}>
                          Try other local URL
                        </button>
                      )}
                      <button type="button" className="og-blue" onClick={() => switchView("properties")}>
                        Open MLS Intake
                      </button>
                    </div>
                  </div>
                )}
                {displayedVisibleProperties.map((property) => {
                  const propertyMemory = memoryForProperty(property);
                  const alreadyOffered = propertyMemory.length > 0;
                  const blockReason = sendBlockReason(property);
                  const suppressionWarning = suppressionWarningForProperty(property);
                  const listingWarnings = listingWarningsForProperty(property).filter((warning) => warning !== suppressionWarning);
                  const missingFields = offerSendIssues(property);
                  const contractMissingFields = propertyImportIssues(property);
                  const sendGateContractFields = contractSendIssues(property);
                  const offerMemoryTitle = alreadyOffered
                    ? `Already sent ${propertyMemory.length} offer${propertyMemory.length === 1 ? "" : "s"} to this address/MLS/APN. Latest: ${new Date(propertyMemory[0].sentAt).toLocaleString()}`
                    : "No prior sends remembered for this address/MLS/APN";
                  const blockLabel = missingFields.length
                    ? `Needs: ${missingFields.slice(0, 3).join(", ")}${missingFields.length > 3 ? ` +${missingFields.length - 3}` : ""}`
                    : blockReason;
                  const remarksExpanded = expandedRemarkIds.has(property.id);
                  const remarksLimit = 92;
                  const remarksText = property.remarks.trim() || "No public remarks imported yet.";
                  const remarksAreLong = remarksText.length > remarksLimit;
                  const visibleRemarks = remarksExpanded || !remarksAreLong ? remarksText : `${remarksText.slice(0, remarksLimit)}...`;
                  return (
                    <article className="og-property-card" key={property.id} onClick={() => selectProperty(property)}>
                      <h2>{fullPropertyAddress(property)}</h2>
                      <div className="og-actions">
                        {alreadyOffered && (
                          <span className="offer-memory-dot" title={offerMemoryTitle} aria-label={offerMemoryTitle}>
                            <AlertTriangle size={12} />
                          </span>
                        )}
                        <button className="og-blue" disabled={!!blockReason} title={blockReason || "Preview Gmail offer"} onClick={(event) => { event.stopPropagation(); void openSendPreview(property, primaryBuyer, "gmail"); }}>Gmail</button>
                        <button className="og-blue" disabled={!!blockReason} title={blockReason || "Preview GoHighLevel offer"} onClick={(event) => { event.stopPropagation(); void openSendPreview(property, primaryBuyer, "gohighlevel"); }}>GoHighLevel</button>
                        <button className="og-blue" disabled={!!blockReason} title={blockReason || "Generate email-my-agent package"} onClick={(event) => { event.stopPropagation(); void openGeneratedOffer(property, primaryBuyer, "email-agent", "Offer emailed to your agent"); }}>Email my Agent</button>
                        <button className="og-blue" onClick={(event) => { event.stopPropagation(); void openGeneratedOffer(property, primaryBuyer, "download", "Offer Generated"); }}>Download</button>
                        {property.offerSubmissionUrl && (
                          <button className="secondary" onClick={(event) => { event.stopPropagation(); window.open(property.offerSubmissionUrl, "_blank", "noopener,noreferrer"); }}>MLS Offers</button>
                        )}
                        <button className="secondary" onClick={(event) => { event.stopPropagation(); ensurePropertyInLocalVault(property); setEditingPropertyId(property.id); }}>Edit listing</button>
                      </div>
                      <div className="og-tags">
                        {propertyHasHoa(property) && <span className="tag purple">HOA Addendum</span>}
                        {blockReason && <span className="tag warn" title={blockReason}>{blockLabel}</span>}
                        {sendGateContractFields.length > 0 && <span className="tag warn" title={`Missing contract fields: ${sendGateContractFields.join(", ")}`}>Contract: {sendGateContractFields.slice(0, 2).join(", ")}{sendGateContractFields.length > 2 ? ` +${sendGateContractFields.length - 2}` : ""}</span>}
                        {listingWarnings.map((warning) => <span className="tag warn" title={warning} key={warning}>{warning}</span>)}
                        {suppressionWarning && <span className="tag warn" title={suppressionWarning}>{suppressionWarning}</span>}
                        {property.offerSubmissionUrl && <span className="tag">MLS Offers portal</span>}
                        {property.source && <span className="tag">{property.source}</span>}
                        {!blockReason && contractMissingFields.length > 0 && <span className="tag warn" title={`Contract enrichment needed later: ${contractMissingFields.join(", ")}`}>Needs contract data</span>}
                      </div>
                      {blockReason && (
                        <div className="send-block-detail">
                          <AlertTriangle size={14} />
                          <span>{blockReason}</span>
                        </div>
                      )}
                      <div className="og-meta-line">
                        <span className="status-chip">{statusLabel(property.status)}</span>
                        <span>List Price: <strong>{currency.format(property.listPrice)}</strong></span>
                        <span>Offer Price: <strong>{currency.format(offerPriceForProperty(property))}</strong></span>
                      </div>
                      {renderListingAnalysisInputs(property)}
                      <div className="og-detail-line">
                        <span>{property.county || "County missing"}</span>
                        <span>{property.apn || "APN missing"}</span>
                        <span>{property.beds} beds / {property.baths} bath</span>
                        <span>{property.dom} DOM</span>
                        <span>{property.sqft} sqft</span>
                        <span>Built {property.yearBuilt}</span>
                        <span className="mls-chip">{property.mlsId}</span>
                      </div>
                      <p className={remarksExpanded ? "listing-remarks expanded" : "listing-remarks"}>
                        {visibleRemarks}
                        {remarksAreLong && (
                          <button
                            type="button"
                            aria-expanded={remarksExpanded}
                            onPointerDown={(event) => event.stopPropagation()}
                            onClick={(event) => {
                              event.stopPropagation();
                              togglePropertyRemarks(property.id);
                            }}
                          >
                            {remarksExpanded ? "View less" : "View more"}
                          </button>
                        )}
                      </p>
                      {remarksExpanded && remarksAreLong && (
                        <div className="listing-remarks-full" onClick={(event) => event.stopPropagation()}>
                          <strong>Full remarks</strong>
                          <span>{remarksText}</span>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
              {displayedVisibleProperties.length < displayedResultTotal && (
                <button type="button" className="secondary wide" onClick={() => setPropertyResultLimit((limit) => limit + PROPERTY_RESULT_PAGE_SIZE)}>
                  Show next {Math.min(PROPERTY_RESULT_PAGE_SIZE, displayedResultTotal - displayedVisibleProperties.length).toLocaleString()} listings
                </button>
              )}
              <div className="generate-footer-actions">
                <span>or</span>
                <button className="og-blue" onClick={() => setManualEntryOpen(true)}>Switch to Manual Entry</button>
                <button className="og-orange" onClick={() => { setOnlineLookupOpen(true); void lookupListingOnline("web-search"); }}>Lookup Listing Online</button>
              </div>
              {contractReviewStatus === "building" && <span className="inline-status">Generating signed offer PDF...</span>}
              {contractReviewStatus === "error" && <span className="inline-error">{contractReviewError}</span>}
            </section>
          </section>
        )}

        {view === "queue" && (
          <section className="workspace">
            <div className="panel large">
              <div className="panel-head">
                <div>
                  <p>Daily queue</p>
                  <h2>Next offers to work</h2>
                </div>
                <span className="pill warm">{queueRows.length} loaded</span>
              </div>
              <div className="queue-toolbar">
                <div className="generate-filter-row">
                  <button type="button" className={queueFilter === "hot" ? "og-blue" : "secondary"} onClick={() => setQueueFilter("hot")}>Hot ({queueHotCount})</button>
                  <button type="button" className={queueFilter === "ready" ? "og-blue" : "secondary"} onClick={() => setQueueFilter("ready")}>Send-ready ({queueReadyCount})</button>
                  <button type="button" className={queueFilter === "warnings" ? "og-blue" : "secondary"} onClick={() => setQueueFilter("warnings")}>Warnings ({queueWarningCount})</button>
                  <button type="button" className={queueFilter === "blocked" ? "og-blue" : "secondary"} onClick={() => setQueueFilter("blocked")}>Needs data ({queueBlockedCount})</button>
                  <button type="button" className={queueFilter === "paused" ? "og-blue" : "secondary"} onClick={() => setQueueFilter("paused")}>Paused ({activeQueueDecisionCount})</button>
                  <button type="button" className={queueFilter === "all" ? "og-blue" : "secondary"} onClick={() => setQueueFilter("all")}>All open ({openQueueTargets.length})</button>
                </div>
                <Label label="Batch size">
                  <select value={queueLimit} onChange={(event) => setQueueLimit(Number(event.target.value))}>
                    <option value={10}>10</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                  </select>
                </Label>
                <div className="queue-toolbar-actions">
                  <button type="button" className="primary" onClick={startTodayQueueSession} disabled={queueTodayBatchCount === 0} title={queueAvailableSendSlots === 0 ? "Daily or weekly send limit reached" : "Start a batch capped by today's remaining send limit"}>
                    <CalendarDays size={17} /> Start today ({queueTodayBatchCount})
                  </button>
                  <button type="button" className="primary" onClick={() => startQueueSession()} disabled={queueActionableCount === 0}>
                    <Flame size={17} /> Start session
                  </button>
                  <button type="button" className="primary" onClick={startFirstQueueOffer} disabled={queueActionableCount === 0}>
                    <Send size={17} /> Start first ready
                  </button>
                  <button type="button" className="secondary" onClick={downloadQueueCsv} disabled={queueRows.length === 0}>
                    <Download size={17} /> Export queue
                  </button>
                </div>
              </div>
              <section className="queue-day-plan" aria-label="Daily send plan">
                <article>
                  <span>Today</span>
                  <strong>{todaySendCount.toLocaleString()}/{dailySendLimit.toLocaleString()}</strong>
                  <small>{Math.max(0, dailySendLimit - todaySendCount).toLocaleString()} slots left</small>
                </article>
                <article>
                  <span>7 days</span>
                  <strong>{weeklySendCount.toLocaleString()}/{weeklySendLimit.toLocaleString()}</strong>
                  <small>{Math.max(0, weeklySendLimit - weeklySendCount).toLocaleString()} slots left</small>
                </article>
                <article>
                  <span>Ready now</span>
                  <strong>{queueActionableCount.toLocaleString()}</strong>
                  <small>{queueTodayBatchCount.toLocaleString()} can load into today&apos;s session</small>
                </article>
              </section>
              {queueSessionIsActive && (
                <section className="queue-session-panel">
                  <div className="queue-session-head">
                    <div>
                      <p>Send session</p>
                      <h3>{queueSessionDoneCount.toLocaleString()} done / {queueSession.targetPropertyIds.length.toLocaleString()} loaded</h3>
                    </div>
                    <div className="queue-toolbar-actions">
                      <button type="button" className="secondary" onClick={downloadQueueSessionCsv}>
                        <Download size={17} /> Export session
                      </button>
                      <button type="button" className="secondary" onClick={clearQueueSession}>End session</button>
                    </div>
                  </div>
                  <div className="queue-session-meter" aria-label={`Session ${queueSessionProgress}% complete`}>
                    <span style={{ width: `${queueSessionProgress}%` }} />
                  </div>
                  <div className="queue-session-stats">
                    <span>{queueSessionSentCount.toLocaleString()} sent</span>
                    <span>{queueSessionPausedCount.toLocaleString()} skipped/later</span>
                    <span>{queueSessionBlockedCount.toLocaleString()} blocked</span>
                    <span>{queueSessionRemaining.length.toLocaleString()} ready remaining</span>
                  </div>
                  {queueSessionNextProperty ? (
                    <article className="queue-session-next">
                      <div>
                        <strong>{fullPropertyAddress(queueSessionNextProperty)}</strong>
                        <span>{queueSessionNextProperty.agentName} / Offer {currency.format(offerPriceForProperty(queueSessionNextProperty))} / List {currency.format(queueSessionNextProperty.listPrice)}</span>
                      </div>
                      <div className="actions">
                        <button className="og-blue" onClick={() => previewQueueSessionSend("gohighlevel")}>GHL Preview</button>
                        <button className="og-blue" onClick={() => previewQueueSessionSend("gmail")}>Gmail Preview</button>
                        <button className="secondary" onClick={() => openQueueSessionProperty()}>Open</button>
                        <button className="secondary" onClick={() => pauseQueueSessionProperty()}>Later</button>
                        <button className="secondary danger" onClick={() => skipQueueSessionProperty()}>Skip</button>
                      </div>
                    </article>
                  ) : (
                    <EmptyState title="Session complete" detail="Everything in this batch is sent, skipped, paused, or blocked." />
                  )}
                </section>
              )}
              <div className="queue-list">
                {queueRows.length === 0 && <EmptyState title="No listings in this queue" detail="Try Send-ready, All unoffered, or import a fresh MLS CSV." />}
                {queueRows.map(({ property, fit, blockReason, suppressionWarning, listingWarnings, queueDecision }) => {
                  const queueWarning = listingWarnings.find((warning) => warning !== suppressionWarning) || suppressionWarning;
                  const sendGateContractFields = contractSendIssues(property);
                  return (
                    <article className="queue-card offer-queue-card" key={property.id}>
                      <div>
                        <strong>{fullPropertyAddress(property)}</strong>
                        <span>{property.agentName || "Agent missing"} / {property.brokerage || "Brokerage missing"}</span>
                        <small>{fit.reasons}</small>
                        {sendGateContractFields.length > 0 && (
                          <small className="inline-error">Missing contract fields: {sendGateContractFields.join(", ")}</small>
                        )}
                        {renderListingAnalysisInputs(property, true)}
                      </div>
                      <div>
                        <strong>{currency.format(offerPriceForProperty(property))}</strong>
                        <span>List {currency.format(property.listPrice)} / {property.dom} DOM</span>
                        <small className={blockReason ? "inline-error" : queueWarning ? "inline-warning" : "inline-status"}>
                          {queueDecision ? `${labelFromSlug(queueDecision.status)}${queueDecision.resumeAt ? ` until ${queueDecision.resumeAt}` : ""}` : blockReason || queueWarning || "Ready to send"}
                        </small>
                      </div>
                      <div className="queue-score">
                        <span className={fit.score >= 70 ? "score hot" : fit.score >= 45 ? "score warm" : "score cold"}>{fit.score}</span>
                      </div>
                      <div className="actions">
                        <button className="og-blue" disabled={!!blockReason || !!queueDecision || !primaryBuyer} title={blockReason || "Preview GoHighLevel offer"} onClick={() => { if (primaryBuyer) void openSendPreview(property, primaryBuyer, "gohighlevel"); }}>GHL</button>
                        <button className="og-blue" disabled={!!blockReason || !!queueDecision || !primaryBuyer} title={blockReason || "Preview Gmail offer"} onClick={() => { if (primaryBuyer) void openSendPreview(property, primaryBuyer, "gmail"); }}>Gmail</button>
                        <button className="secondary" disabled={!!blockReason || !!queueDecision || !primaryBuyer} title={blockReason || "Generate PDF"} onClick={() => { if (primaryBuyer) void openGeneratedOffer(property, primaryBuyer, "download", "Offer Generated"); }}>PDF</button>
                        {property.offerSubmissionUrl && <button className="secondary" onClick={() => window.open(property.offerSubmissionUrl, "_blank", "noopener,noreferrer")}>MLS Offers</button>}
                        <button className="secondary" onClick={() => { selectProperty(property); switchView("fire"); }}>Open</button>
                        <button className="secondary" onClick={() => { selectProperty(property); setQuery(fullPropertyAddress(property)); setOnlineLookupOpen(true); void lookupListingOnline("web-search"); }}>Lookup</button>
                        <button className="secondary" onClick={() => setEditingPropertyId(property.id)}>Edit</button>
                        {queueDecision ? (
                          <button className="secondary" onClick={() => removeQueueDecision(property)}>Restore</button>
                        ) : (
                          <>
                            <button className="secondary" onClick={() => saveQueueDecision(property, "review-later")}>Later</button>
                            <button className="secondary danger" onClick={() => saveQueueDecision(property, "skipped")}>Skip</button>
                          </>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>

            <aside className="panel">
              <div className="panel-head">
                <div>
                  <p>CRM backup</p>
                  <h2>Follow-up exceptions</h2>
                </div>
                <div className="panel-actions">
                  <span className="pill warm">{dueFollowUps} due</span>
                  <button className="secondary" onClick={exportFollowUpsCsv} disabled={dueOfferRows.length === 0}>
                    <Download size={17} /> Export
                  </button>
                </div>
              </div>
              <div className="queue-list compact">
                {dueOfferRows.length === 0 && <EmptyState title="No CRM follow-up exceptions" detail="GHL should own the follow-up workflow after the handoff." />}
                {dueOfferRows.map((row) => {
                  const property = row.property!;
                  return (
                    <article className="queue-card followup-card" key={row.offer.id}>
                      <div>
                        <strong>{property.address}</strong>
                        <span>{property.agentName} / {row.offer.followUpAt}</span>
                      </div>
                      <div className="actions">
                        <button className="icon-button" onClick={() => void navigator.clipboard.writeText(followUpEmail(property, row.offer))} title="Copy follow-up email">
                          <Copy size={17} />
                        </button>
                        <a className="icon-button" href={`mailto:${property.agentEmail}?subject=${encodeURIComponent(`Following up on ${property.address}`)}&body=${encodeURIComponent(followUpEmail(property, row.offer))}`} title="Open follow-up email">
                          <Mail size={17} />
                        </a>
                        <button className="icon-button" onClick={() => updateOffer(row.offer.id, { followUpAt: nextFollowUpDate(buyBox.followUpDays), status: "follow-up" })} title="Snooze follow-up">
                          <CalendarDays size={17} />
                        </button>
                        <button className="icon-button" onClick={() => updateOffer(row.offer.id, { status: "countered" })} title="Mark countered">
                          <BadgeDollarSign size={17} />
                        </button>
                        <button className="icon-button" onClick={() => updateOffer(row.offer.id, { status: "accepted" })} title="Mark accepted">
                          <CheckCircle2 size={17} />
                        </button>
                        <button className="icon-button danger-icon" onClick={() => updateOffer(row.offer.id, { status: "dead" })} title="Mark dead">
                          <FileText size={17} />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </aside>
          </section>
        )}

        {view === "offers" && (
          <section className="workspace offer-workspace">
            <div className="panel table-panel large">
              <div className="panel-head">
                <div>
                  <p>Pipeline</p>
                  <h2>Offer log and CRM handoff</h2>
                </div>
                <div className="panel-actions">
                  {latestOffer && <span className="pill">Latest: {new Date(latestOffer.createdAt).toLocaleDateString()}</span>}
                  <span className="pill memory-pill">{rememberedAddressCount} addresses / {rememberedParcelCount} APNs remembered</span>
                  <button className="secondary" onClick={exportOfferReportCsv}>
                    <Download size={17} /> Export report
                  </button>
                  <button className="secondary" onClick={exportOffersCsv}>
                    <Download size={17} /> Export CSV
                  </button>
                </div>
              </div>
              <section className="report-grid" aria-label="Offer performance report">
                <article className="report-card primary-report">
                  <span>Last 7 days</span>
                  <strong>{offersLastSevenDays.toLocaleString()}</strong>
                  <small>{currency.format(totalOfferValue)} total offer volume</small>
                </article>
                <article className="report-card">
                  <span>Accepted / countered</span>
                  <strong>{acceptedOrCountered.toLocaleString()}</strong>
                  <small>{sentOffers ? `${Math.round((acceptedOrCountered / sentOffers) * 100)}% response movement` : "No sent offers yet"}</small>
                </article>
                <article className="report-card">
                  <span>Status mix</span>
                  {Object.entries(reportStatusCounts).length === 0 ? <small>No status data yet</small> : Object.entries(reportStatusCounts).map(([status, count]) => <small key={status}>{labelFromSlug(status)}: {count}</small>)}
                </article>
                <article className="report-card">
                  <span>Send channels</span>
                  {Object.entries(reportChannelCounts).length === 0 ? <small>No channel data yet</small> : Object.entries(reportChannelCounts).map(([channel, count]) => <small key={channel}>{deliveryLabel(channel as DeliveryChannel)}: {count}</small>)}
                </article>
                <article className="report-card">
                  <span>Top counties</span>
                  {reportCountyCounts.length === 0 ? <small>No county data yet</small> : reportCountyCounts.map(([county, count]) => <small key={county}>{county}: {count}</small>)}
                </article>
                <article className="report-card">
                  <span>Most-contacted agents</span>
                  {reportAgentCounts.length === 0 ? <small>No agent data yet</small> : reportAgentCounts.map(([agent, count]) => <small key={agent}>{agent}: {count}</small>)}
                </article>
                <article className={`report-card velocity-report ${sendVelocityStatus === "Limit hit" ? "danger" : sendVelocityStatus === "Near limit" ? "warn" : ""}`}>
                  <span>Send velocity</span>
                  <strong>{sendVelocityStatus}</strong>
                  <small>{todaySendCount}/{dailySendLimit} today</small>
                  <small>{weeklySendCount}/{weeklySendLimit} last 7 days</small>
                </article>
                <article className="report-card">
                  <span>CRM handoff</span>
                  <strong>{ghlAuditWithCrmHandoffCount.toLocaleString()}/{ghlAuditRows.length.toLocaleString()}</strong>
                  <small>GHL opportunities or workflow webhooks recorded.</small>
                  <small>Follow-up stays inside your CRM.</small>
                </article>
              </section>
              <div className="desk-controls">
                <div className="search">
                  <Search size={17} />
                  <input value={offerQuery} onChange={(event) => setOfferQuery(event.target.value)} placeholder="Search address, MLS ID, agent..." />
                </div>
                <select value={mlsStatusFilter} onChange={(event) => setMlsStatusFilter(event.target.value as "all" | PropertyStatus)}>
                  <option value="all">All MLS statuses</option>
                  <option value="active">Active</option>
                  <option value="back-on-market">Back on Market</option>
                  <option value="pending">Pending</option>
                  <option value="sold">Sold</option>
                  <option value="withdrawn">Withdrawn</option>
                </select>
                <select value={offerStatusFilter} onChange={(event) => setOfferStatusFilter(event.target.value as "all" | OfferStatus)}>
                  <option value="all">All offer statuses</option>
                  <option value="sent">Sent</option>
                  <option value="follow-up">Follow-up</option>
                  <option value="countered">Countered</option>
                  <option value="accepted">Accepted</option>
                  <option value="dead">Dead</option>
                </select>
                <select value={offerSort} onChange={(event) => setOfferSort(event.target.value)}>
                  <option value="created-desc">Created descending</option>
                  <option value="created-asc">Created ascending</option>
                  <option value="price-desc">Offer price descending</option>
                  <option value="dom-desc">DOM descending</option>
                </select>
              </div>
              <div className="offer-table">
                {offerRows.map(({ offer, property, buyer }) => {
                  if (!property || !buyer) return null;
                  const emailBody = offerEmail(property, buyer, offer, settings);
                  const propertyMemory = memoryForProperty(property);
                  const alreadyOffered = propertyMemory.length > 0;
                  const offerMemoryTitle = alreadyOffered
                    ? `Already sent ${propertyMemory.length} offer${propertyMemory.length === 1 ? "" : "s"} to this address/MLS/APN. Latest: ${new Date(propertyMemory[0].sentAt).toLocaleString()}`
                    : "No prior sends remembered for this address/MLS/APN";
                  return (
                    <article key={offer.id} className={`offer-card ${selectedOfferId === offer.id ? "selected" : ""}`}>
                      <button className="offer-main" onClick={() => setSelectedOfferId(offer.id)}>
                        <strong>{property.address}</strong>
                        <span>{property.mlsId} / {property.agentName} / {property.agentEmail}</span>
                        <small>{property.dom} DOM / {deliveryLabel(offer.deliveryChannel)} / {offer.generateMode ?? "search"}</small>
                      </button>
                      <div>
                        <strong>{currency.format(offer.price)}</strong>
                        <span>{Math.round((offer.price / property.listPrice) * 100)}% of list / {priceTypeLabel(offer.priceType)}</span>
                        <small>{property.soldPrice ? `Sold ${currency.format(property.soldPrice)}` : `List ${currency.format(property.listPrice)}`}</small>
                      </div>
                      <select value={property.status} onChange={(event) => updateProperty(property.id, { status: event.target.value as PropertyStatus })}>
                        <option value="active">Active</option>
                        <option value="back-on-market">Back on Market</option>
                        <option value="pending">Pending</option>
                        <option value="sold">Sold</option>
                        <option value="withdrawn">Withdrawn</option>
                      </select>
                      <select value={offer.status} onChange={(event) => updateOffer(offer.id, { status: event.target.value as OfferStatus })}>
                        <option value="sent">Sent</option>
                        <option value="follow-up">Follow-up</option>
                        <option value="countered">Countered</option>
                        <option value="accepted">Accepted</option>
                        <option value="dead">Dead</option>
                      </select>
                      <input
                        className="date-input"
                        type="date"
                        value={offer.followUpAt ?? ""}
                        onChange={(event) => updateOffer(offer.id, { followUpAt: event.target.value })}
                        title="Follow-up date"
                      />
                      <textarea
                        className="notes-input"
                        value={offer.notes}
                        onChange={(event) => updateOffer(offer.id, { notes: event.target.value })}
                        placeholder="Notes"
                      />
                      <div className="actions">
                        <button className="icon-button" onClick={() => setSelectedOfferId(offer.id)} title="Preview packet">
                          <Eye size={17} />
                        </button>
                        <button className="icon-button" onClick={() => void openContractReview(property, buyer, offer)} title="Review filled PDF">
                          <FileSignature size={17} />
                        </button>
                        <button className="icon-button" onClick={() => suppressAgentFromProperty(property, "watch", "manual", "Watch-listed from Offer Desk")} title="Watch-list this agent">
                          <ShieldAlert size={17} />
                        </button>
                        <button className="icon-button" onClick={() => void openSendPreview(property, buyer, "gohighlevel", offer)} title="Preview GHL send">
                          <Send size={17} />
                        </button>
                        {alreadyOffered && (
                          <span className="offer-memory-dot" title={offerMemoryTitle} aria-label={offerMemoryTitle}>
                            <AlertTriangle size={12} />
                          </span>
                        )}
                        <button className="icon-button" onClick={() => void openSendPreview(property, buyer, "gmail", offer)} title={offerMemoryTitle}>
                          <Mail size={17} />
                        </button>
                        <button className="icon-button" onClick={() => copyEmail(property, buyer, offer)} title="Copy email copy">
                          <Copy size={17} />
                        </button>
                        <a className="icon-button" href={`mailto:${property.agentEmail}?subject=${encodeURIComponent(offer.emailSubject ?? offerSubject(property))}&body=${encodeURIComponent(emailBody)}`} title="Open default email app">
                          <Mail size={17} />
                        </a>
                        <button className="icon-button" onClick={() => void downloadContractPdf(property, buyer, offer)} title="Download filled PDF contract">
                          <Download size={17} />
                        </button>
                      </div>
                      {copiedOfferId === offer.id && <span className="copied-note">Copied</span>}
                    </article>
                  );
                })}
              </div>
            </div>

            <div className="side-stack">
              <OfferPacketPanel
                offer={offers.find((offer) => offer.id === selectedOfferId) ?? offers[0]}
                properties={properties}
                buyers={buyers}
                offerMemory={offerMemory}
                onCopy={copyEmail}
                onDownload={downloadPacket}
                onDownloadPdf={downloadContractPdf}
                onReviewPdf={openContractReview}
                onPreviewSend={openSendPreview}
              />
              <aside className="panel controlled-history-panel">
                <div className="panel-head">
                  <div>
                    <p>Safe testing</p>
                    <h2>Controlled test history</h2>
                  </div>
                  <span className="pill">{controlledTestRows.length} tests</span>
                </div>
                <div className="test-history-summary">
                  <article>
                    <span>Real metrics</span>
                    <strong>Excluded</strong>
                    <small>Tests do not create address memory or offer performance.</small>
                  </article>
                  <article>
                    <span>Test events</span>
                    <strong>{controlledTestEventCount.toLocaleString()}</strong>
                    <small>GHL/Gmail/download audit rows retained separately.</small>
                  </article>
                  <article>
                    <span>GHL proof</span>
                    <strong>{latestControlledGhlProofChecks.length ? `${latestControlledGhlProofPassCount}/${latestControlledGhlProofChecks.length}` : "Pending"}</strong>
                    <small>{latestControlledGhlProofComplete ? "Latest controlled GHL test is launch-clean." : "Needs one controlled GHL send with passing proof."}</small>
                  </article>
                </div>
                {latestControlledTest?.property && (
                  <div className="latest-test">
                    <span>Latest test</span>
                    <strong>{latestControlledTest.property.address}</strong>
                    <small>{new Date(latestControlledTest.offer.createdAt).toLocaleString()} / {deliveryLabel(latestControlledTest.offer.deliveryChannel)}{latestControlledGhlAudit ? ` / GHL proof ${latestControlledGhlProofPassCount}/${latestControlledGhlProofChecks.length}` : ""}</small>
                  </div>
                )}
                <div className="panel-actions">
                  <button type="button" className="secondary" onClick={exportControlledTestsCsv} disabled={controlledTestRows.length === 0}>
                    <Download size={17} /> Export tests
                  </button>
                </div>
                <div className="test-history-list">
                  {controlledTestRows.length === 0 ? (
                    <div className="empty-state compact-empty">
                      <CheckCircle2 size={22} />
                      <strong>No controlled tests yet</strong>
                      <span>Turn on controlled real-test mode in the send preview when you want to test GHL or Gmail safely.</span>
                    </div>
                  ) : (
                    controlledTestRows.slice(0, 5).map(({ offer, property, events, documents }) => (
                      <article key={offer.id} className="test-history-row">
                        <div>
                          <strong>{property?.address}</strong>
                          <span>{offer.emailSubject ?? (property ? offerSubject(property) : "")}</span>
                          <small>{events[0]?.recipientEmail || "No send event yet"} / {documents.length} PDF{documents.length === 1 ? "" : "s"}</small>
                        </div>
                        <button type="button" className="icon-button" onClick={() => setSelectedOfferId(offer.id)} title="Open test packet">
                          <Eye size={17} />
                        </button>
                      </article>
                    ))
                  )}
                </div>
              </aside>
              <aside className="panel ghl-audit-panel">
                <div className="panel-head">
                  <div>
                    <p>GoHighLevel</p>
                    <h2>Send audit trail</h2>
                  </div>
                  <span className="pill">{ghlAuditRows.length} sends</span>
                </div>
                <div className="test-history-summary">
                  <article>
                    <span>CRM handoffs</span>
                    <strong>{ghlAuditWithCrmHandoffCount.toLocaleString()}</strong>
                    <small>Opportunity mode or workflow webhook confirmed.</small>
                  </article>
                  <article>
                    <span>Opportunities</span>
                    <strong>{ghlAuditWithOpportunityCount.toLocaleString()}</strong>
                    <small>GHL opportunity IDs captured after send.</small>
                  </article>
                  <article>
                    <span>Email messages</span>
                    <strong>{ghlAuditWithMessageCount.toLocaleString()}</strong>
                    <small>GHL message IDs captured after send.</small>
                  </article>
                </div>
                {latestGhlAudit && (
                  <div className="latest-test">
                    <span>Latest GHL send</span>
                    <strong>{latestGhlAudit.property ? fullPropertyAddress(latestGhlAudit.property) : latestGhlAudit.event.recipientEmail}</strong>
                    <small>{new Date(latestGhlAudit.event.occurredAt).toLocaleString()} / {latestGhlAudit.event.ghlPipelineName ?? settings.ghlPipelineName ?? "Pipeline"} / {latestGhlAudit.event.ghlStageName ?? settings.ghlStageName ?? "Stage"}</small>
                  </div>
                )}
                {latestGhlParityChecks.length > 0 && (
                  <div className={`ghl-proof-card ${latestGhlProofComplete ? "complete" : "needs-review"}`}>
                    <div className="ghl-proof-head">
                      <div>
                        <span>GHL send proof</span>
                        <strong>{latestGhlProofPassCount}/{latestGhlParityChecks.length} checks passed</strong>
                      </div>
                      {latestGhlProofComplete ? <CheckCircle2 size={20} /> : <AlertTriangle size={20} />}
                    </div>
                    <div className="ghl-proof-grid">
                      {latestGhlParityChecks.map((check) => (
                        <article className={check.ok ? "pass" : "fail"} key={check.label}>
                          {check.ok ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
                          <span>{check.label}</span>
                          <strong>{check.ok ? "Passed" : "Needs review"}</strong>
                          <small>{check.detail}</small>
                        </article>
                      ))}
                    </div>
                  </div>
                )}
                <div className="panel-actions">
                  <button type="button" className="secondary" onClick={copyLatestGhlAudit} disabled={!latestGhlAudit}>
                    <Copy size={17} /> Copy latest
                  </button>
                  <button type="button" className="secondary" onClick={downloadLatestGhlAudit} disabled={!latestGhlAudit}>
                    <Download size={17} /> Latest proof
                  </button>
                  <button type="button" className="secondary" onClick={exportGhlAuditCsv} disabled={ghlAuditRows.length === 0}>
                    <Download size={17} /> Export GHL
                  </button>
                </div>
                <div className="test-history-list">
                  {ghlAuditRows.length === 0 ? (
                    <div className="empty-state compact-empty">
                      <Send size={22} />
                      <strong>No GHL sends yet</strong>
                      <span>After a confirmed GHL send, OfferFlow will show the contact, opportunity, conversation, message, PDF, and payload summary here.</span>
                    </div>
                  ) : (
                    ghlAuditRows.slice(0, 5).map(({ event, property, document }) => (
                      <article key={event.id} className="test-history-row">
                        <div>
                          <strong>{property ? fullPropertyAddress(property) : event.recipientEmail}</strong>
                          <span>{event.subject ?? (property ? offerSubject(property) : "GHL offer send")}</span>
                          <small>
                            {[event.ghlOpportunityId && `Opp ${event.ghlOpportunityId}`, event.ghlMessageId && `Msg ${event.ghlMessageId}`, document?.syncStatus && `PDF ${document.syncStatus}`].filter(Boolean).join(" / ") || "Webhook send recorded"}
                          </small>
                        </div>
                        <button type="button" className="icon-button" onClick={() => setSelectedOfferId(event.offerId)} title="Open GHL offer">
                          <Eye size={17} />
                        </button>
                      </article>
                    ))
                  )}
                </div>
              </aside>
            </div>
          </section>
        )}

        {view === "properties" && (
          <section className="workspace">
            <form className="panel large" onSubmit={addProperty}>
              <div className="panel-head">
                <div>
                  <p>Manual MLS intake</p>
                  <h2>Add a listing before API access</h2>
                </div>
              </div>
              <div className="form-grid">
                <Label label="MLS ID"><input name="mlsId" required /></Label>
                <Label label="Address"><input name="address" required /></Label>
                <Label label="Unit"><input name="unit" /></Label>
                <Label label="City"><input name="city" required /></Label>
                <Label label="County"><input name="county" required /></Label>
                <Label label="State"><input name="state" defaultValue="FL" required /></Label>
                <Label label="ZIP"><input name="zip" /></Label>
                <Label label="APN / Tax ID"><input name="apn" /></Label>
                <Label label="List price"><input name="listPrice" type="number" required /></Label>
                <Label label="ARV"><input name="arv" type="number" placeholder="After repair value" /></Label>
                <Label label="MAO"><input name="mao" type="number" placeholder="Maximum allowable offer" /></Label>
                <Label label="MLS status">
                  <select name="status" defaultValue="active">
                    <option value="active">Active</option>
                    <option value="back-on-market">Back on Market</option>
                    <option value="pending">Pending</option>
                    <option value="sold">Sold</option>
                    <option value="withdrawn">Withdrawn</option>
                  </select>
                </Label>
                <Label label="Beds"><input name="beds" type="number" required /></Label>
                <Label label="Baths"><input name="baths" type="number" step="0.5" required /></Label>
                <Label label="Sqft"><input name="sqft" type="number" required /></Label>
                <Label label="Year built"><input name="yearBuilt" type="number" required /></Label>
                <Label label="DOM"><input name="dom" type="number" required /></Label>
                <Label label="Sold price"><input name="soldPrice" type="number" /></Label>
                <Label label="Sold date"><input name="soldDate" type="date" /></Label>
                <Label label="Agent name"><input name="agentName" required /></Label>
                <Label label="Agent email"><input name="agentEmail" type="email" required /></Label>
                <Label label="Agent phone"><input name="agentPhone" required /></Label>
                <Label label="Brokerage"><input name="brokerage" /></Label>
              </div>
              <details className="advanced-panel" open>
                <summary>Advanced property, legal, and HOA fields</summary>
                <div className="form-grid">
                  <Label label="Legal description"><textarea name="legalDescription" /></Label>
                  <Label label="HOA name"><input name="hoaName" /></Label>
                  <Label label="Lot"><input name="lot" /></Label>
                  <Label label="Block"><input name="block" /></Label>
                  <Label label="Addition"><input name="addition" /></Label>
                  <Label label="HOA fee"><input name="hoaFee" type="number" /></Label>
                  <Label label="HOA frequency"><input name="hoaFrequency" placeholder="Monthly, Quarterly, Annual" /></Label>
                </div>
              </details>
              <Label label="Analysis notes"><textarea name="analysisNotes" placeholder="Repairs, dispo notes, MAO reasoning, agent context." /></Label>
              <Label label="Remarks"><textarea name="remarks" required /></Label>
              <button className="primary"><Plus size={18} /> Add listing</button>
            </form>
            <div className="side-stack">
              <aside className="panel daily-workflow-panel">
                <div className="panel-head">
                  <div>
                    <p>Daily workflow</p>
                    <h2>DealDesk/MLS CSV lane</h2>
                  </div>
                  <ClipboardList size={20} />
                </div>
                <div className="workflow-steps">
                  {dailyCsvWorkflowRows.map((row) => (
                    <article className={`workflow-step ${row.status}`} key={row.label}>
                      <span>{row.label}</span>
                      <strong>{row.status === "done" ? "Ready" : row.status === "current" ? "Now" : "Waiting"}</strong>
                      <small>{row.detail}</small>
                    </article>
                  ))}
                </div>
                <div className="panel-actions">
                  <button type="button" className="secondary" onClick={exportDailyCsvWorkflow}>
                    <Download size={17} /> Workflow CSV
                  </button>
                  <button type="button" className="secondary" onClick={downloadPropertyCsvTemplate}>
                    <Download size={17} /> Import columns
                  </button>
                  <button type="button" className="og-blue" onClick={() => { setGenerateFilter("unoffered"); switchView("fire"); }} disabled={propertyQualityUnsentReadyCount === 0}>
                    <Send size={17} /> Fire ready
                  </button>
                </div>
              </aside>
              <aside className="panel data-quality-panel">
                <div className="panel-head">
                  <div>
                    <p>Data quality</p>
                    <h2>Listing readiness</h2>
                  </div>
                  <CheckCircle2 size={20} />
                </div>
                <div className="quality-metrics">
                  <article>
                    <span>Offer-ready</span>
                    <strong>{propertyQualityReadyCount.toLocaleString()}</strong>
                  </article>
                  <article>
                    <span>Need fixes</span>
                    <strong>{propertyQualityBlockedCount.toLocaleString()}</strong>
                  </article>
                  <article>
                    <span>Ready + unsent</span>
                    <strong>{propertyQualityUnsentReadyCount.toLocaleString()}</strong>
                  </article>
                  <article>
                    <span>Duplicates</span>
                    <strong>{propertyDuplicateCount.toLocaleString()}</strong>
                  </article>
                  <article>
                    <span>Warnings</span>
                    <strong>{propertyQualityWarningCount.toLocaleString()}</strong>
                  </article>
                </div>
                <div className="quality-issues">
                  {propertyQualityIssueCounts.length === 0 ? (
                    <span className="ok">All listings have required contract/send data.</span>
                  ) : (
                    propertyQualityIssueCounts.slice(0, 7).map(([issue, count]) => (
                      <span key={issue}>
                        <b>{issue}</b>
                        {count.toLocaleString()}
                      </span>
                    ))
                  )}
                </div>
                <div className="panel-actions">
                  <button type="button" className="secondary" onClick={exportPropertyQualityCsv}>
                    <Download size={17} /> Export quality
                  </button>
                  <button type="button" className="secondary" onClick={exportSendReadyListingsCsv} disabled={propertyQualityUnsentReadyCount === 0}>
                    <Download size={17} /> Export send-ready
                  </button>
                  <button type="button" className="secondary" onClick={exportListingEnrichmentCsv} disabled={propertyQualityBlockedCount === 0}>
                    <Download size={17} /> Export enrich list
                  </button>
                  <button type="button" className="secondary" onClick={() => {
                    const firstBlocked = propertyQualityRows.find((row) => row.issues.length > 0 || row.blockReason)?.property;
                    if (firstBlocked) setEditingPropertyId(firstBlocked.id);
                  }} disabled={propertyQualityBlockedCount === 0}>
                    <Eye size={17} /> Fix first
                  </button>
                  <button type="button" className="secondary" onClick={cleanListingDatabase} disabled={properties.length === 0}>
                    <CheckCircle2 size={17} /> Clean data
                  </button>
                  <button type="button" className="secondary" onClick={exportDuplicateListingsCsv} disabled={propertyDuplicateGroups.length === 0}>
                    <Download size={17} /> Export duplicates
                  </button>
                  <button type="button" className="secondary" onClick={mergeDuplicateListings} disabled={propertyDuplicateCount === 0}>
                    <Copy size={17} /> Merge duplicates
                  </button>
                  <button type="button" className="og-blue" onClick={() => { setQueueFilter("ready"); switchView("queue"); }}>
                    <ListTodo size={17} /> Work ready
                  </button>
                  <button type="button" className="secondary" onClick={() => { setGenerateFilter("warnings"); switchView("fire"); }}>
                    <AlertTriangle size={17} /> Review warnings
                  </button>
                </div>
              </aside>
              <form className="panel" onSubmit={importCsv}>
                <div className="panel-head">
                  <div>
                    <p>Bulk import</p>
                    <h2>Paste MLS CSV rows</h2>
                  </div>
                  <Upload size={20} />
                </div>
                <Label label="CSV with headers">
                  <textarea
                    className="csv-box"
                    value={csvText}
                    onChange={(event) => {
                      setCsvText(event.target.value);
                      setImportSourceName("Pasted MLS CSV");
                      setImportDrafts([]);
                      setImportPreviewMeta(null);
                      setImportReviewLimit(IMPORT_REVIEW_PAGE_SIZE);
                    }}
                    placeholder="mlsId,address,unit,city,county,state,zip,apn,status,listPrice,beds,baths,sqft,yearBuilt,dom,agentName,agentEmail,agentPhone,brokerage,legalDescription,hoaName,hoaFee,hoaFrequency,remarks"
                  />
                </Label>
                <Label label="Upload MLS CSV file">
                  <input type="file" accept=".csv,text/csv" onChange={(event) => void importCsvFile(event)} />
                </Label>
                <div className="import-actions">
                  <button type="button" className="secondary" onClick={downloadPropertyCsvTemplate}>
                    <Download size={17} /> CSV template
                  </button>
                  <button className="primary" disabled={!csvText.trim()}>
                    <Search size={18} /> Preview import
                  </button>
                  <button type="button" className="og-blue" onClick={commitImportDrafts} disabled={importStats.leadReadyCount === 0}>
                    <Upload size={18} /> Import lead rows
                  </button>
                  <button type="button" className="secondary" onClick={undoLastImport} disabled={!lastImportUndo}>
                    <ArrowRight size={17} /> Undo last import
                  </button>
                </div>
                {lastImportUndo && (
                  <p className="bulk-note">
                    Rollback available for {lastImportUndo.importedRows.toLocaleString()} imported row{lastImportUndo.importedRows === 1 ? "" : "s"} from {new Date(lastImportUndo.at).toLocaleString()} until the next page reload.
                  </p>
                )}
                <div className="import-stress-panel">
                  <div>
                    <strong>Importer stress test</strong>
                    <span>Runs a synthetic MLS export through the same parser/readiness checks without saving anything.</span>
                  </div>
                  <Label label="Rows">
                    <select value={importStressSize} onChange={(event) => setImportStressSize(Number(event.target.value))}>
                      <option value={1000}>1,000</option>
                      <option value={2500}>2,500</option>
                      <option value={5000}>5,000</option>
                      <option value={10000}>10,000</option>
                    </select>
                  </Label>
                  <div className="import-actions">
                    <button type="button" className="secondary" onClick={stressTestCsvImport}>
                      <CheckCircle2 size={17} /> Stress test parser
                    </button>
                    <button type="button" className="secondary" onClick={loadStressCsvIntoImporter}>
                      <Upload size={17} /> Load sample CSV
                    </button>
                  </div>
                  {importStressResult && (
                    <div className="import-stress-stats">
                      <span><b>{importStressResult.parsedRows.toLocaleString()}</b> parsed</span>
                      <span><b>{importStressResult.readyRows.toLocaleString()}</b> ready</span>
                      <span><b>{importStressResult.missingRows.toLocaleString()}</b> need fixes</span>
                      <span><b>{importStressResult.duplicateRows.toLocaleString()}</b> duplicates</span>
                      <span><b>{importStressResult.durationMs.toLocaleString()}ms</b> runtime</span>
                      <span><b>{Math.round(importStressResult.csvBytes / 1024).toLocaleString()} KB</b> CSV</span>
                    </div>
                  )}
                </div>
                {importMessage && <span className="inline-status">{importMessage}</span>}
                {importDrafts.length > 0 && (
                  <div className="import-review">
                    <div className="mini-head">
                      <ClipboardList size={16} />
                      <strong>Review before import</strong>
                      <span>
                        {importStats.leadReadyCount.toLocaleString()} lead-ready / {importStats.readyCount.toLocaleString()} send-ready / {importStats.missingCount.toLocaleString()} need send fixes / {importStats.duplicateCount.toLocaleString()} updates
                      </span>
                    </div>
                    <p className="bulk-note">
                      Showing {visibleImportDrafts.length.toLocaleString()} review row{visibleImportDrafts.length === 1 ? "" : "s"} out of {importDrafts.length.toLocaleString()}. Lead-ready rows can be imported now; rows with missing contract/send data will stay in review for enrichment.
                    </p>
                    {importPreviewMeta && (
                      <p className="bulk-note">
                        Parsed {importPreviewMeta.parsedRows.toLocaleString()} of {importPreviewMeta.totalRows.toLocaleString()} CSV rows
                        {importPreviewMeta.skippedRows ? `, skipped ${importPreviewMeta.skippedRows.toLocaleString()} blank/unusable row${importPreviewMeta.skippedRows === 1 ? "" : "s"}` : ""}.
                        Recognized {importPreviewMeta.recognizedColumns.length.toLocaleString()} column{importPreviewMeta.recognizedColumns.length === 1 ? "" : "s"}
                        {importPreviewMeta.unrecognizedColumns.length ? `; ${importPreviewMeta.unrecognizedColumns.length.toLocaleString()} extra column${importPreviewMeta.unrecognizedColumns.length === 1 ? "" : "s"} stayed unmapped` : ""}.
                      </p>
                    )}
                    {visibleImportDrafts.map((draft) => (
                      <article className={`import-row ${draft.issues.length ? "needs-fix" : "ready"}`} key={draft.id}>
                        <div className="import-row-head">
                          <strong>Row {draft.rowNumber}: {draft.property.address || draft.property.mlsId || "Untitled listing"}</strong>
                          <span>{draft.duplicateReason === "same-file" ? "Merges same-file duplicate" : draft.duplicate ? "Updates existing" : "New listing"}</span>
                        </div>
                        {draft.leadIssues.length > 0 ? (
                          <small className="inline-error">Cannot import yet: {draft.leadIssues.join(", ")}</small>
                        ) : draft.issues.length > 0 ? (
                          <small className="inline-error">Needs send fix: {draft.issues.join(", ")}</small>
                        ) : (
                          <small className="inline-status">Ready for contracts</small>
                        )}
                        <div className="import-edit-grid">
                          <Label label="Address"><input value={draft.property.address} onChange={(event) => updateImportDraft(draft.id, { address: event.target.value })} /></Label>
                          <Label label="City"><input value={draft.property.city} onChange={(event) => updateImportDraft(draft.id, { city: event.target.value })} /></Label>
                          <Label label="County"><input value={draft.property.county} onChange={(event) => updateImportDraft(draft.id, { county: event.target.value })} /></Label>
                          <Label label="APN / Folio"><input value={draft.property.apn ?? ""} onChange={(event) => updateImportDraft(draft.id, { apn: event.target.value })} /></Label>
                          <Label label="List price"><input type="number" value={draft.property.listPrice || ""} onChange={(event) => updateImportDraft(draft.id, { listPrice: Number(event.target.value) })} /></Label>
                          <Label label="MLS ID"><input value={draft.property.mlsId} onChange={(event) => updateImportDraft(draft.id, { mlsId: event.target.value })} /></Label>
                          <Label label="Agent name"><input value={draft.property.agentName} onChange={(event) => updateImportDraft(draft.id, { agentName: event.target.value })} /></Label>
                          <Label label="Agent email"><input value={draft.property.agentEmail} onChange={(event) => updateImportDraft(draft.id, { agentEmail: event.target.value })} /></Label>
                          <Label label="Agent phone"><input value={draft.property.agentPhone} onChange={(event) => updateImportDraft(draft.id, { agentPhone: event.target.value })} /></Label>
                          <Label label="Brokerage"><input value={draft.property.brokerage ?? ""} onChange={(event) => updateImportDraft(draft.id, { brokerage: event.target.value })} /></Label>
                          <Label label="Legal description"><textarea value={draft.property.legalDescription ?? ""} onChange={(event) => updateImportDraft(draft.id, { legalDescription: event.target.value })} /></Label>
                          <Label label="HOA"><input value={draft.property.hoaName ?? ""} onChange={(event) => updateImportDraft(draft.id, { hoaName: event.target.value })} placeholder="Blank, None, or association" /></Label>
                          <Label label="HOA fee"><input type="number" value={draft.property.hoaFee || ""} onChange={(event) => updateImportDraft(draft.id, { hoaFee: Number(event.target.value) || undefined })} /></Label>
                        </div>
                      </article>
                    ))}
                    {visibleImportDrafts.length < importDrafts.length && (
                      <button type="button" className="secondary wide" onClick={() => setImportReviewLimit((limit) => limit + IMPORT_REVIEW_PAGE_SIZE)}>
                        Show next {Math.min(IMPORT_REVIEW_PAGE_SIZE, importDrafts.length - visibleImportDrafts.length).toLocaleString()} review rows
                      </button>
                    )}
                  </div>
                )}
              </form>
              <aside className="panel">
                <div className="panel-head">
                  <div>
                    <p>Import history</p>
                    <h2>MLS batches</h2>
                  </div>
                  <span className="pill">{importBatches.length} saved</span>
                </div>
                <div className="panel-actions">
                  <button type="button" className="secondary" onClick={exportImportHistoryCsv} disabled={importBatches.length === 0}>
                    <Download size={17} /> Export history
                  </button>
                </div>
                <div className="activity-mini-list">
                  {importBatches.length === 0 ? (
                    <span>No committed CSV imports yet.</span>
                  ) : (
                    importBatches.slice(0, 6).map((batch) => (
                      <span key={batch.id}>
                        {batch.sourceName}
                        <small>
                          {new Date(batch.importedAt).toLocaleString()} / {batch.newListings.toLocaleString()} new / {batch.mergedListings.toLocaleString()} merged / {batch.blockedRows.toLocaleString()} left for fixes
                        </small>
                      </span>
                    ))
                  )}
                </div>
              </aside>
              <SystemPanel settings={settings} />
            </div>
          </section>
        )}

        {view === "buyers" && (
          <section className="workspace">
            <form className="panel" onSubmit={addBuyer}>
              <div className="panel-head">
                <div>
                  <p>Buyer library</p>
                  <h2>Entity and adopted signature</h2>
                </div>
              </div>
              <Label label="Buyer type">
                <select name="buyerType" defaultValue="Individual">
                  <option value="Individual">Individual</option>
                  <option value="Company">Company</option>
                </select>
              </Label>
              <Label label="Buyer name"><input name="entityName" defaultValue="Sample Buyer" required /></Label>
              <Label label="Signer"><input name="signer" required /></Label>
              <Label label="Email"><input name="email" type="email" required /></Label>
              <div className="form-grid compact">
                <Label label="Default EMD"><input name="defaultEmd" type="number" defaultValue={1000} required /></Label>
                <Label label="Closing days"><input name="closingDays" type="number" value={CONTRACT_CLOSING_DAYS} readOnly required /></Label>
              </div>
              <Label label="Adopted signature">
                <input name="signature" value={newBuyerSignature} onChange={(event) => setNewBuyerSignature(event.target.value)} placeholder="Sample Buyer" />
              </Label>
              <Label label="Signature style">
                <select name="signatureStyle" value={newBuyerSignatureStyle} onChange={(event) => setNewBuyerSignatureStyle(event.target.value as Buyer["signatureStyle"])}>
                  <option value="script">Script</option>
                  <option value="formal">Formal</option>
                  <option value="compact">Compact</option>
                </select>
              </Label>
              <div className={`signature-preview ${newBuyerSignatureStyle ?? "script"}`}>{newBuyerSignature || "Sample Buyer"}</div>
              <button className="primary"><Plus size={18} /> Add buyer</button>
            </form>
            <div className="panel large">
              <div className="panel-head">
                <div>
                  <p>Saved buyers</p>
                  <h2>Ready-to-sign entities</h2>
                </div>
              </div>
              <div className="buyer-list">
                {buyers.map((buyer) => (
                  <article key={buyer.id} className="buyer-card">
                    <UserRound size={22} />
                    <div>
                      <strong>{buyer.entityName}</strong>
                      <span>{buyer.buyerType ?? "Individual"} • {buyer.signer} • {currency.format(buyer.defaultEmd)} EMD • {buyer.closingDays} day close</span>
                      <small>{signatureStyleLabel(buyer.signatureStyle)} signature adopted in app</small>
                      <div className={`signature-preview ${buyer.signatureStyle ?? "script"}`}>{buyer.signature || buyer.signer}</div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}

        {view === "templates" && selectedTemplate && (
          <section className="workspace template-workspace">
            <div className="panel large">
              <div className="panel-head">
                <div>
                  <p>Contract mapper</p>
                  <h2>Map PDF fields to offer data</h2>
                </div>
                <div className="panel-actions">
                  <select value={selectedTemplateId} onChange={(event) => {
                    const nextTemplate = templates.find((template) => template.id === event.target.value);
                    setSelectedTemplateId(event.target.value);
                    if (nextTemplate?.fields[0]) {
                      setSelectedFieldId(nextTemplate.fields[0].id);
                      setSelectedTemplatePage(nextTemplate.fields[0].page);
                    }
                  }}>
                    {templates.map((template) => (
                      <option key={template.id} value={template.id}>
                        {template.name}
                      </option>
                    ))}
                  </select>
                  <button className="secondary" onClick={exportTemplateJson}>
                    <Download size={17} /> Export map
                  </button>
                </div>
              </div>

              <div className="template-meta">
                <Label label="Template name">
                  <input value={selectedTemplate.name} onChange={(event) => updateTemplate({ name: event.target.value })} />
                </Label>
                <Label label="PDF filename">
                  <input value={selectedTemplate.pdfFileName} onChange={(event) => updateTemplate({ pdfFileName: event.target.value })} />
                </Label>
                <Label label="PDF URL">
                  <input value={selectedTemplate.pdfUrl ?? ""} onChange={(event) => updateTemplate({ pdfUrl: event.target.value })} />
                </Label>
                <Label label="Version">
                  <input value={selectedTemplate.version} onChange={(event) => updateTemplate({ version: event.target.value })} />
                </Label>
                <Label label="Form type">
                  <select value={selectedTemplate.formType ?? "Purchase Contract"} onChange={(event) => updateTemplate({ formType: event.target.value })}>
                    <option>Purchase Contract</option>
                    <option>Addendum</option>
                    <option>Buyer Agent Agreement</option>
                  </select>
                </Label>
              </div>

              <details className="advanced-panel" open>
                <summary>Template settings and offer math</summary>
                <div className="form-grid">
                  <Label label="Earnest Money Deposit">
                    <input type="number" value={selectedTemplate.earnestMoneyDeposit ?? 1000} onChange={(event) => updateTemplate({ earnestMoneyDeposit: Number(event.target.value) })} />
                  </Label>
                  <Label label="EMD type">
                    <select value={selectedTemplate.emdType ?? "Exact Amount"} onChange={(event) => updateTemplate({ emdType: event.target.value })}>
                      <option>Exact Amount</option>
                      <option>Percent of Purchase Price</option>
                    </select>
                  </Label>
                  <Label label="Additional deposit">
                    <input type="number" value={selectedTemplate.additionalDeposit ?? 0} onChange={(event) => updateTemplate({ additionalDeposit: Number(event.target.value) })} />
                  </Label>
                  <Label label="Additional deposit type">
                    <select value={selectedTemplate.additionalDepositType ?? "Exact Amount"} onChange={(event) => updateTemplate({ additionalDepositType: event.target.value })}>
                      <option>Exact Amount</option>
                      <option>Percent of Purchase Price</option>
                    </select>
                  </Label>
                  <Label label="Loan amount">
                    <input type="number" value={selectedTemplate.loanAmount ?? 0} onChange={(event) => updateTemplate({ loanAmount: Number(event.target.value) })} />
                  </Label>
                  <Label label="Loan amount type">
                    <select value={selectedTemplate.loanAmountType ?? "Cash / Not Applicable"} onChange={(event) => updateTemplate({ loanAmountType: event.target.value })}>
                      <option>Cash / Not Applicable</option>
                      <option>Exact Amount</option>
                      <option>Percent of Purchase Price</option>
                    </select>
                  </Label>
                  <Label label="Down payment">
                    <input type="number" value={selectedTemplate.downPaymentAmount ?? 0} onChange={(event) => updateTemplate({ downPaymentAmount: Number(event.target.value) })} />
                  </Label>
                  <Label label="Down payment type">
                    <select value={selectedTemplate.downPaymentType ?? "Remainder of Purchase Price"} onChange={(event) => updateTemplate({ downPaymentType: event.target.value })}>
                      <option>Remainder of Purchase Price</option>
                      <option>Exact Amount</option>
                      <option>Percent of Purchase Price</option>
                    </select>
                  </Label>
                  <Label label="Buyer agent commission">
                    <input type="number" value={selectedTemplate.buyerAgentCommission ?? 0} onChange={(event) => updateTemplate({ buyerAgentCommission: Number(event.target.value) })} />
                  </Label>
                  <Label label="Commission type">
                    <select value={selectedTemplate.buyerAgentCommissionType ?? "Percent"} onChange={(event) => updateTemplate({ buyerAgentCommissionType: event.target.value })}>
                      <option>Percent</option>
                      <option>Exact Amount</option>
                    </select>
                  </Label>
                  <Label label="Template attachments">
                    <textarea value={selectedTemplate.attachments ?? ""} onChange={(event) => updateTemplate({ attachments: event.target.value })} placeholder="Buyer-agent-exclusion.pdf, addendum notes, extra attachment notes" />
                  </Label>
                </div>
              </details>

              <div className="visual-mapper">
                <div className="mapper-toolbar">
                  <div className="mapper-page-controls">
                    <button className="icon-button" onClick={() => selectMapperPage(selectedTemplatePage - 1)} title="Previous page">
                      <ArrowRight className="flip-icon" size={17} />
                    </button>
                    <strong>Page {selectedTemplatePage} of 13</strong>
                    <button className="icon-button" onClick={() => selectMapperPage(selectedTemplatePage + 1)} title="Next page">
                      <ArrowRight size={17} />
                    </button>
                    <span className={`map-approval-pill ${pdfVisualReviewCurrent ? "approved" : "pending"}`}>
                      {pdfVisualReviewCurrent ? `Approved ${new Date(pdfVisualReview?.reviewedAt ?? "").toLocaleDateString()}` : "Map approval pending"}
                    </span>
                  </div>
                  <div className="panel-actions">
                    <select value={mapperNewSource} onChange={(event) => setMapperNewSource(event.target.value)}>
                      {fieldSourceOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <select
                      value={selectedField?.id ?? ""}
                      onChange={(event) => {
                        const nextField = selectedTemplate.fields.find((field) => field.id === event.target.value);
                        setSelectedFieldId(event.target.value);
                        if (nextField) setSelectedTemplatePage(nextField.page);
                      }}
                    >
                      {selectedTemplate.fields.map((field) => (
                        <option key={field.id} value={field.id}>
                          {field.label} / p{field.page}
                        </option>
                      ))}
                    </select>
                    <button className="secondary" onClick={() => addTemplateField()}>
                      <Plus size={17} /> Add box
                    </button>
                    <button className="secondary" onClick={() => approveCurrentTemplateMap()} disabled={pdfVisualReviewCurrent}>
                      <CheckCircle2 size={17} /> {pdfVisualReviewCurrent ? "Map approved" : "Approve current map"}
                    </button>
                    {pdfVisualReviewCurrent && (
                      <button className="secondary danger" onClick={clearCurrentTemplateMapApproval}>
                        Clear approval
                      </button>
                    )}
                    <button
                      className="secondary"
                      onClick={restoreStarterFields}
                      disabled={pdfVisualReviewCurrent}
                      title={pdfVisualReviewCurrent ? "Approved map is locked. Clear approval before overwriting all boxes." : "Import the full starter FAR/BAR map"}
                    >
                      <Upload size={17} /> {pdfVisualReviewCurrent ? "Approved map locked" : "Import full FAR/BAR map"}
                    </button>
                    <button className="secondary" onClick={clearTemplatePage} disabled={pageFields.length === 0}>
                      Clear page
                    </button>
                  </div>
                </div>
                {pdfVisualReviewCurrent && pdfVisualReview && (
                  <span className="inline-status template-approval-note">
                    Approved template map is locked against bulk overwrite. Manual field edits still work, but any edit changes the fingerprint and will require a fresh approval.
                  </span>
                )}

                <div className="mapper-layout">
                  <div className="mapper-scroll">
                    <div
                      className="pdf-page-stage"
                      ref={templatePageRef}
                      onPointerMove={moveMapperField}
                      onPointerUp={stopMapperDrag}
                      onPointerLeave={stopMapperDrag}
                    >
                      <PdfPagePreview pdfUrl={selectedTemplate.pdfUrl} pageNumber={selectedTemplatePage} templateName={selectedTemplate.name} />
                      {pageFields.map((field) => {
                        const height = templateFieldHeight(field);
                        return (
                          <div
                            className={`mapper-box ${selectedFieldId === field.id ? "selected" : ""} ${field.source === "buyer.signature" ? "signature-box" : ""} ${field.source === "buyer.initials" ? "initials-box" : ""}`}
                            key={field.id}
                            onPointerDown={(event) => startMapperDrag(event, field, "move")}
                            onPointerMove={moveMapperField}
                            onPointerUp={stopMapperDrag}
                            onPointerLeave={stopMapperDrag}
                            role="button"
                            tabIndex={0}
                            style={{
                              left: field.x,
                              top: field.y,
                              width: field.width,
                              height,
                            }}
                          >
                            <span>{mapperBoxText(field)}</span>
                            <small>{fieldSourceOptions.find((option) => option.value === field.source)?.label ?? field.source}</small>
                            <button
                              className="resize-handle"
                              onPointerDown={(event) => startMapperDrag(event, field, "resize")}
                              title="Resize field width"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <aside className="mapper-inspector">
                    <div className="mini-head">
                      <MapIcon size={16} />
                      <strong>Selected box</strong>
                    </div>
                    {selectedField ? (
                      <>
                        <Label label="Label">
                          <input value={selectedField.label} onChange={(event) => updateTemplateField(selectedField.id, { label: event.target.value })} />
                        </Label>
                        <Label label="Data source">
                          <select value={selectedField.source} onChange={(event) => updateTemplateField(selectedField.id, { source: event.target.value })}>
                            {fieldSourceOptions.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </Label>
                        <div className="form-grid compact">
                          <Label label="Page">
                            <input
                              type="number"
                              min="1"
                              max="13"
                              value={selectedField.page}
                              onChange={(event) => {
                                const page = Number(event.target.value);
                                updateTemplateField(selectedField.id, { page });
                                setSelectedTemplatePage(page);
                              }}
                            />
                          </Label>
                          <Label label="Width">
                            <input type="number" step="0.25" value={selectedField.width} onChange={(event) => updateTemplateField(selectedField.id, { width: Number(event.target.value) })} />
                          </Label>
                          <Label label="Height">
                            <input type="number" step="0.25" value={templateFieldHeight(selectedField)} onChange={(event) => updateTemplateField(selectedField.id, { height: Number(event.target.value) })} />
                          </Label>
                          <Label label="X">
                            <input type="number" step="0.25" value={selectedField.x} onChange={(event) => updateTemplateField(selectedField.id, { x: Number(event.target.value) })} />
                          </Label>
                          <Label label="Y">
                            <input type="number" step="0.25" value={selectedField.y} onChange={(event) => updateTemplateField(selectedField.id, { y: Number(event.target.value) })} />
                          </Label>
                        </div>
                        <div className="precision-mapper">
                          <div className="mini-head">
                            <Move size={15} />
                            <strong>Precision placement</strong>
                          </div>
                          <div className="precision-grid">
                            <button type="button" className="secondary" onClick={() => moveTemplateFieldBy(selectedField.id, 0, -0.5)}>Up 0.5</button>
                            <button type="button" className="secondary" onClick={() => moveTemplateFieldBy(selectedField.id, -0.5, 0)}>Left 0.5</button>
                            <button type="button" className="secondary" onClick={() => moveTemplateFieldBy(selectedField.id, 0.5, 0)}>Right 0.5</button>
                            <button type="button" className="secondary" onClick={() => moveTemplateFieldBy(selectedField.id, 0, 0.5)}>Down 0.5</button>
                            <button type="button" className="secondary" onClick={() => moveTemplateFieldBy(selectedField.id, 0, -2)}>Up 2</button>
                            <button type="button" className="secondary" onClick={() => moveTemplateFieldBy(selectedField.id, -2, 0)}>Left 2</button>
                            <button type="button" className="secondary" onClick={() => moveTemplateFieldBy(selectedField.id, 2, 0)}>Right 2</button>
                            <button type="button" className="secondary" onClick={() => moveTemplateFieldBy(selectedField.id, 0, 2)}>Down 2</button>
                          </div>
                          <div className="precision-grid size-grid">
                            <button type="button" className="secondary" onClick={() => resizeTemplateFieldBy(selectedField.id, -0.5, 0)}>Narrow</button>
                            <button type="button" className="secondary" onClick={() => resizeTemplateFieldBy(selectedField.id, 0.5, 0)}>Wider</button>
                            <button type="button" className="secondary" onClick={() => resizeTemplateFieldBy(selectedField.id, 0, -0.5)}>Shorter</button>
                            <button type="button" className="secondary" onClick={() => resizeTemplateFieldBy(selectedField.id, 0, 0.5)}>Taller</button>
                          </div>
                          {selectedField.source.startsWith("checkbox.") && (
                            <div className="checkbox-presets">
                              <span>Checkbox size</span>
                              <button type="button" className="secondary" onClick={() => applyCheckboxPreset(5.5)}>Tiny</button>
                              <button type="button" className="secondary" onClick={() => applyCheckboxPreset(6.5)}>FAR/BAR</button>
                              <button type="button" className="secondary" onClick={() => applyCheckboxPreset(8)}>Large</button>
                            </div>
                          )}
                        </div>
                        <div className="mapper-inspector-actions">
                          <button className="secondary" onClick={duplicateTemplateField}>
                            <Copy size={17} /> Duplicate
                          </button>
                          <button className="secondary danger" onClick={() => deleteTemplateField()}>
                            Delete
                          </button>
                        </div>
                      </>
                    ) : (
                      <EmptyState title="No box selected" detail="Add or select a field box to edit its mapping." />
                    )}
                    <div className="mapper-inspector-actions">
                      <button className="secondary danger" onClick={clearTemplateFields} disabled={selectedTemplate.fields.length === 0}>
                        Clear template
                      </button>
                    </div>
                  </aside>
                </div>
              </div>

              <div className="field-map">
                <div className="field-map-head">
                  <span>Field</span>
                  <span>Data source</span>
                  <span>Page</span>
                  <span>X</span>
                  <span>Y</span>
                  <span>Width</span>
                  <span>Height</span>
                </div>
                {selectedTemplate.fields.map((field) => (
                  <div className="field-map-row" key={field.id}>
                    <input value={field.label} onChange={(event) => updateTemplateField(field.id, { label: event.target.value })} />
                    <select value={field.source} onChange={(event) => updateTemplateField(field.id, { source: event.target.value })}>
                      {fieldSourceOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <input type="number" value={field.page} onChange={(event) => updateTemplateField(field.id, { page: Number(event.target.value) })} />
                    <input type="number" step="0.25" value={field.x} onChange={(event) => updateTemplateField(field.id, { x: Number(event.target.value) })} />
                    <input type="number" step="0.25" value={field.y} onChange={(event) => updateTemplateField(field.id, { y: Number(event.target.value) })} />
                    <input type="number" step="0.25" value={field.width} onChange={(event) => updateTemplateField(field.id, { width: Number(event.target.value) })} />
                    <input type="number" step="0.25" value={templateFieldHeight(field)} onChange={(event) => updateTemplateField(field.id, { height: Number(event.target.value) })} />
                  </div>
                ))}
              </div>

              <div className="panel-actions template-actions">
                <button className="secondary" onClick={() => addTemplateField()}>
                  <Plus size={17} /> Add field
                </button>
                <button className="primary" onClick={exportTemplateJson}>
                  <Save size={17} /> Save map export
                </button>
              </div>
            </div>

            <div className="side-stack">
              <form className="panel" onSubmit={addTemplate}>
                <div className="panel-head">
                  <div>
                    <p>New template</p>
                    <h2>Add another contract</h2>
                  </div>
                  <MapIcon size={20} />
                </div>
                <Label label="Template name">
                  <input name="name" placeholder="FAR/BAR 9" required />
                </Label>
                <Label label="PDF filename">
                  <input name="pdfFileName" placeholder="FAR-BAR-9.pdf" required />
                </Label>
                <Label label="PDF URL">
                  <input name="pdfUrl" placeholder="/templates/far-bar-as-is-7.pdf" />
                </Label>
                <Label label="Version">
                  <input name="version" placeholder="starter-map" />
                </Label>
                <button className="primary">
                  <Plus size={18} /> Add template
                </button>
              </form>

              <aside className="panel contract-qa-panel">
                <div className="panel-head">
                  <div>
                    <p>PDF QA</p>
                    <h2>Test contract output</h2>
                  </div>
                  <ClipboardList size={20} />
                </div>
                <Label label="Scenario">
                  <select value={selectedQaScenarioId} onChange={(event) => setSelectedQaScenarioId(event.target.value)}>
                    {contractQaScenarios.map((scenario) => (
                      <option key={scenario.id} value={scenario.id}>
                        {scenario.name}
                      </option>
                    ))}
                  </select>
                </Label>
                <button className="primary" onClick={() => void runContractQa()} disabled={contractQaStatus === "building"}>
                  <FileSignature size={18} /> {contractQaStatus === "building" ? "Generating QA..." : "Run PDF QA"}
                </button>
                <button className="secondary" onClick={() => void runAllContractQa()} disabled={contractQaStatus === "building"}>
                  <ClipboardList size={18} /> Run all scenarios
                </button>
                {contractQaMessage && <span className={contractQaStatus === "error" ? "inline-error" : "inline-status"}>{contractQaMessage}</span>}
                {contractQaSummary && (
                  <span className={contractQaSummary.warningCount ? "inline-error" : "inline-status"}>
                    PDF QA summary: {contractQaSummary.passedCount}/{contractQaSummary.scenarioCount} passed, {contractQaSummary.warningCount} warning{contractQaSummary.warningCount === 1 ? "" : "s"}.
                  </span>
                )}
                <span className={pdfVisualReviewCurrent ? "inline-status" : "inline-warning"}>
                  Visual review: {pdfVisualReviewCurrent && pdfVisualReview
                    ? `current map reviewed ${new Date(pdfVisualReview.reviewedAt).toLocaleString()}`
                    : "pending for current template map"}
                </span>
                {contractQaResult && (
                  <div className="contract-qa-result">
                    <div className="qa-result-head">
                      <strong>{contractQaResult.scenarioName}</strong>
                      <span>{new Date(contractQaResult.generatedAt).toLocaleTimeString()}</span>
                    </div>
                    <div className="qa-checks">
                      {contractQaResult.checks.map((check) => (
                        <div className={`qa-check ${check.status}`} key={check.label}>
                          {check.status === "ok" ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
                          <span>
                            <strong>{check.label}</strong>
                            <small>{check.detail}</small>
                          </span>
                        </div>
                      ))}
                    </div>
                    {contractQaResult.templateWarnings.length > 0 && (
                      <details className="qa-warnings">
                        <summary>{contractQaResult.templateWarnings.length} map warning{contractQaResult.templateWarnings.length === 1 ? "" : "s"}</summary>
                        <ul>
                          {contractQaResult.templateWarnings.slice(0, 8).map((warning) => (
                            <li key={warning}>{warning}</li>
                          ))}
                        </ul>
                      </details>
                    )}
                    <iframe src={`data:application/pdf;base64,${contractQaResult.pdfBase64}`} title="QA contract preview" />
                    <div className="panel-actions">
                      <button className="secondary" onClick={openContractQaPdf}>
                        <Eye size={16} /> Open
                      </button>
                      <button className="secondary" onClick={downloadContractQaPdf}>
                        <Download size={16} /> Download
                      </button>
                      <button className="secondary" onClick={exportPdfVisualReviewChecklist}>
                        <Download size={16} /> Review checklist
                      </button>
                      <button className="og-blue" onClick={markContractQaVisuallyReviewed} disabled={contractQaResult.checks.some((check) => check.status === "warn") || contractQaResult.templateWarnings.length > 0 || (contractQaSummary?.warningCount ?? 0) > 0}>
                        <CheckCircle2 size={16} /> Mark visually reviewed
                      </button>
                    </div>
                  </div>
                )}
              </aside>

              <aside className="panel">
                <div className="panel-head">
                  <div>
                    <p>Mapper status</p>
                    <h2>Ready for PDF.co</h2>
                  </div>
                </div>
                <div className="stack-list">
                  <span>{selectedTemplate.fields.length} mapped fields</span>
                  <span>{selectedTemplate.pdfFileName}</span>
                  <span>{selectedTemplate.pdfUrl ? `Browser PDF: ${selectedTemplate.pdfUrl}` : "No browser PDF URL yet"}</span>
                  <span>{selectedTemplate.formType ?? "Purchase Contract"} / max 15 MB PDF</span>
                  <span>{pdfVisualReviewCurrent ? `Visual review current: ${new Date(pdfVisualReview?.reviewedAt ?? "").toLocaleString()}` : "Visual review pending for current map"}</span>
                  <span>Attachment slots mirror offer pipeline: PDF append, image/email attachment</span>
                  <span>Next upgrade is a page-by-page visual overlay mapper</span>
                  <span>Coordinates can be adjusted after first real PDF test</span>
                  <span>Exported JSON becomes the backend fill recipe</span>
                </div>
              </aside>
            </div>
          </section>
        )}

        {view === "emails" && selectedEmailTemplate && (
          <section className="workspace">
            <div className="panel large">
              <div className="panel-head">
                <div>
                  <p>Email templates</p>
                  <h2>Agent outreach copy</h2>
                </div>
                <select value={selectedEmailTemplateId} onChange={(event) => setSelectedEmailTemplateId(event.target.value)}>
                  {emailTemplates.map((template) => (
                    <option key={template.id} value={template.id}>{template.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-grid">
                <Label label="Template name">
                  <input value={selectedEmailTemplate.name} onChange={(event) => updateEmailTemplate({ name: event.target.value })} />
                </Label>
                <Label label="Subject">
                  <input value={selectedEmailTemplate.subject} onChange={(event) => updateEmailTemplate({ subject: event.target.value })} />
                </Label>
              </div>
              <Label label="Body">
                <textarea
                  className="template-body"
                  value={selectedEmailTemplate.body}
                  onChange={(event) => updateEmailTemplate({ body: event.target.value })}
                />
              </Label>
              <div className="email-preview">
                <div className="mini-head">
                  <Mail size={16} />
                  <strong>Live preview with selected offer data</strong>
                </div>
                <pre>
                  {selectedProperty && primaryBuyer
                    ? selectedEmailTemplate.id === "email-clean-cash"
                      ? offergunPrimaryBody(selectedProperty, settings)
                      : renderEmailTemplate(
                          selectedEmailTemplate,
                          selectedProperty,
                          primaryBuyer,
                          {
                            price: Number(offerDraft.price),
                            emd: Number(offerDraft.emd),
                            closingDays: Number(offerDraft.closingDays),
                            inspectionDays: Number(offerDraft.inspectionDays),
                          },
                          settings,
                        ).body
                    : selectedEmailTemplate.body}
                </pre>
              </div>
            </div>

            <div className="side-stack">
              <form className="panel" onSubmit={addEmailTemplate}>
                <div className="panel-head">
                  <div>
                    <p>New email template</p>
                    <h2>Add a send script</h2>
                  </div>
                  <Mail size={20} />
                </div>
                <Label label="Template name"><input name="name" placeholder="Low cash offer" required /></Label>
                <Label label="Subject"><input name="subject" defaultValue="Offer for {{property.address}}" required /></Label>
                <Label label="Body">
                  <textarea name="body" defaultValue={seededEmailTemplates[0].body} required />
                </Label>
                <button className="primary"><Plus size={18} /> Add email template</button>
              </form>

              <aside className="panel email-qa-panel">
                <div className="panel-head">
                  <div>
                    <p>Deliverability QA</p>
                    <h2>Spam-risk checks</h2>
                  </div>
                  <Mail size={20} />
                </div>
                <div className="safe-check-list">
                  {emailDeliverabilityRows(selectedEmailTemplate).map((check) => (
                    <div className={`safe-check-row ${check.ok ? "pass" : "warn"}`} key={check.label}>
                      {check.ok ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
                      <span>
                        <strong>{check.label}</strong>
                        <small>{check.detail}</small>
                      </span>
                    </div>
                  ))}
                </div>
              </aside>

              <aside className="panel">
                <div className="panel-head">
                  <div>
                    <p>Supported tokens</p>
                    <h2>Merge fields</h2>
                  </div>
                </div>
                <div className="stack-list token-list">
                  <span>{"{{property.address}}"}</span>
                  <span>{"{{property.mlsId}}"}</span>
                  <span>{"{{agent.name}}"}</span>
                  <span>{"{{offer.price}}"}</span>
                  <span>{"{{offer.emd}}"}</span>
                  <span>{"{{buyer.entityName}}"}</span>
                  <span>{"{{buyer.signature}}"}</span>
                  <span>{"{{sender.name}}"}</span>
                </div>
              </aside>
            </div>
          </section>
        )}

        {view === "automation" && (
          <section className="workspace">
            <div className="side-stack">
              <form className="panel large" onSubmit={saveBuyBox}>
                <div className="panel-head">
                  <div>
                    <p>Rule engine</p>
                    <h2>Score listings before firing</h2>
                  </div>
                  <Filter size={20} />
                </div>
                <div className="form-grid">
                  <Label label="Target counties">
                    <input name="counties" defaultValue={buyBox.counties} required />
                  </Label>
                  <Label label="Investor keywords">
                    <input name="keywords" defaultValue={buyBox.keywords} required />
                  </Label>
                  <Label label="Max list price">
                    <input name="maxListPrice" type="number" defaultValue={buyBox.maxListPrice} required />
                  </Label>
                  <Label label="Minimum DOM">
                    <input name="minDom" type="number" defaultValue={buyBox.minDom} required />
                  </Label>
                  <Label label="Offer % of list">
                    <input name="offerPercent" type="number" min="1" max="100" defaultValue={buyBox.offerPercent} required />
                  </Label>
                  <Label label="Queue review-later days">
                    <input name="followUpDays" type="number" min="1" defaultValue={buyBox.followUpDays} required />
                  </Label>
                  <Label label="Daily send limit">
                    <input name="dailySendLimit" type="number" min="1" defaultValue={dailySendLimit} required />
                  </Label>
                  <Label label="7-day send limit">
                    <input name="weeklySendLimit" type="number" min="1" defaultValue={weeklySendLimit} required />
                  </Label>
                </div>
                <button className="primary">
                  <Save size={18} /> Save buy box
                </button>
              </form>
              <form className="panel agent-suppression-panel" onSubmit={addAgentSuppression}>
                <div className="panel-head">
                  <div>
                    <p>Suppression</p>
                    <h2>Do-not-contact agents</h2>
                  </div>
                  <ShieldAlert size={20} />
                </div>
                <div className="form-grid">
                  <Label label="Agent email"><input name="email" type="email" placeholder="agent@brokerage.com" required /></Label>
                  <Label label="Agent name"><input name="name" placeholder="Optional" /></Label>
                  <Label label="Brokerage"><input name="brokerage" placeholder="Optional" /></Label>
                  <Label label="Status">
                    <select name="status" defaultValue="blocked">
                      <option value="blocked">Blocked</option>
                      <option value="watch">Watch only</option>
                    </select>
                  </Label>
                  <Label label="Reason">
                    <select name="reason" defaultValue="manual">
                      <option value="do-not-contact">Do not contact</option>
                      <option value="bounce">Bounce</option>
                      <option value="complaint">Complaint</option>
                      <option value="bad-fit">Bad fit</option>
                      <option value="manual">Manual</option>
                    </select>
                  </Label>
                  <Label label="Note"><input name="note" placeholder="Why this agent is suppressed" /></Label>
                </div>
                <div className="panel-actions">
                  <button className="primary"><Plus size={18} /> Add suppression</button>
                  <button type="button" className="secondary" onClick={exportAgentSuppressionsCsv} disabled={agentSuppressions.length === 0}>
                    <Download size={17} /> Export
                  </button>
                </div>
              </form>
            </div>
            <aside className="panel">
              <div className="panel-head">
                <div>
                  <p>Ranked targets</p>
                  <h2>Current listing fit</h2>
                </div>
                <span className="pill">{blockedAgentCount} blocked</span>
              </div>
              {agentSuppressions.length > 0 && (
                <div className="suppression-list">
                  {agentSuppressions.slice(0, 5).map((suppression) => (
                    <article className={`suppression-row ${suppression.status}`} key={suppression.id}>
                      <div>
                        <strong>{suppression.name || suppression.email}</strong>
                        <span>{suppression.email} / {labelFromSlug(suppression.reason)}</span>
                        {suppression.note && <small>{suppression.note}</small>}
                      </div>
                      <button type="button" className="icon-button" onClick={() => removeAgentSuppression(suppression.email)} title="Remove suppression">
                        <Trash2 size={16} />
                      </button>
                    </article>
                  ))}
                </div>
              )}
              <div className="score-list">
                {[...properties]
                  .sort((a, b) => scoreProperty(b).score - scoreProperty(a).score)
                  .map((property) => {
                    const fit = scoreProperty(property);
                    return (
                      <button className="score-card" key={property.id} onClick={() => { selectProperty(property); switchView("fire"); }}>
                        <div>
                          <strong>{property.address}</strong>
                          <span>{fit.reasons}{suppressionForProperty(property) ? ` / ${suppressionForProperty(property)?.status} agent` : ""}</span>
                        </div>
                        <span className={fit.score >= 70 ? "score hot" : fit.score >= 45 ? "score warm" : "score cold"}>{fit.score}</span>
                      </button>
                    );
                  })}
              </div>
            </aside>
          </section>
        )}

        {view === "setup" && (
          <section className="workspace">
            <form
              className="panel large"
              key={`${settings.supabaseProjectUrl ?? ""}|${settings.supabasePublishableKey ?? ""}|${settings.supabaseSyncEmail ?? ""}|${settings.sabrinaEmail}|${settings.privateAccessMode ?? "off"}|${settings.privateAccessPinHash ? "pin" : "no-pin"}`}
              onSubmit={saveSettings}
              autoComplete="off"
            >
              <div className="panel-head">
                <div>
                  <p>Defaults</p>
                  <h2>Operation setup</h2>
                </div>
                <Settings size={20} />
              </div>
              <div className="form-grid">
                <Label label="Sender name"><input name="sabrinaName" defaultValue={settings.sabrinaName} required /></Label>
                <Label label="Sender email"><input name="sabrinaEmail" type="email" defaultValue={settings.sabrinaEmail} required /></Label>
                <Label label="Sender phone"><input name="sabrinaPhone" defaultValue={settings.sabrinaPhone ?? "(555) 010-0000"} /></Label>
                <Label label="Sender title"><input name="sabrinaTitle" defaultValue={settings.sabrinaTitle ?? "LICENSED REAL ESTATE AGENT"} /></Label>
                <Label label="Brokerage"><input name="sabrinaBrokerage" defaultValue={settings.sabrinaBrokerage ?? "PRESTIGE GLOBAL REALTY"} /></Label>
                <Label label="Signature tagline"><input name="sabrinaTagline" defaultValue={settings.sabrinaTagline ?? "\"Your trusted partner in South Florida real estate.\""} /></Label>
                <Label label="Buyer entity"><input name="buyerEntity" defaultValue={settings.buyerEntity} required /></Label>
                <Label label="Buyer signer"><input name="buyerSigner" defaultValue={settings.buyerSigner} required /></Label>
                <Label label="Contract template"><input name="defaultTemplate" defaultValue={settings.defaultTemplate} required /></Label>
                <Label label="Default offer % of list"><input name="defaultOfferPercent" type="number" min="1" max="100" defaultValue={settings.defaultOfferPercent} required /></Label>
                <Label label="Inspection days"><input name="defaultInspectionDays" type="number" min="0" defaultValue={settings.defaultInspectionDays} required /></Label>
                <Label label="MLS source"><input name="mlsSource" defaultValue={settings.mlsSource} required /></Label>
                <Label label="Database mode">
                  <select name="databaseMode" defaultValue={settings.databaseMode ?? "local-vault"}>
                    <option value="local-vault">Local vault now</option>
                    <option value="supabase-ready">Supabase ready</option>
                  </select>
                </Label>
                <Label label="Supabase project URL"><input name="supabaseProjectUrl" autoComplete="off" data-lpignore="true" data-1p-ignore="true" defaultValue={settings.supabaseProjectUrl?.trim() || seededSettings.supabaseProjectUrl} placeholder="https://your-project.supabase.co" /></Label>
                <Label label="Supabase publishable key"><input name="supabasePublishableKey" type="password" autoComplete="new-password" data-lpignore="true" data-1p-ignore="true" defaultValue={settings.supabasePublishableKey?.trim() || seededSettings.supabasePublishableKey} placeholder="sb_publishable_..." /></Label>
                <Label label="Supabase login email"><input name="supabaseSyncEmail" type="email" defaultValue={settings.supabaseSyncEmail?.trim() || seededSettings.supabaseSyncEmail} placeholder="owner@example.com" /></Label>
                <Label label="Private access mode">
                  <select name="privateAccessMode" defaultValue={settings.privateAccessMode ?? "off"}>
                    <option value="off">Off while building</option>
                    <option value="pin">Require app PIN</option>
                    <option value="supabase-auth">Require Supabase login for hosted app</option>
                  </select>
                </Label>
                <Label label="Set/change app PIN">
                  <input
                    name="privateAccessPin"
                    type="password"
                    autoComplete="new-password"
                    data-lpignore="true"
                    data-1p-ignore="true"
                    placeholder={settings.privateAccessPinHash ? "Leave blank to keep current PIN" : "Create private PIN"}
                  />
                </Label>
                <Label label="PIN hint"><input name="privateAccessHint" defaultValue={settings.privateAccessHint ?? "Admin only"} /></Label>
                <Label label="Allowed private email"><input name="privateAccessRequiredEmail" type="email" defaultValue={settings.privateAccessRequiredEmail ?? settings.supabaseSyncEmail ?? seededSettings.supabaseSyncEmail} /></Label>
                <Label label="GHL send path">
                  <select name="ghlDeliveryMode" defaultValue={settings.ghlDeliveryMode ?? "opportunity"}>
                    <option value="opportunity">offer pipeline-style private integration</option>
                    <option value="webhook">Workflow webhook</option>
                  </select>
                </Label>
                <Label label="GHL private token"><input name="ghlApiToken" type="password" autoComplete="new-password" data-lpignore="true" data-1p-ignore="true" defaultValue={settings.ghlApiToken ?? ""} placeholder="Private Integration token" /></Label>
                <Label label="GHL location ID"><input name="ghlLocationId" defaultValue={settings.ghlLocationId ?? "your-ghl-location-id"} /></Label>
                <Label label="GHL pipeline"><input name="ghlPipelineName" defaultValue={settings.ghlPipelineName ?? "offer pipeline"} /></Label>
                <Label label="GHL stage"><input name="ghlStageName" defaultValue={settings.ghlStageName ?? "Offer Sent"} /></Label>
                <Label label="GHL workflow webhook"><input name="ghlWebhookUrl" defaultValue={settings.ghlWebhookUrl ?? ""} placeholder="https://services.leadconnectorhq.com/hooks/..." /></Label>
                <Label label="GHL send mode">
                  <select name="ghlWebhookMode" defaultValue={settings.ghlWebhookMode ?? "cors"}>
                    <option value="cors">JSON webhook</option>
                    <option value="no-cors">Browser-safe fallback</option>
                  </select>
                </Label>
                <Label label="Gmail compose URL"><input name="gmailComposeUrl" defaultValue={settings.gmailComposeUrl ?? "https://mail.google.com/mail/?view=cm&fs=1"} /></Label>
              </div>
              <button className="primary">
                <CheckCircle2 size={18} /> Save setup
              </button>
              <div className="setup-actions">
                <button type="button" className="secondary" onClick={() => void testGhlConnection()} disabled={ghlTestStatus === "testing"}>
                  <CheckCircle2 size={17} /> {ghlTestStatus === "testing" ? "Testing GHL..." : "Test GHL connection"}
                </button>
                <button type="button" className="secondary" onClick={() => void dryRunGhlOfferMapping()} disabled={ghlTestStatus === "testing"}>
                  <CheckCircle2 size={17} /> Dry-run GHL offer fields
                </button>
                <button type="button" className="secondary" onClick={copyGhlPreviewPayload}>
                  <Copy size={17} /> Copy GHL payload
                </button>
                <button type="button" className="secondary" onClick={copyGhlOpportunityFieldMap}>
                  <Copy size={17} /> Copy field map
                </button>
                <button type="button" className="secondary" onClick={exportGhlOpportunityFieldMap}>
                  <Download size={17} /> Export field map
                </button>
                <button type="button" className="secondary" onClick={exportLocalDryRunPackage}>
                  <Download size={17} /> Export local dry run
                </button>
                {ghlTestMessage && <span className={ghlTestStatus === "error" ? "inline-error" : "inline-status"}>{ghlTestMessage}</span>}
              </div>
              {ghlDryRunResult && (
                <div className="ghl-dry-run-card">
                  <div>
                    <span>Opportunity</span>
                    <strong>{ghlDryRunResult.opportunityName || "Not returned"}</strong>
                  </div>
                  <div>
                    <span>Pipeline / stage</span>
                    <strong>{ghlDryRunResult.pipeline?.name || settings.ghlPipelineName} / {ghlDryRunResult.stage?.name || settings.ghlStageName}</strong>
                  </div>
                  <div>
                    <span>offer pipeline fields</span>
                    <strong>{ghlDryRunResult.requiredOfferPipelineCount ?? 0} required / {ghlDryRunResult.matchedCount ?? 0} total matched</strong>
                  </div>
                  <div>
                    <span>Opportunity details</span>
                    <strong>{ghlDryRunResult.detailFieldCount ?? 0} detail fields mapped</strong>
                  </div>
                  <div>
                    <span>Opportunity value</span>
                    <strong>{currency.format(ghlDryRunResult.monetaryValue ?? 0)}</strong>
                  </div>
                  <div>
                    <span>Optional missing fields</span>
                    <strong>{ghlDryRunResult.missingDetailKeys?.length ? ghlDryRunResult.missingDetailKeys.join(", ") : "None"}</strong>
                  </div>
                </div>
              )}
              {(() => {
                const rows = ghlPreviewRowsForCurrentDraft();
                const requiredRows = rows.filter((row) => row.required);
                const missingRequired = requiredRows.filter((row) => row.status === "missing");
                const detailRows = rows.filter((row) => !row.required);
                const missingDetail = detailRows.filter((row) => row.status === "missing");
                return rows.length > 0 ? (
                  <div className="ghl-field-preview">
                    <div className="ghl-field-preview-head">
                      <div>
                        <span>GHL opportunity field map</span>
                        <strong>{requiredRows.length - missingRequired.length}/{requiredRows.length} required ready / {detailRows.length - missingDetail.length}/{detailRows.length} details ready</strong>
                      </div>
                      {missingRequired.length > 0 ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
                    </div>
                    <div className="ghl-field-preview-list">
                      {rows.map((row) => (
                        <span className={row.status === "ready" ? "ready" : "missing"} key={`${row.group}-${row.field}`}>
                          {row.status === "ready" ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
                          <b>{row.field}</b>
                          <small>{row.required ? "required" : "detail"}</small>
                          <em>{row.value || "Missing value"}</em>
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null;
              })()}
              <section className="safe-check-panel">
                <div className="panel-head">
                  <div>
                    <p>Safe pre-launch</p>
                    <h2>Run non-sending checks</h2>
                  </div>
                  <button type="button" className="primary" onClick={() => void runSafePrelaunchChecks()} disabled={safeCheckStatus === "running"}>
                    <CheckCircle2 size={18} /> {safeCheckStatus === "running" ? "Running..." : "Run safe checks"}
                  </button>
                  <button type="button" className="secondary" onClick={exportSafeCheckReport} disabled={safeCheckResults.length === 0}>
                    <Download size={17} /> Export
                  </button>
                  <button type="button" className="secondary" onClick={exportControlledTestPlan}>
                    <Download size={17} /> Test plan
                  </button>
                </div>
                <p className="bulk-note">Runs PDF QA, import stress, GHL dry-run, and Supabase schema checks. It does not create/send an offer.</p>
                {safeCheckResults.length > 0 && (() => {
                  const passes = safeCheckResults.filter((row) => row.status === "pass").length;
                  const warnings = safeCheckResults.filter((row) => row.status === "warn").length;
                  const failures = safeCheckResults.filter((row) => row.status === "fail").length;
                  return (
                    <div className="safe-check-summary">
                      <span><strong>{passes}</strong> Pass</span>
                      <span><strong>{warnings}</strong> Warn</span>
                      <span><strong>{failures}</strong> Fail</span>
                      <span><strong>No</strong> Live approval</span>
                    </div>
                  );
                })()}
                {safeCheckMessage && <span className={safeCheckStatus === "error" ? "inline-error" : "inline-status"}>{safeCheckMessage}</span>}
                {safeCheckResults.length > 0 && (
                  <div className="safe-check-list">
                    {safeCheckResults.map((result) => (
                      <div className={`safe-check-row ${result.status}`} key={result.id}>
                        {result.status === "pass" ? <CheckCircle2 size={16} /> : result.status === "warn" ? <AlertTriangle size={16} /> : <FileText size={16} />}
                        <span>
                          <strong>{result.label}</strong>
                          <small>{result.detail}</small>
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </form>
            <div className="side-stack">
              <aside className="panel launch-sequence-panel">
                <div className="panel-head">
                  <div>
                    <p>Launch sequence</p>
                    <h2>Safe first, live last</h2>
                  </div>
                </div>
                <div className="launch-sequence-list">
                  {launchSequenceRows().map((step, index) => (
                    <div className={`launch-sequence-row ${step.status}`} key={step.label}>
                      <span className="launch-step-number">{index + 1}</span>
                      <div>
                        <strong>{step.label}</strong>
                        <small>{step.detail}</small>
                      </div>
                      {index === 0 ? (
                        <button type="button" className="secondary" onClick={() => void runSafePrelaunchChecks()} disabled={safeCheckStatus === "running"}>
                          {safeCheckStatus === "running" ? "Running..." : step.action}
                        </button>
                      ) : (
                        <button type="button" className="secondary" disabled>
                          {step.action}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </aside>

              <aside className="panel">
                {(() => {
                  const blockers = preLiveBlockerRows();
                  return (
                    <>
                      <div className="panel-head">
                        <div>
                          <p>Pre-live blockers</p>
                          <h2>{blockers.length ? `${blockers.length} open` : "Clear"}</h2>
                        </div>
                        <button type="button" className="secondary" onClick={exportPreLiveBlockers} disabled={blockers.length === 0}>
                          <Download size={16} /> Export
                        </button>
                      </div>
                      <div className="need-list">
                        {blockers.length === 0 ? (
                          <span>All non-deployment gates are clear. Final go-live still requires maintainer's explicit approval.</span>
                        ) : (
                          blockers.slice(0, 6).map((row) => (
                            <span key={row.label}>
                              <strong>{row.label}</strong>: {row.detail}
                            </span>
                          ))
                        )}
                        {blockers.length > 6 && <span>{blockers.length - 6} more blocker{blockers.length - 6 === 1 ? "" : "s"} in the Launch board.</span>}
                      </div>
                    </>
                  );
                })()}
              </aside>

              <aside className="panel">
                <div className="panel-head">
                  <div>
                    <p>What I need from you</p>
                    <h2>Real send checklist</h2>
                  </div>
                </div>
                <div className="need-list">
                  <span>FAR/BAR AS IS PDF mapped by overlay coordinates</span>
                  <span>Adopted signature text for {settings.buyerSigner}</span>
                  <span>Signature placement calibrated on the contract</span>
                  <span>Approved sending email: {settings.sabrinaEmail}</span>
                  <span>
                    GHL send path:{" "}
                    {(settings.ghlDeliveryMode ?? "opportunity") === "opportunity"
                      ? `${settings.ghlPipelineName ?? "offer pipeline"} / ${settings.ghlStageName ?? "Offer Sent"} + GHL message/PDF`
                      : settings.ghlWebhookUrl
                        ? "webhook connected"
                        : "paste webhook URL above"}
                  </span>
                  <span>GHL scopes needed: contacts, opportunities, conversations, messages, custom fields</span>
                  <span>offer pipeline payload cloned: MLS, pricing, address, agent, buyer, template, timestamp</span>
                  <span>Bridge/Repliers credentials once approved</span>
                  <span>
                    {latestControlledGhlProofComplete
                      ? "Controlled end-to-end test passed: OfferFlow generated the PDF, handed it to GHL, created the opportunity/message, and verified the inbox attachment."
                      : "Deferred: full safe end-to-end test from MLS import to GHL opportunity/email. Bring this back before launch."}
                  </span>
                </div>
              </aside>

              <aside className="panel launch-readiness-panel">
                {(() => {
                  const rows = launchReadinessRows();
                  const doneCount = rows.filter((row) => row.done).length;
                  return (
                    <>
                      <div className="panel-head">
                        <div>
                          <p>Launch board</p>
                          <h2>{doneCount} of {rows.length} ready</h2>
                        </div>
                        <button className="secondary" onClick={exportLaunchChecklist}>
                          <Download size={16} /> Export
                        </button>
                        <button className="secondary" onClick={exportDeployChecklist}>
                          <Download size={16} /> Deploy checklist
                        </button>
                      </div>
                      <div className="launch-readiness-list">
                        {rows.map((row) => (
                          <div className={`launch-readiness-row ${row.done ? "done" : "pending"}`} key={row.label}>
                            {row.done ? <CheckCircle2 size={16} /> : <CalendarDays size={16} />}
                            <span>
                              <strong>{row.label}</strong>
                              <small>{row.detail}</small>
                            </span>
                          </div>
                        ))}
                      </div>
                    </>
                  );
                })()}
              </aside>

              <aside className="panel">
                <div className="panel-head">
                  <div>
                    <p>Database</p>
                    <h2>Local vault</h2>
                  </div>
                  <Database size={20} />
                </div>
                <div className="stack-list">
                  <span>{properties.length} listings</span>
                  <span>{sentOffers} sent offers / {rememberedAddressCount} remembered addresses / {rememberedParcelCount} APNs</span>
                  <span>{generatedDocuments.length} generated PDFs / {uploadedDocumentCount} uploaded</span>
                  <span>{sendEvents.length} send events logged</span>
                  <span>{cloudSyncAudits.length} cloud sync audit{cloudSyncAudits.length === 1 ? "" : "s"}</span>
                  <span>{importBatches.length} MLS import batches remembered</span>
                  <span>{templates.reduce((total, template) => total + template.fields.length, 0)} mapped contract fields</span>
                  <span>{databaseRowCount} local rows / {Math.max(1, Math.round(safeVaultBytes / 1024))} KB safe backup</span>
                  <span>{backupStatus}</span>
                  <span>{restoreCheckpointStatus}</span>
                  <span>Capacity target: {yearlyOfferTarget.toLocaleString()} offers/year, {fiveYearOfferTarget.toLocaleString()} offers/5 years</span>
                  <span>PDF storage forecast: about {estimatedFiveYearPdfGb.toFixed(1)} GB over 5 years at current PDF size</span>
                  <span>{apiBridgeMessage || "API bridge: not checked"}</span>
                  <span>{supabaseUser ? `Supabase login: ${supabaseUser.email}` : "Supabase login: not signed in"}</span>
                  <span>{supabaseProductionReady ? `Production schema: ${REQUIRED_SUPABASE_SCHEMA_VERSION}` : `Production schema needed: ${REQUIRED_SUPABASE_SCHEMA_VERSION}`}</span>
                  <span>{cloudSyncMessage || (supabaseUser ? "Autosync: watching production changes" : "Autosync: sign in to Supabase")}</span>
                </div>
                {showSupabaseSyncReminder && (
                  <div className="sync-reminder-card">
                    <div>
                      <p>Cloud backup reminder</p>
                      <strong>{supabaseSyncReminderTitle}</strong>
                      <span>{supabaseSyncReminderDetail}</span>
                    </div>
                    <ol>
                      {supabaseSyncReminderSteps.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ol>
                    <div className="panel-actions compact">
                      <button type="button" className="og-blue" onClick={() => void syncProductionViaBackend()} disabled={!canRunProductionSyncNow}>
                        <Upload size={17} /> Sync production DB now
                      </button>
                      <button type="button" className="secondary" onClick={() => setDismissedSyncReminderFingerprint(productionSyncFingerprint)}>
                        Dismiss until changes
                      </button>
                    </div>
                  </div>
                )}
                {hostedNeedsSupabaseDataNotice && (
                  <div className="sync-reminder-card hosted-data-notice-card">
                    <div>
                      <p>Hosted data notice</p>
                      <strong>The live site is separate from your local vault</strong>
                      <span>That is why this page can show only {properties.length.toLocaleString()} listings even though the local computer backup still has the big CSV import.</span>
                    </div>
                    <ol>
                      {hostedDataRecoverySteps.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ol>
                    <div className="panel-actions compact">
                      <button type="button" className="secondary" onClick={() => void sendSupabaseMagicLink()} disabled={supabaseStatus === "working"}>
                        <Mail size={17} /> Send Supabase login link
                      </button>
                      <button type="button" className="og-blue" onClick={() => void refreshSupabaseSession()} disabled={supabaseStatus === "working"}>
                        <CheckCircle2 size={17} /> Check Supabase login
                      </button>
                    </div>
                  </div>
                )}
                <div className="sync-reminder-card supabase-callback-card">
                  <div>
                    <p>Supabase login callback</p>
                    <strong>Magic links must return to this OfferFlow URL</strong>
                    <span>
                      Current redirect URL: <code>{supabaseRedirectUrl}</code>
                    </span>
                    <span>
                      If the email opens `localhost:3000`, Supabase is using the wrong Auth URL settings. Add this current redirect URL in Supabase Dashboard under Authentication, URL Configuration, Redirect URLs.
                    </span>
                  </div>
                  <ol>
                    <li>Click Copy current redirect URL.</li>
                    <li>In Supabase, add it to Redirect URLs and set Site URL to this app origin: {supabaseRedirectOrigin || "this app origin"}.</li>
                    <li>Send a new login link from OfferFlow and open the newest email.</li>
                    <li>If you already opened a bad localhost:3000 link, paste that full bad URL below and click Fix/open callback.</li>
                  </ol>
                  <Label label="Bad localhost:3000 callback URL">
                    <input
                      value={badSupabaseCallbackUrl}
                      onChange={(event) => setBadSupabaseCallbackUrl(event.target.value)}
                      placeholder="http://localhost:3000/?code=..."
                    />
                  </Label>
                  <div className="panel-actions compact">
                    <button type="button" className="secondary" onClick={() => void copySupabaseRedirectUrl()}>
                      <Copy size={17} /> Copy current redirect URL
                    </button>
                    <button type="button" className="og-blue" onClick={openFixedSupabaseCallback} disabled={!fixedSupabaseCallbackUrl}>
                      <ArrowRight size={17} /> Fix/open callback
                    </button>
                  </div>
                </div>
                <div className="panel-actions">
                  <button className="secondary" onClick={exportDataVault}>
                    <Download size={17} /> Export vault
                  </button>
                  <button type="button" className="secondary" onClick={() => void saveLocalBackendVault("manual backup")}>
                    <Upload size={17} /> Save local backup
                  </button>
                  <button type="button" className="secondary" onClick={() => void restoreLocalBackendVault(false)}>
                    <Download size={17} /> Restore local backup
                  </button>
                  <button type="button" className="secondary" onClick={() => void exportRestoreCheckpoint()}>
                    <Download size={17} /> Restore checkpoint
                  </button>
                  <button type="button" className="secondary" onClick={reconcileSendMemory}>
                    <CheckCircle2 size={17} /> Reconcile send memory
                  </button>
                  <button type="button" className="secondary" onClick={() => void checkApiBridgeHealth()} disabled={apiBridgeStatus === "checking"}>
                    <CheckCircle2 size={17} /> {apiBridgeStatus === "checking" ? "Checking API..." : "Check API bridge"}
                  </button>
                  <button type="button" className="secondary" onClick={() => void sendSupabaseMagicLink()} disabled={supabaseStatus === "working"}>
                    <Mail size={17} /> Send login link
                  </button>
                  <button type="button" className="secondary" onClick={() => void refreshSupabaseSession()} disabled={supabaseStatus === "working"}>
                    <CheckCircle2 size={17} /> Check Supabase login
                  </button>
                  <button type="button" className="secondary" onClick={() => void checkSupabaseVaultTable()} disabled={supabaseStatus === "working"}>
                    <Database size={17} /> Check Supabase table
                  </button>
                  <button type="button" className="secondary" onClick={() => void checkSupabaseProductionTables()} disabled={supabaseStatus === "working"}>
                    <Database size={17} /> Check production tables
                  </button>
                  <button type="button" className="secondary" onClick={() => void checkBackendProductionBridge()} disabled={supabaseStatus === "working"}>
                    <Database size={17} /> Check backend DB
                  </button>
                  <button type="button" className="secondary" onClick={exportProductionSyncPreview}>
                    <Download size={17} /> Preview sync
                  </button>
                  <button type="button" className="secondary" onClick={exportCloudSyncAudits} disabled={cloudSyncAudits.length === 0}>
                    <Download size={17} /> Sync audit
                  </button>
                  <a className="secondary" href="/supabase-vault-schema.sql" download="offerflow-supabase-schema.sql">
                    <Download size={17} /> Download Supabase SQL
                  </a>
                  <button type="button" className="secondary" onClick={() => void copySupabaseSql()} disabled={supabaseStatus === "working"}>
                    <Copy size={17} /> Copy Supabase SQL
                  </button>
                  <button type="button" className="og-blue" onClick={() => void pushVaultToSupabase()} disabled={supabaseStatus === "working" || !supabaseUser}>
                    <Upload size={17} /> Push to Supabase
                  </button>
                  <button type="button" className="og-blue" onClick={() => void pushProductionToSupabase()} disabled={supabaseStatus === "working" || !supabaseProductionReady}>
                    <Upload size={17} /> Sync production DB
                  </button>
                  <button type="button" className="og-blue" onClick={() => void syncProductionViaBackend()} disabled={supabaseStatus === "working"}>
                    <Upload size={17} /> No-login sync DB
                  </button>
                  <button type="button" className="secondary" onClick={() => void pullVaultFromSupabase()} disabled={supabaseStatus === "working" || !supabaseUser}>
                    <Download size={17} /> Pull legacy vault
                  </button>
                  <button type="button" className="secondary" onClick={() => void pullProductionFromSupabase()} disabled={supabaseStatus === "working" || !supabaseProductionReady}>
                    <Download size={17} /> Pull production DB
                  </button>
                  <button type="button" className="secondary" onClick={() => void pullProductionViaBackend()} disabled={supabaseStatus === "working"}>
                    <Download size={17} /> No-login pull DB
                  </button>
                  <button type="button" className="secondary" onClick={trimLocalListingCache} disabled={supabaseStatus === "working" || !supabaseProductionReady || !productionStatus.lastSyncAt}>
                    <Database size={17} /> Trim local cache
                  </button>
                  {supabaseUser && (
                    <button type="button" className="secondary" onClick={() => void signOutSupabase()} disabled={supabaseStatus === "working"}>
                      Sign out Supabase
                    </button>
                  )}
                  <Label label="Import vault">
                    <input type="file" accept="application/json,.json" onChange={(event) => void importDataVaultFile(event)} />
                  </Label>
                </div>
                {vaultMessage && <span className="inline-status">{vaultMessage}</span>}
                {supabaseMessage && <span className={supabaseStatus === "error" ? "inline-error" : "inline-status"}>{supabaseMessage}</span>}
                <div className="production-status">
                  <strong>Production backup status</strong>
                  <span>Last sync: {formatStatusTimestamp(productionStatus.lastSyncAt)}</span>
                  <span>Last restore test: {formatStatusTimestamp(productionStatus.lastPullAt)}</span>
                  {productionStatus.lastManualMessage && <small>{productionStatus.lastManualMessage}</small>}
                  {productionStatus.lastPullMessage && <small>{productionStatus.lastPullMessage}</small>}
                  {productionStatus.lastError && (
                    <small className="status-error">Last error at {formatStatusTimestamp(productionStatus.lastErrorAt)}: {productionStatus.lastError}</small>
                  )}
                </div>
                <div className="activity-mini-list">
                  <strong>Recent production trail</strong>
                  {recentProductionActivity.length === 0 ? (
                    <span>No PDFs or send events yet.</span>
                  ) : (
                    recentProductionActivity.map((activity) => (
                      <span key={activity.id}>
                        {activity.title}
                        <small>{new Date(activity.at).toLocaleString()} / {activity.detail}</small>
                      </span>
                    ))
                  )}
                </div>
              </aside>

              <aside className="panel">
                <div className="panel-head">
                  <div>
                    <p>Backend path</p>
                    <h2>Production database</h2>
                  </div>
                  <CheckCircle2 size={20} />
                </div>
                <div className="need-list">
                  <span>Primary listing source: MLS CSV upload into the listing database</span>
                  <span>Secondary lookup: permitted public URL or pasted listing-page text parser</span>
                  <span>Production API bridge: GHL and listing lookup routes are split out for serverless deployment</span>
                  <span>Hosted privacy: set OFFERFLOW_ACCESS_USER and OFFERFLOW_ACCESS_PASSWORD in Vercel before sharing a live URL</span>
                  <span>Address memory: warning triangle appears when an address, MLS ID, or APN was already offered</span>
                  <span>Follow-up ownership: GHL/CRM workflow; OfferFlow only records send and handoff audit</span>
                  <span>Normalized Supabase tables hold listings, offers, buyers, templates, send events, and address memory</span>
                  <span>PDF files upload to private Supabase Storage when logged in</span>
                  <span>{settings.supabaseProjectUrl ? `Supabase URL saved: ${settings.supabaseProjectUrl}` : "Next handoff: create Supabase project, run schema, then connect API keys"}</span>
                </div>
              </aside>
            </div>
          </section>
        )}
      </section>

      {offerActionPreview && (
        <div className="og-modal-backdrop" onClick={() => setOfferActionPreview(null)}>
          <section className={`og-preview-modal ${offerActionPreview.controlledTest ? "test-mode" : "live-mode"}`} onClick={(event) => event.stopPropagation()} aria-label={offerActionPreview.title}>
            {(() => {
              const hasPreflightStops = offerActionPreview.preflightChecks.some((check) => check.status === "stop");
              const hasPreflightWarnings = offerActionPreview.preflightChecks.some((check) => check.status === "warn");
              const missingRequiredGhlFields = (offerActionPreview.ghlFieldRows ?? []).filter((row) => row.required && row.status === "missing");
              const preflightStopCount = offerActionPreview.preflightChecks.filter((check) => check.status === "stop").length;
              const preflightWarningCount = offerActionPreview.preflightChecks.filter((check) => check.status === "warn").length;
              const recipientLooksValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(offerActionPreview.to.trim());
              const missingMessageFields = !recipientLooksValid || !offerActionPreview.subject.trim() || !offerActionPreview.body.trim();
              const duplicateMemory = offerActionPreview.duplicateMemory ?? [];
              const previewAcceptanceDeadline = contractDateForOffer(offerActionPreview.offer, OFFER_ACCEPTANCE_DAYS);
              const previewClosingDate = contractDateForOffer(offerActionPreview.offer, CONTRACT_CLOSING_DAYS);
              const previewAgentMemory = recentAgentMemory(offerActionPreview.property);
              const previewAgentSevenDayCount = previewAgentMemory.filter((row) => row.ageDays <= 7).length;
              const previewAgentLastTouch = previewAgentMemory[0];
              const previewHasSendCaution = duplicateMemory.length > 0 || previewAgentSevenDayCount >= 3 || (previewAgentLastTouch?.ageDays ?? 99) <= 1;
              const sendModeTitle = offerActionPreview.controlledTest ? "Controlled test mode" : "Live send mode";
              const sendModeDetail = offerActionPreview.controlledTest
                ? "Redirects to the test inbox, prefixes the subject, and stays out of real address memory."
                : "This will contact the listing agent and record real offer memory after confirmation.";
              const confirmButtonLabel = offerActionPreview.controlledTest
                ? offerActionPreview.sendLabel.replace("Generate & Send", "Generate & Send TEST")
                : offerActionPreview.sendLabel;
              const canConfirmPreview =
                integrationStatus !== "sending" &&
                !hasPreflightStops &&
                !missingMessageFields &&
                missingRequiredGhlFields.length === 0 &&
                (!hasPreflightWarnings || !!offerActionPreview.acknowledgedWarnings);
              return (
            <>
            <h2>{offerActionPreview.title}</h2>
            <p>{offerActionPreview.controlledTest ? "Controlled real-test mode is on. The message is redirected to your test inbox and marked as a test." : "Review everything below. Sending stays locked until required fields and warning acknowledgements are ready."}</p>
            <div className="send-mode-banner">
              {offerActionPreview.controlledTest ? <CheckCircle2 size={17} /> : <AlertTriangle size={17} />}
              <span>
                <strong>{sendModeTitle}</strong>
                <small>{sendModeDetail}</small>
              </span>
            </div>
            <div className="send-preview-summary">
              <span>
                <b>To</b>
                {offerActionPreview.to || "Missing recipient"}
              </span>
              <span>
                <b>Offer</b>
                {currency.format(offerActionPreview.offer.price)}
              </span>
              <span>
                <b>EMD</b>
                {currency.format(offerActionPreview.offer.emd)}
              </span>
              <span>
                <b>Expires</b>
                {previewAcceptanceDeadline}
              </span>
              <span>
                <b>Closing</b>
                {previewClosingDate}
              </span>
            </div>
            {previewHasSendCaution && (
              <div className="send-caution-strip">
                <AlertTriangle size={16} />
                <div>
                  <strong>Review before sending</strong>
                  {duplicateMemory.length > 0 && (
                    <span>
                      This listing already has {duplicateMemory.length} remembered send{duplicateMemory.length === 1 ? "" : "s"}.
                    </span>
                  )}
                  {previewAgentMemory.length > 0 && (
                    <span>
                      This agent has {previewAgentSevenDayCount} send{previewAgentSevenDayCount === 1 ? "" : "s"} in 7 days; latest was {previewAgentLastTouch?.ageDays === 0 ? "today" : `${previewAgentLastTouch?.ageDays} day${previewAgentLastTouch?.ageDays === 1 ? "" : "s"} ago`}.
                    </span>
                  )}
                </div>
              </div>
            )}
            <div className="controlled-test-panel">
              <label className="preflight-ack">
                <input
                  type="checkbox"
                  checked={!!offerActionPreview.controlledTest}
                  onChange={(event) => {
                    const controlledTest = event.target.checked;
                    const testRecipient = offerActionPreview.testRecipient || settings.sabrinaEmail;
                    const nextSubject = controlledTest && !/^\[TEST\]/i.test(offerActionPreview.subject)
                      ? `[TEST] ${offerActionPreview.subject}`
                      : offerActionPreview.subject.replace(/^\[TEST\]\s*/i, "");
                    const nextBody = controlledTest && !/^CONTROLLED TEST/i.test(offerActionPreview.body)
                      ? `CONTROLLED TEST - do not forward or treat as a live offer.\n\n${offerActionPreview.body}`
                      : offerActionPreview.body.replace(/^CONTROLLED TEST - do not forward or treat as a live offer\.\n\n/i, "");
                    setOfferActionPreview({
                      ...offerActionPreview,
                      controlledTest,
                      to: controlledTest ? testRecipient : offerActionPreview.property.agentEmail,
                      subject: nextSubject,
                      body: nextBody,
                    });
                  }}
                />
                <span>Controlled real test: send only to my test inbox.</span>
              </label>
              {offerActionPreview.controlledTest && (
                <Label label="Test recipient">
                  <input
                    value={offerActionPreview.testRecipient ?? settings.sabrinaEmail}
                    onChange={(event) => setOfferActionPreview({ ...offerActionPreview, testRecipient: event.target.value, to: event.target.value })}
                  />
                </Label>
              )}
            </div>
            <Label label="To">
              <div className="preview-field-row">
                <input value={offerActionPreview.to} onChange={(event) => setOfferActionPreview({ ...offerActionPreview, to: event.target.value })} />
                <button type="button" className="secondary" onClick={() => void copyPreviewEmailField("to")}>
                  {copiedOfferId === `preview-to-${offerActionPreview.offer.id}` ? "Copied" : "Copy"}
                </button>
              </div>
            </Label>
            <Label label="Subject">
              <div className="preview-field-row">
                <input value={offerActionPreview.subject} onChange={(event) => setOfferActionPreview({ ...offerActionPreview, subject: event.target.value })} />
                <button type="button" className="secondary" onClick={() => void copyPreviewEmailField("subject")}>
                  {copiedOfferId === `preview-subject-${offerActionPreview.offer.id}` ? "Copied" : "Copy"}
                </button>
              </div>
            </Label>
            <div className="attachment-row">
              <span>Attachments</span>
              <div className="attachment-pill-row">
                <strong>{offerActionPreview.pdfFileName ?? "offer.pdf"}</strong>
                <small>{formatFileSize(offerActionPreview.pdfByteSize)}</small>
                {offerActionPreview.pdfBase64 && (
                  <button type="button" className="secondary" onClick={downloadPreviewPdf}>
                    Download PDF
                  </button>
                )}
              </div>
            </div>
            <details className="preflight-list" open={hasPreflightStops || hasPreflightWarnings}>
              <summary>
                <strong>Pre-send contract check</strong>
                <span>
                  {preflightStopCount
                    ? `${preflightStopCount} stop${preflightStopCount === 1 ? "" : "s"}${preflightWarningCount ? ` / ${preflightWarningCount} warning${preflightWarningCount === 1 ? "" : "s"}` : ""}`
                    : preflightWarningCount
                      ? `${preflightWarningCount} warning${preflightWarningCount === 1 ? "" : "s"}`
                      : "All checks passed"}
                </span>
              </summary>
              {offerActionPreview.preflightChecks.map((check) => (
                <span className={check.status} key={check.label}>
                  {check.status === "ok" ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
                  <b>{check.label}</b>
                  {check.detail}
                </span>
              ))}
            </details>
            {hasPreflightStops && (
              <span className="inline-error">
                Hard stop present. Fix the blocked item before any live send.
              </span>
            )}
            {hasPreflightWarnings && !hasPreflightStops && (
              <label className="preflight-ack">
                <input
                  type="checkbox"
                  checked={!!offerActionPreview.acknowledgedWarnings}
                  onChange={(event) => setOfferActionPreview({ ...offerActionPreview, acknowledgedWarnings: event.target.checked })}
                />
                <span>I reviewed the yellow warnings and still want to continue.</span>
              </label>
            )}
            {offerActionPreview.channel === "gohighlevel" && !!offerActionPreview.ghlFieldRows?.length && (
              <details className="ghl-field-preview compact" open={missingRequiredGhlFields.length > 0}>
                <summary className="ghl-field-preview-head">
                  <div>
                    <span>GHL opportunity fields</span>
                    <strong>
                      {offerActionPreview.ghlFieldRows.filter((row) => row.required && row.status === "ready").length}/
                      {offerActionPreview.ghlFieldRows.filter((row) => row.required).length} required ready
                    </strong>
                  </div>
                  {missingRequiredGhlFields.length ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
                </summary>
                {missingRequiredGhlFields.length > 0 && (
                  <span className="inline-error">GHL send is locked until these required fields have values: {missingRequiredGhlFields.map((row) => row.field).join(", ")}.</span>
                )}
                <div className="ghl-field-preview-list">
                  {offerActionPreview.ghlFieldRows.map((row) => (
                    <span className={row.status === "ready" ? "ready" : "missing"} key={`${row.group}-${row.field}`}>
                      {row.status === "ready" ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
                      <b>{row.field}</b>
                      <small>{row.required ? "required" : "detail"}</small>
                      <em>{row.value || "Missing value"}</em>
                    </span>
                  ))}
                </div>
              </details>
            )}
            {duplicateMemory.length > 0 && (
              <div className={`duplicate-send-guard ${offerActionPreview.controlledTest ? "muted" : ""}`}>
                <strong><AlertTriangle size={15} /> Prior offer memory</strong>
                <span>
                  OfferFlow already remembers {duplicateMemory.length} send{duplicateMemory.length === 1 ? "" : "s"} for this address, MLS ID, or APN.
                  {offerActionPreview.controlledTest ? " Controlled tests stay excluded from real memory." : " Live resends are blocked."}
                </span>
                {duplicateMemory.slice(0, 3).map((memory) => (
                  <small key={memory.id}>
                    {new Date(memory.sentAt).toLocaleString()} / {deliveryLabel(memory.channel)} / {currency.format(memory.offerPrice)} / {memory.agentEmail}
                  </small>
                ))}
              </div>
            )}
            {missingMessageFields && (
              <span className="inline-error">
                Add a valid recipient email, subject, and email body before continuing.
              </span>
            )}
            {offerActionPreview.channel === "gohighlevel" && (
              <div className="ghl-preview-steps">
                <strong>When you confirm, OfferFlow will:</strong>
                <span>{offerActionPreview.controlledTest ? "Update/create controlled-test GHL contact" : "Update/create GHL contact"}: {offerActionPreview.controlledTest ? "OfferFlow Safe Test" : offerActionPreview.property.agentName} ({offerActionPreview.to})</span>
                <span>{offerActionPreview.controlledTest ? "Create/update controlled-test opportunity" : "Create/update opportunity"}: {opportunityNameForOffer(offerActionPreview.property, offerActionPreview.offer)} in {settings.ghlPipelineName ?? "offer pipeline"} / {settings.ghlStageName ?? "Offer Sent"}</span>
                <span>Fill opportunity details: address, MLS ID, county, list price, offer price, EMD, inspection end, close of escrow, beds, baths, and sqft</span>
                <span>{offerActionPreview.controlledTest ? "Send the marked test email through GHL with the generated offer PDF attached" : "Send this email through GHL with the generated offer PDF attached"}</span>
                <span>{offerActionPreview.controlledTest ? "Save the test audit trail without creating real warning-triangle memory" : "Record the send in OfferFlow so the warning triangle appears next time"}</span>
              </div>
            )}
            <div className="rich-toolbar">
              <span className="plain-email-chip">Plain text email</span>
              <span>Email preview - edit before sending</span>
              <button type="button" className="rich-toolbar-copy" onClick={() => void copyPreviewEmailBody()}>
                {copiedOfferId === `preview-body-${offerActionPreview.offer.id}` ? "Copied" : "Copy body"}
              </button>
            </div>
            <textarea
              className="email-compose-box"
              value={offerActionPreview.body}
              onChange={(event) => setOfferActionPreview({ ...offerActionPreview, body: event.target.value })}
            />
            <div className="modal-actions">
              <span className={canConfirmPreview ? "send-ready-note" : "send-locked-note"}>
                {canConfirmPreview ? "Ready to send" : "Locked until all checks pass"}
              </span>
              <button className="secondary" onClick={() => setOfferActionPreview(null)}>Cancel</button>
              <button className="og-blue" onClick={() => void confirmOfferAction()} disabled={!canConfirmPreview}>
                {confirmButtonLabel}
              </button>
            </div>
            </>
              );
            })()}
          </section>
        </div>
      )}

      {ghlSendReceipt && (() => {
        const receiptProofChecks = ghlProofChecksFromRecord({
          contactId: ghlSendReceipt.contactId,
          opportunityId: ghlSendReceipt.opportunityId,
          conversationId: ghlSendReceipt.conversationId,
          messageId: ghlSendReceipt.messageId,
          deliveryMode: ghlSendReceipt.deliveryMode,
          attachmentCount: ghlSendReceipt.attachmentCount,
          requestedFieldKeys: ghlSendReceipt.requestedFieldKeys,
          matchedFieldKeys: ghlSendReceipt.matchedFieldKeys,
          missingFieldKeys: ghlSendReceipt.missingFieldKeys,
          persistedCustomFieldsCount: ghlSendReceipt.persistedCustomFieldsCount,
          customFieldsVerified: ghlSendReceipt.customFieldsVerified,
          repairedCustomFieldsCount: ghlSendReceipt.repairedCustomFieldsCount,
          payloadAudit: ghlSendReceipt.payloadAudit,
        });
        const receiptProofPassCount = receiptProofChecks.filter((check) => check.ok).length;
        const receiptProofComplete = receiptProofPassCount === receiptProofChecks.length;
        return (
        <div className="og-modal-backdrop" onClick={() => setGhlSendReceipt(null)}>
          <section className="og-generated-modal" onClick={(event) => event.stopPropagation()} aria-label="GoHighLevel send receipt">
            <h2><CheckCircle2 size={18} /> GoHighLevel Sent</h2>
            <p>
              {ghlSendReceipt.controlledTest
                ? "OfferFlow confirmed the controlled GHL test and saved the audit trail. Real warning-triangle address memory stays unchanged."
                : "OfferFlow confirmed the GHL send and saved this offer in local warning-triangle memory."}
            </p>
            <div className={`ghl-proof-card ${receiptProofComplete ? "complete" : "needs-review"}`}>
              <div className="ghl-proof-head">
                <div>
                  <span>GHL send proof</span>
                  <strong>{receiptProofPassCount}/{receiptProofChecks.length} checks passed</strong>
                </div>
                {receiptProofComplete ? <CheckCircle2 size={20} /> : <AlertTriangle size={20} />}
              </div>
              <div className="ghl-proof-grid">
                {receiptProofChecks.map((check) => (
                  <article className={check.ok ? "pass" : "fail"} key={check.label}>
                    {check.ok ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
                    <span>{check.label}</span>
                    <strong>{check.ok ? "Passed" : "Needs review"}</strong>
                    <small>{check.detail}</small>
                  </article>
                ))}
              </div>
            </div>
            <dl>
              <div>
                <dt>Property</dt>
                <dd>{ghlSendReceipt.propertyAddress}</dd>
              </div>
              <div>
                <dt>Agent</dt>
                <dd>{ghlSendReceipt.agentName} / {ghlSendReceipt.agentEmail}</dd>
              </div>
              <div>
                <dt>Offer</dt>
                <dd>{currency.format(ghlSendReceipt.offerPrice)}</dd>
              </div>
              <div>
                <dt>Pipeline</dt>
                <dd>{ghlSendReceipt.pipelineName} / {ghlSendReceipt.stageName}</dd>
              </div>
              <div>
                <dt>Opportunity</dt>
                <dd>{ghlSendReceipt.opportunityName ?? "Webhook mode"}</dd>
              </div>
              <div>
                <dt>GHL IDs</dt>
                <dd>{[ghlSendReceipt.contactId && `Contact ${ghlSendReceipt.contactId}`, ghlSendReceipt.opportunityId && `Opportunity ${ghlSendReceipt.opportunityId}`, ghlSendReceipt.messageId && `Message ${ghlSendReceipt.messageId}`].filter(Boolean).join(" / ") || "Webhook mode"}</dd>
              </div>
              <div>
                <dt>Attachment</dt>
                <dd>{ghlSendReceipt.attachmentCount ? `${ghlSendReceipt.attachmentCount} PDF uploaded` : "No attachment URL returned"}</dd>
              </div>
              <div>
                <dt>Custom fields</dt>
                <dd>
                  {ghlSendReceipt.requestedFieldKeys?.length
                    ? `${ghlSendReceipt.matchedFieldKeys?.length ?? 0}/${ghlSendReceipt.requestedFieldKeys.length} matched / ${ghlSendReceipt.persistedCustomFieldsCount ?? 0} persisted${ghlSendReceipt.repairedCustomFieldsCount ? ` / ${ghlSendReceipt.repairedCustomFieldsCount} repaired` : ""}`
                    : ghlSendReceipt.opportunityCustomFieldsCount
                      ? `${ghlSendReceipt.opportunityCustomFieldsCount} mapped${ghlSendReceipt.repairedCustomFieldsCount ? ` / ${ghlSendReceipt.repairedCustomFieldsCount} repaired` : ""}`
                      : "Webhook mode or no custom-field count returned"}
                </dd>
              </div>
              <div>
                <dt>Field status</dt>
                <dd>
                  {ghlSendReceipt.missingFieldKeys?.length
                    ? `Missing: ${ghlSendReceipt.missingFieldKeys.join(", ")}`
                    : ghlSendReceipt.customFieldsVerified
                      ? "GHL custom fields verified on opportunity"
                      : "No missing requested fields returned"}
                </dd>
              </div>
              <div>
                <dt>Payload audit</dt>
                <dd>{ghlSendReceipt.payloadAudit ? `${ghlSendReceipt.payloadAudit.templateName} / EMD ${currency.format(ghlSendReceipt.payloadAudit.earnestMoney)} / close ${ghlSendReceipt.payloadAudit.closingDate}` : "No payload audit captured"}</dd>
              </div>
            </dl>
            <div className="modal-actions">
              {queueSessionIsActive && queueSessionNextProperty && (
                <>
                  <button className="og-blue" onClick={() => previewNextQueueSessionAfterReceipt("gohighlevel")}>Next GHL preview</button>
                  <button className="secondary" onClick={() => previewNextQueueSessionAfterReceipt("gmail")}>Next Gmail preview</button>
                </>
              )}
              <button className="secondary" onClick={() => copyGhlReceiptProof(ghlSendReceipt, receiptProofChecks)}>
                <Copy size={17} /> Copy receipt
              </button>
              <button className="secondary" onClick={() => downloadGhlReceiptProof(ghlSendReceipt, receiptProofChecks)}>
                <Download size={17} /> Download receipt
              </button>
              <button className="og-blue" onClick={() => setGhlSendReceipt(null)}>Done</button>
            </div>
          </section>
        </div>
        );
      })()}

      {offerGeneratedModal && (() => {
        const pdfHref = offerGeneratedModal.pdfBase64 ? `data:application/pdf;base64,${offerGeneratedModal.pdfBase64}` : "";
        return (
        <div className="og-modal-backdrop" onClick={() => setOfferGeneratedModal(null)}>
          <section className="og-generated-modal" onClick={(event) => event.stopPropagation()} aria-label={offerGeneratedModal.title}>
            <h2><CheckCircle2 size={18} /> {offerGeneratedModal.title}</h2>
            <p>{offerGeneratedModal.detail}</p>
            {pdfHref && (
              <div className="generated-pdf-preview">
                <div>
                  <strong>PDF Preview</strong>
                  <span className="pdf-action-row">
                    <button className="og-blue" onClick={() => openGeneratedOfferPdf(offerGeneratedModal)}>
                      <Eye size={15} /> Open PDF
                    </button>
                    <button className="og-blue" onClick={() => downloadGeneratedOfferPdf(offerGeneratedModal)}>
                      <Download size={15} /> Download PDF
                    </button>
                  </span>
                </div>
                <iframe src={pdfHref} title="Generated offer PDF preview" />
              </div>
            )}
            <dl>
              <div>
                <dt>Address</dt>
                <dd>{fullPropertyAddress(offerGeneratedModal.property)} <button onClick={() => void navigator.clipboard.writeText(fullPropertyAddress(offerGeneratedModal.property))}><Copy size={13} /></button></dd>
              </div>
              <div>
                <dt>Agent Name</dt>
                <dd>{offerGeneratedModal.property.agentName || <span className="missing-detail">Missing from listing data</span>} {offerGeneratedModal.property.agentName && <button onClick={() => void navigator.clipboard.writeText(offerGeneratedModal.property.agentName)}><Copy size={13} /></button>}</dd>
              </div>
              <div>
                <dt>Agent Phone</dt>
                <dd>{offerGeneratedModal.property.agentPhone || <span className="missing-detail">Missing from listing data</span>} {offerGeneratedModal.property.agentPhone && <button onClick={() => void navigator.clipboard.writeText(offerGeneratedModal.property.agentPhone)}><Copy size={13} /></button>}</dd>
              </div>
              <div>
                <dt>Agent Email</dt>
                <dd>{offerGeneratedModal.property.agentEmail || <span className="missing-detail">Missing from listing data</span>} {offerGeneratedModal.property.agentEmail && <button onClick={() => void navigator.clipboard.writeText(offerGeneratedModal.property.agentEmail)}><Copy size={13} /></button>}</dd>
              </div>
              <div>
                <dt>PDF</dt>
                <dd>
                  {pdfHref ? (
                    <button className="og-blue" onClick={() => downloadGeneratedOfferPdf(offerGeneratedModal)}>
                      Download
                    </button>
                  ) : (
                    <span className="missing-detail">PDF was not generated</span>
                  )}
                </dd>
              </div>
              <div>
                <dt>Zapier</dt>
                <dd><button className="og-orange">Connect to Zapier</button></dd>
              </div>
            </dl>
          </section>
        </div>
        );
      })()}

      {editingProperty && (
        <div className="og-modal-backdrop" onClick={() => setEditingPropertyId("")}>
          <section className="lookup-modal manual-entry-modal" onClick={(event) => event.stopPropagation()} aria-label="Edit listing details">
            <h2>Edit Listing Details</h2>
            <p>These fields feed the contract directly: address, county, APN, legal description, HOA, and page 13 listing broker info.</p>
            <form onSubmit={editPropertyFromForm}>
              <div className="manual-entry-grid">
                <Label label="Property address"><input name="address" defaultValue={editingProperty.address} required /></Label>
                <Label label="Unit"><input name="unit" defaultValue={editingProperty.unit ?? ""} /></Label>
                <Label label="City"><input name="city" defaultValue={editingProperty.city} required /></Label>
                <Label label="State"><input name="state" defaultValue={editingProperty.state ?? "FL"} required /></Label>
                <Label label="ZIP"><input name="zip" defaultValue={editingProperty.zip ?? ""} /></Label>
                <Label label="MLS ID"><input name="mlsId" defaultValue={editingProperty.mlsId} /></Label>
                <Label label="County"><input name="county" defaultValue={editingProperty.county} required /></Label>
                <Label label="APN / Folio"><input name="apn" defaultValue={editingProperty.apn ?? ""} /></Label>
                <Label label="List price"><input name="listPrice" type="number" defaultValue={editingProperty.listPrice} required /></Label>
                <Label label="ARV"><input name="arv" type="number" defaultValue={editingProperty.arv ?? ""} /></Label>
                <Label label="MAO"><input name="mao" type="number" defaultValue={editingProperty.mao ?? ""} /></Label>
                <Label label="DOM"><input name="dom" type="number" defaultValue={editingProperty.dom} /></Label>
                <Label label="Beds"><input name="beds" type="number" step="0.5" defaultValue={editingProperty.beds} /></Label>
                <Label label="Baths"><input name="baths" type="number" step="0.5" defaultValue={editingProperty.baths} /></Label>
                <Label label="Sqft"><input name="sqft" type="number" defaultValue={editingProperty.sqft} /></Label>
                <Label label="Year built"><input name="yearBuilt" type="number" defaultValue={editingProperty.yearBuilt} /></Label>
                <Label label="Agent name"><input name="agentName" defaultValue={editingProperty.agentName} /></Label>
                <Label label="Agent email"><input name="agentEmail" type="email" defaultValue={editingProperty.agentEmail} /></Label>
                <Label label="Agent phone"><input name="agentPhone" defaultValue={editingProperty.agentPhone} /></Label>
                <Label label="Brokerage"><input name="brokerage" defaultValue={editingProperty.brokerage ?? ""} /></Label>
                <Label label="Status">
                  <select name="status" defaultValue={editingProperty.status}>
                    <option value="active">Active</option>
                    <option value="back-on-market">Back on Market</option>
                    <option value="pending">Pending</option>
                    <option value="sold">Sold</option>
                    <option value="withdrawn">Withdrawn</option>
                  </select>
                </Label>
                <Label label="Legal description"><textarea name="legalDescription" defaultValue={editingProperty.legalDescription ?? ""} /></Label>
                <Label label="HOA name"><input name="hoaName" defaultValue={editingProperty.hoaName ?? ""} placeholder="Blank, None, or association name" /></Label>
                <Label label="HOA fee"><input name="hoaFee" type="number" defaultValue={editingProperty.hoaFee ?? ""} /></Label>
                <Label label="HOA frequency"><input name="hoaFrequency" defaultValue={editingProperty.hoaFrequency ?? ""} /></Label>
              </div>
              <Label label="Remarks">
                <textarea name="remarks" className="lookup-paste-box" defaultValue={editingProperty.remarks} />
              </Label>
              <Label label="Analysis notes">
                <textarea name="analysisNotes" className="lookup-paste-box" defaultValue={editingProperty.analysisNotes ?? ""} placeholder="ARV/MAO reasoning, repair notes, dispo notes." />
              </Label>
              <div className="modal-actions">
                <button type="button" className="secondary" onClick={() => setEditingPropertyId("")}>Cancel</button>
                <button className="og-blue">
                  <Save size={17} /> Save listing details
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {manualEntryOpen && (
        <div className="og-modal-backdrop" onClick={() => setManualEntryOpen(false)}>
          <section className="lookup-modal manual-entry-modal" onClick={(event) => event.stopPropagation()} aria-label="Manual listing entry">
            <h2>Manual Entry</h2>
            <p>Type the MLS/listing details you have. You can still use Lookup Listing Online later to enrich missing agent fields.</p>
            <form onSubmit={addManualEntryProperty}>
              <div className="manual-entry-grid">
                <Label label="Property address"><input name="address" required placeholder="25616 SW 143rd Path" /></Label>
                <Label label="Unit"><input name="unit" placeholder="Unit, apt, suite" /></Label>
                <Label label="City"><input name="city" required placeholder="Homestead" /></Label>
                <Label label="State"><input name="state" defaultValue="FL" required /></Label>
                <Label label="ZIP"><input name="zip" placeholder="33032" /></Label>
                <Label label="MLS ID"><input name="mlsId" placeholder="A11753074" /></Label>
                <Label label="List price"><input name="listPrice" type="number" required placeholder="370000" /></Label>
                <Label label="ARV"><input name="arv" type="number" placeholder="After repair value" /></Label>
                <Label label="MAO"><input name="mao" type="number" placeholder="Maximum allowable offer" /></Label>
                <Label label="DOM"><input name="dom" type="number" placeholder="0" /></Label>
                <Label label="Beds"><input name="beds" type="number" step="0.5" placeholder="4" /></Label>
                <Label label="Baths"><input name="baths" type="number" step="0.5" placeholder="3.5" /></Label>
                <Label label="Sqft"><input name="sqft" type="number" placeholder="1398" /></Label>
                <Label label="Year built"><input name="yearBuilt" type="number" placeholder="2022" /></Label>
                <Label label="Agent name"><input name="agentName" placeholder="Listing agent" /></Label>
                <Label label="Agent email"><input name="agentEmail" type="email" placeholder="agent@email.com" /></Label>
                <Label label="Agent phone"><input name="agentPhone" placeholder="305-000-0000" /></Label>
                <Label label="Brokerage"><input name="brokerage" placeholder="Listing office" /></Label>
                <Label label="County"><input name="county" placeholder="Miami-Dade" /></Label>
                <Label label="APN / Folio"><input name="apn" placeholder="Parcel ID" /></Label>
                <Label label="Status">
                  <select name="status" defaultValue="active">
                    <option value="active">Active</option>
                    <option value="back-on-market">Back on Market</option>
                    <option value="pending">Pending</option>
                    <option value="sold">Sold</option>
                    <option value="withdrawn">Withdrawn</option>
                  </select>
                </Label>
                <Label label="Legal description"><input name="legalDescription" placeholder="Optional" /></Label>
                <Label label="HOA name"><input name="hoaName" placeholder="Blank, None, or association name" /></Label>
                <Label label="HOA fee"><input name="hoaFee" type="number" /></Label>
                <Label label="HOA frequency"><input name="hoaFrequency" placeholder="Monthly, Quarterly, Annual" /></Label>
              </div>
              <Label label="Remarks">
                <textarea name="remarks" className="lookup-paste-box" placeholder="Paste remarks or notes here." />
              </Label>
              <Label label="Analysis notes">
                <textarea name="analysisNotes" className="lookup-paste-box" placeholder="ARV/MAO reasoning, repairs, dispo notes." />
              </Label>
              <div className="modal-actions">
                <button type="button" className="secondary" onClick={() => setManualEntryOpen(false)}>Cancel</button>
                <button className="og-blue">
                  <Plus size={17} /> Save manual listing
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {onlineLookupOpen && (
        <div className="og-modal-backdrop" onClick={() => setOnlineLookupOpen(false)}>
          <section className="lookup-modal" onClick={(event) => event.stopPropagation()} aria-label="Lookup listing online">
            <h2>Lookup Listing Online</h2>
            <p>
              Use enhanced lookup first. Zillow-style URLs often hide listing-agent contact, so OfferFlow searches readable public listing and agent-profile pages for the missing details.
            </p>
            <div className="modal-actions lookup-top-actions">
              <button className="og-blue" onClick={() => void runEnhancedAddressLookup()} disabled={lookupStatus === "looking" || !(query || selectedProperty?.address)}>
                Enhanced address lookup
              </button>
              <button className="secondary" type="button" onClick={clearLookupReview} disabled={lookupStatus === "looking"}>
                Clear result
              </button>
            </div>
            <div className="lookup-grid">
              <Label label="Listing URL fallback">
                <input value={lookupUrl} onChange={(event) => setLookupUrl(event.target.value)} placeholder="https://www.zillow.com/homedetails/..." />
              </Label>
              <button className="og-orange" onClick={() => void lookupListingOnline("url")} disabled={lookupStatus === "looking" || !lookupUrl.trim()}>
                {lookupStatus === "looking" ? "Looking up..." : "Lookup URL then enrich"}
              </button>
            </div>
            <Label label="Or paste visible listing-page text">
              <textarea
                className="lookup-paste-box"
                value={lookupPaste}
                onChange={(event) => setLookupPaste(event.target.value)}
                placeholder="Paste the public listing text here: address, price, beds, baths, sqft, year built, DOM, MLS ID, remarks..."
              />
            </Label>
            <div className="modal-actions">
              <button className="secondary" onClick={() => setOnlineLookupOpen(false)}>Cancel</button>
              <button className="og-blue" onClick={() => void lookupListingOnline("pasted-text")} disabled={lookupStatus === "looking" || !lookupPaste.trim()}>
                Parse pasted text
              </button>
            </div>
            {lookupMessage && <span className={lookupStatus === "error" ? "inline-error" : "inline-status"}>{lookupMessage}</span>}
            {lookupResult && (
              <article className="lookup-result-card">
                <strong>{fullPropertyAddress(lookupResult.property)}</strong>
                <span>{lookupResult.property.mlsId || "MLS missing"} / {currency.format(lookupResult.property.listPrice)} / {lookupResult.property.beds} bd / {lookupResult.property.baths} ba / {lookupResult.property.sqft} sqft</span>
                <span>Agent: {lookupResult.property.agentName || "not found"} / Office: {lookupResult.property.brokerage || "not found"}</span>
                <div className="lookup-review-grid">
                  <Label label="Listing agent">
                    <input value={lookupResult.property.agentName} onChange={(event) => updateLookupProperty({ agentName: event.target.value })} placeholder="Listing agent name" />
                  </Label>
                  <Label label="Agent phone">
                    <input value={lookupResult.property.agentPhone} onChange={(event) => updateLookupProperty({ agentPhone: event.target.value })} placeholder="305-000-0000" />
                  </Label>
                  <Label label="Agent email">
                    <input value={lookupResult.property.agentEmail} onChange={(event) => updateLookupProperty({ agentEmail: event.target.value })} placeholder="agent@email.com" />
                  </Label>
                  <Label label="Listing office">
                    <input value={lookupResult.property.brokerage ?? ""} onChange={(event) => updateLookupProperty({ brokerage: event.target.value })} placeholder="Brokerage / office" />
                  </Label>
                  <Label label="List price">
                    <input type="number" value={lookupResult.property.listPrice || ""} onChange={(event) => updateLookupProperty({ listPrice: Number(event.target.value) })} />
                  </Label>
                  <Label label="MLS ID">
                    <input value={lookupResult.property.mlsId} onChange={(event) => updateLookupProperty({ mlsId: event.target.value })} />
                  </Label>
                  <Label label="County">
                    <input value={lookupResult.property.county} onChange={(event) => updateLookupProperty({ county: event.target.value })} placeholder="Miami-Dade" />
                  </Label>
                  <Label label="APN / Folio">
                    <input value={lookupResult.property.apn ?? ""} onChange={(event) => updateLookupProperty({ apn: event.target.value })} placeholder="30-69-27-036-1730" />
                  </Label>
                  <Label label="Legal description">
                    <textarea value={lookupResult.property.legalDescription ?? ""} onChange={(event) => updateLookupProperty({ legalDescription: event.target.value })} placeholder="Legal description from MLS / tax record" />
                  </Label>
                  <Label label="HOA name">
                    <input value={lookupResult.property.hoaName ?? ""} onChange={(event) => updateLookupProperty({ hoaName: event.target.value })} placeholder="Blank, None, or association name" />
                  </Label>
                  <Label label="HOA fee">
                    <input type="number" value={lookupResult.property.hoaFee || ""} onChange={(event) => updateLookupProperty({ hoaFee: Number(event.target.value) || undefined })} />
                  </Label>
                </div>
                {lookupReviewIssues(lookupResult.property).length > 0 ? (
                  <div className="lookup-warning">
                    <strong>Not safe to save yet</strong>
                    <span>Fix: {lookupReviewIssues(lookupResult.property).join(", ")}.</span>
                    <small>Online pages can hide or block listing-agent data. For offer sending, agent name and email must come from MLS CSV, a readable IDX page, or your manual review.</small>
                    <button className="og-blue" type="button" onClick={() => void retryLookupWithAddressSearch()} disabled={lookupStatus === "looking"}>
                      Retry address search
                    </button>
                  </div>
                ) : (
                  <div className="lookup-ready">
                    <strong>Send-ready listing data</strong>
                    <span>Address, MLS ID, price, listing agent, and agent email are present.</span>
                  </div>
                )}
                <small>{lookupResult.notes.join(" ")}</small>
                <button className="primary" onClick={saveLookupResult} disabled={lookupReviewIssues(lookupResult.property).length > 0}>
                  <Plus size={17} /> Save to listing database
                </button>
              </article>
            )}
          </section>
        </div>
      )}

      {(contractReview || contractReviewStatus === "building" || contractReviewStatus === "error") && (
        <aside className="contract-review-drawer" aria-label="Filled contract review">
          <div className="contract-review-head">
            <div>
              <p>Contract review</p>
              <h2>{contractReview?.property.address ?? "Generating filled FAR/BAR"}</h2>
              {contractReview && (
                <span>
                  {contractReview.property.mlsId} / {contractReview.buyer.entityName} / {new Date(contractReview.generatedAt).toLocaleTimeString()}
                </span>
              )}
            </div>
            <button className="icon-button" onClick={closeContractReview} title="Close review">
              ×
            </button>
          </div>

          {contractReviewStatus === "building" && (
            <div className="contract-review-state">
              <FileSignature size={24} />
              <strong>Building filled contract...</strong>
              <span>Applying buyer name, escrow/title fields, signature, and cursive initials.</span>
            </div>
          )}

          {contractReviewStatus === "error" && (
            <div className="contract-review-state error">
              <FileText size={24} />
              <strong>Preview failed</strong>
              <span>{contractReviewError}</span>
            </div>
          )}

          {contractReview && (() => {
            const propertyMemory = memoryForProperty(contractReview.property);
            const alreadyOffered = propertyMemory.length > 0;
            const offerMemoryTitle = alreadyOffered
              ? `Already sent ${propertyMemory.length} offer${propertyMemory.length === 1 ? "" : "s"} to this address/MLS/APN. Latest: ${new Date(propertyMemory[0].sentAt).toLocaleString()}`
              : "No prior sends remembered for this address/MLS/APN";
            return (
            <>
              <div className="contract-review-meta">
                <span>{currency.format(contractReview.offer.price)}</span>
                <span>{currency.format(contractReview.offer.emd)} EMD</span>
                <span>{contractReview.offer.inspectionDays} day inspection</span>
                <span>{contractReview.offer.closingDays} day close</span>
              </div>
              <iframe className="contract-review-frame" src={contractReview.url} title="Filled contract PDF preview" />
              <div className="contract-review-actions">
                <button className="fire-button compact-fire" onClick={() => void openSendPreview(contractReview.property, contractReview.buyer, "gohighlevel", contractReview.offer)} disabled={integrationStatus === "sending"}>
                  <Send size={17} /> GHL preview
                </button>
                {alreadyOffered && (
                  <span className="offer-memory-dot" title={offerMemoryTitle} aria-label={offerMemoryTitle}>
                    <AlertTriangle size={12} />
                  </span>
                )}
                <button className="secondary" onClick={() => void openSendPreview(contractReview.property, contractReview.buyer, "gmail", contractReview.offer)} title={offerMemoryTitle}>
                  <Mail size={17} /> Gmail preview
                </button>
                <a className="primary" href={contractReview.url} download={contractReview.fileName}>
                  <Download size={17} /> Download reviewed PDF
                </a>
                <button className="secondary" onClick={closeContractReview}>
                  <CheckCircle2 size={17} /> Looks good
                </button>
              </div>
              {integrationStatus !== "idle" && <span className={integrationStatus === "error" ? "inline-error" : "inline-status"}>{integrationMessage}</span>}
            </>
            );
          })()}
        </aside>
      )}

      {!contractReview && integrationStatus !== "idle" && (
        <div className={`integration-toast ${integrationStatus}`}>
          <strong>{integrationStatus === "sending" ? "Sending" : integrationStatus === "sent" ? "Sent" : "Integration issue"}</strong>
          <span>{integrationMessage}</span>
        </div>
      )}
    </main>
  );
}

function titleForView(view: string) {
  const labels: Record<string, string> = {
    queue: "Work today's offer queue",
    offers: "Audit sent offers and CRM handoff",
    properties: "Load target MLS listings",
    buyers: "Manage buyers and proof of funds",
    templates: "Map contracts to offer data",
    emails: "Write agent outreach templates",
    automation: "Define the South Florida buy box",
    setup: "Configure the offer machine",
  };
  return labels[view] ?? "OfferFlow";
}

function workflowLauncherIcon(kind: WorkflowLauncherKind) {
  const size = 15;
  switch (kind) {
    case "sheet":
      return <ClipboardList size={size} />;
    case "rpr":
      return <Home size={size} />;
    case "chatgpt":
      return <BadgeDollarSign size={size} />;
    case "zillow":
      return <Search size={size} />;
    case "offerflow-live":
      return <Send size={size} />;
    case "offerflow-local":
      return <Database size={size} />;
    default:
      return <ArrowRight size={size} />;
  }
}

function nextFollowUpDate(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <article className="metric">
      <div>{icon}</div>
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}

function EmptyState({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="empty-state">
      <CheckCircle2 size={20} />
      <strong>{title}</strong>
      <span>{detail}</span>
    </div>
  );
}

function Label({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label>
      <span>{label}</span>
      {children}
    </label>
  );
}

function SystemPanel({ settings }: { settings: AppSettings }) {
  return (
    <aside className="panel">
      <div className="panel-head">
        <div>
          <p>Integration map</p>
          <h2>Cheap build path</h2>
        </div>
      </div>
      <div className="stack-list">
        <span>{settings.mlsSource}</span>
        <span>PDF.co or DocSpring fill</span>
        <span>In-app adopted signature overlay</span>
        <span>Postmark from {settings.sabrinaEmail}</span>
        <span>GHL/CRM follow-up workflow</span>
      </div>
    </aside>
  );
}

function PdfPagePreview({ pdfUrl, pageNumber, templateName }: { pdfUrl?: string; pageNumber: number; templateName: string }) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const [renderState, setRenderState] = React.useState<"idle" | "loading" | "ready" | "error">("idle");

  React.useEffect(() => {
    let cancelled = false;
    let renderTask: { cancel: () => void; promise: Promise<unknown> } | undefined;

    async function renderPage() {
      if (!pdfUrl || !canvasRef.current) {
        setRenderState("idle");
        return;
      }

      setRenderState("loading");
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.mjs", import.meta.url).toString();

        const loadingTask = pdfjs.getDocument(pdfUrl);
        const pdf = await loadingTask.promise;
        const page = await pdf.getPage(pageNumber);
        const baseViewport = page.getViewport({ scale: 1 });
        const scale = Math.min(612 / baseViewport.width, 792 / baseViewport.height);
        const viewport = page.getViewport({ scale });
        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;

        const context = canvas.getContext("2d");
        if (!context) throw new Error("Could not create PDF preview canvas.");
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;
        context.clearRect(0, 0, canvas.width, canvas.height);

        renderTask = page.render({ canvas, canvasContext: context, viewport });
        await renderTask.promise;
        if (!cancelled) setRenderState("ready");
      } catch (error) {
        if (!cancelled) {
          console.error(error);
          setRenderState("error");
        }
      }
    }

    void renderPage();

    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [pageNumber, pdfUrl]);

  return (
    <>
      <canvas className="pdf-canvas-underlay" ref={canvasRef} />
      {renderState !== "ready" && (
        <div className="pdf-page-fallback">
          <span>{templateName}</span>
          <strong>Page {pageNumber}</strong>
          <small>{renderState === "loading" ? "Loading PDF page..." : "PDF preview did not load."}</small>
        </div>
      )}
    </>
  );
}

function OfferPacketPanel({
  offer,
  properties,
  buyers,
  offerMemory,
  onCopy,
  onDownload,
  onDownloadPdf,
  onReviewPdf,
  onPreviewSend,
}: {
  offer?: Offer;
  properties: Property[];
  buyers: Buyer[];
  offerMemory: OfferMemory[];
  onCopy: (property: Property, buyer: Buyer, offer: Offer) => void;
  onDownload: (property: Property, buyer: Buyer, offer: Offer) => void;
  onDownloadPdf: (property: Property, buyer: Buyer, offer: Offer) => Promise<void>;
  onReviewPdf: (property: Property, buyer: Buyer, offer: Offer) => Promise<void>;
  onPreviewSend: (property: Property, buyer: Buyer, channel: "gmail" | "gohighlevel", offer?: Offer) => Promise<void>;
}) {
  if (!offer) {
    return (
      <aside className="panel">
        <div className="panel-head">
          <div>
            <p>Packet</p>
            <h2>No offers yet</h2>
          </div>
        </div>
      </aside>
    );
  }

  const property = properties.find((item) => item.id === offer.propertyId);
  const buyer = buyers.find((item) => item.id === offer.buyerId);
  if (!property || !buyer) return null;
  const keys = {
    addressKey: normalizeLookup([propertyStreetAddress(property), propertyUnitText(property), property.city, property.state ?? "FL", property.zip].filter(Boolean).join(", ")),
    mlsKey: normalizeLookup(property.mlsId),
    apnKey: normalizeLookup(property.apn),
  };
  const propertyMemory = offerMemory
    .filter(isTrackedMemory)
    .filter((record) => record.addressKey === keys.addressKey || (!!keys.mlsKey && record.mlsKey === keys.mlsKey) || (!!keys.apnKey && record.apnKey === keys.apnKey))
    .sort((a, b) => b.sentAt.localeCompare(a.sentAt));
  const alreadyOffered = propertyMemory.length > 0;
  const offerMemoryTitle = alreadyOffered
    ? `Already sent ${propertyMemory.length} offer${propertyMemory.length === 1 ? "" : "s"} to this address/MLS/APN. Latest: ${new Date(propertyMemory[0].sentAt).toLocaleString()}`
    : "No prior sends remembered for this address/MLS/APN";

  return (
    <aside className="panel packet-panel">
      <div className="panel-head">
        <div>
          <p>Packet preview</p>
          <h2>{property.mlsId}</h2>
        </div>
        <span className={`pill ${offer.status}`}>{statusLabel(offer.status)}</span>
      </div>

      <div className="packet-sheet">
        <h3>Cash Offer Packet</h3>
        <span>{property.address}</span>
        <dl>
          <div>
            <dt>Buyer</dt>
            <dd>{buyer.entityName}</dd>
          </div>
          <div>
            <dt>Offer</dt>
            <dd>{currency.format(offer.price)}</dd>
          </div>
          <div>
            <dt>Price method</dt>
            <dd>{priceTypeLabel(offer.priceType)}</dd>
          </div>
          <div>
            <dt>EMD</dt>
            <dd>{currency.format(offer.emd)}</dd>
          </div>
          <div>
            <dt>Close</dt>
            <dd>{offer.closingDays} days</dd>
          </div>
          <div>
            <dt>Inspection</dt>
            <dd>{offer.inspectionDays} days</dd>
          </div>
          <div>
            <dt>Template</dt>
            <dd>{offer.template}</dd>
          </div>
          <div>
            <dt>Delivery</dt>
            <dd>{deliveryLabel(offer.deliveryChannel)}</dd>
          </div>
          <div>
            <dt>Email subject</dt>
            <dd>{offer.emailSubject ?? offerSubject(property)}</dd>
          </div>
          <div>
            <dt>MLS status</dt>
            <dd>{statusLabel(property.status)}</dd>
          </div>
          <div>
            <dt>DOM</dt>
            <dd>{property.dom}</dd>
          </div>
          <div>
            <dt>Signature</dt>
            <dd>{buyer.signature || buyer.signer}</dd>
          </div>
          <div>
            <dt>Follow-up</dt>
            <dd>{offer.followUpAt || "Not set"}</dd>
          </div>
        </dl>
      </div>

      {offer.overrides && (
        <div className="email-preview">
          <div className="mini-head">
            <FileText size={16} />
            <strong>Override fields</strong>
          </div>
          <pre>{offer.overrides}</pre>
        </div>
      )}

      <div className="email-preview">
        <div className="mini-head">
          <Mail size={16} />
          <strong>Agent email</strong>
        </div>
        <pre>{offerEmail(property, buyer, offer)}</pre>
      </div>

      <div className="packet-actions">
        <button className="primary" onClick={() => onCopy(property, buyer, offer)}>
          <Copy size={17} /> Copy email
        </button>
        <button className="secondary" onClick={() => onDownload(property, buyer, offer)}>
          <Download size={17} /> Packet
        </button>
        <button className="secondary" onClick={() => void onReviewPdf(property, buyer, offer)}>
          <Eye size={17} /> Review PDF
        </button>
        <button className="secondary" onClick={() => void onPreviewSend(property, buyer, "gohighlevel", offer)}>
          <Send size={17} /> GHL
        </button>
        {alreadyOffered && (
          <span className="offer-memory-dot" title={offerMemoryTitle} aria-label={offerMemoryTitle}>
            <AlertTriangle size={12} />
          </span>
        )}
        <button className="secondary" onClick={() => void onPreviewSend(property, buyer, "gmail", offer)} title={offerMemoryTitle}>
          <Mail size={17} /> Gmail
        </button>
        <button className="secondary" onClick={() => void onDownloadPdf(property, buyer, offer)}>
          <FileSignature size={17} /> PDF
        </button>
      </div>

      <div className="need-list">
        <div className="mini-head">
          <CalendarDays size={16} />
          <strong>Needed for real PDF send</strong>
        </div>
        <span>FAR/BAR AS IS PDF</span>
        <span>Adopted buyer signature</span>
        <span>Signature coordinates calibrated on the PDF</span>
        <span>Sender sending email/domain</span>
      </div>
    </aside>
  );
}

createRoot(document.getElementById("root")!).render(
  <OfferFlowErrorBoundary>
    <App />
  </OfferFlowErrorBoundary>,
);
