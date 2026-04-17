import { request } from "undici";
import type { Trial } from "@helix/types";

const CT_API = "https://clinicaltrials.gov/api/v2";

interface CtStudyResponse {
  protocolSection?: {
    identificationModule?: {
      nctId?: string;
      briefTitle?: string;
      officialTitle?: string;
    };
    statusModule?: {
      overallStatus?: string;
      lastUpdatePostDateStruct?: { date?: string };
      startDateStruct?: { date?: string };
      completionDateStruct?: { date?: string };
    };
    sponsorCollaboratorsModule?: {
      leadSponsor?: { name?: string };
    };
    designModule?: {
      phases?: string[];
    };
    conditionsModule?: {
      conditions?: string[];
    };
    armsInterventionsModule?: {
      interventions?: { name?: string; type?: string }[];
    };
  };
}

export async function getTrialStatus(nctId: string): Promise<Trial | null> {
  const id = nctId.trim().toUpperCase();
  if (!/^NCT\d{8}$/.test(id)) {
    throw new Error(`Invalid NCT ID: ${nctId} (expected format NCT12345678)`);
  }

  const url = `${CT_API}/studies/${encodeURIComponent(id)}?format=json`;
  const res = await request(url);
  if (res.statusCode === 404) return null;
  if (res.statusCode >= 400) {
    throw new Error(`ClinicalTrials.gov returned HTTP ${res.statusCode}`);
  }

  const data = (await res.body.json()) as CtStudyResponse;
  const proto = data.protocolSection ?? {};
  const ident = proto.identificationModule ?? {};
  const status = proto.statusModule ?? {};
  const sponsor = proto.sponsorCollaboratorsModule ?? {};
  const design = proto.designModule ?? {};
  const cond = proto.conditionsModule ?? {};
  const arms = proto.armsInterventionsModule ?? {};

  return {
    nctId: ident.nctId ?? id,
    title: ident.briefTitle ?? ident.officialTitle ?? "",
    phase: design.phases?.join("/") || undefined,
    status: status.overallStatus,
    sponsor: sponsor.leadSponsor?.name,
    conditions: cond.conditions ?? [],
    interventions: (arms.interventions ?? []).map((i) => i.name ?? "").filter(Boolean),
    lastUpdate: status.lastUpdatePostDateStruct?.date,
    startDate: status.startDateStruct?.date,
    completionDate: status.completionDateStruct?.date,
    url: `https://clinicaltrials.gov/study/${id}`,
  };
}
