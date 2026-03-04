import type { Strategy, Objective, KeyResult, ID, StrategyStatus, OKRStatus, Quarter } from '../../types/index.js';
import { DataStore } from '../memory/store.js';
import { generateId, now } from '../../utils/id.js';

export class StrategyManager {
  constructor(private store: DataStore) {}

  // --- Strategy CRUD ---
  createStrategy(params: {
    name: string;
    description: string;
    vision: string;
    timeframe: { start: string; end: string };
    tags?: string[];
  }): Strategy {
    const strategy: Strategy = {
      id: generateId(),
      name: params.name,
      description: params.description,
      vision: params.vision,
      timeframe: params.timeframe,
      status: 'draft',
      objectives: [],
      tags: params.tags ?? [],
      createdAt: now(),
      updatedAt: now(),
    };
    this.store.set('strategies', strategy.id, strategy);
    return strategy;
  }

  getStrategy(id: ID): Strategy | undefined {
    return this.store.getById<Strategy>('strategies', id);
  }

  listStrategies(status?: StrategyStatus): Strategy[] {
    const all = this.store.list<Strategy>('strategies');
    return status ? all.filter((s) => s.status === status) : all;
  }

  updateStrategyStatus(id: ID, status: StrategyStatus): Strategy | undefined {
    const strategy = this.getStrategy(id);
    if (!strategy) return undefined;
    strategy.status = status;
    strategy.updatedAt = now();
    this.store.set('strategies', id, strategy);
    return strategy;
  }

  deleteStrategy(id: ID): boolean {
    return this.store.delete('strategies', id);
  }

  // --- Objectives (OKRs) ---
  addObjective(strategyId: ID, params: {
    name: string;
    description: string;
    quarter: Quarter;
    owner?: string;
  }): Objective | undefined {
    const strategy = this.getStrategy(strategyId);
    if (!strategy) return undefined;

    const objective: Objective = {
      id: generateId(),
      strategyId,
      name: params.name,
      description: params.description,
      keyResults: [],
      owner: params.owner,
      quarter: params.quarter,
      status: 'on-track',
      progress: 0,
      createdAt: now(),
      updatedAt: now(),
    };

    strategy.objectives.push(objective);
    strategy.updatedAt = now();
    this.store.set('strategies', strategyId, strategy);
    return objective;
  }

  addKeyResult(strategyId: ID, objectiveId: ID, params: {
    name: string;
    metric: string;
    current: number;
    target: number;
    unit: string;
  }): KeyResult | undefined {
    const strategy = this.getStrategy(strategyId);
    if (!strategy) return undefined;

    const objective = strategy.objectives.find((o) => o.id === objectiveId);
    if (!objective) return undefined;

    const kr: KeyResult = {
      id: generateId(),
      objectiveId,
      name: params.name,
      metric: params.metric,
      current: params.current,
      target: params.target,
      unit: params.unit,
      status: 'on-track',
      updatedAt: now(),
    };

    objective.keyResults.push(kr);
    this.recalculateProgress(objective);
    strategy.updatedAt = now();
    this.store.set('strategies', strategyId, strategy);
    return kr;
  }

  updateKeyResult(strategyId: ID, objectiveId: ID, krId: ID, current: number): KeyResult | undefined {
    const strategy = this.getStrategy(strategyId);
    if (!strategy) return undefined;

    const objective = strategy.objectives.find((o) => o.id === objectiveId);
    if (!objective) return undefined;

    const kr = objective.keyResults.find((k) => k.id === krId);
    if (!kr) return undefined;

    kr.current = current;
    kr.updatedAt = now();

    // Auto-update status
    const pct = kr.target !== 0 ? (kr.current / kr.target) * 100 : 0;
    if (pct >= 100) kr.status = 'completed';
    else if (pct >= 70) kr.status = 'on-track';
    else if (pct >= 40) kr.status = 'at-risk';
    else kr.status = 'behind';

    this.recalculateProgress(objective);
    strategy.updatedAt = now();
    this.store.set('strategies', strategyId, strategy);
    return kr;
  }

  private recalculateProgress(objective: Objective): void {
    if (objective.keyResults.length === 0) {
      objective.progress = 0;
      return;
    }
    const total = objective.keyResults.reduce((sum, kr) => {
      const pct = kr.target !== 0 ? Math.min((kr.current / kr.target) * 100, 100) : 0;
      return sum + pct;
    }, 0);
    objective.progress = Math.round(total / objective.keyResults.length);

    // Auto-update objective status
    if (objective.progress >= 100) objective.status = 'completed';
    else if (objective.progress >= 70) objective.status = 'on-track';
    else if (objective.progress >= 40) objective.status = 'at-risk';
    else objective.status = 'behind';
    objective.updatedAt = now();
  }

  // --- Summary ---
  getStrategySummary(id: ID): string | undefined {
    const strategy = this.getStrategy(id);
    if (!strategy) return undefined;

    const lines: string[] = [
      `Strategy: ${strategy.name} [${strategy.status}]`,
      `Vision: ${strategy.vision}`,
      `Timeframe: ${strategy.timeframe.start} → ${strategy.timeframe.end}`,
      ``,
    ];

    for (const obj of strategy.objectives) {
      lines.push(`  Objective: ${obj.name} (${obj.quarter}) — ${obj.progress}% [${obj.status}]`);
      for (const kr of obj.keyResults) {
        const bar = progressBar(kr.target !== 0 ? (kr.current / kr.target) * 100 : 0);
        lines.push(`    KR: ${kr.name} — ${kr.current}/${kr.target} ${kr.unit} ${bar}`);
      }
    }

    return lines.join('\n');
  }
}

function progressBar(pct: number): string {
  const filled = Math.round(Math.min(pct, 100) / 5);
  return `[${'█'.repeat(filled)}${'░'.repeat(20 - filled)}] ${Math.round(pct)}%`;
}
