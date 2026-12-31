export type Severity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "INFO";

export type VulnerabilityKind =
  | "reentrancy"
  | "unchecked_external_call"
  | "access_control"
  | "missing_zero_address_check";

export type ParseMode = "ast" | "heuristic";

/** Static-analysis finding produced before LLM enrichment. */
export interface StaticFinding {
  id: string;
  kind: VulnerabilityKind;
  title: string;
  severity: Severity;
  swcId?: string;
  line: number;
  endLine?: number;
  functionName: string;
  codeSnippet: string;
  lineContext?: string;
  description: string;
  suggestedFixHint: string;
}

export interface ParsedParam {
  type: string;
  name: string;
}

/** Function IR shared by AST extraction and heuristic fallback. */
export interface FunctionIR {
  name: string;
  kind: "function" | "constructor" | "fallback" | "receive";
  params: ParsedParam[];
  modifiers: string[];
  visibility: "public" | "external" | "internal" | "private" | "default";
  mutability: "payable" | "view" | "pure" | "nonpayable";
  body: string;
  bodyStart: number;
  startLine: number;
  endLine: number;
  hasExternalCall?: boolean;
  hasStateWrite?: boolean;
  contractName?: string;
}

export interface AstFunctionSummary {
  name: string;
  kind: FunctionIR["kind"];
  visibility: FunctionIR["visibility"];
  modifiers: string[];
  params: ParsedParam[];
  hasExternalCall: boolean;
  hasStateWrite: boolean;
  startLine: number;
  endLine: number;
}

export interface ScanContext {
  rawSource: string;
  strippedSource: string;
  functions: FunctionIR[];
  findings: StaticFinding[];
  parseMode: ParseMode;
  astSummaries: AstFunctionSummary[];
  parseError?: string;
}

export interface EnrichedVulnerability {
  title: string;
  severity: Severity;
  line: number;
  description: string;
  suggested_fix: string;
}

export interface EnrichedScanResult {
  overall_score: number;
  summary: string;
  vulnerabilities: EnrichedVulnerability[];
  static_findings?: StaticFinding[];
  llm_status: "ok" | "skipped_no_key" | "timeout" | "parse_error" | "rate_limited" | "error";
  parse_mode?: ParseMode;
  source_code?: string;
}

export interface FetchedContract {
  address: string;
  chainId: number;
  chainName: string;
  contractName: string;
  compilerVersion: string;
  files: Record<string, string>;
  sourceCode: string;
  proxy?: boolean;
  implementation?: string;
}
