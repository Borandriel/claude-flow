#!/usr/bin/env node

import { Command } from 'commander';
import { getStore } from '../core/memory/store.js';
import { registerStrategyCommands } from './commands/strategy.js';
import { registerDecisionCommands } from './commands/decision.js';
import { registerRoadmapCommands } from './commands/roadmap.js';
import { registerTeamCommands } from './commands/team.js';
import { registerDashboardCommand } from './commands/dashboard.js';

const program = new Command();

program
  .name('co-strategist')
  .description('AI-powered company co-strategist — strategic planning, decisions, roadmaps, and team coordination')
  .version('1.0.0');

// Register all command groups
registerStrategyCommands(program);
registerDecisionCommands(program);
registerRoadmapCommands(program);
registerTeamCommands(program);
registerDashboardCommand(program);

// MCP server command
program
  .command('mcp')
  .description('Start the MCP server for AI integration')
  .action(async () => {
    const { startMCPServer } = await import('../mcp/server.js');
    await startMCPServer();
  });

async function main() {
  const store = getStore();
  await store.load();

  // Save after every command
  const originalAction = program.parseAsync.bind(program);
  await originalAction(process.argv);
  await store.save();
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});
