import { Command } from 'commander';
import { TeamManager } from '../../core/team/index.js';
import { getStore } from '../../core/memory/store.js';
import type { RACIRole } from '../../types/index.js';

export function registerTeamCommands(program: Command): void {
  const team = program
    .command('team')
    .alias('t')
    .description('Team coordination and stakeholder management');

  team
    .command('create <name>')
    .description('Create a new team')
    .action(async (name: string) => {
      const mgr = new TeamManager(getStore());
      const t = mgr.createTeam(name);
      console.log(`Created team: ${t.name} (${t.id})`);
    });

  team
    .command('list')
    .description('List all teams')
    .action(async () => {
      const mgr = new TeamManager(getStore());
      const list = mgr.listTeams();
      if (list.length === 0) {
        console.log('No teams found.');
        return;
      }
      for (const t of list) {
        console.log(`  ${t.id}  ${t.name.padEnd(25)} ${t.stakeholders.length} stakeholders`);
      }
    });

  team
    .command('delete <id>')
    .description('Delete a team')
    .action(async (id: string) => {
      const mgr = new TeamManager(getStore());
      if (mgr.deleteTeam(id)) {
        console.log('Team deleted.');
      } else {
        console.log('Team not found.');
      }
    });

  // --- Stakeholders ---
  const stakeholder = team
    .command('stakeholder')
    .alias('sh')
    .description('Manage stakeholders');

  stakeholder
    .command('add <teamId>')
    .description('Add a stakeholder')
    .requiredOption('-n, --name <name>', 'Name')
    .requiredOption('-r, --role <role>', 'Role')
    .option('-d, --department <dept>', 'Department')
    .option('--influence <level>', 'Influence (high|medium|low)', 'medium')
    .option('--interest <level>', 'Interest (high|medium|low)', 'medium')
    .option('-e, --email <email>', 'Email')
    .action(async (teamId: string, opts) => {
      const mgr = new TeamManager(getStore());
      const s = mgr.addStakeholder(teamId, {
        name: opts.name,
        role: opts.role,
        department: opts.department,
        influence: opts.influence,
        interest: opts.interest,
        email: opts.email,
      });
      if (!s) {
        console.log('Team not found.');
        return;
      }
      console.log(`Added stakeholder: ${s.name} — ${s.role} (${s.id})`);
    });

  stakeholder
    .command('remove <teamId> <stakeholderId>')
    .description('Remove a stakeholder')
    .action(async (teamId: string, stakeholderId: string) => {
      const mgr = new TeamManager(getStore());
      if (mgr.removeStakeholder(teamId, stakeholderId)) {
        console.log('Stakeholder removed.');
      } else {
        console.log('Not found.');
      }
    });

  stakeholder
    .command('map <teamId>')
    .description('Show stakeholder influence/interest map')
    .action(async (teamId: string) => {
      const mgr = new TeamManager(getStore());
      const map = mgr.getStakeholderMap(teamId);
      if (!map) {
        console.log('Team not found.');
        return;
      }
      console.log(map);
    });

  // --- RACI ---
  team
    .command('raci <teamId>')
    .description('Show RACI matrix')
    .action(async (teamId: string) => {
      const mgr = new TeamManager(getStore());
      const matrix = mgr.getRACIMatrix(teamId);
      if (!matrix) {
        console.log('Team not found.');
        return;
      }
      console.log(matrix);
    });

  team
    .command('assign <teamId>')
    .description('Add a RACI entry')
    .requiredOption('--task <task>', 'Task or initiative name')
    .requiredOption('--assignments <pairs...>', 'Assignments as stakeholderId:role pairs (e.g. abc123:responsible)')
    .action(async (teamId: string, opts) => {
      const mgr = new TeamManager(getStore());
      const assignments: Record<string, RACIRole> = {};
      for (const pair of opts.assignments) {
        const [id, role] = pair.split(':');
        if (id && role) {
          assignments[id] = role as RACIRole;
        }
      }
      const entry = mgr.addRACIEntry(teamId, opts.task, assignments);
      if (!entry) {
        console.log('Team not found.');
        return;
      }
      console.log(`RACI entry added for: ${entry.taskOrInitiative}`);
    });
}
