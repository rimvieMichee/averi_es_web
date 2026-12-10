import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Observable } from 'rxjs';
import { Api, errorMessage } from '../../../core/api';
import { dateTimeFr } from '../../../core/format';
import { longDay, weekRange } from '../../../core/week';
import { Dialogs } from '../../../shared/dialog.service';
import { Notify } from '../../../shared/notify';
import { PageHeader } from '../../../shared/page-header/page-header';
import { State } from '../../../shared/state/state';

interface Item { title: string; detail: string }

interface Report { activities: Item[]; plans: Item[] }

interface Entry {
  meeting: { id: string; date: string; time: string | null; isToday: boolean; activityFrom: string; activityTo: string; planFrom: string; planTo: string };
  participation: (Report & { presentAt: string | null; submittedAt: string | null; draft: Report | null; draftSavedAt: string | null }) | null;
}

interface Mine { items: Entry[] }

const blank = (): Item => ({ title: '', detail: '' });

const copy = (items: Item[] | undefined) => (items?.length ? items.map((i) => ({ ...i })) : [blank()]);

// ========== Espace employé : choisir la réunion, noter au fil de l'eau (brouillon), puis envoyer ; présence le jour J ==========
@Component({
  selector: 'app-me-meeting',
  imports: [FormsModule, PageHeader, State, MatButtonModule, MatIconModule],
  templateUrl: './me-meeting.html',
  styleUrl: './me-meeting.scss',
})
export class MeMeeting {
  private readonly api = inject(Api);
  private readonly notify = inject(Notify);
  private readonly dialogs = inject(Dialogs);
  readonly longDay = longDay; readonly range = weekRange; readonly dateTimeFr = dateTimeFr;
  readonly loading = signal(true); readonly error = signal<string | null>(null);
  readonly data = signal<Mine | null>(null);
  readonly selected = signal('');
  readonly entry = computed(() => this.data()?.items.find((e) => e.meeting.id === this.selected()) ?? null);
  readonly step = signal<1 | 2>(1);
  readonly busy = signal(false);
  readonly formError = signal<string | null>(null);
  readonly activities = signal<Item[]>([blank()]);
  readonly plans = signal<Item[]>([blank()]);
  readonly dirty = signal<ReadonlySet<string>>(new Set());
  // ========== Saisie gardée par séance : passer d'une réunion à l'autre ne perd rien ==========
  private readonly forms = new Map<string, Report>();

  constructor() {
    this.api.get<Mine>('/me/meeting').subscribe({
      next: (r) => { this.data.set(r); this.loading.set(false); },
      error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); },
    });
  }

  status(e: Entry) {
    const p = e.participation;
    if (p?.draftSavedAt) return `${p.submittedAt ? 'Envoyé, modifications en brouillon' : 'Brouillon enregistré'} le ${dateTimeFr(p.draftSavedAt)}`;
    return p?.submittedAt ? `Point envoyé le ${dateTimeFr(p.submittedAt)}` : 'Point à préparer';
  }

  // ========== Le brouillon prime sur le point déjà envoyé ==========
  choose(id: string) {
    this.keep();
    const p = this.data()!.items.find((e) => e.meeting.id === id)!.participation;
    const source = this.forms.get(id) ?? p?.draft ?? p;
    this.activities.set(this.forms.has(id) ? source!.activities : copy(source?.activities));
    this.plans.set(this.forms.has(id) ? source!.plans : copy(source?.plans));
    this.selected.set(id); this.step.set(1); this.formError.set(null);
  }
  private keep() { if (this.selected()) this.forms.set(this.selected(), this.form()); }
  private form(): Report { return { activities: this.activities(), plans: this.plans() }; }

  filled(items: Item[]) { return items.filter((i) => i.title.trim() && i.detail.trim()).length; }
  list() { return this.step() === 1 ? this.activities() : this.plans(); }
  private target() { return this.step() === 1 ? this.activities : this.plans; }
  add() { this.target().update((l) => [...l, blank()]); this.touch(); }
  remove(i: number) { this.target().update((l) => l.filter((_, k) => k !== i)); this.touch(); }
  touch() { this.dirty.update((d) => new Set(d).add(this.selected())); }
  private clean(id: string) { this.dirty.update((d) => new Set([...d].filter((x) => x !== id))); }
  go(step: 1 | 2) { this.formError.set(null); this.step.set(step); }

  present(id: string) { this.call(this.api.post<Mine>(`/me/meeting/${id}/presence`), 'Présence enregistrée'); }
  saveDraft(id: string) {
    this.formError.set(null);
    this.clean(id);
    this.call(this.api.put<Mine>(`/me/meeting/${id}/draft`, this.form()), 'Brouillon enregistré', () => this.dirty.update((d) => new Set(d).add(id)));
  }
  private complete(items: Item[]) { return items.every((i) => i.title.trim() && i.detail.trim()); }
  send(id: string) {
    if (!this.complete(this.activities())) { this.step.set(1); this.formError.set('Remplissez le titre et le travail effectué de chaque bloc (ou supprimez le bloc vide).'); return; }
    if (!this.complete(this.plans())) { this.step.set(2); this.formError.set('Remplissez le titre et le détail de chaque perspective.'); return; }
    this.formError.set(null);
    this.clean(id);
    this.call(this.api.put<Mine>(`/me/meeting/${id}/report`, this.form()), 'Votre point a été envoyé', () => this.dirty.update((d) => new Set(d).add(id)));
  }
  private call(request: Observable<Mine>, message: string, failed?: () => void) {
    this.busy.set(true);
    request.subscribe({
      next: (r) => { this.data.set(r); this.busy.set(false); this.notify.ok(message); },
      error: (e) => { failed?.(); this.busy.set(false); this.notify.fail(e); },
    });
  }

  // ========== Ne pas perdre une saisie non enregistrée en quittant la page ==========
  canLeave() {
    return this.dirty().size === 0 || this.dialogs.confirm('Quitter sans enregistrer ?', 'Votre saisie non enregistrée sera perdue.', 'Quitter');
  }
  @HostListener('window:beforeunload', ['$event'])
  beforeUnload(event: BeforeUnloadEvent) { if (this.dirty().size) event.preventDefault(); }
}
