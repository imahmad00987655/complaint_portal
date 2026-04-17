export interface ComplaintMeta {
  comment?: string;
  comment_date?: string;
  comment_time?: string;
  agent_name?: string;
  tagged_to?: string;
  timeline_date?: string;
  timeline_time?: string;
}

export interface Complaint {
  CmpNo: string;
  CName: string;
  Contact: string;
  Contact2?: string;
  CmpDate: string;
  Zone?: string;
  ProductType?: string;
  Gr_Price?: string;
  customerpayment?: string;
  custpaymamt_khi?: string;
  dealtext_payment?: string;
  dealtext?: string;
  Address?: string;
  qltytext: string;
  qltytext_khi?: string;
  sizetext: string;
  sizetext_khi?: string;
  cvrprice?: string;
  CurrentStatus: string;
  vRemarks1: string;
  meta?: Record<string, ComplaintMeta>[];
  /** Latest "Tagged To" from previous interactions (our comments), set when loading for export */
  latest_tagged_to?: string;
  /** Total count of interactions (comments) for this complaint */
  interaction_count?: number;
  /** Date (and time if available) of the first interaction */
  first_interaction_date?: string;
  /** Extra fields from 6004 callcenterreportdata (for detailed view only) */
  IssueInMatress?: string;
  DecisionManagement?: string;
}

export interface TaggedUser {
  code: number;
  fullName: string;
}

export interface CommentHistoryItem {
  id?: number; // Comment ID for database updates
  comment: string;
  timestamp: string;
  agent_name: string;
  tagged_to: string | null;
  timeline_date: string | null;
  timeline_time: string | null;
  countdown_seconds?: number | null; // Remaining seconds until deadline
}

