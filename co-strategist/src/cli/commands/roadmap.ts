import { Command } from 'commander';
import { RoadmapManager } from '../../core/roadmap/index.js';
import { getStore } from '../../core/memory/store.js';
import type { MilestoneStatus } from '../../types/index.js';

export function registerRoadmapCommands(program: Command): void {
  const roadmap = program
    .command('roadmap')
    .alias('r')
    .description('Roadmap and milestone planning');

  roadmap
    .command('create')
    .description('Create a new roadmap')
    .requiredOption('-n, --name <name>', 'Roadmap name')
    .requiredOption('-d, --description <desc>', 'Description')
    .option('-s, --strategy <strategyId>', 'Link to strategy')
    .action(async (opts) => {
      const mgr = new RoadmapManager(getStore());
      const r = mgr.createRoadmap({
        name: opts.name,
        description: opts.description,
        strategyId: opts.strategy,
      });
      console.log(`Created roadmap: ${r.name} (${r.id})`);
    });

  roadmap
    .command('list')
    .description('List all roadmaps')
    .action(async () => {
      const mgr = new RoadmapManager(getStore());
      const list = mgr.listRoadmaps();
      if (list.length === 0) {
        console.log('No roadmaps found.');
        return;
      }
      for (const r of list) {
        console.log(`  ${r.id}  ${r.name.padEnd(30)} ${r.milestones.length} milestones`);
      }
    });

  roadmap
    .command('view <id>')
    .description('View roadmap timeline')
    .action(async (id: string) => {
      const mgr = new RoadmapManager(getStore());
      const timeline = mgr.getTimeline(id);
      if (!timeline) {
        console.log('Roadmap not found.');
        return;
      }
      console.log(timeline);
    });

  roadmap
    .command('delete <id>')
    .description('Delete a roadmap')
    .action(async (id: string) => {
      const mgr = new RoadmapManager(getStore());
      if (mgr.deleteRoadmap(id)) {
        console.log('Roadmap deleted.');
      } else {
        console.log('Roadmap not found.');
      }
    });

  // --- Milestones ---
  const milestone = roadmap
    .command('milestone')
    .alias('ms')
    .description('Manage milestones');

  milestone
    .command('add <roadmapId>')
    .description('Add a milestone')
    .requiredOption('-n, --name <name>', 'Milestone name')
    .requiredOption('-d, --description <desc>', 'Description')
    .requiredOption('--due <date>', 'Due date (YYYY-MM-DD)')
    .option('-o, --owner <owner>', 'Owner')
    .option('--deps <deps...>', 'Dependency milestone IDs')
    .action(async (roadmapId: string, opts) => {
      const mgr = new RoadmapManager(getStore());
      const m = mgr.addMilestone(roadmapId, {
        name: opts.name,
        description: opts.description,
        dueDate: opts.due,
        owner: opts.owner,
        dependencies: opts.deps,
      });
      if (!m) {
        console.log('Roadmap not found.');
        return;
      }
      console.log(`Added milestone: ${m.name} (${m.id}) — due ${opts.due}`);
    });

  milestone
    .command('status <roadmapId> <milestoneId> <status>')
    .description('Update milestone status (planned|in-progress|completed|delayed|cancelled)')
    .action(async (roadmapId: string, milestoneId: string, status: string) => {
      const mgr = new RoadmapManager(getStore());
      const m = mgr.updateMilestoneStatus(roadmapId, milestoneId, status as MilestoneStatus);
      if (!m) {
        console.log('Not found.');
        return;
      }
      console.log(`Milestone "${m.name}" is now [${m.status}]`);
    });

  // --- Deliverables ---
  milestone
    .command('deliverable <roadmapId> <milestoneId>')
    .description('Add a deliverable')
    .requiredOption('-n, --name <name>', 'Deliverable name')
    .requiredOption('-d, --description <desc>', 'Description')
    .option('-a, --assignee <person>', 'Assignee')
    .action(async (roadmapId: string, milestoneId: string, opts) => {
      const mgr = new RoadmapManager(getStore());
      const d = mgr.addDeliverable(roadmapId, milestoneId, {
        name: opts.name,
        description: opts.description,
        assignee: opts.assignee,
      });
      if (!d) {
        console.log('Not found.');
        return;
      }
      console.log(`Added deliverable: ${d.name} (${d.id})`);
    });

  milestone
    .command('complete <roadmapId> <milestoneId> <deliverableId>')
    .description('Mark a deliverable as complete')
    .action(async (roadmapId: string, milestoneId: string, deliverableId: string) => {
      const mgr = new RoadmapManager(getStore());
      if (mgr.completeDeliverable(roadmapId, milestoneId, deliverableId)) {
        console.log('Deliverable completed.');
      } else {
        console.log('Not found.');
      }
    });
}
