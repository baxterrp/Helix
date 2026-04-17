import { request } from "undici";
import type { Paper } from "@helix/types";

const EUTILS = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils";

export interface PubMedSearchOptions {
  query: string;
  maxResults?: number;
  apiKey?: string;
}

interface ESearchResponse {
  esearchresult?: {
    idlist?: string[];
    count?: string;
  };
}

interface ESummaryAuthor {
  name?: string;
  authtype?: string;
}

interface ESummaryArticleId {
  idtype?: string;
  value?: string;
}

interface ESummaryItem {
  title?: string;
  source?: string;
  fulljournalname?: string;
  pubdate?: string;
  authors?: ESummaryAuthor[];
  articleids?: ESummaryArticleId[];
}

interface ESummaryResponse {
  result?: Record<string, ESummaryItem | string[]>;
}

export async function searchPubMed(opts: PubMedSearchOptions): Promise<Paper[]> {
  const { query, maxResults = 20 } = opts;
  const apiKey = opts.apiKey ?? process.env.NCBI_API_KEY;

  const searchUrl = new URL(`${EUTILS}/esearch.fcgi`);
  searchUrl.searchParams.set("db", "pubmed");
  searchUrl.searchParams.set("term", query);
  searchUrl.searchParams.set("retmax", String(maxResults));
  searchUrl.searchParams.set("retmode", "json");
  searchUrl.searchParams.set("sort", "pub_date");
  if (apiKey) searchUrl.searchParams.set("api_key", apiKey);

  const searchRes = await request(searchUrl.toString());
  if (searchRes.statusCode >= 400) {
    throw new Error(`PubMed esearch failed: HTTP ${searchRes.statusCode}`);
  }
  const searchData = (await searchRes.body.json()) as ESearchResponse;
  const ids = searchData.esearchresult?.idlist ?? [];
  if (ids.length === 0) return [];

  const summaryUrl = new URL(`${EUTILS}/esummary.fcgi`);
  summaryUrl.searchParams.set("db", "pubmed");
  summaryUrl.searchParams.set("id", ids.join(","));
  summaryUrl.searchParams.set("retmode", "json");
  if (apiKey) summaryUrl.searchParams.set("api_key", apiKey);

  const summaryRes = await request(summaryUrl.toString());
  if (summaryRes.statusCode >= 400) {
    throw new Error(`PubMed esummary failed: HTTP ${summaryRes.statusCode}`);
  }
  const summaryData = (await summaryRes.body.json()) as ESummaryResponse;
  const result = summaryData.result ?? {};

  return ids.map((id): Paper => {
    const raw = result[id];
    const item: ESummaryItem = raw && !Array.isArray(raw) ? raw : {};
    const doi = item.articleids?.find((a) => a.idtype === "doi")?.value;
    return {
      pmid: id,
      doi,
      title: item.title ?? "",
      authors: (item.authors ?? [])
        .filter((a) => a.authtype !== "CollectiveName" || a.name)
        .map((a) => a.name ?? "")
        .filter(Boolean),
      journal: item.fulljournalname ?? item.source,
      pubDate: item.pubdate,
      source: "pubmed",
      url: `https://pubmed.ncbi.nlm.nih.gov/${id}/`,
    };
  });
}
