import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Api, errorMessage } from '../../../core/api';
import { AuthStore } from '../../../core/auth';
import { dateTimeFr, fcfa } from '../../../core/format';
import { Realtime } from '../../../core/realtime';
import { Badge } from '../../../shared/badge/badge';
import { Dialogs } from '../../../shared/dialog.service';
import { Notify } from '../../../shared/notify';
import { PageHeader } from '../../../shared/page-header/page-header';
import { State } from '../../../shared/state/state';
import { PayoutView, monthName } from '../payouts.shared';

// ========== Détail d'une liste : validation par le responsable, cochage des paiements reçus par la RH ==========
@Component({
  selector: 'app-payout-detail',
  imports: [PageHeader, State, Badge, RouterLink, MatButtonModule, MatIconModule],
  templateUrl: './payout-detail.html',
  styleUrl: './payout-detail.scss',
})
export class PayoutDetail {
  readonly id = input.required<string>();
  readonly auth = inject(AuthStore);
  private readonly api = inject(Api);
  private readonly dialogs = inject(Dialogs);
  private readonly notify = inject(Notify);
  private readonly realtime = inject(Realtime);
  readonly fcfa = fcfa; readonly monthName = monthName; readonly dateTimeFr = dateTimeFr;
  readonly data = signal<PayoutView | null>(null);
  readonly loading = signal(true); readonly error = signal<string | null>(null); readonly busy = signal(false);
  readonly paid = computed(() => this.data()?.lines.filter((l) => l.paidAt).length ?? 0);
  readonly total = computed(() => (this.data()?.lines ?? []).reduce((s, l) => s + Number(l.amount), 0));
  readonly paidTotal = computed(() => (this.data()?.lines ?? []).filter((l) => l.paidAt).reduce((s, l) => s + Number(l.amount), 0));
  readonly canMark = computed(() => this.data()?.status === 'VALIDATED' && this.auth.can('payouts.mark') && !this.auth.isReadOnly());
  readonly canDecide = computed(() => !this.auth.isReadOnly() && (!!this.data()?.canValidate || !!this.data()?.canReject));
  readonly approved = computed(() => this.data()?.approvals.filter((a) => a.by).length ?? 0);
  readonly allPaid = computed(() => !!this.data()?.lines.length && this.paid() === this.data()!.lines.length);

  constructor() {
    // ========== Rechargée à l'ouverture et à chaque changement signalé par le serveur (validation, cochage) ==========
    effect(() => { this.id(); this.realtime.payouts(); this.realtime.notifications(); untracked(() => this.load()); });
  }
  load() {
    this.api.get<PayoutView>(`/payouts/${this.id()}`).subscribe({
      next: (r) => { this.data.set(r); this.loading.set(false); this.error.set(null); },
      error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); },
    });
  }
  private run(req: ReturnType<Api['post']>, ok: string) {
    this.busy.set(true);
    req.subscribe({ next: () => { this.busy.set(false); this.notify.ok(ok); this.load(); this.realtime.refresh(); }, error: (e) => { this.busy.set(false); this.notify.fail(e); } });
  }
  async validate() {
    if (await this.dialogs.confirm('Valider la liste ?', `${this.data()!.lines.length} employé(s), total ${fcfa(this.total())}. Votre validation s'ajoute à celles des autres responsables ; la RH cochera les paiements une fois les trois réunies.`, 'Valider')) this.run(this.api.post(`/payouts/${this.id()}/validate`), 'Votre validation est enregistrée');
  }
  async reject() {
    const ok = await this.dialogs.form({
      title: 'Rejeter la liste', intro: 'L\'émetteur en sera informé et pourra renvoyer une liste corrigée.',
      fields: [{ name: 'reason', label: 'Motif (obligatoire)', type: 'textarea', required: true }],
      submit: (v) => this.api.post(`/payouts/${this.id()}/reject`, v),
    });
    if (ok) { this.notify.ok('Liste rejetée'); this.load(); this.realtime.refresh(); }
  }
  toggle(lineId: string, paid: boolean) { this.run(this.api.post(`/payouts/${this.id()}/mark`, { paid, lineIds: [lineId] }), paid ? 'Paiement coché' : 'Paiement décoché'); }
  // ========== « Tout cocher » : sans identifiants, le serveur traite toute la liste ==========
  all(paid: boolean) { this.run(this.api.post(`/payouts/${this.id()}/mark`, { paid }), paid ? 'Tout le monde est coché' : 'Tout est décoché'); }
}
