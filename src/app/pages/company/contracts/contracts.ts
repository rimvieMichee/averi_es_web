import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Col, TableFilter, enumFilter } from '../../../shared/data-table.shared';
import { DataTable } from '../../../shared/data-table/data-table';
import { PageHeader } from '../../../shared/page-header/page-header';

// ========== EN-04 : contrats (alertes d'expiration) ==========
@Component({
  selector: 'app-contracts',
  imports: [PageHeader, DataTable],
  templateUrl: './contracts.html',
})
export class Contracts {
  private readonly router = inject(Router);
  readonly filters: TableFilter[] = [
    enumFilter('status', 'Statut', ['DRAFT', 'ACTIVE', 'EXPIRED', 'TERMINATED']),
    { param: 'contractType', label: 'Type', options: ['CDI', 'CDD', 'STAGE', 'PRESTATION'].map((v) => ({ value: v, label: v })) },
    { param: 'expiringInDays', label: 'Échéance', options: [30, 60, 90].map((v) => ({ value: String(v), label: `Sous ${v} jours` })) },
  ];
  readonly cols: Col[] = [
    { key: 'emp', label: 'Employé', type: 'avatar', fn: (r) => `${r.employee.firstName} ${r.employee.lastName}`, sub: 'employee.employeeNumber' },
    { key: 'contractType', label: 'Type' }, { key: 'startDate', label: 'Début', type: 'date' }, { key: 'endDate', label: 'Fin', type: 'date' }, { key: 'effectiveStatus', label: 'Statut', type: 'badge' },
  ];
  open(r: { employeeId: string }) { void this.router.navigate(['/app/employees', r.employeeId]); }
}
