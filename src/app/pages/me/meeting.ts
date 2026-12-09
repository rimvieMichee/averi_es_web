import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Observable } from 'rxjs';
import { Api, errorMessage } from '../../core/api';
import { dateTimeFr } from '../../core/format';
import { longDay, weekRange } from '../../core/week';
import { Dialogs } from '../../shared/dialog.service';
import { Notify } from '../../shared/notify';
import { PageHeader, State } from '../../shared/ui';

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
  template: `
    <app-page-header title="Réunion" subtitle="Présence et point de la semaine" />
    <app-state [loading]="loading()" [error]="error()">
      @for (e of data()?.items ?? []; track e.meeting.id) {
        <section class="hero" [class.later]="!e.meeting.isToday && $index > 0">
          <button type="button" class="pick" (click)="choose(e.meeting.id)" [attr.aria-expanded]="selected() === e.meeting.id">
            <small>{{ e.meeting.isToday ? "C'est aujourd'hui" : 'Prochaine réunion' }}</small>
            <h2>{{ longDay(e.meeting.date) }}{{ e.meeting.time ? ' à ' + e.meeting.time : '' }}</h2>
            <span class="status">{{ status(e) }}</span>
          </button>
          <div class="side">
            @if (e.participation?.presentAt; as at) { <span class="done"><mat-icon>check_circle</mat-icon> Présence enregistrée le {{ dateTimeFr(at) }}</span> }
            @else if (e.meeting.isToday) { <button mat-flat-button class="present" (click)="present(e.meeting.id)" [disabled]="busy()"><mat-icon>how_to_reg</mat-icon> Je suis présent(e)</button> }
            @if (selected() !== e.meeting.id) { <button mat-flat-button class="present" (click)="choose(e.meeting.id)"><mat-icon>edit_note</mat-icon> Préparer mon point</button> }
          </div>
        </section>
      } @empty {
        <div class="none"><mat-icon>event_busy</mat-icon><p>Aucun jour de réunion n'est encore fixé par votre entreprise.</p></div>
      }

      @if (entry(); as e) {
        <div class="layout">
        <div>
        @if (e.participation?.submittedAt; as sent) {
          <p class="sent" role="status"><mat-icon>send</mat-icon> Point envoyé le {{ dateTimeFr(sent) }}. Vous pouvez le modifier et le renvoyer jusqu'au jour de la réunion.</p>
        }

        <nav class="steps" aria-label="Étapes">
          <button type="button" [class.on]="step() === 1" (click)="go(1)"><b>1</b> Activités de la semaine</button>
          <button type="button" [class.on]="step() === 2" (click)="go(2)"><b>2</b> Perspectives</button>
        </nav>

        <section class="panel">
          <h3>{{ step() === 1 ? 'Activités de la semaine du ' + range(e.meeting.activityFrom, e.meeting.activityTo) : 'Perspectives de la semaine du ' + range(e.meeting.planFrom, e.meeting.planTo) }}</h3>
          @for (item of list(); track item; let i = $index) {
            <div class="block">
              <div class="top">
                <label [for]="'t' + step() + '-' + i">Titre {{ i + 1 }}</label>
                @if (list().length > 1) { <button type="button" class="del" (click)="remove(i)" [attr.aria-label]="'Supprimer le titre ' + (i + 1)"><mat-icon>delete_outline</mat-icon></button> }
              </div>
              <input [id]="'t' + step() + '-' + i" [(ngModel)]="item.title" (ngModelChange)="touch()" maxlength="150" [placeholder]="step() === 1 ? 'Ex. Inventaire du dépôt' : 'Ex. Relance des clients'" />
              <label [for]="'d' + step() + '-' + i">{{ step() === 1 ? 'Travail effectué' : 'Détail' }}</label>
              <textarea [id]="'d' + step() + '-' + i" [(ngModel)]="item.detail" (ngModelChange)="touch()" rows="4" maxlength="3000" [placeholder]="step() === 1 ? 'Décrivez ce que vous avez réalisé…' : 'Décrivez ce que vous prévoyez…'"></textarea>
            </div>
          }
          <button type="button" class="add" (click)="add()" [disabled]="list().length >= 30"><mat-icon>add</mat-icon> Ajouter le titre {{ list().length + 1 }}</button>
          @if (formError()) { <p class="err" role="alert">{{ formError() }}</p> }
          <footer>
            @if (dirty().has(e.meeting.id)) { <span class="unsaved">Modifications non enregistrées</span> }
            <button mat-stroked-button (click)="saveDraft(e.meeting.id)" [disabled]="busy()"><mat-icon>save</mat-icon> Enregistrer le brouillon</button>
            @if (step() === 1) { <button mat-flat-button (click)="go(2)">Passer aux perspectives <mat-icon iconPositionEnd>arrow_forward</mat-icon></button> }
            @else {
              <button mat-stroked-button (click)="go(1)">Retour</button>
              <button mat-flat-button (click)="send(e.meeting.id)" [disabled]="busy()"><mat-icon>send</mat-icon> Envoyer mon point</button>
            }
          </footer>
        </section>
        </div>

        <aside>
          <div class="info">
            <h4><mat-icon>date_range</mat-icon> Périodes couvertes</h4>
            <p><small>Activités</small>Du {{ range(e.meeting.activityFrom, e.meeting.activityTo) }}</p>
            <p><small>Perspectives</small>Du {{ range(e.meeting.planFrom, e.meeting.planTo) }}</p>
          </div>
          <div class="info">
            <h4><mat-icon>checklist</mat-icon> Avancement</h4>
            <p class="count"><span>Activités rédigées</span><b>{{ filled(activities()) }}</b></p>
            <p class="count"><span>Perspectives rédigées</span><b>{{ filled(plans()) }}</b></p>
          </div>
          <div class="info tip"><h4><mat-icon>lightbulb</mat-icon> Astuce</h4><p>Notez au fil de la semaine et enregistrez : votre brouillon reste privé jusqu'à l'envoi.</p></div>
        </aside>
        </div>
      }
    </app-state>`,
  styles: `
    .layout { display: grid; grid-template-columns: minmax(0, 1fr) 290px; gap: 18px; align-items: start; margin-top: 6px; }
    aside { position: sticky; top: 16px; display: grid; gap: 14px; margin-top: 18px; }
    .info { background: #fff; border: 1px solid #eef0f6; border-radius: 16px; padding: 16px 18px; box-shadow: 0 8px 24px rgba(15, 23, 42, .04); }
    .info h4 { display: flex; align-items: center; gap: 8px; margin: 0 0 10px; font-size: 13.5px; color: #0f172a; } .info h4 mat-icon { color: #4f46e5; font-size: 18px; width: 18px; height: 18px; }
    .info p { margin: 0; padding: 6px 0; font-size: 13px; color: #334155; } .info small { display: block; color: #94a3b8; font-size: 11.5px; text-transform: uppercase; letter-spacing: .05em; font-weight: 700; }
    .count { display: flex; justify-content: space-between; } .count b { color: #4338ca; }
    .tip { background: #f5f6ff; border-color: #e0e4ff; }
    @media (max-width: 1000px) { .layout { grid-template-columns: 1fr; } aside { position: static; margin-top: 0; } }
    .hero { margin-bottom: 12px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px; padding: 22px 24px; border-radius: 18px; color: #fff; background: linear-gradient(120deg, #4f46e5, #7c3aed); box-shadow: 0 14px 34px rgba(79, 70, 229, .25); }
    .hero small { opacity: .8; text-transform: uppercase; letter-spacing: .08em; font-weight: 700; font-size: 11px; } .hero h2 { margin: 4px 0 0; color: #fff; font-size: 22px; } .hero h2::first-letter { text-transform: uppercase; }
    .hero.later { background: linear-gradient(120deg, #475569, #6366f1); }
    .pick { flex: 1 1 260px; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; padding: 0; }
    .status { display: inline-block; margin-top: 8px; font-size: 13px; font-weight: 600; opacity: .9; }
    .side { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
    .unsaved { margin-right: auto; align-self: center; color: #b45309; font-size: 12.5px; font-weight: 600; }
    .present { --mat-button-filled-container-color: #fff; --mat-button-filled-label-text-color: #4338ca; background: #fff !important; color: #4338ca !important; height: 46px; }
    .done { display: flex; align-items: center; gap: 8px; padding: 10px 14px; border-radius: 12px; background: rgba(255, 255, 255, .16); font-size: 13.5px; font-weight: 600; }
    .sent { display: flex; align-items: center; gap: 8px; margin: 14px 0 0; padding: 10px 14px; border-radius: 12px; background: #dcfce7; color: #15803d; font-size: 13.5px; }
    .steps { display: flex; gap: 8px; margin: 18px 0 12px; flex-wrap: wrap; } .steps button { display: flex; align-items: center; gap: 8px; border: 1.5px solid #e6e9f2; background: #fff; border-radius: 999px; padding: 6px 16px 6px 6px; cursor: pointer; font: inherit; font-weight: 600; color: #64748b; }
    .steps b { width: 24px; height: 24px; border-radius: 50%; background: #eef1f6; display: grid; place-items: center; font-size: 12px; } .steps .on { border-color: #4f46e5; color: #4338ca; } .steps .on b { background: #4f46e5; color: #fff; }
    .panel { background: #fff; border-radius: 18px; padding: 22px 24px; box-shadow: 0 1px 2px rgba(15, 23, 42, .05), 0 8px 24px rgba(15, 23, 42, .04); }
    h3 { margin: 0 0 16px; font-size: 16px; color: #0f172a; }
    .block { border: 1px solid #eceff5; border-radius: 14px; padding: 14px 16px 16px; margin-bottom: 12px; display: grid; gap: 7px; animation: in .25s ease both; }
    .top { display: flex; justify-content: space-between; align-items: center; } label { font-size: 12.5px; font-weight: 600; color: #334155; }
    input, textarea { width: 100%; border: 1.5px solid #e6e9f2; border-radius: 12px; background: #f8f9fd; padding: 11px 13px; font: inherit; font-size: 14px; color: #0f172a; outline: 0; transition: border-color .15s, box-shadow .15s; }
    input:focus, textarea:focus { background: #fff; border-color: #4f46e5; box-shadow: 0 0 0 4px rgba(79, 70, 229, .13); } textarea { resize: vertical; line-height: 1.5; }
    .del { border: 0; background: transparent; cursor: pointer; color: #94a3b8; display: grid; place-items: center; border-radius: 8px; padding: 2px; } .del:hover { color: #dc2626; background: #fee2e2; }
    .add { width: 100%; display: flex; align-items: center; justify-content: center; gap: 6px; padding: 12px; border: 1.5px dashed #c7ccf5; border-radius: 14px; background: #f8f9ff; color: #4f46e5; font: inherit; font-weight: 600; cursor: pointer; } .add:hover { background: #eef0ff; }
    footer { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 10px; margin-top: 18px; }
    .err { background: #fdecec; color: #b91c1c; padding: 10px 12px; border-radius: 10px; font-size: 13px; }
    .none { text-align: center; padding: 56px 16px; color: #94a3b8; background: #fff; border-radius: 18px; } .none mat-icon { font-size: 40px; width: 40px; height: 40px; }
    @keyframes in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
  `,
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
