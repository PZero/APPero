export type Lang = 'it' | 'en';
export type Localized = { it?: string; en?: string };

export interface Category {
  id: string;
  name: { it: string; en: string };
  order: number;
  parent?: string;
}

export type FindingLevel = 'blocking' | 'improve' | 'tip';
export interface Finding {
  id: string;
  area: string;
  level: FindingLevel;
  title: string;
  why: string;
  evidence: string;
  fix: string;
  docsUrl?: string;
}
export interface Check {
  id: string;
  trigger: string;
  releaseTag?: string;
  startedAt?: string;
  finishedAt?: string;
  rulesVersion: string;
  result: 'pass' | 'fail';
  score: number;
  areas: Record<string, { score: number }>;
  findings: Finding[];
}

export type AppStatus = 'discovered' | 'checking' | 'rejected' | 'in_review' | 'published' | 'suspended' | 'removed';

export interface AppDoc {
  id: string;
  orgId: string;
  slug: string;
  /** GitHub entrance only. Web-entrance apps have no `repo`. */
  repo?: { owner: string; name: string; id: number; url: string; defaultBranch: string };
  source?: { type: 'github'; owner: string; repo: string } | { type: 'web'; origin: string; startUrl: string; manifestUrl: string };
  url: string;
  status: AppStatus;
  listing: {
    name: string;
    shortName?: string;
    subtitle: Localized;
    description: Localized;
    category: string;
    secondaryCategory?: string;
    languages: string[];
    iconUrl: string;
    iconMaskable?: boolean;
    screenshots: { url: string; width: number; height: number; formFactor: 'narrow' | 'wide' }[];
    privacyPolicy?: string;
    support?: string;
    themeColor?: string;
    backgroundColor?: string;
  };
  release: { tag: string; name?: string; publishedAt?: string; notes?: Localized; url?: string };
  quality: { score: number; blocking: number; rulesVersion: string; checkedAt?: string; checkId?: string };
  review?: { decision: 'approved' | 'rejected'; notes: string; publicNote?: Localized; by: string; at?: string };
  createdAt?: string;
  updatedAt?: string;
  publishedAt?: string;
  checks?: Check[];
  orgName?: string;
  reviewRounds?: ReviewRounds;
}

// ---------- AI review rounds (docs/MODELLO-DATI.md, "Revisore AI") ----------
export type RoundStatus = 'queued' | 'awaiting_approval' | 'running' | 'done' | 'failed';
export type Outcome = 'pass' | 'improve' | 'blocking' | 'tip' | 'not_applicable' | 'needs_human';
export interface ReviewRounds {
  used: number;
  freeLimit: number;
  total?: number;
  resetAt?: string | null;
  latest?: { id: string; status: RoundStatus; appVersion?: string | null } | null;
}
export interface ReviewEvidence { type: 'screenshot' | 'network' | 'text' | 'dom'; ref: string; note: string }
export interface ReviewResult { id: string; area: string; outcome: Outcome; confidence: number; rationale: Localized; evidence: ReviewEvidence[] }
export interface ReviewShot { name: string; path: string; viewport?: string; caption?: string; width?: number; height?: number; bytes?: number }
export interface ReviewInventory {
  thirdPartyHosts?: { host: string; count: number; types?: string[] }[];
  cookiesBeforeConsent?: { name: string; domain: string; days: number | null }[];
  storageKeys?: { local?: string[]; session?: string[] };
  cookieBanner?: { detected: boolean; vendor?: string | null; hasReject?: boolean; hasAccept?: boolean; bannerAfterReload?: boolean | null };
  offline?: { works: boolean } | null;
  consoleErrors?: number;
}
export interface ReviewRound {
  id: string;
  number: number;
  cycleNumber?: number;
  free?: boolean;
  trigger?: string;
  status: RoundStatus;
  appVersion?: string | null;
  createdAt?: string;
  startedAt?: string | null;
  finishedAt?: string | null;
  approval?: { by: string; at: string };
  failReason?: string | null;
  results?: ReviewResult[];
  areaScores?: Record<string, number>;
  overall?: number | null;
  counts?: Partial<Record<Outcome, number>>;
  summary?: Localized;
  screenshots?: ReviewShot[];
  inventory?: ReviewInventory | null;
}

export interface Org {
  githubLogin?: string;
  name: string;
  type?: string;
  avatarUrl?: string;
}

export interface PublicData {
  config: { rulesVersion?: string; contentVersion?: number };
  categories: Category[];
  orgs: Record<string, Org>;
  apps: AppDoc[];
  source: 'firestore' | 'fixtures';
}
