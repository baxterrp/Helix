export type PaperSource =
  | "pubmed"
  | "biorxiv"
  | "medrxiv"
  | "europepmc"
  | "semanticscholar"
  | "crossref";

export interface Paper {
  pmid?: string;
  doi?: string;
  title: string;
  abstract?: string;
  authors: string[];
  journal?: string;
  pubDate?: string;
  source: PaperSource;
  url?: string;
}

export interface Trial {
  nctId: string;
  title: string;
  phase?: string;
  status?: string;
  sponsor?: string;
  conditions: string[];
  interventions: string[];
  lastUpdate?: string;
  startDate?: string;
  completionDate?: string;
  url?: string;
}

export interface Topic {
  id: number;
  name: string;
  query: string;
  refreshIntervalHours: number;
  lastRefreshed?: string;
  createdAt: string;
}
