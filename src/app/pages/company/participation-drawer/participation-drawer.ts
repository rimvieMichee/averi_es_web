import { Component, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { Api, errorMessage } from '../../../core/api';
import { dateTimeFr } from '../../../core/format';
import { longDay, weekRange } from '../../../core/week';
import { State } from '../../../shared/state/state';
import { Item } from '../meetings.shared';

interface Participation {
  presentAt: string | null; submittedAt: string | null; activities: Item[]; plans: Item[];
  employee: { firstName: string; lastName: string; employeeNumber: string };
  meeting: { date: string; activityFrom: string; activityTo: string; planFrom: string; planTo: string };
}

// ========== Détail d'un point envoyé (tiroir à droite, lecture seule) ==========
@Component({
  selector: 'app-participation-drawer',
  imports: [MatDialogModule, MatIconModule, State],
  templateUrl: './participation-drawer.html',
  styleUrl: './participation-drawer.scss',
})
export class ParticipationDrawer {
  private readonly api = inject(Api);
  private readonly data = inject<{ id: string }>(MAT_DIALOG_DATA);
  readonly p = signal<Participation | null>(null);
  readonly error = signal<string | null>(null);
  readonly longDay = longDay; readonly dateTimeFr = dateTimeFr;
  constructor() { this.api.get<Participation>(`/meetings/participations/${this.data.id}`).subscribe({ next: (r) => this.p.set(r), error: (e) => this.error.set(errorMessage(e)) }); }
  sections(p: Participation) {
    return [
      { title: `Activités de la semaine du ${weekRange(p.meeting.activityFrom, p.meeting.activityTo)}`, items: p.activities },
      { title: `Perspectives de la semaine du ${weekRange(p.meeting.planFrom, p.meeting.planTo)}`, items: p.plans },
    ];
  }
}
