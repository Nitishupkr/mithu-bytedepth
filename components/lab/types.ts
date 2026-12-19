export type Research = {
  summary: string;
  angles: { name: string; why: string }[];
  hooks: string[];
  adPatterns: string[];
  avoid: string[];
  searchTerms: string[];
  sources: { title: string; url: string }[];
  grounded: boolean;
};

export type Beat = { time: string; line: string; onScreen: string; visual: string };
export type Script = { hooks: string[]; hook: number; beats: Beat[]; cta: string; caption: string; hashtags: string };

export type Shot = { n: number; name: string; framing: string; angle: string; movement: string; phone: string; line: string; seconds: number; tip: string; done?: boolean };

export type TranscriptLine = { start: number; end: number; text: string };
export type Moment = { start: number; end: number; label: string; score: number; note: string };
export type ClipAnalysis = { summary: string; duration: number; transcript: TranscriptLine[]; moments: Moment[]; issues: string };
export type Clip = { id: string; name: string; size: number; kind: "footage" | "reference"; analysis?: ClipAnalysis; style?: RefStyle };

export type RefStyle = {
  avgCutSeconds: number;
  hookStyle: string;
  captionStyle: CaptionStyle;
  captionNotes: string;
  zooms: string;
  grade: Grade;
  pacing: string;
  textOverlays: string;
  music: string;
};

export type CaptionStyle = "bold-pop" | "clean" | "boxed" | "none";
export type Grade = "none" | "warm" | "cool" | "punchy" | "film" | "bw";
export type Zoom = "none" | "punch" | "slow-push" | "pull-out";
export type Transition = "cut" | "flash" | "fade" | "whip";

export type Caption = { start: number; end: number; text: string };
export type Segment = { clipId: string; start: number; end: number; zoom: Zoom; transition: Transition; overlay: string; captions: Caption[]; why: string };
export type EditPlan = { summary: string; captionStyle: CaptionStyle; accent: string; grade: Grade; musicVolume: number; segments: Segment[] };

export type Revision = { at: string; ask: string; summary: string };

export type Project = {
  idea: string;
  length: string;
  research?: Research;
  script?: Script;
  shots?: Shot[];
  clips: Clip[];
  plan?: EditPlan;
  revisions: Revision[];
  music?: string;
  posted?: boolean;
};

export type Stage = "idea" | "script" | "shots" | "footage" | "edit";

export const emptyProject = (): Project => ({ idea: "", length: "30 sec", clips: [], revisions: [] });

export const planDuration = (p?: EditPlan) => (p?.segments ?? []).reduce((s, g) => s + Math.max(0, g.end - g.start), 0);
