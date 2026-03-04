import { Command } from 'commander';
import { StrategyManager } from '../../core/strategy/index.js';
import { getStore } from '../../core/memory/store.js';
import type { Quarter, StrategyStatus } from '../../types/index.js';

export function registerStrategyCommands(program: Command): void {
  const strategy = program
    .command('strategy')
    .alias('s')
    .description('Manage strategies and OKRs');

  strategy
    .command('create')
    .description('Create a new strategy')
    .requiredOption('-n, --name <name>', 'Strategy name')
    .requiredOption('-d, --description <desc>', 'Description')
    .requiredOption('-v, --vision <vision>', 'Vision statement')
    .requiredOption('--start <date>', 'Start date (YYYY-MM-DD)')
    .requiredOption('--end <date>', 'End date (YYYY-MM-DD)')
    .option('-t, --tags <tags...>', 'Tags')
    .action(async (opts) => {
      const mgr = new StrategyManager(getStore());
      const s = mgr.createStrategy({
        name: opts.name,
        description: opts.description,
        vision: opts.vision,
        timeframe: { start: opts.start, end: opts.end },
        tags: opts.tags,
      });
      console.log(`Created strategy: ${s.name} (${s.id})`);
    });

  strategy
    .command('list')
    .description('List all strategies')
    .option('-s, --status <status>', 'Filter by status')
    .action(async (opts) => {
      const mgr = new StrategyManager(getStore());
      const list = mgr.listStrategies(opts.status as StrategyStatus);
      if (list.length === 0) {
        console.log('No strategies found.');
        return;
      }
      for (const s of list) {
        const objCount = s.objectives.length;
        console.log(`  ${s.id}  ${s.name.padEnd(30)} [${s.status}]  ${objCount} objectives`);
      }
    });

  strategy
    .command('view <id>')
    .description('View strategy details')
    .action(async (id: string) => {
      const mgr = new StrategyManager(getStore());
      const summary = mgr.getStrategySummary(id);
      if (!summary) {
        console.log('Strategy not found.');
        return;
      }
      console.log(summary);
    });

  strategy
    .command('status <id> <status>')
    .description('Update strategy status (draft|active|paused|completed|archived)')
    .action(async (id: string, status: string) => {
      const mgr = new StrategyManager(getStore());
      const s = mgr.updateStrategyStatus(id, status as StrategyStatus);
      if (!s) {
        console.log('Strategy not found.');
        return;
      }
      console.log(`Strategy "${s.name}" is now [${s.status}]`);
    });

  strategy
    .command('delete <id>')
    .description('Delete a strategy')
    .action(async (id: string) => {
      const mgr = new StrategyManager(getStore());
      if (mgr.deleteStrategy(id)) {
        console.log('Strategy deleted.');
      } else {
        console.log('Strategy not found.');
      }
    });

  // --- OKR subcommands ---
  const okr = strategy
    .command('okr')
    .description('Manage objectives and key results');

  okr
    .command('add <strategyId>')
    .description('Add an objective to a strategy')
    .requiredOption('-n, --name <name>', 'Objective name')
    .requiredOption('-d, --description <desc>', 'Description')
    .requiredOption('-q, --quarter <quarter>', 'Quarter (e.g. Q1-2026)')
    .option('-o, --owner <owner>', 'Owner')
    .action(async (strategyId: string, opts) => {
      const mgr = new StrategyManager(getStore());
      const obj = mgr.addObjective(strategyId, {
        name: opts.name,
        description: opts.description,
        quarter: opts.quarter as Quarter,
        owner: opts.owner,
      });
      if (!obj) {
        console.log('Strategy not found.');
        return;
      }
      console.log(`Added objective: ${obj.name} (${obj.id})`);
    });

  okr
    .command('kr <strategyId> <objectiveId>')
    .description('Add a key result')
    .requiredOption('-n, --name <name>', 'Key result name')
    .requiredOption('-m, --metric <metric>', 'Metric name')
    .requiredOption('-c, --current <number>', 'Current value', parseFloat)
    .requiredOption('-t, --target <number>', 'Target value', parseFloat)
    .requiredOption('-u, --unit <unit>', 'Unit of measure')
    .action(async (strategyId: string, objectiveId: string, opts) => {
      const mgr = new StrategyManager(getStore());
      const kr = mgr.addKeyResult(strategyId, objectiveId, {
        name: opts.name,
        metric: opts.metric,
        current: opts.current,
        target: opts.target,
        unit: opts.unit,
      });
      if (!kr) {
        console.log('Strategy or objective not found.');
        return;
      }
      console.log(`Added key result: ${kr.name} — ${kr.current}/${kr.target} ${kr.unit}`);
    });

  okr
    .command('update <strategyId> <objectiveId> <krId> <value>')
    .description('Update a key result value')
    .action(async (strategyId: string, objectiveId: string, krId: string, value: string) => {
      const mgr = new StrategyManager(getStore());
      const kr = mgr.updateKeyResult(strategyId, objectiveId, krId, parseFloat(value));
      if (!kr) {
        console.log('Not found.');
        return;
      }
      console.log(`Updated: ${kr.name} — ${kr.current}/${kr.target} ${kr.unit} [${kr.status}]`);
    });
}
