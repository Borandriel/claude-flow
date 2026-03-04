import type { Decision, DecisionOption, DecisionCriterion, ID, DecisionStatus } from '../../types/index.js';
import { DataStore } from '../memory/store.js';
import { generateId, now } from '../../utils/id.js';

export class DecisionManager {
  constructor(private store: DataStore) {}

  // --- Decision CRUD ---
  createDecision(params: {
    title: string;
    context: string;
    stakeholders?: string[];
    tags?: string[];
  }): Decision {
    const decision: Decision = {
      id: generateId(),
      title: params.title,
      context: params.context,
      status: 'open',
      options: [],
      criteria: [],
      stakeholders: params.stakeholders ?? [],
      tags: params.tags ?? [],
      createdAt: now(),
      updatedAt: now(),
    };
    this.store.set('decisions', decision.id, decision);
    return decision;
  }

  getDecision(id: ID): Decision | undefined {
    return this.store.getById<Decision>('decisions', id);
  }

  listDecisions(status?: DecisionStatus): Decision[] {
    const all = this.store.list<Decision>('decisions');
    return status ? all.filter((d) => d.status === status) : all;
  }

  deleteDecision(id: ID): boolean {
    return this.store.delete('decisions', id);
  }

  // --- Options ---
  addOption(decisionId: ID, params: {
    name: string;
    description: string;
    pros?: string[];
    cons?: string[];
  }): DecisionOption | undefined {
    const decision = this.getDecision(decisionId);
    if (!decision) return undefined;

    const option: DecisionOption = {
      id: generateId(),
      decisionId,
      name: params.name,
      description: params.description,
      pros: params.pros ?? [],
      cons: params.cons ?? [],
      scores: {},
    };

    decision.options.push(option);
    decision.updatedAt = now();
    this.store.set('decisions', decisionId, decision);
    return option;
  }

  // --- Criteria ---
  addCriterion(decisionId: ID, params: {
    name: string;
    weight: number;
    description?: string;
  }): DecisionCriterion | undefined {
    const decision = this.getDecision(decisionId);
    if (!decision) return undefined;

    const criterion: DecisionCriterion = {
      id: generateId(),
      name: params.name,
      weight: params.weight,
      description: params.description,
    };

    decision.criteria.push(criterion);
    decision.updatedAt = now();
    this.store.set('decisions', decisionId, decision);
    return criterion;
  }

  // --- Scoring ---
  scoreOption(decisionId: ID, optionId: ID, criterionId: ID, score: number): boolean {
    const decision = this.getDecision(decisionId);
    if (!decision) return false;

    const option = decision.options.find((o) => o.id === optionId);
    if (!option) return false;

    const criterion = decision.criteria.find((c) => c.id === criterionId);
    if (!criterion) return false;

    if (score < 1 || score > 10) return false;

    option.scores[criterionId] = score;
    decision.updatedAt = now();
    this.store.set('decisions', decisionId, decision);
    return true;
  }

  // --- Analysis ---
  analyze(decisionId: ID): { ranking: Array<{ option: DecisionOption; weightedScore: number }>; recommendation: DecisionOption | null } | undefined {
    const decision = this.getDecision(decisionId);
    if (!decision) return undefined;

    const ranking = decision.options.map((option) => {
      let weightedScore = 0;
      let totalWeight = 0;

      for (const criterion of decision.criteria) {
        const score = option.scores[criterion.id];
        if (score !== undefined) {
          weightedScore += score * criterion.weight;
          totalWeight += criterion.weight;
        }
      }

      // Normalize if weights don't sum to 1
      if (totalWeight > 0 && totalWeight !== 1) {
        weightedScore = weightedScore / totalWeight;
      }

      option.totalScore = Math.round(weightedScore * 100) / 100;
      return { option, weightedScore: option.totalScore };
    });

    ranking.sort((a, b) => b.weightedScore - a.weightedScore);

    const recommendation = ranking.length > 0 ? ranking[0].option : null;

    // Store recommendation
    if (recommendation) {
      decision.recommendation = recommendation.id;
      decision.status = 'analyzing';
      decision.updatedAt = now();
      this.store.set('decisions', decisionId, decision);
    }

    return { ranking, recommendation };
  }

  // --- Decide ---
  decide(decisionId: ID, optionId: ID, rationale: string): Decision | undefined {
    const decision = this.getDecision(decisionId);
    if (!decision) return undefined;

    const option = decision.options.find((o) => o.id === optionId);
    if (!option) return undefined;

    decision.recommendation = optionId;
    decision.rationale = rationale;
    decision.status = 'decided';
    decision.decidedAt = now();
    decision.updatedAt = now();
    this.store.set('decisions', decisionId, decision);
    return decision;
  }

  // --- Summary ---
  getDecisionSummary(id: ID): string | undefined {
    const decision = this.getDecision(id);
    if (!decision) return undefined;

    const lines: string[] = [
      `Decision: ${decision.title} [${decision.status}]`,
      `Context: ${decision.context}`,
      ``,
      `Criteria:`,
    ];

    for (const c of decision.criteria) {
      lines.push(`  • ${c.name} (weight: ${c.weight})`);
    }

    lines.push('', 'Options:');
    const analysis = this.analyze(id);

    for (const { option, weightedScore } of analysis?.ranking ?? []) {
      const isRec = option.id === decision.recommendation ? ' ⭐ RECOMMENDED' : '';
      lines.push(`  ${option.name} — Score: ${weightedScore}/10${isRec}`);
      if (option.pros.length) lines.push(`    Pros: ${option.pros.join(', ')}`);
      if (option.cons.length) lines.push(`    Cons: ${option.cons.join(', ')}`);
    }

    if (decision.rationale) {
      lines.push('', `Rationale: ${decision.rationale}`);
    }

    return lines.join('\n');
  }
}
