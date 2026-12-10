import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { Api, errorMessage } from '../../../core/api';
import { AuthStore } from '../../../core/auth';
import { WEEKDAYS, shortDay } from '../../../core/week';
import { Col } from '../../../shared/data-table.shared';
import { DataTable } from '../../../shared/data-table/data-table';
import { Dialogs } from '../../../shared/dialog.service';
import { Notify } from '../../../shared/notify';
import { PageHeader } from '../../../shared/page-header/page-header';
import { State } from '../../../shared/state/state';
import { ParticipationDrawer } from '../participation-drawer/participation-drawer';
import { Session } from '../meetings.shared';

interface Sessions { headcount: number; currentId: string | null; year: number; month: number; years: number[]; items: Session[] }

const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(2026, i, 1)).toLocaleDateString('fr-FR', { month: 'long', timeZone: 'UTC' }));

// ========== Réunions : jour choisi, une carte par séance, tableau paginé des participants ==========
@Component({
  selector: 'app-meetings',
  imports: [PageHeader, DataTable, State, MatButtonModule, MatIconModule],
  templateUrl: './meetings.html',
  styleUrl: './meetings.scss',
})
export class Meetings {
  readonly auth = inject(AuthStore);
  private readonly api = inject(Api);
  private readonly dialogs = inject(Dialogs);
  private readonly dialog = inject(MatDialog);
  private readonly notify = inject(Notify);
  private readonly table = viewChild(DataTable);
  readonly shortDay = shortDay; readonly months = MONTHS;
  readonly loading = signal(true); readonly error = signal<string | null>(null);
  readonly sessions = signal<Sessions | null>(null);
  // ========== Mois et année en cours dès l'ouverture, sans attendre le serveur ==========
  readonly year = signal(new Date().getFullYear());
  readonly month = signal(new Date().getMonth() + 1);
  readonly years = computed(() => [...new Set([...(this.sessions()?.years ?? []), new Date().getFullYear(), this.year()])].sort((a, b) => b - a));
  readonly selected = signal('');
  readonly settings = signal<{ weekday: number | null; time: string | null }>({ weekday: null, time: null });
  readonly cols: Col[] = [
    { key: 'n', label: 'Employé', type: 'avatar', fn: (r) => `${r.employee.firstName} ${r.employee.lastName}`, sub: 'employee.employeeNumber' },
    { key: 'meeting.date', label: 'Réunion', type: 'date' }, { key: 'presentAt', label: 'Présence (date et heure)', type: 'datetime' }, { key: 'submittedAt', label: 'Point envoyé (date et heure)', type: 'datetime' },
  ];

  constructor() { this.load(); }
  rhythm() {
    const s = this.settings();
    return s.weekday ? `Chaque ${WEEKDAYS[s.weekday - 1]!.toLowerCase()}${s.time ? ' à ' + s.time : ''}` : 'Réunion hebdomadaire';
  }
  // ========== Année et mois choisis : on recharge les jours de réunion de ce mois ==========
  period(year: number, month: number) { this.year.set(year); this.month.set(month); this.selected.set(''); this.load(); }
  load() {
    this.api.get<{ weekday: number | null; time: string | null }>('/meetings/settings').subscribe({ next: (r) => this.settings.set(r), error: () => undefined });
    this.api.get<Sessions>('/meetings', { year: this.year(), month: this.month() }).subscribe({
      next: (r) => {
        this.sessions.set(r);
        // ========== Par défaut : la dernière réunion déjà tenue du mois ==========
        const now = new Date().toISOString().slice(0, 10);
        const held = r.items.filter((m) => m.date.slice(0, 10) <= now);
        if (!r.items.some((m) => m.id === this.selected())) this.selected.set((held[held.length - 1] ?? r.items[0])?.id ?? '');
        this.loading.set(false);
      },
      error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); },
    });
  }
  async configure() {
    const ok = await this.dialogs.form({
      title: 'Jour de la réunion', intro: 'La réunion a lieu chaque semaine ce jour-là. Les employés marquent leur présence et envoient leur point.',
      fields: [
        { name: 'weekday', label: 'Jour', type: 'select', required: true, value: this.settings().weekday ? String(this.settings().weekday) : '', options: WEEKDAYS.map((d, i) => ({ value: String(i + 1), label: d })) },
        { name: 'time', label: 'Heure (facultatif, ex. 09:00)', value: this.settings().time ?? '' },
      ],
      submit: (v) => this.api.put('/meetings/settings', { weekday: Number(v['weekday']), time: v['time'] || undefined }),
    });
    if (ok) { this.notify.ok('Jour de réunion enregistré'); this.selected.set(''); this.load(); this.table()?.reload(); }
  }
  // ========== Export CSV de la séance affichée : présence, activités et perspectives envoyées ==========
  export() {
    const m = this.sessions()?.items.find((i) => i.id === this.selected());
    if (!m) return;
    this.api.csv(`/meetings/${m.id}/export`).subscribe({
      next: (b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `reunion-${m.date.slice(0, 10)}.csv`; a.click(); URL.revokeObjectURL(a.href); },
      error: (e) => this.notify.fail(e),
    });
  }
  open(r: { id: string }) {
    this.dialog.open(ParticipationDrawer, { data: { id: r.id }, panelClass: 'av-drawer', position: { right: '0', top: '0' }, height: '100dvh', maxHeight: '100dvh', width: '600px', maxWidth: '100vw', enterAnimationDuration: '0ms', exitAnimationDuration: '0ms' });
  }
}
