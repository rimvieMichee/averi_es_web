import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { Api, errorMessage } from '../../../core/api';
import { AuthStore } from '../../../core/auth';
import { actionLabel, dateFr, fcfa } from '../../../core/format';
import { Col } from '../../../shared/data-table.shared';
import { DataTable } from '../../../shared/data-table/data-table';
import { BarChart } from '../../../shared/bar-chart/bar-chart';
import { Donut } from '../../../shared/donut/donut';
import { LineChart } from '../../../shared/line-chart/line-chart';
import { PageHeader } from '../../../shared/page-header/page-header';
import { State } from '../../../shared/state/state';

// ========== EN-01 : tableau de bord entreprise (cartes, courbe d'effectif, répartition, activités, échéances) ==========
type Dash = {
  headcount: Record<string, number>; contractsExpiringIn30Days: number; pendingApprovals: number; pendingCorrections: number;
  lastPeriod: { gross: string; net: string; paid: string; employerCost: string } | null;
  headcountEvolution: { year: number; month: number; count: number }[]; byDepartment: { name: string; count: number }[];
  recentActivity: { action: string; resourceType: string; result: string; createdAt: string }[];
  upcomingDeadlines: { date: string; label: string }[];
};

@Component({
  selector: 'app-company-dashboard',
  imports: [PageHeader, State, DataTable, RouterLink, MatCardModule, MatIconModule, LineChart, Donut, BarChart],
  templateUrl: './company-dashboard.html',
  styleUrl: './company-dashboard.scss',
})
export class CompanyDashboard {
  readonly auth = inject(AuthStore);
  private readonly api = inject(Api);
  readonly fcfa = fcfa; readonly dateFr = dateFr; readonly actionLabel = actionLabel;
  readonly loading = signal(true); readonly error = signal<string | null>(null);
  readonly d = signal<Dash | null>(null);
  readonly mass = signal<{ label: string; value: number }[]>([]);
  readonly cols: Col[] = [
    { key: 'p', label: 'Période', type: 'fn', fn: (r) => `${String(r.month).padStart(2, '0')}/${r.year}` }, { key: 'status', label: 'Statut', type: 'badge' },
    { key: 'employees', label: 'Employés' }, { key: 'gross', label: 'Brut', type: 'money', align: 'right' }, { key: 'net', label: 'Net', type: 'money', align: 'right' }, { key: 'employerCost', label: 'Coût employeur', type: 'money', align: 'right' },
  ];
  private static readonly MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  total(d: Dash) { return Object.values(d.headcount).reduce((n, v) => n + v, 0); }
  evolution(d: Dash) { return d.headcountEvolution.map((e) => ({ label: CompanyDashboard.MOIS[e.month - 1], value: e.count })); }
  constructor() {
    this.api.get<Dash>('/reports/dashboard').subscribe({ next: (r) => { this.d.set(r); this.loading.set(false); }, error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); } });
    if (this.auth.can('payroll.read')) this.api.get<any[]>('/reports/payroll-mass').subscribe({ next: (r) => this.mass.set([...r].reverse().filter((p) => Number(p.net) > 0).map((p) => ({ label: `${CompanyDashboard.MOIS[p.month - 1]} ${String(p.year).slice(2)}`, value: Number(p.net) }))), error: () => undefined });
  }
}
