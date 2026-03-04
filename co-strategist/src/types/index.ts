// ============================================================================
// Co-Strategist Core Types
// ============================================================================

export type ID = string;
export type Timestamp = string; // ISO 8601

// --- Status types ---
export type StrategyStatus = 'draft' | 'active' | 'paused' | 'completed' | 'archived';
export type OKRStatus = 'on-track' | 'at-risk' | 'behind' | 'completed';
export type DecisionStatus = 'open' | 'analyzing' | 'decided' | 'implemented' | 'revisited';
export type MilestoneStatus = 'planned' | 'in-progress' | 'completed' | 'delayed' | 'cancelled';
export type Priority = 'critical' | 'high' | 'medium' | 'low';
export type Quarter = `Q${1 | 2 | 3 | 4}-${number}`; // e.g. Q1-2026

// --- Strategy & Goals ---
export interface Strategy {
  id: ID;
  name: string;
  description: string;
  vision: string;
  timeframe: { start: Timestamp; end: Timestamp };
  status: StrategyStatus;
  objectives: Objective[];
  tags: string[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Objective {
  id: ID;
  strategyId: ID;
  name: string;
  description: string;
  keyResults: KeyResult[];
  owner?: string;
  quarter: Quarter;
  status: OKRStatus;
  progress: number; // 0-100
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface KeyResult {
  id: ID;
  objectiveId: ID;
  name: string;
  metric: string;
  current: number;
  target: number;
  unit: string;
  status: OKRStatus;
  updatedAt: Timestamp;
}

// --- Decision Support ---
export interface Decision {
  id: ID;
  title: string;
  context: string;
  status: DecisionStatus;
  options: DecisionOption[];
  criteria: DecisionCriterion[];
  recommendation?: ID; // option id
  rationale?: string;
  decidedAt?: Timestamp;
  stakeholders: string[];
  tags: string[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface DecisionOption {
  id: ID;
  decisionId: ID;
  name: string;
  description: string;
  pros: string[];
  cons: string[];
  scores: Record<ID, number>; // criterionId -> score (1-10)
  totalScore?: number;
}

export interface DecisionCriterion {
  id: ID;
  name: string;
  weight: number; // 0-1, weights should sum to 1
  description?: string;
}

// --- Roadmap & Milestones ---
export interface Roadmap {
  id: ID;
  name: string;
  description: string;
  strategyId?: ID;
  milestones: Milestone[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Milestone {
  id: ID;
  roadmapId: ID;
  name: string;
  description: string;
  dueDate: Timestamp;
  status: MilestoneStatus;
  deliverables: Deliverable[];
  dependencies: ID[]; // other milestone IDs
  owner?: string;
  progress: number; // 0-100
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Deliverable {
  id: ID;
  milestoneId: ID;
  name: string;
  description: string;
  completed: boolean;
  assignee?: string;
}

// --- Team Coordination ---
export interface Stakeholder {
  id: ID;
  name: string;
  role: string;
  department?: string;
  influence: 'high' | 'medium' | 'low';
  interest: 'high' | 'medium' | 'low';
  email?: string;
}

export type RACIRole = 'responsible' | 'accountable' | 'consulted' | 'informed';

export interface RACIEntry {
  taskOrInitiative: string;
  assignments: Record<ID, RACIRole>; // stakeholderId -> role
}

export interface TeamAlignment {
  id: ID;
  name: string;
  stakeholders: Stakeholder[];
  raci: RACIEntry[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

// --- Storage ---
export interface Store {
  strategies: Record<ID, Strategy>;
  decisions: Record<ID, Decision>;
  roadmaps: Record<ID, Roadmap>;
  teams: Record<ID, TeamAlignment>;
  meta: {
    version: string;
    lastModified: Timestamp;
  };
}
