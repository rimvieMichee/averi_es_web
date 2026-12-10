import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { Api } from '../../../core/api';
import { AuthStore } from '../../../core/auth';
import { monthLabel } from '../../../core/format';
import { Col, TableFilter, enumFilter } from '../../../shared/data-table.shared';
import { DataTable } from '../../../shared/data-table/data-table';
import { Dialogs } from '../../../shared/dialog.service';
import { PageHeader } from '../../../shared/page-header/page-header';

// ========== PA-01 : liste des périodes de paie ==========
@Component({
  selector: 'app-payroll-list',
  imports: [PageHeader, DataTable, MatButtonModule],
  templateUrl: './payroll-list.html',
})
export class PayrollList {
  readonly auth = inject(AuthStore);
  private readonly api = inject(Api);
  private readonly dialogs = inject(Dialogs);
  private readonly router = inject(Router);
  readonly filters: TableFilter[] = [enumFilter('status', 'Statut', ['DRAFT', 'NEEDS_REVIEW', 'SUBMITTED', 'REJECTED', 'APPROVED', 'PAYMENT_IN_PROGRESS', 'CLOSED'])];
  readonly cols: Col[] = [
    { key: 'p', label: 'Période', type: 'fn', fn: (r) => monthLabel(r.year, r.month) }, { key: 'status', label: 'Statut', type: 'badge' },
    { key: 'ruleVersion.code', label: 'Règles' }, { key: 'rv', label: 'Nature', type: 'fn', fn: (r) => (r.ruleVersion?.isDemo ? 'Démonstration' : 'Validées') }, { key: 'createdAt', label: 'Créée le', type: 'date' },
  ];
  open(r: { id: string }) { void this.router.navigate(['/app/payroll', r.id]); }
  async create() {
    const now = new Date();
    const ok = await this.dialogs.form({
      title: 'Nouvelle période de paie', submitLabel: 'Créer',
      fields: [{ name: 'year', label: 'Année', type: 'number', required: true, value: now.getFullYear() }, { name: 'month', label: 'Mois (1-12)', type: 'number', required: true, value: now.getMonth() + 1 }],
      submit: (v) => this.api.post<{ id: string }>('/payroll/periods', v),
    });
    if (ok) location.reload();
  }
}
