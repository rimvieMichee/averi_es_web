import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Observable } from 'rxjs';
import { Api, errorMessage } from '../../core/api';
import { dateTimeFr } from '../../core/format';
import { longDay, weekRange } from '../../core/week';
import { Notify } from '../../shared/notify';
import { PageHeader, State } from '../../shared/ui';

interface Item { title: string; detail: string }
interface Mine {
  meeting: { id: string; date: string; time: string | null; isToday: boolean; activityFrom: string; activityTo: string; planFrom: string; planTo: string } | null;
  participation: { presentAt: string | null; submittedAt: string | null; activities: Item[]; plans: Item[] } | null;
}
const blank = (): Item => ({ title: '', detail: '' });

// ========== Espace employé : présence le jour J, puis point en deux étapes (activités, perspectives) ==========
@Component({
  selector: 'app-me-meeting',
  imports: [FormsModule, PageHeader, State, MatButtonModule, MatIconModule],
  template: `
    <app-page-header title="Réunion" subtitle="Présence et point de la semaine" />
    <app-state [loading]="loading()" [error]="error()">
      @if (data()?.meeting; as m) {
        <section class="hero">
          <div><small>{{ m.isToday ? "C'est aujourd'hui" : 'Prochaine réunion' }}</small><h2>{{ longDay(m.date) }}{{ m.time ? ' à ' + m.time : '' }}</h2></div>
          @if (data()!.participation?.presentAt; as at) { <span class="done"><mat-icon>check_circle</mat-icon> Présence enregistrée le {{ dateTimeFr(at) }}</span> }
          @else if (m.isToday) { <button mat-flat-button class="present" (click)="present(m.id)" [disabled]="busy()"><mat-icon>how_to_reg</mat-icon> Je suis présent(e)</button> }
          @else { <span class="wait"><mat-icon>schedule</mat-icon> La présence se marque le jour de la réunion</span> }
        </section>

        @if (data()!.participation?.submittedAt; as sent) {
          <p class="sent" role="status"><mat-icon>send</mat-icon> Point envoyé le {{ dateTimeFr(sent) }}. Vous pouvez le modifier et le renvoyer jusqu'au jour de la réunion.</p>
        }

        <nav class="steps" aria-label="Étapes">
          <button type="button" [class.on]="step() === 1" (click)="step.set(1)"><b>1</b> Activités de la semaine</button>
          <button type="button" [class.on]="step() === 2" (click)="next()"><b>2</b> Perspectives</button>
        </nav>

        <section class="panel">
          <h3>{{ step() === 1 ? 'Activités de la semaine du ' + range(m.activityFrom, m.activityTo) : 'Perspectives de la semaine du ' + range(m.planFrom, m.planTo) }}</h3>
          @for (item of list(); track item; let i = $index) {
            <div class="block">
              <div class="top">
                <label [for]="'t' + step() + '-' + i">Titre {{ i + 1 }}</label>
                @if (list().length > 1) { <button type="button" class="del" (click)="remove(i)" [attr.aria-label]="'Supprimer le titre ' + (i + 1)"><mat-icon>delete_outline</mat-icon></button> }
              </div>
              <input [id]="'t' + step() + '-' + i" [(ngModel)]="item.title" maxlength="150" [placeholder]="step() === 1 ? 'Ex. Inventaire du dépôt' : 'Ex. Relance des clients'" />
              <label [for]="'d' + step() + '-' + i">{{ step() === 1 ? 'Travail effectué' : 'Détail' }}</label>
              <textarea [id]="'d' + step() + '-' + i" [(ngModel)]="item.detail" rows="4" maxlength="3000" [placeholder]="step() === 1 ? 'Décrivez ce que vous avez réalisé…' : 'Décrivez ce que vous prévoyez…'"></textarea>
            </div>
          }
          <button type="button" class="add" (click)="add()" [disabled]="list().length >= 30"><mat-icon>add</mat-icon> Ajouter le titre {{ list().length + 1 }}</button>
          @if (formError()) { <p class="err" role="alert">{{ formError() }}</p> }
          <footer>
            @if (step() === 1) { <button mat-flat-button (click)="next()">Passer aux perspectives <mat-icon iconPositionEnd>arrow_forward</mat-icon></button> }
            @else {
              <button mat-stroked-button (click)="step.set(1)">Retour</button>
              <button mat-flat-button (click)="send(m.id)" [disabled]="busy()"><mat-icon>send</mat-icon> {{ busy() ? 'Envoi…' : 'Envoyer mon point' }}</button>
            }
          </footer>
        </section>
      } @else {
        <div class="none"><mat-icon>event_busy</mat-icon><p>Aucun jour de réunion n'est encore fixé par votre entreprise.</p></div>
      }
    </app-state>`,
  styles: `
    .hero { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px; padding: 22px 24px; border-radius: 18px; color: #fff; background: linear-gradient(120deg, #4f46e5, #7c3aed); box-shadow: 0 14px 34px rgba(79, 70, 229, .25); }
    .hero small { opacity: .8; text-transform: uppercase; letter-spacing: .08em; font-weight: 700; font-size: 11px; } .hero h2 { margin: 4px 0 0; color: #fff; font-size: 22px; } .hero h2::first-letter { text-transform: uppercase; }
    .present { --mat-button-filled-container-color: #fff; --mat-button-filled-label-text-color: #4338ca; background: #fff !important; color: #4338ca !important; height: 46px; }
    .done, .wait { display: flex; align-items: center; gap: 8px; padding: 10px 14px; border-radius: 12px; background: rgba(255, 255, 255, .16); font-size: 13.5px; font-weight: 600; }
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
    footer { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
    .err { background: #fdecec; color: #b91c1c; padding: 10px 12px; border-radius: 10px; font-size: 13px; }
    .none { text-align: center; padding: 56px 16px; color: #94a3b8; background: #fff; border-radius: 18px; } .none mat-icon { font-size: 40px; width: 40px; height: 40px; }
    @keyframes in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
  `,
})
export class MeMeeting {
  private readonly api = inject(Api);
  private readonly notify = inject(Notify);
  readonly longDay = longDay; readonly range = weekRange; readonly dateTimeFr = dateTimeFr;
  readonly loading = signal(true); readonly error = signal<string | null>(null);
  readonly data = signal<Mine | null>(null);
  readonly step = signal<1 | 2>(1);
  readonly busy = signal(false);
  readonly formError = signal<string | null>(null);
  readonly activities = signal<Item[]>([blank()]);
  readonly plans = signal<Item[]>([blank()]);

  constructor() {
    this.api.get<Mine>('/me/meeting').subscribe({
      next: (r) => {
        this.data.set(r);
        const p = r.participation;
        if (p?.activities.length) this.activities.set(p.activities.map((i) => ({ ...i })));
        if (p?.plans.length) this.plans.set(p.plans.map((i) => ({ ...i })));
        this.loading.set(false);
      },
      error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); },
    });
  }

  list() { return this.step() === 1 ? this.activities() : this.plans(); }
  private target() { return this.step() === 1 ? this.activities : this.plans; }
  add() { this.target().update((l) => [...l, blank()]); }
  remove(i: number) { this.target().update((l) => l.filter((_, k) => k !== i)); }
  private complete(items: Item[]) { return items.every((i) => i.title.trim() && i.detail.trim()); }
  next() {
    if (!this.complete(this.activities())) { this.step.set(1); this.formError.set('Remplissez le titre et le travail effectué de chaque bloc (ou supprimez le bloc vide).'); return; }
    this.formError.set(null); this.step.set(2);
  }
  present(id: string) { this.save(this.api.post<Mine>(`/me/meeting/${id}/presence`), 'Présence enregistrée'); }
  send(id: string) {
    if (!this.complete(this.activities())) { this.next(); return; }
    if (!this.complete(this.plans())) { this.formError.set('Remplissez le titre et le détail de chaque perspective.'); return; }
    this.formError.set(null);
    this.save(this.api.put<Mine>(`/me/meeting/${id}/report`, { activities: this.activities(), plans: this.plans() }), 'Votre point a été envoyé');
  }
  private save(call: Observable<Mine>, message: string) {
    this.busy.set(true);
    call.subscribe({
      next: (r) => { this.data.set(r); this.busy.set(false); this.notify.ok(message); },
      error: (e) => { this.busy.set(false); this.notify.fail(e); },
    });
  }
}
