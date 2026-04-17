#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { searchPubMed, getTrialStatus } from "@helix/data-sources";

const SERVER_NAME = "helix";
const SERVER_VERSION = "0.1.0";

const server = new McpServer({
  name: SERVER_NAME,
  version: SERVER_VERSION,
});

server.tool(
  "ping",
  "Health check. Returns the Helix MCP server name, version, and current timestamp. Use to verify the connection is live.",
  {},
  async () => ({
    content: [
      {
        type: "text",
        text: JSON.stringify(
          {
            ok: true,
            server: SERVER_NAME,
            version: SERVER_VERSION,
            timestamp: new Date().toISOString(),
          },
          null,
          2,
        ),
      },
    ],
  }),
);

server.tool(
  "search_pubmed",
  "Search PubMed for peer-reviewed biomedical papers. Returns title, authors, journal, PMID, DOI, publication date, and URL. Use for any question about published biomedical literature, especially longevity, aging, senescence, and clinical research.",
  {
    query: z
      .string()
      .min(1)
      .describe(
        "Natural-language or PubMed-syntax query (e.g. 'senolytics AND aging[MeSH]')",
      ),
    max_results: z
      .number()
      .int()
      .min(1)
      .max(100)
      .optional()
      .describe("Maximum papers to return (1-100, default 20)"),
  },
  async ({ query, max_results }) => {
    const papers = await searchPubMed({ query, maxResults: max_results });
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({ count: papers.length, papers }, null, 2),
        },
      ],
    };
  },
);

server.tool(
  "get_trial_status",
  "Look up a clinical trial on ClinicalTrials.gov by NCT ID. Returns phase, status, sponsor, conditions, interventions, start/completion dates, and last-update date.",
  {
    nct_id: z
      .string()
      .regex(/^NCT\d{8}$/i, "Expected format: NCT12345678")
      .describe("ClinicalTrials.gov identifier, e.g. NCT04567890"),
  },
  async ({ nct_id }) => {
    const trial = await getTrialStatus(nct_id);
    return {
      content: [
        {
          type: "text",
          text: trial
            ? JSON.stringify(trial, null, 2)
            : `No trial found with ID ${nct_id}`,
        },
      ],
    };
  },
);

const transport = new StdioServerTransport();
await server.connect(transport);
