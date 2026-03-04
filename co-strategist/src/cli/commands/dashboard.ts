import { Command } from 'commander';
import { StrategyManager } from '../../core/strategy/index.js';
import { DecisionManager } from '../../core/decisions/index.js';
import { RoadmapManager } from '../../core/roadmap/index.js';
import { TeamManager } from '../../core/team/index.js';
import { getStore } from '../../core/memory/store.js';

export function registerDashboardCommand(program: Command): void {
  program
    .command('dashboard')
    .alias('dash')
    .description('Show a strategic overview dashboard')
    .action(async () => {
      const store = getStore();
      const strategies = new StrategyManager(store);
      const decisions = new DecisionManager(store);
      const roadmaps = new RoadmapManager(store);
      const teams = new TeamManager(store);

      const allStrategies = strategies.listStrategies();
      const allDecisions = decisions.listDecisions();
      const allRoadmaps = roadmaps.listRoadmaps();
      const allTeams = teams.listTeams();

      console.log('');
      console.log('╔══════════════════════════════════════════════════════════╗');
      console.log('║              CO-STRATEGIST DASHBOARD                     ║');
      console.log('╚══════════════════════════════════════════════════════════╝');
      console.log('');

      // Strategies
      console.log(`── Strategies (${allStrategies.length}) ──`);
      if (allStrategies.length === 0) {
        console.log('  No strategies yet. Run: co-strategist strategy create');
      }
      for (const s of allStrategies) {
        const avgProgress = s.objectives.length > 0
          ? Math.round(s.objectives.reduce((sum, o) => sum + o.progress, 0) / s.objectives.length)
          : 0;
        console.log(`  ${statusDot(s.status)} ${s.name} — ${s.objectives.length} objectives, ${avgProgress}% avg progress`);
      }
      console.log('');

      // Decisions
      const openDecisions = allDecisions.filter((d) => d.status === 'open' || d.status === 'analyzing');
      console.log(`── Decisions (${allDecisions.length} total, ${openDecisions.length} open) ──`);
      for (const d of openDecisions.slice(0, 5)) {
        console.log(`  ${statusDot(d.status)} ${d.title} — ${d.options.length} options`);
      }
      if (openDecisions.length === 0) {
        console.log('  No open decisions.');
      }
      console.log('');

      // Roadmaps
      console.log(`── Roadmaps (${allRoadmaps.length}) ──`);
      for (const r of allRoadmaps) {
        const upcoming = r.milestones
          .filter((m) => m.status !== 'completed' && m.status !== 'cancelled')
          .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());
        const next = upcoming[0];
        const nextStr = next ? `next: ${next.name} (${new Date(next.dueDate).toLocaleDateString()})` : 'no upcoming milestones';
        console.log(`  ${r.name} — ${r.milestones.length} milestones, ${nextStr}`);
      }
      if (allRoadmaps.length === 0) {
        console.log('  No roadmaps yet. Run: co-strategist roadmap create');
      }
      console.log('');

      // Teams
      console.log(`── Teams (${allTeams.length}) ──`);
      for (const t of allTeams) {
        console.log(`  ${t.name} — ${t.stakeholders.length} stakeholders, ${t.raci.length} RACI entries`);
      }
      if (allTeams.length === 0) {
        console.log('  No teams yet. Run: co-strategist team create <name>');
      }
      console.log('');
    });
}

function statusDot(status: string): string {
  const dots: Record<string, string> = {
    draft: '○',
    active: '●',
    paused: '◐',
    completed: '✓',
    archived: '□',
    open: '○',
    analyzing: '◐',
    decided: '●',
    implemented: '✓',
    revisited: '↺',
  };
  return dots[status] ?? '·';
}
