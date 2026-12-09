export type AdminRecord = Record<string, unknown>;

export type AdminPagedResponse = {
  results: AdminRecord[];
  count?: number;
  page?: number;
  total_pages?: number;
};

export type AdminColumnFormat =
  | "text"
  | "badge"
  | "currency"
  | "date"
  | "rating"
  | "boolean";

export type AdminColumnDef = {
  key: string;
  label: string;
  /** Ordered dot-paths to resolve the displayed value (first non-empty wins). */
  paths: string[];
  format?: AdminColumnFormat;
  flex?: number;
  width?: number;
};

export type AdminFilterOption = {
  value: string;
  label: string;
};

export type AdminResourceDefinition = {
  title: string;
  singularTitle?: string;
  endpoint: string;
  description: string;
  method?: "GET" | "POST";
  responseType?: "list" | "summary";
  detailEndpoint?: string;
  approveEndpoint?: string;
  markReadEndpoint?: string;
  searchPlaceholder?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  /** Dot-paths checked in order for the card/row primary title. */
  titlePaths?: string[];
  /** Dot-paths checked in order for the secondary subtitle line. */
  subtitlePaths?: string[];
  /** Dot-path for primary status badge. */
  statusPath?: string;
  /** Additional dot-paths rendered as compact pills on cards. */
  badgePaths?: string[];
  /** Keys/paths formatted as INR currency (₹). */
  currencyPaths?: string[];
  /** Keys/paths formatted as readable dates. */
  datePaths?: string[];
  /** Keys/paths formatted as star ratings. */
  ratingPaths?: string[];
  /** Field dot-path used for client-side quick-filter chips. */
  filterPath?: string;
  /** Predefined filter options; if omitted and filterPath is set, options are derived from loaded items. */
  filterOptions?: AdminFilterOption[];
  /** Desktop table column layout. */
  columns?: AdminColumnDef[];
};
