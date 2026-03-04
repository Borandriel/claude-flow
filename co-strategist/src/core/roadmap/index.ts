import type { Roadmap, Milestone, Deliverable, ID, MilestoneStatus } from '../../types/index.js';
import { DataStore } from '../memory/store.js';
import { generateId, now } from '../../utils/id.js';

export class RoadmapManager {
  constructor(private store: DataStore) {}

  // --- Roadmap CRUD ---
  createRoadmap(params: {
    name: string;
    description: string;
    strategyId?: string;
  }): Roadmap {
    const roadmap: Roadmap = {
      id: generateId(),
      name: params.name,
      description: params.description,
      strategyId: params.strategyId,
      milestones: [],
      createdAt: now(),
      updatedAt: now(),
    };
    this.store.set('roadmaps', roadmap.id, roadmap);
    return roadmap;
  }

  getRoadmap(id: ID): Roadmap | undefined {
    return this.store.getById<Roadmap>('roadmaps', id);
  }

  listRoadmaps(): Roadmap[] {
    return this.store.list<Roadmap>('roadmaps');
  }

  deleteRoadmap(id: ID): boolean {
    return this.store.delete('roadmaps', id);
  }

  // --- Milestones ---
  addMilestone(roadmapId: ID, params: {
    name: string;
    description: string;
    dueDate: string;
    owner?: string;
    dependencies?: ID[];
  }): Milestone | undefined {
    const roadmap = this.getRoadmap(roadmapId);
    if (!roadmap) return undefined;

    const milestone: Milestone = {
      id: generateId(),
      roadmapId,
      name: params.name,
      description: params.description,
      dueDate: params.dueDate,
      status: 'planned',
      deliverables: [],
      dependencies: params.dependencies ?? [],
      owner: params.owner,
      progress: 0,
      createdAt: now(),
      updatedAt: now(),
    };

    roadmap.milestones.push(milestone);
    roadmap.updatedAt = now();
    this.store.set('roadmaps', roadmapId, roadmap);
    return milestone;
  }

  updateMilestoneStatus(roadmapId: ID, milestoneId: ID, status: MilestoneStatus): Milestone | undefined {
    const roadmap = this.getRoadmap(roadmapId);
    if (!roadmap) return undefined;

    const milestone = roadmap.milestones.find((m) => m.id === milestoneId);
    if (!milestone) return undefined;

    milestone.status = status;
    if (status === 'completed') milestone.progress = 100;
    milestone.updatedAt = now();
    roadmap.updatedAt = now();
    this.store.set('roadmaps', roadmapId, roadmap);
    return milestone;
  }

  // --- Deliverables ---
  addDeliverable(roadmapId: ID, milestoneId: ID, params: {
    name: string;
    description: string;
    assignee?: string;
  }): Deliverable | undefined {
    const roadmap = this.getRoadmap(roadmapId);
    if (!roadmap) return undefined;

    const milestone = roadmap.milestones.find((m) => m.id === milestoneId);
    if (!milestone) return undefined;

    const deliverable: Deliverable = {
      id: generateId(),
      milestoneId,
      name: params.name,
      description: params.description,
      completed: false,
      assignee: params.assignee,
    };

    milestone.deliverables.push(deliverable);
    this.recalculateProgress(milestone);
    roadmap.updatedAt = now();
    this.store.set('roadmaps', roadmapId, roadmap);
    return deliverable;
  }

  completeDeliverable(roadmapId: ID, milestoneId: ID, deliverableId: ID): boolean {
    const roadmap = this.getRoadmap(roadmapId);
    if (!roadmap) return false;

    const milestone = roadmap.milestones.find((m) => m.id === milestoneId);
    if (!milestone) return false;

    const deliverable = milestone.deliverables.find((d) => d.id === deliverableId);
    if (!deliverable) return false;

    deliverable.completed = true;
    this.recalculateProgress(milestone);

    // Auto-complete milestone if all deliverables done
    if (milestone.progress === 100) {
      milestone.status = 'completed';
    } else if (milestone.status === 'planned') {
      milestone.status = 'in-progress';
    }

    roadmap.updatedAt = now();
    this.store.set('roadmaps', roadmapId, roadmap);
    return true;
  }

  private recalculateProgress(milestone: Milestone): void {
    if (milestone.deliverables.length === 0) {
      milestone.progress = 0;
      return;
    }
    const completed = milestone.deliverables.filter((d) => d.completed).length;
    milestone.progress = Math.round((completed / milestone.deliverables.length) * 100);
    milestone.updatedAt = now();
  }

  // --- Timeline View ---
  getTimeline(roadmapId: ID): string | undefined {
    const roadmap = this.getRoadmap(roadmapId);
    if (!roadmap) return undefined;

    const sorted = [...roadmap.milestones].sort(
      (a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()
    );

    const lines: string[] = [
      `Roadmap: ${roadmap.name}`,
      `${roadmap.description}`,
      '',
      'Timeline:',
    ];

    for (const m of sorted) {
      const statusIcon = {
        'planned': '○',
        'in-progress': '◐',
        'completed': '●',
        'delayed': '⚠',
        'cancelled': '✕',
      }[m.status];

      const due = new Date(m.dueDate).toLocaleDateString();
      const overdue = m.status !== 'completed' && new Date(m.dueDate) < new Date() ? ' [OVERDUE]' : '';

      lines.push(`  ${statusIcon} ${due} — ${m.name} (${m.progress}%)${overdue}`);

      for (const d of m.deliverables) {
        lines.push(`      ${d.completed ? '✓' : '○'} ${d.name}${d.assignee ? ` (@${d.assignee})` : ''}`);
      }
    }

    return lines.join('\n');
  }
}
