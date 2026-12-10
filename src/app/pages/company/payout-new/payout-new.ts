import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Api, errorMessage } from '../../../core/api';
import { fcfa } from '../../../core/format';
import { Dialogs } from '../../../shared/dialog.service';
import { Notify } from '../../../shared/notify';
import { PageHeader } from '../../../shared/page-header/page-header';
import { State } from '../../../shared/state/state';
import { PayoutCandidate, monthName } from '../payouts.shared';

interface Row extends PayoutCandidate { selected: boolean; amount: string }

// ========== Nouvelle liste : employés enregistrés avec leur salaire, montant à verser modifiable ==========
@Component({
  selector: 'app-payout-new',
  imports: [PageHeader, State, RouterLink, MatButtonModule, MatIconModule],
  templateUrl: './payout-new.html',
  styleUrl: './payout-new.scss',
})
export class PayoutNew {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly dialogs = inject(Dialogs);
  private readonly notify = inject(Notify);
  readonly fcfa = fcfa; readonly monthName = monthName;
  readonly month = signal(new Date().toISOString().slice(0, 7));
  readonly note = signal('');
  readonly rows = signal<Row[]>([]);
  readonly loading = signal(true); readonly error = signal<string | null>(null); readonly sending = signal(false);
  readonly chosen = computed(() => this.rows().filter((r) => r.selected));
  readonly total = computed(() => this.chosen().reduce((s, r) => s + (Number(r.amount) || 0), 0));
  readonly allOn = computed(() => { const free = this.rows().filter((r) => !r.alreadyListed); return free.length > 0 && free.every((r) => r.selected); });
  readonly invalid = computed(() => this.chosen().some((r) => !/^\d{1,16}(\.\d{1,2})?$/.test(r.amount) || Number(r.amount) <= 0));

  constructor() { this.load(); }
  // ========== Changer de mois recharge les employés déjà listés ce mois-là ==========
  load() {
    this.loading.set(true);
    this.api.get<{ items: PayoutCandidate[] }>('/payouts/candidates', { month: this.month() }).subscribe({
      next: (r) => { this.rows.set(r.items.map((c) => ({ ...c, selected: !c.alreadyListed && !!c.baseSalary, amount: c.baseSalary ?? '' }))); this.loading.set(false); this.error.set(null); },
      error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); },
    });
  }
  setMonth(v: string) { if (/^\d{4}-\d{2}$/.test(v)) { this.month.set(v); this.load(); } }
  patch(id: string, p: Partial<Row>) { this.rows.update((l) => l.map((r) => (r.employeeId === id ? { ...r, ...p } : r))); }
  toggleAll(on: boolean) { this.rows.update((l) => l.map((r) => (r.alreadyListed ? r : { ...r, selected: on }))); }
  changed(r: Row) { return !!r.baseSalary && Number(r.amount) !== Number(r.baseSalary); }

  async send() {
    const n = this.chosen().length;
    if (!n || this.invalid()) return;
    if (!(await this.dialogs.confirm('Envoyer la liste ?', `${n} employé(s), total ${fcfa(this.total())}, pour ${this.monthName(this.month())}.`, 'Envoyer'))) return;
    this.sending.set(true);
    this.api.post<{ id: string; status: string }>('/payouts', { month: this.month(), note: this.note() || undefined, lines: this.chosen().map((r) => ({ employeeId: r.employeeId, amount: r.amount })) }).subscribe({
      next: (r) => { this.notify.ok(r.status === 'VALIDATED' ? 'Liste envoyée et validée' : 'Liste envoyée au responsable pour validation'); void this.router.navigate(['/app/payouts', r.id]); },
      error: (e) => { this.sending.set(false); this.notify.fail(e); },
    });
  }
}
