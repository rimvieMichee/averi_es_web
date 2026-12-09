import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { Api, errorMessage } from '../../core/api';
import { AuthStore } from '../../core/auth';
import { dateTimeFr } from '../../core/format';
import { WEEKDAYS, longDay, shortDay, weekRange } from '../../core/week';
import { Col, DataTable } from '../../shared/data-table';
import { Dialogs } from '../../shared/dialog.service';
import { Notify } from '../../shared/notify';
import { PageHeader, State } from '../../shared/ui';

interface Session { id: string; date: string; present: number; submitted: number }
interface Sessions { headcount: number; currentId: string | null; year: number; month: number; years: number[]; items: Session[] }
const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(2026, i, 1)).toLocaleDateString('fr-FR', { month: 'long', timeZone: 'UTC' }));
interface Item { title: string; detail: string }
interface Participation {
  presentAt: string | null; submittedAt: string | null; activities: Item[]; plans: Item[];
  employee: { firstName: string; lastName: string; employeeNumber: string };
  meeting: { date: string; activityFrom: string; activityTo: string; planFrom: string; planTo: string };
}

// ========== Détail d'un point envoyé (tiroir à droite, lecture seule) ==========
@Component({
  selector: 'app-participation-drawer',
  imports: [MatDialogModule, MatIconModule, State],
  template: `
    <app-state [loading]="!p() && !error()" [error]="error()">
      @if (p(); as p) {
        <header>
          <div><h2 mat-dialog-title>{{ p.employee.firstName }} {{ p.employee.lastName }}</h2><p>{{ p.employee.employeeNumber }} · réunion du {{ longDay(p.meeting.date) }}</p></div>
          <button class="x" type="button" mat-dialog-close aria-label="Fermer"><mat-icon>close</mat-icon></button>
        </header>
        <div class="body">
          <div class="meta">
            <span [class.ok]="p.presentAt"><mat-icon>{{ p.presentAt ? 'how_to_reg' : 'person_off' }}</mat-icon>{{ p.presentAt ? 'Présent · ' + dateTimeFr(p.presentAt) : 'Présence non marquée' }}</span>
            <span [class.ok]="p.submittedAt"><mat-icon>{{ p.submittedAt ? 'send' : 'schedule' }}</mat-icon>{{ p.submittedAt ? 'Envoyé · ' + dateTimeFr(p.submittedAt) : 'Point non envoyé' }}</span>
          </div>
          @for (s of sections(p); track s.title) {
            <h3>{{ s.title }}</h3>
            @for (i of s.items; track $index) { <article><h4><b>{{ $index + 1 }}</b>{{ i.title }}</h4><p>{{ i.detail }}</p></article> }
            @empty { <p class="muted">Rien d'envoyé.</p> }
          }
        </div>
      }
    </app-state>`,
  styles: `
    :host { display: flex; flex-direction: column; height: 100%; min-height: 0; }
    app-state { display: contents; }
    header { display: flex; gap: 12px; padding: 20px 24px 14px; border-bottom: 1px solid #eef1f6; } header > div { flex: 1; }
    h2[mat-dialog-title] { margin: 0; padding: 0; font-size: 19px; font-weight: 700; color: #0f172a; } h2::before { display: none; } header p { margin: 4px 0 0; font-size: 13px; color: #64748b; }
    .x { width: 34px; height: 34px; border: 1px solid #e6e9f2; border-radius: 10px; background: #fff; cursor: pointer; display: grid; place-items: center; color: #64748b; }
    .body { flex: 1; overflow-y: auto; padding: 18px 24px 28px; }
    .meta { display: flex; flex-wrap: wrap; gap: 8px; } .meta span { display: flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px; background: #f1f4f9; color: #64748b; font-size: 12.5px; font-weight: 600; } .meta span.ok { background: #dcfce7; color: #15803d; } .meta mat-icon { font-size: 16px; width: 16px; height: 16px; }
    h3 { margin: 24px 0 10px; font-size: 14px; color: #4338ca; }
    article { border: 1px solid #eceff5; border-radius: 14px; padding: 12px 14px; margin-bottom: 10px; }
    h4 { display: flex; align-items: center; gap: 9px; margin: 0 0 6px; font-size: 14px; color: #0f172a; } h4 b { width: 22px; height: 22px; border-radius: 7px; background: #eef0ff; color: #4f46e5; display: grid; place-items: center; font-size: 12px; flex: none; }
    article p { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; font-size: 13.5px; line-height: 1.55; color: #334155; } .muted { color: #94a3b8; }
  `,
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

// ========== Réunions : jour choisi, une carte par séance, tableau paginé des participants ==========
@Component({
  selector: 'app-meetings',
  imports: [PageHeader, DataTable, State, MatButtonModule, MatIconModule],
  template: `
    <app-page-header title="Réunions" [subtitle]="rhythm()">
      @if (auth.can('meetings.manage') && !auth.isReadOnly()) { <button mat-flat-button (click)="configure()"><mat-icon>event</mat-icon> Choisir le jour</button> }
    </app-page-header>
    <app-state [loading]="loading()" [error]="error()">
      @if (sessions(); as s) {
        <section class="filters" aria-label="Choisir la période">
          <label><span>Année</span>
            <select [value]="year()" (change)="period(+$any($event.target).value, month())">
              @for (y of years(); track y) { <option [value]="y" [selected]="y === year()">{{ y }}</option> }
            </select></label>
          <label><span>Mois</span>
            <select [value]="month()" (change)="period(year(), +$any($event.target).value)">
              @for (m of months; track $index) { <option [value]="$index + 1" [selected]="$index + 1 === month()">{{ m }}</option> }
            </select></label>
          <p class="hint">{{ s.items.length ? 'Choisissez le jour à afficher.' : '' }}</p>
        </section>
        @if (s.items.length === 0) {
          <div class="none"><mat-icon>event_busy</mat-icon><p>{{ settings().weekday ? 'Aucune séance en ' + months[month() - 1] + ' ' + year() + '.' : 'Aucune séance. Choisissez le jour de la réunion hebdomadaire pour commencer.' }}</p></div>
        } @else {
          <div class="strip">
            @for (m of s.items; track m.id) {
              <button type="button" class="card" [class.on]="selected() === m.id" (click)="selected.set(m.id)">
                <b>{{ shortDay(m.date) }}</b>@if (m.id === s.currentId) { <em>En cours</em> }
                <span><mat-icon>how_to_reg</mat-icon>{{ m.present }} / {{ s.headcount }} présents</span>
                <span><mat-icon>send</mat-icon>{{ m.submitted }} point{{ m.submitted > 1 ? 's' : '' }} reçu{{ m.submitted > 1 ? 's' : '' }}</span>
              </button>
            }
          </div>
          <app-data-table url="/meetings/participations" [params]="{ meetingId: selected() }" [columns]="cols" [clickable]="true" (rowClick)="open($event)" emptyText="Personne n'a encore participé à cette séance." />
        }
      }
    </app-state>`,
  styles: `
    .filters { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 14px; margin-bottom: 16px; }
    .filters label { display: grid; gap: 5px; font-size: 12.5px; font-weight: 600; color: #334155; }
    .filters select { min-width: 150px; height: 42px; padding: 0 34px 0 12px; border: 1.5px solid #e6e9f2; border-radius: 12px; background: #fff; font: inherit; font-size: 14px; color: #0f172a; text-transform: capitalize; cursor: pointer; outline: 0; }
    .filters select:focus { border-color: #4f46e5; box-shadow: 0 0 0 4px rgba(79, 70, 229, .13); }
    .hint { margin: 0 0 11px; color: #94a3b8; font-size: 13px; }
    .strip { display: flex; gap: 12px; overflow-x: auto; padding: 2px 2px 14px; }
    .card { flex: none; min-width: 180px; text-align: left; display: grid; gap: 6px; padding: 14px 16px; background: #fff; border: 1.5px solid #eceff5; border-radius: 14px; cursor: pointer; font: inherit; color: #475569; transition: border-color .15s, transform .15s, box-shadow .15s; }
    .card:hover { transform: translateY(-2px); box-shadow: 0 10px 24px rgba(79, 70, 229, .1); } .card.on { border-color: #4f46e5; background: #f6f7ff; }
    .card b { font-size: 15px; color: #0f172a; text-transform: capitalize; } .card em { justify-self: start; font-style: normal; font-size: 10.5px; font-weight: 700; text-transform: uppercase; color: #4f46e5; background: #eef0ff; padding: 2px 8px; border-radius: 999px; }
    .card span { display: flex; align-items: center; gap: 6px; font-size: 12.5px; } .card mat-icon { font-size: 15px; width: 15px; height: 15px; color: #94a3b8; }
    .none { text-align: center; padding: 56px 16px; color: #94a3b8; background: #fff; border-radius: 18px; } .none mat-icon { font-size: 40px; width: 40px; height: 40px; }
  `,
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
  open(r: { id: string }) {
    this.dialog.open(ParticipationDrawer, { data: { id: r.id }, panelClass: 'av-drawer', position: { right: '0', top: '0' }, height: '100dvh', maxHeight: '100dvh', width: '600px', maxWidth: '100vw', enterAnimationDuration: '0ms', exitAnimationDuration: '0ms' });
  }
}
