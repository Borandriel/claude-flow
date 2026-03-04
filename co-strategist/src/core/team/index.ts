import type { TeamAlignment, Stakeholder, RACIEntry, RACIRole, ID } from '../../types/index.js';
import { DataStore } from '../memory/store.js';
import { generateId, now } from '../../utils/id.js';

export class TeamManager {
  constructor(private store: DataStore) {}

  // --- Team CRUD ---
  createTeam(name: string): TeamAlignment {
    const team: TeamAlignment = {
      id: generateId(),
      name,
      stakeholders: [],
      raci: [],
      createdAt: now(),
      updatedAt: now(),
    };
    this.store.set('teams', team.id, team);
    return team;
  }

  getTeam(id: ID): TeamAlignment | undefined {
    return this.store.getById<TeamAlignment>('teams', id);
  }

  listTeams(): TeamAlignment[] {
    return this.store.list<TeamAlignment>('teams');
  }

  deleteTeam(id: ID): boolean {
    return this.store.delete('teams', id);
  }

  // --- Stakeholders ---
  addStakeholder(teamId: ID, params: {
    name: string;
    role: string;
    department?: string;
    influence: 'high' | 'medium' | 'low';
    interest: 'high' | 'medium' | 'low';
    email?: string;
  }): Stakeholder | undefined {
    const team = this.getTeam(teamId);
    if (!team) return undefined;

    const stakeholder: Stakeholder = {
      id: generateId(),
      ...params,
    };

    team.stakeholders.push(stakeholder);
    team.updatedAt = now();
    this.store.set('teams', teamId, team);
    return stakeholder;
  }

  removeStakeholder(teamId: ID, stakeholderId: ID): boolean {
    const team = this.getTeam(teamId);
    if (!team) return false;

    const idx = team.stakeholders.findIndex((s) => s.id === stakeholderId);
    if (idx === -1) return false;

    team.stakeholders.splice(idx, 1);
    // Remove from RACI entries
    for (const entry of team.raci) {
      delete entry.assignments[stakeholderId];
    }
    team.updatedAt = now();
    this.store.set('teams', teamId, team);
    return true;
  }

  // --- RACI ---
  addRACIEntry(teamId: ID, taskName: string, assignments: Record<ID, RACIRole>): RACIEntry | undefined {
    const team = this.getTeam(teamId);
    if (!team) return undefined;

    const entry: RACIEntry = {
      taskOrInitiative: taskName,
      assignments,
    };

    team.raci.push(entry);
    team.updatedAt = now();
    this.store.set('teams', teamId, team);
    return entry;
  }

  // --- Stakeholder Map ---
  getStakeholderMap(teamId: ID): string | undefined {
    const team = this.getTeam(teamId);
    if (!team) return undefined;

    const lines: string[] = [
      `Team: ${team.name}`,
      '',
      'Stakeholder Map (Influence × Interest):',
      '',
      '              High Interest    Medium Interest    Low Interest',
    ];

    const grid: Record<string, Record<string, Stakeholder[]>> = {
      high: { high: [], medium: [], low: [] },
      medium: { high: [], medium: [], low: [] },
      low: { high: [], medium: [], low: [] },
    };

    for (const s of team.stakeholders) {
      grid[s.influence][s.interest].push(s);
    }

    for (const influence of ['high', 'medium', 'low'] as const) {
      const label = `${influence.padStart(7)} Infl.`;
      const cells = (['high', 'medium', 'low'] as const).map((interest) => {
        const names = grid[influence][interest].map((s) => s.name).join(', ');
        return (names || '—').padEnd(18);
      });
      lines.push(`  ${label}  ${cells.join('  ')}`);
    }

    return lines.join('\n');
  }

  // --- RACI Matrix ---
  getRACIMatrix(teamId: ID): string | undefined {
    const team = this.getTeam(teamId);
    if (!team) return undefined;

    if (team.stakeholders.length === 0 || team.raci.length === 0) {
      return `Team: ${team.name}\n\nNo RACI entries yet.`;
    }

    const nameWidth = 25;
    const colWidth = 4;

    const header = 'Task'.padEnd(nameWidth) + team.stakeholders.map((s) =>
      s.name.slice(0, colWidth).padEnd(colWidth)
    ).join(' ');

    const lines: string[] = [
      `RACI Matrix: ${team.name}`,
      '',
      header,
      '─'.repeat(header.length),
    ];

    const roleChar: Record<RACIRole, string> = {
      responsible: 'R',
      accountable: 'A',
      consulted: 'C',
      informed: 'I',
    };

    for (const entry of team.raci) {
      const task = entry.taskOrInitiative.slice(0, nameWidth - 1).padEnd(nameWidth);
      const cells = team.stakeholders.map((s) => {
        const role = entry.assignments[s.id];
        return (role ? roleChar[role] : '·').padEnd(colWidth);
      }).join(' ');
      lines.push(`${task}${cells}`);
    }

    return lines.join('\n');
  }
}
