import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { getStore } from '../core/memory/store.js';
import { StrategyManager } from '../core/strategy/index.js';
import { DecisionManager } from '../core/decisions/index.js';
import { RoadmapManager } from '../core/roadmap/index.js';
import { TeamManager } from '../core/team/index.js';
import type { Quarter, StrategyStatus, DecisionStatus, MilestoneStatus, RACIRole } from '../types/index.js';

interface ToolDef {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  handler: (args: Record<string, unknown>) => Promise<unknown>;
}

function buildTools(store: ReturnType<typeof getStore>): ToolDef[] {
  const strategies = new StrategyManager(store);
  const decisions = new DecisionManager(store);
  const roadmaps = new RoadmapManager(store);
  const teams = new TeamManager(store);

  return [
    // ── Strategy Tools ──
    {
      name: 'strategy_create',
      description: 'Create a new company strategy with vision, timeframe, and tags',
      inputSchema: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Strategy name' },
          description: { type: 'string', description: 'Strategy description' },
          vision: { type: 'string', description: 'Vision statement' },
          start: { type: 'string', description: 'Start date (YYYY-MM-DD)' },
          end: { type: 'string', description: 'End date (YYYY-MM-DD)' },
          tags: { type: 'array', items: { type: 'string' }, description: 'Tags' },
        },
        required: ['name', 'description', 'vision', 'start', 'end'],
      },
      handler: async (args) => {
        const s = strategies.createStrategy({
          name: args.name as string,
          description: args.description as string,
          vision: args.vision as string,
          timeframe: { start: args.start as string, end: args.end as string },
          tags: args.tags as string[] | undefined,
        });
        await store.save();
        return { id: s.id, name: s.name, status: s.status };
      },
    },
    {
      name: 'strategy_list',
      description: 'List all strategies, optionally filtered by status',
      inputSchema: {
        type: 'object',
        properties: {
          status: { type: 'string', enum: ['draft', 'active', 'paused', 'completed', 'archived'] },
        },
      },
      handler: async (args) => {
        return strategies.listStrategies(args.status as StrategyStatus | undefined);
      },
    },
    {
      name: 'strategy_view',
      description: 'View detailed strategy with OKR progress',
      inputSchema: {
        type: 'object',
        properties: { id: { type: 'string', description: 'Strategy ID' } },
        required: ['id'],
      },
      handler: async (args) => {
        const s = strategies.getStrategy(args.id as string);
        const summary = strategies.getStrategySummary(args.id as string);
        return { strategy: s, summary };
      },
    },
    {
      name: 'strategy_update_status',
      description: 'Update strategy status',
      inputSchema: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          status: { type: 'string', enum: ['draft', 'active', 'paused', 'completed', 'archived'] },
        },
        required: ['id', 'status'],
      },
      handler: async (args) => {
        const s = strategies.updateStrategyStatus(args.id as string, args.status as StrategyStatus);
        await store.save();
        return s ?? { error: 'Strategy not found' };
      },
    },
    {
      name: 'objective_add',
      description: 'Add an objective (OKR) to a strategy',
      inputSchema: {
        type: 'object',
        properties: {
          strategyId: { type: 'string' },
          name: { type: 'string' },
          description: { type: 'string' },
          quarter: { type: 'string', description: 'e.g. Q1-2026' },
          owner: { type: 'string' },
        },
        required: ['strategyId', 'name', 'description', 'quarter'],
      },
      handler: async (args) => {
        const obj = strategies.addObjective(args.strategyId as string, {
          name: args.name as string,
          description: args.description as string,
          quarter: args.quarter as Quarter,
          owner: args.owner as string | undefined,
        });
        await store.save();
        return obj ?? { error: 'Strategy not found' };
      },
    },
    {
      name: 'key_result_add',
      description: 'Add a key result to an objective',
      inputSchema: {
        type: 'object',
        properties: {
          strategyId: { type: 'string' },
          objectiveId: { type: 'string' },
          name: { type: 'string' },
          metric: { type: 'string' },
          current: { type: 'number' },
          target: { type: 'number' },
          unit: { type: 'string' },
        },
        required: ['strategyId', 'objectiveId', 'name', 'metric', 'current', 'target', 'unit'],
      },
      handler: async (args) => {
        const kr = strategies.addKeyResult(args.strategyId as string, args.objectiveId as string, {
          name: args.name as string,
          metric: args.metric as string,
          current: args.current as number,
          target: args.target as number,
          unit: args.unit as string,
        });
        await store.save();
        return kr ?? { error: 'Strategy or objective not found' };
      },
    },
    {
      name: 'key_result_update',
      description: 'Update a key result current value',
      inputSchema: {
        type: 'object',
        properties: {
          strategyId: { type: 'string' },
          objectiveId: { type: 'string' },
          krId: { type: 'string' },
          current: { type: 'number' },
        },
        required: ['strategyId', 'objectiveId', 'krId', 'current'],
      },
      handler: async (args) => {
        const kr = strategies.updateKeyResult(
          args.strategyId as string,
          args.objectiveId as string,
          args.krId as string,
          args.current as number,
        );
        await store.save();
        return kr ?? { error: 'Not found' };
      },
    },

    // ── Decision Tools ──
    {
      name: 'decision_create',
      description: 'Create a new decision to analyze',
      inputSchema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          context: { type: 'string', description: 'Background context for the decision' },
          stakeholders: { type: 'array', items: { type: 'string' } },
          tags: { type: 'array', items: { type: 'string' } },
        },
        required: ['title', 'context'],
      },
      handler: async (args) => {
        const d = decisions.createDecision({
          title: args.title as string,
          context: args.context as string,
          stakeholders: args.stakeholders as string[] | undefined,
          tags: args.tags as string[] | undefined,
        });
        await store.save();
        return { id: d.id, title: d.title };
      },
    },
    {
      name: 'decision_list',
      description: 'List all decisions',
      inputSchema: {
        type: 'object',
        properties: {
          status: { type: 'string', enum: ['open', 'analyzing', 'decided', 'implemented', 'revisited'] },
        },
      },
      handler: async (args) => {
        return decisions.listDecisions(args.status as DecisionStatus | undefined);
      },
    },
    {
      name: 'decision_add_option',
      description: 'Add an option to a decision',
      inputSchema: {
        type: 'object',
        properties: {
          decisionId: { type: 'string' },
          name: { type: 'string' },
          description: { type: 'string' },
          pros: { type: 'array', items: { type: 'string' } },
          cons: { type: 'array', items: { type: 'string' } },
        },
        required: ['decisionId', 'name', 'description'],
      },
      handler: async (args) => {
        const o = decisions.addOption(args.decisionId as string, {
          name: args.name as string,
          description: args.description as string,
          pros: args.pros as string[] | undefined,
          cons: args.cons as string[] | undefined,
        });
        await store.save();
        return o ?? { error: 'Decision not found' };
      },
    },
    {
      name: 'decision_add_criterion',
      description: 'Add a scoring criterion to a decision',
      inputSchema: {
        type: 'object',
        properties: {
          decisionId: { type: 'string' },
          name: { type: 'string' },
          weight: { type: 'number', description: 'Weight 0-1' },
          description: { type: 'string' },
        },
        required: ['decisionId', 'name', 'weight'],
      },
      handler: async (args) => {
        const c = decisions.addCriterion(args.decisionId as string, {
          name: args.name as string,
          weight: args.weight as number,
          description: args.description as string | undefined,
        });
        await store.save();
        return c ?? { error: 'Decision not found' };
      },
    },
    {
      name: 'decision_score',
      description: 'Score an option on a criterion (1-10)',
      inputSchema: {
        type: 'object',
        properties: {
          decisionId: { type: 'string' },
          optionId: { type: 'string' },
          criterionId: { type: 'string' },
          score: { type: 'number', minimum: 1, maximum: 10 },
        },
        required: ['decisionId', 'optionId', 'criterionId', 'score'],
      },
      handler: async (args) => {
        const ok = decisions.scoreOption(
          args.decisionId as string,
          args.optionId as string,
          args.criterionId as string,
          args.score as number,
        );
        await store.save();
        return { success: ok };
      },
    },
    {
      name: 'decision_analyze',
      description: 'Analyze and rank all options for a decision based on weighted criteria scores',
      inputSchema: {
        type: 'object',
        properties: { decisionId: { type: 'string' } },
        required: ['decisionId'],
      },
      handler: async (args) => {
        const result = decisions.analyze(args.decisionId as string);
        await store.save();
        return result ?? { error: 'Decision not found' };
      },
    },
    {
      name: 'decision_decide',
      description: 'Record the final decision with rationale',
      inputSchema: {
        type: 'object',
        properties: {
          decisionId: { type: 'string' },
          optionId: { type: 'string' },
          rationale: { type: 'string' },
        },
        required: ['decisionId', 'optionId', 'rationale'],
      },
      handler: async (args) => {
        const d = decisions.decide(
          args.decisionId as string,
          args.optionId as string,
          args.rationale as string,
        );
        await store.save();
        return d ?? { error: 'Not found' };
      },
    },

    // ── Roadmap Tools ──
    {
      name: 'roadmap_create',
      description: 'Create a new roadmap',
      inputSchema: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          description: { type: 'string' },
          strategyId: { type: 'string', description: 'Optional linked strategy ID' },
        },
        required: ['name', 'description'],
      },
      handler: async (args) => {
        const r = roadmaps.createRoadmap({
          name: args.name as string,
          description: args.description as string,
          strategyId: args.strategyId as string | undefined,
        });
        await store.save();
        return { id: r.id, name: r.name };
      },
    },
    {
      name: 'roadmap_list',
      description: 'List all roadmaps',
      inputSchema: { type: 'object', properties: {} },
      handler: async () => roadmaps.listRoadmaps(),
    },
    {
      name: 'roadmap_view',
      description: 'View roadmap timeline with milestones and deliverables',
      inputSchema: {
        type: 'object',
        properties: { id: { type: 'string' } },
        required: ['id'],
      },
      handler: async (args) => {
        const r = roadmaps.getRoadmap(args.id as string);
        const timeline = roadmaps.getTimeline(args.id as string);
        return { roadmap: r, timeline };
      },
    },
    {
      name: 'milestone_add',
      description: 'Add a milestone to a roadmap',
      inputSchema: {
        type: 'object',
        properties: {
          roadmapId: { type: 'string' },
          name: { type: 'string' },
          description: { type: 'string' },
          dueDate: { type: 'string', description: 'YYYY-MM-DD' },
          owner: { type: 'string' },
          dependencies: { type: 'array', items: { type: 'string' }, description: 'Dependent milestone IDs' },
        },
        required: ['roadmapId', 'name', 'description', 'dueDate'],
      },
      handler: async (args) => {
        const m = roadmaps.addMilestone(args.roadmapId as string, {
          name: args.name as string,
          description: args.description as string,
          dueDate: args.dueDate as string,
          owner: args.owner as string | undefined,
          dependencies: args.dependencies as string[] | undefined,
        });
        await store.save();
        return m ?? { error: 'Roadmap not found' };
      },
    },
    {
      name: 'milestone_status',
      description: 'Update milestone status',
      inputSchema: {
        type: 'object',
        properties: {
          roadmapId: { type: 'string' },
          milestoneId: { type: 'string' },
          status: { type: 'string', enum: ['planned', 'in-progress', 'completed', 'delayed', 'cancelled'] },
        },
        required: ['roadmapId', 'milestoneId', 'status'],
      },
      handler: async (args) => {
        const m = roadmaps.updateMilestoneStatus(
          args.roadmapId as string,
          args.milestoneId as string,
          args.status as MilestoneStatus,
        );
        await store.save();
        return m ?? { error: 'Not found' };
      },
    },
    {
      name: 'deliverable_add',
      description: 'Add a deliverable to a milestone',
      inputSchema: {
        type: 'object',
        properties: {
          roadmapId: { type: 'string' },
          milestoneId: { type: 'string' },
          name: { type: 'string' },
          description: { type: 'string' },
          assignee: { type: 'string' },
        },
        required: ['roadmapId', 'milestoneId', 'name', 'description'],
      },
      handler: async (args) => {
        const d = roadmaps.addDeliverable(
          args.roadmapId as string,
          args.milestoneId as string,
          {
            name: args.name as string,
            description: args.description as string,
            assignee: args.assignee as string | undefined,
          },
        );
        await store.save();
        return d ?? { error: 'Not found' };
      },
    },
    {
      name: 'deliverable_complete',
      description: 'Mark a deliverable as complete',
      inputSchema: {
        type: 'object',
        properties: {
          roadmapId: { type: 'string' },
          milestoneId: { type: 'string' },
          deliverableId: { type: 'string' },
        },
        required: ['roadmapId', 'milestoneId', 'deliverableId'],
      },
      handler: async (args) => {
        const ok = roadmaps.completeDeliverable(
          args.roadmapId as string,
          args.milestoneId as string,
          args.deliverableId as string,
        );
        await store.save();
        return { success: ok };
      },
    },

    // ── Team Tools ──
    {
      name: 'team_create',
      description: 'Create a new team for stakeholder coordination',
      inputSchema: {
        type: 'object',
        properties: { name: { type: 'string' } },
        required: ['name'],
      },
      handler: async (args) => {
        const t = teams.createTeam(args.name as string);
        await store.save();
        return { id: t.id, name: t.name };
      },
    },
    {
      name: 'team_list',
      description: 'List all teams',
      inputSchema: { type: 'object', properties: {} },
      handler: async () => teams.listTeams(),
    },
    {
      name: 'stakeholder_add',
      description: 'Add a stakeholder to a team',
      inputSchema: {
        type: 'object',
        properties: {
          teamId: { type: 'string' },
          name: { type: 'string' },
          role: { type: 'string' },
          department: { type: 'string' },
          influence: { type: 'string', enum: ['high', 'medium', 'low'] },
          interest: { type: 'string', enum: ['high', 'medium', 'low'] },
          email: { type: 'string' },
        },
        required: ['teamId', 'name', 'role', 'influence', 'interest'],
      },
      handler: async (args) => {
        const s = teams.addStakeholder(args.teamId as string, {
          name: args.name as string,
          role: args.role as string,
          department: args.department as string | undefined,
          influence: args.influence as 'high' | 'medium' | 'low',
          interest: args.interest as 'high' | 'medium' | 'low',
          email: args.email as string | undefined,
        });
        await store.save();
        return s ?? { error: 'Team not found' };
      },
    },
    {
      name: 'stakeholder_map',
      description: 'Get the stakeholder influence/interest map for a team',
      inputSchema: {
        type: 'object',
        properties: { teamId: { type: 'string' } },
        required: ['teamId'],
      },
      handler: async (args) => {
        const map = teams.getStakeholderMap(args.teamId as string);
        return { map: map ?? 'Team not found' };
      },
    },
    {
      name: 'raci_assign',
      description: 'Add a RACI entry for a task/initiative',
      inputSchema: {
        type: 'object',
        properties: {
          teamId: { type: 'string' },
          task: { type: 'string', description: 'Task or initiative name' },
          assignments: {
            type: 'object',
            description: 'Map of stakeholderId to RACI role (responsible|accountable|consulted|informed)',
            additionalProperties: { type: 'string', enum: ['responsible', 'accountable', 'consulted', 'informed'] },
          },
        },
        required: ['teamId', 'task', 'assignments'],
      },
      handler: async (args) => {
        const entry = teams.addRACIEntry(
          args.teamId as string,
          args.task as string,
          args.assignments as Record<string, RACIRole>,
        );
        await store.save();
        return entry ?? { error: 'Team not found' };
      },
    },
    {
      name: 'raci_matrix',
      description: 'Get the RACI matrix for a team',
      inputSchema: {
        type: 'object',
        properties: { teamId: { type: 'string' } },
        required: ['teamId'],
      },
      handler: async (args) => {
        const matrix = teams.getRACIMatrix(args.teamId as string);
        return { matrix: matrix ?? 'Team not found' };
      },
    },

    // ── Dashboard ──
    {
      name: 'dashboard',
      description: 'Get a strategic overview of all strategies, decisions, roadmaps, and teams',
      inputSchema: { type: 'object', properties: {} },
      handler: async () => {
        return {
          strategies: strategies.listStrategies(),
          decisions: decisions.listDecisions(),
          roadmaps: roadmaps.listRoadmaps(),
          teams: teams.listTeams(),
        };
      },
    },
  ];
}

export async function startMCPServer(): Promise<void> {
  const store = getStore();
  await store.load();

  const server = new Server(
    { name: 'co-strategist', version: '1.0.0' },
    { capabilities: { tools: {} } },
  );

  const tools = buildTools(store);

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: tools.map((t) => ({
      name: t.name,
      description: t.description,
      inputSchema: t.inputSchema,
    })),
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const tool = tools.find((t) => t.name === request.params.name);
    if (!tool) {
      return {
        content: [{ type: 'text', text: `Unknown tool: ${request.params.name}` }],
        isError: true,
      };
    }

    try {
      const result = await tool.handler((request.params.arguments ?? {}) as Record<string, unknown>);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
      };
    } catch (err) {
      return {
        content: [{ type: 'text', text: `Error: ${err instanceof Error ? err.message : String(err)}` }],
        isError: true,
      };
    }
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
}
