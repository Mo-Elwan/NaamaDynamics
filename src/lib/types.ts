export type BeneficiaryType =
  | "INDIVIDUAL"
  | "BUSINESS"
  | "GOVERNMENT"
  | "VISITOR"
  | "VOLUNTARY";

export const ALL_BENEFICIARY_TYPES: BeneficiaryType[] = [
  "INDIVIDUAL",
  "BUSINESS",
  "GOVERNMENT",
  "VISITOR",
  "VOLUNTARY",
];

export const BENEFICIARY_LABELS: Record<BeneficiaryType, string> = {
  INDIVIDUAL: "أفراد",
  BUSINESS: "قطاع أعمال",
  GOVERNMENT: "جهات حكومية",
  VISITOR: "زوار المملكة",
  VOLUNTARY: "الجمعيات التطوعية",
};

export type FieldType =
  | "text"
  | "textarea"
  | "number"
  | "date"
  | "time"
  | "datetime"
  | "select"
  | "dynamic_select"
  | "checkbox"
  | "file"
  | "integration_display"
  | "map";

export interface MapCoordinate {
  lat: number;
  lng: number;
  label?: string;
}

export interface AnswerOption {
  labelAr: string;
  labelEn?: string;
  code?: string;
  weight?: number;
  hidden?: boolean;
}

export interface FormField {
  id: string;
  key: string; // Used in WSO2 mapping e.g. {{form.factory_name}}
  label: string;
  labelEn?: string;
  description?: string;
  descriptionEn?: string;
  type: FieldType;
  required: boolean;
  hidden?: boolean;
  ssoMapping?: string; // e.g. "nationalId" | "fullName" | "email" | "phone" | "crNumber" | "orgName"
  placeholder?: string;
  helperText?: string;
  options?: string[]; // Simple static select options
  answerOptions?: AnswerOption[]; // Rich bilingual options (from السؤال.png)
  colSpan?: 1 | 2 | 3;
  // For dynamic_select (Lookup or WSO2)
  dynamicSourceType?: "LOOKUP" | "WSO2";
  lookupCategory?: string; // e.g. "regions" | "governorates" | "branches" | "activities"
  dependsOnFieldKey?: string; // e.g. "region" -> filters governorates by selected region
  // For WSO2 dynamic_select or integration_display (read-only)
  readonlySourceType?: "WSO2" | "SSO";
  integrationEndpoint?: string;
  integrationConnectorId?: string;
  integrationResponsePath?: string; // e.g. "data.crStatus" or "data.items"
  integrationTriggerFieldKey?: string; // re-fetch when this field changes
  // For text field validation & max length (capped at 255)
  validationPreset?: string; // NONE | EMAIL | SA_MOBILE | SA_NATIONAL_ID | SA_CR_NUMBER | SA_UNIFIED_NO | SA_IBAN | ARABIC_ONLY | ENGLISH_ONLY | NUMBERS_ONLY | URL | CUSTOM
  customRegex?: string;
  validationMessage?: string;
  maxLength?: number;
  // For map field
  allowMultipleCoords?: boolean;
  // For fields inside a repeatable section: prevent duplicate values across rows
  preventDuplicate?: boolean;
  isActive?: boolean;
}

export interface FormSection {
  id: string;
  title: string;
  description: string;
  isRepeatable?: boolean;
  addButtonLabel?: string;
  isActive?: boolean;
  fields: FormField[];
}

export interface FormStep {
  id: string;
  title: string;
  isActive?: boolean;
  sections: FormSection[];
}

export type WorkflowStepType = "HUMAN" | "WSO2";

export interface WorkflowStepDef {
  id: string;
  name: string;
  type: WorkflowStepType;
  // For HUMAN step
  assignedRole?: string;
  description?: string;
  allowReturn?: boolean;
  // For WSO2 step
  connectorId?: string;
  connectorName?: string;
  endpointPath?: string;
  httpMethod?: string;
  requestTemplate?: string;
  responseMapping?: Array<{
    sourcePath: string;
    targetKey: string;
    label: string;
  }>;
}

export interface Wso2ResponseMap {
  sourcePath: string;
  targetKey: string;
  label: string;
}

export interface NafathSession {
  nationalId: string;
  fullName: string;
  accountType: BeneficiaryType;
  email: string;
  phone: string;
  orgName?: string;
  crNumber?: string;
  address: string;
  authenticatedAt: string;
}

export type RuleConditionSource = "FIELD" | "APPLICANT_TYPE";

export type RuleOperator =
  | "equals"
  | "not_equals"
  | "contains"
  | "not_contains"
  | "in"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "is_empty"
  | "is_not_empty";

export interface BusinessRuleCondition {
  id: string;
  source: RuleConditionSource;
  fieldKey: string;
  operator: RuleOperator;
  value: string;
}

export type RuleTrigger =
  | "ON_LOAD"
  | "ON_FIELD_CHANGE"
  | "ON_STEP_NEXT"
  | "BEFORE_SUBMIT"
  | "AFTER_SUBMIT";

export type RuleActionType =
  | "SHOW"
  | "HIDE"
  | "SET_REQUIRED"
  | "SET_OPTIONAL"
  | "DISABLE"
  | "ENABLE"
  | "SET_VALUE"
  | "CALCULATE"
  | "CLEAR_VALUE"
  | "SHOW_ERROR"
  | "SHOW_WARNING"
  | "CALL_API";

export type RuleTargetType = "SECTION" | "FIELD" | "STEP";

export interface ApiResponseFieldMapping {
  sourcePath: string; // e.g. "data.ownerName" or "data.animals"
  targetKey: string; // field key, repeatable section id, or output key
  targetKind?: "FIELD" | "REPEATABLE_SECTION" | "OUTPUT";
  label?: string; // display label when saved to integrationOutputs
}

export interface ApiCallConfig {
  connectorId?: string;
  endpointPath: string;
  httpMethod?: "POST" | "GET";
  requestBodyTemplate?: string;
  successPath?: string; // e.g. "data.valid" or "data.eligible"
  successValue?: string; // default "true"
  errorMessagePath?: string; // e.g. "data.errorMessage"
  fallbackErrorMessage?: string;
  onFailurePolicy: "BLOCK" | "WARN_ONLY";
  responseMappings: ApiResponseFieldMapping[];
}

export interface BusinessRuleAction {
  id: string;
  type: RuleActionType;
  targetType: RuleTargetType;
  targetId: string;
  value?: string;
  apiConfig?: ApiCallConfig;
}

export interface BusinessRule {
  id: string;
  name: string;
  description?: string;
  enabled: boolean;
  trigger?: RuleTrigger; // defaults to "ON_FIELD_CHANGE"
  triggerStepId?: string; // optional step filter for ON_STEP_NEXT
  triggerFieldKey?: string; // optional field filter for ON_FIELD_CHANGE CALL_API
  logic: "AND" | "OR";
  conditions: BusinessRuleCondition[];
  actions: BusinessRuleAction[];
}

export interface ParsedService {
  id: string;
  code: string;
  name: string;
  nameEn?: string;
  description: string;
  overview: string;
  processingMechanism: string;
  beneficiaryTypes: BeneficiaryType[];
  tags: string[];
  slaDuration: string;
  responseTime: string;
  fees: string;
  launchDate: string;
  requiredDocs: string[];
  terms: string[];
  formSchema: FormStep[];
  businessRules: BusinessRule[];
  workflowSteps: WorkflowStepDef[];
  systemId?: string | null;
  subGroupId?: string | null;
  workflowId?: string | null;
  system?: { id: string; code: string; nameAr: string } | null;
  subGroup?: { id: string; code: string; nameAr: string } | null;
  workflow?: { id: string; code: string; nameAr: string } | null;
  issueCertificate?: boolean;
  eligibilityRules?: ServiceEligibilityConfig;
  status: "DRAFT" | "PUBLISHED";
  version: number;
  createdAt: string;
  updatedAt: string;
  _count?: { requests: number };
}

export interface ServiceGeneralRuleBinding {
  ruleCode: string;
  enabled: boolean;
  minAge?: number;
  nationalityMode?: "ALL" | "SPECIFIC";
  allowedNationalities?: string[];
  requireCrActivity?: boolean;
  allowedIsicCodes?: string[];
  allowConcurrentInProgress?: boolean;
  allowMultipleDrafts?: boolean;
  draftExpireDays?: number;
  notifyBeforeDraftDelete?: boolean;
  notifyBeforeDraftDeleteDays?: number;
  customConditionAr?: string;
}

export interface ServicePrerequisiteRule {
  enabled: boolean;
  requiredServiceIds: string[];
  matchMode: "ANY" | "ALL";
  customConditionAr?: string;
}

export type ServiceFeeCalculationMode =
  | "FIXED"
  | "FIELD_VALUE"
  | "LOOKUP_TABLE"
  | "API";

export type ServicePaymentTiming =
  | "PAY_AFTER_SUBMIT"
  | "PAY_BEFORE_SUBMIT";

export interface ServiceFeeMappingEntry {
  value: string;
  label?: string;
  amount: number;
}

export interface ServiceFeeConfig {
  enabled: boolean;
  mode: ServiceFeeCalculationMode;
  paymentTiming: ServicePaymentTiming;
  currency?: string;
  // FIXED
  fixedAmount?: number;
  // FIELD_VALUE (based on a form field)
  sourceFieldKey?: string;
  fieldInputMode?: "MAP" | "DIRECT_NUMBER" | "UNIT_RATE";
  unitRate?: number;
  fieldValueMap?: ServiceFeeMappingEntry[];
  defaultAmount?: number;
  // LOOKUP_TABLE (pick a LookupTable + screen field + amount per item code)
  lookupTableCode?: string;
  lookupFieldKey?: string;
  lookupAmountMap?: Record<string, number>;
  // API (calculate fee via WSO2 connector / endpoint)
  apiConnectorId?: string;
  apiEndpointPath?: string;
  apiHttpMethod?: "POST" | "GET";
  apiRequestBodyTemplate?: string;
  apiResponseAmountPath?: string;
  apiDescription?: string;
}

export interface ServiceEligibilityConfig {
  generalRules: ServiceGeneralRuleBinding[];
  prerequisiteService?: ServicePrerequisiteRule;
  serviceFee?: ServiceFeeConfig;
}

export interface GeneralRuleTypeConfig {
  conditionAr: string;
  wso2Endpoint?: string | null;
}

export interface GeneralRuleItem {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  description: string;
  category: string;
  beneficiaryScope: string;
  allowedBeneficiaries: BeneficiaryType[];
  typeConfigs: Partial<Record<BeneficiaryType, GeneralRuleTypeConfig>>;
  paramType: "NONE" | "MIN_AGE" | "NATIONALITIES" | "ISIC_CODES" | "ALLOW_BOOLEAN" | "DRAFT_EXPIRATION";
  defaultParams: Record<string, unknown>;
  individualConditionAr: string;
  businessConditionAr: string;
  individualWso2Endpoint?: string | null;
  businessWso2Endpoint?: string | null;
  isBuiltIn: boolean;
  isActive: boolean;
  sortOrder: number;
}

export interface EligibilityCheckItemResult {
  key: string;
  title: string;
  conditionText: string;
  passed: boolean;
  details: string;
  source: string;
}

export interface EligibilityCheckResponse {
  eligible: boolean;
  applicantType: BeneficiaryType;
  items: EligibilityCheckItemResult[];
}

export type StageFieldType =
  | "text"
  | "textarea"
  | "number"
  | "date"
  | "time"
  | "datetime"
  | "select"
  | "checkbox"
  | "file"
  | "map"
  | "group_user";

export interface StageFormField {
  id: string;
  key: string;
  label: string;
  type: StageFieldType;
  required: boolean;
  options?: string[];
  groupId?: string; // for type === "group_user"
  assignNextStage?: boolean; // optional dynamic assignment to selected employee
  visibleToBeneficiary?: boolean; // show this internal field value to external beneficiary (e.g. visit date)
  placeholder?: string;
}

export interface StageFormSubmission {
  stageCode: string;
  stageName: string;
  actorName: string;
  submittedAt: string;
  fields: Array<{
    key: string;
    label: string;
    type: StageFieldType;
    value: unknown;
    visibleToBeneficiary?: boolean;
  }>;
}

export type NotificationChannel = "IN_APP" | "SMS" | "EMAIL";

export type NotificationRecipientType =
  | "BENEFICIARY"
  | "STAGE_GROUP"
  | "ASSIGNED_USER"
  | "CUSTOM";

export interface StageNotificationRule {
  id: string;
  enabled: boolean;
  recipientType: NotificationRecipientType;
  channels: NotificationChannel[];
  titleTemplate: string;
  bodyTemplate: string;
  customTarget?: string;
}

export interface NotificationLogItem {
  id: string;
  requestId: string | null;
  requestNumber: string | null;
  audience: "BENEFICIARY" | "EMPLOYEE";
  recipientName: string;
  recipientTarget: string;
  channel: NotificationChannel;
  title: string;
  message: string;
  stageCode: string | null;
  stageName: string | null;
  isRead: boolean;
  status: string;
  createdAt: string;
}

export type BeneficiaryStatus =
  | "DRAFT"
  | "UNDER_REVIEW"
  | "RETURNED_TO_BENEFICIARY"
  | "AWAITING_PAYMENT"
  | "COMPLETED";

export const BENEFICIARY_STATUS_META: Record<
  BeneficiaryStatus,
  { label: string; bg: string; text: string; dot: string }
> = {
  DRAFT: {
    label: "مسودة",
    bg: "bg-slate-100 border border-slate-300",
    text: "text-slate-700",
    dot: "bg-slate-500",
  },
  UNDER_REVIEW: {
    label: "تحت الإجراء",
    bg: "bg-sky-50 border border-sky-200",
    text: "text-sky-800",
    dot: "bg-sky-500",
  },
  RETURNED_TO_BENEFICIARY: {
    label: "تم إرجاع الطلب للمستفيد",
    bg: "bg-amber-50 border border-amber-200",
    text: "text-amber-800",
    dot: "bg-amber-500",
  },
  AWAITING_PAYMENT: {
    label: "بانتظار الدفع",
    bg: "bg-violet-50 border border-violet-200",
    text: "text-violet-800",
    dot: "bg-violet-500",
  },
  COMPLETED: {
    label: "الطلب مكتمل",
    bg: "bg-[#1B8354]",
    text: "text-white",
    dot: "bg-white",
  },
};

export interface ParsedRequest {
  id: string;
  requestNumber: string;
  serviceId: string;
  serviceName: string;
  serviceVersion: number;
  systemId?: string | null;
  applicantName: string;
  applicantNationalId: string;
  applicantType: BeneficiaryType;
  applicantEmail: string;
  applicantPhone: string;
  applicantOrgName: string | null;
  applicantCrNumber: string | null;
  applicantAddress: string | null;
  termsAcceptedAt: string;
  formData: Record<string, unknown>;
  formSchemaSnapshot: FormStep[];
  businessRulesSnapshot: BusinessRule[];
  workflowSnapshot: WorkflowStepDef[];
  integrationOutputs: Record<string, { label: string; value: unknown; stepName: string }>;
  stageFormData: Record<string, StageFormSubmission>;
  assignedToUser?: string | null;
  currentStepIndex: number;
  currentStageCode?: string | null;
  currentStageName?: string | null;
  status:
    | "DRAFT"
    | "IN_PROGRESS"
    | "RETURNED_FOR_EDIT"
    | "ON_HOLD"
    | "INTEGRATION_FAILED"
    | "COMPLETED"
    | "REJECTED";
  beneficiaryStatus: BeneficiaryStatus;
  returnReason: string | null;
  finalOutcomeLabel?: string | null;
  finalDecisionMessage?: string | null;
  paymentAmount?: number | null;
  paymentInvoiceNo?: string | null;
  paymentStatus?: string | null;
  paymentRef?: string | null;
  paidAt?: string | null;
  certificateNumber?: string | null;
  certificateIssuedAt?: string | null;
  certificateExpiresAt?: string | null;
  createdAt: string;
  updatedAt: string;
  logs?: Array<{
    id: string;
    stepIndex: number;
    stepName: string;
    stepType: string;
    actorName: string;
    actorRole: string;
    action: string;
    comment: string | null;
    payloadSnapshot: string | null;
    createdAt: string;
  }>;
}

export const REQUEST_STATUS_META: Record<
  ParsedRequest["status"],
  { label: string; bg: string; text: string; dot: string }
> = {
  DRAFT: {
    label: "مسودة",
    bg: "bg-slate-100 border border-slate-300",
    text: "text-slate-700",
    dot: "bg-slate-500",
  },
  IN_PROGRESS: {
    label: "قيد المعالجة",
    bg: "bg-sky-50 border border-sky-200",
    text: "text-sky-800",
    dot: "bg-sky-500",
  },
  RETURNED_FOR_EDIT: {
    label: "مُرجع للتعديل",
    bg: "bg-amber-50 border border-amber-200",
    text: "text-amber-800",
    dot: "bg-amber-500",
  },
  ON_HOLD: {
    label: "معلق مؤقتاً",
    bg: "bg-slate-100 border border-slate-300",
    text: "text-slate-700",
    dot: "bg-slate-500",
  },
  INTEGRATION_FAILED: {
    label: "فشل تكامل WSO2",
    bg: "bg-rose-50 border border-rose-200",
    text: "text-rose-800",
    dot: "bg-rose-500",
  },
  COMPLETED: {
    label: "الطلب مكتمل",
    bg: "bg-[#1B8354]",
    text: "text-white",
    dot: "bg-white",
  },
  REJECTED: {
    label: "الطلب مرفوض",
    bg: "bg-[#5A6570]",
    text: "text-white",
    dot: "bg-white",
  },
};
