import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { AuthStore } from '../../../core/auth';
import { Col, TableFilter, enumFilter } from '../../../shared/data-table.shared';
import { DataTable } from '../../../shared/data-table/data-table';
import { PageHeader } from '../../../shared/page-header/page-header';
import { monthName } from '../payouts.shared';

// ========== Listes de paiement : historique des envois et accès à la création ==========
@Component({
  selector: 'app-payouts',
  imports: [PageHeader, DataTable, MatButtonModule, MatIconModule],
  templateUrl: './payouts.html',
})
export class Payouts {
  readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  readonly filters: TableFilter[] = [enumFilter('status', 'Statut', ['PENDING_VALIDATION', 'VALIDATED', 'REJECTED'])];
  readonly cols: Col[] = [
    { key: 'm', label: 'Mois', type: 'fn', fn: (r) => monthName(r.month) },
    { key: 'status', label: 'Statut', type: 'badge' },
    { key: 'v', label: 'Validations', type: 'fn', fn: (r) => (r.status === 'REJECTED' ? '—' : `${r.status === 'VALIDATED' ? 3 : r.approvedCount} / 3`) },
    { key: 'p', label: 'Payés', type: 'fn', fn: (r) => (r.status === 'VALIDATED' ? `${r.paidCount} / ${r.count}` : `${r.count} employé${r.count > 1 ? 's' : ''}`) },
    { key: 'total', label: 'Total', type: 'money', align: 'right' },
    { key: 'submittedBy', label: 'Envoyée par' },
    { key: 'submittedAt', label: 'Envoyée le', type: 'datetime' },
  ];
  create() { void this.router.navigate(['/app/payouts/new']); }
  open(r: { id: string }) { void this.router.navigate(['/app/payouts', r.id]); }
}
