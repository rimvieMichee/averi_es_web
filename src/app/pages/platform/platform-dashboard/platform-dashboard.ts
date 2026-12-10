import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { firstValueFrom } from 'rxjs';
import { Api, errorMessage } from '../../../core/api';
import { dateFr, fcfa, label } from '../../../core/format';
import { BarChart } from '../../../shared/bar-chart/bar-chart';
import { Donut } from '../../../shared/donut/donut';
import { Notify } from '../../../shared/notify';
import { Kpi } from '../../../shared/kpi/kpi';
import { PageHeader } from '../../../shared/page-header/page-header';
import { State } from '../../../shared/state/state';

// ========== SA-01 : tableau de bord plateforme ==========
@Component({
  selector: 'app-platform-dashboard',
  imports: [PageHeader, State, Kpi, MatCardModule, MatButtonModule, RouterLink, Donut, BarChart],
  templateUrl: './platform-dashboard.html',
  styleUrl: './platform-dashboard.scss',
})
export class PlatformDashboard {
  private readonly api = inject(Api);
  private readonly notify = inject(Notify);
  readonly fcfa = fcfa; readonly dateFr = dateFr;
  readonly loading = signal(true); readonly error = signal<string | null>(null);
  readonly d = signal<{ companiesByStatus: Record<string, number>; subscriptionsByStatus: Record<string, number>; invoicedAmount: string; collectedAmount: string; expiringSoon: { id: string; endsAt: string; company: { id: string; name: string } }[] } | null>(null);
  constructor() { this.load(); }
  subs(d: { subscriptionsByStatus: Record<string, number> }) { return Object.entries(d.subscriptionsByStatus).map(([k, v]) => ({ name: label(k), count: v })); }
  money(d: { invoicedAmount: string; collectedAmount: string }) { return [{ label: 'Facturé', value: Number(d.invoicedAmount) }, { label: 'Encaissé', value: Number(d.collectedAmount) }]; }
  load() { this.api.get<ReturnType<typeof this.d>>('/platform/dashboard').subscribe({ next: (r) => { this.d.set(r); this.loading.set(false); }, error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); } }); }
  async sweep() {
    try { const r = await firstValueFrom(this.api.post<Record<string, number>>('/platform/subscriptions/sweep')); this.notify.ok(`Cycle exécuté : ${JSON.stringify(r)}`); this.load(); } catch (e) { this.notify.fail(e); }
  }
}
