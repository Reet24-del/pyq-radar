export interface Topic { id: string; unit: string; unitName: string; text: string }
export interface Question { id: string; paper: string; year: number; text: string; marks: number | null }
export interface Paper { label: string; year: number; text: string }

export interface Mapping { questionId: string; topicId: string; score: number; runnerUpId: string | null; runnerUpScore: number;
  confident: boolean; corrected: boolean }

export interface RepeatGroup { id: string; questionIds: string[]; years: number[]; similarity: number; topicId: string }

export interface TopicScore { topicId: string; weight: number; questions: number; years: number[]; marks: number; priority: number; lastSeen: number | null }

export interface PlanItem { topicId: string; minutes: number; kind: "learn" | "practice" | "revise"; why: string }
export interface PlanDay { date: string; items: PlanItem[] }

export interface Embedder { embed(texts: string[], onProgress?: (done: number, total: number) => void): Promise<Float32Array[]> }
