import { Command } from 'commander';
import { DecisionManager } from '../../core/decisions/index.js';
import { getStore } from '../../core/memory/store.js';
import type { DecisionStatus } from '../../types/index.js';

export function registerDecisionCommands(program: Command): void {
  const decision = program
    .command('decision')
    .alias('d')
    .description('Decision support and analysis');

  decision
    .command('create')
    .description('Create a new decision')
    .requiredOption('-t, --title <title>', 'Decision title')
    .requiredOption('-c, --context <context>', 'Decision context')
    .option('-s, --stakeholders <people...>', 'Stakeholders')
    .option('--tags <tags...>', 'Tags')
    .action(async (opts) => {
      const mgr = new DecisionManager(getStore());
      const d = mgr.createDecision({
        title: opts.title,
        context: opts.context,
        stakeholders: opts.stakeholders,
        tags: opts.tags,
      });
      console.log(`Created decision: ${d.title} (${d.id})`);
    });

  decision
    .command('list')
    .description('List all decisions')
    .option('-s, --status <status>', 'Filter by status')
    .action(async (opts) => {
      const mgr = new DecisionManager(getStore());
      const list = mgr.listDecisions(opts.status as DecisionStatus);
      if (list.length === 0) {
        console.log('No decisions found.');
        return;
      }
      for (const d of list) {
        console.log(`  ${d.id}  ${d.title.padEnd(35)} [${d.status}]  ${d.options.length} options`);
      }
    });

  decision
    .command('view <id>')
    .description('View decision details and analysis')
    .action(async (id: string) => {
      const mgr = new DecisionManager(getStore());
      const summary = mgr.getDecisionSummary(id);
      if (!summary) {
        console.log('Decision not found.');
        return;
      }
      console.log(summary);
    });

  decision
    .command('option <decisionId>')
    .description('Add an option to a decision')
    .requiredOption('-n, --name <name>', 'Option name')
    .requiredOption('-d, --description <desc>', 'Description')
    .option('--pros <pros...>', 'Pros')
    .option('--cons <cons...>', 'Cons')
    .action(async (decisionId: string, opts) => {
      const mgr = new DecisionManager(getStore());
      const o = mgr.addOption(decisionId, {
        name: opts.name,
        description: opts.description,
        pros: opts.pros,
        cons: opts.cons,
      });
      if (!o) {
        console.log('Decision not found.');
        return;
      }
      console.log(`Added option: ${o.name} (${o.id})`);
    });

  decision
    .command('criterion <decisionId>')
    .description('Add a scoring criterion')
    .requiredOption('-n, --name <name>', 'Criterion name')
    .requiredOption('-w, --weight <weight>', 'Weight (0-1)', parseFloat)
    .option('-d, --description <desc>', 'Description')
    .action(async (decisionId: string, opts) => {
      const mgr = new DecisionManager(getStore());
      const c = mgr.addCriterion(decisionId, {
        name: opts.name,
        weight: opts.weight,
        description: opts.description,
      });
      if (!c) {
        console.log('Decision not found.');
        return;
      }
      console.log(`Added criterion: ${c.name} (weight: ${c.weight})`);
    });

  decision
    .command('score <decisionId> <optionId> <criterionId> <score>')
    .description('Score an option on a criterion (1-10)')
    .action(async (decisionId: string, optionId: string, criterionId: string, score: string) => {
      const mgr = new DecisionManager(getStore());
      if (mgr.scoreOption(decisionId, optionId, criterionId, parseInt(score, 10))) {
        console.log('Score recorded.');
      } else {
        console.log('Not found or invalid score (must be 1-10).');
      }
    });

  decision
    .command('analyze <id>')
    .description('Analyze and rank options')
    .action(async (id: string) => {
      const mgr = new DecisionManager(getStore());
      const result = mgr.analyze(id);
      if (!result) {
        console.log('Decision not found.');
        return;
      }
      console.log('Ranking:');
      for (let i = 0; i < result.ranking.length; i++) {
        const { option, weightedScore } = result.ranking[i];
        const marker = i === 0 ? ' ← recommended' : '';
        console.log(`  ${i + 1}. ${option.name} — ${weightedScore}/10${marker}`);
      }
    });

  decision
    .command('decide <decisionId> <optionId>')
    .description('Record a decision')
    .requiredOption('-r, --rationale <rationale>', 'Rationale for the decision')
    .action(async (decisionId: string, optionId: string, opts) => {
      const mgr = new DecisionManager(getStore());
      const d = mgr.decide(decisionId, optionId, opts.rationale);
      if (!d) {
        console.log('Decision or option not found.');
        return;
      }
      console.log(`Decided: "${d.title}" → option ${optionId}`);
    });

  decision
    .command('delete <id>')
    .description('Delete a decision')
    .action(async (id: string) => {
      const mgr = new DecisionManager(getStore());
      if (mgr.deleteDecision(id)) {
        console.log('Decision deleted.');
      } else {
        console.log('Decision not found.');
      }
    });
}
