import { Component } from '@angular/core';
import { Col, TableFilter, enumFilter } from '../../../shared/data-table.shared';
import { DataTable } from '../../../shared/data-table/data-table';
import { PageHeader } from '../../../shared/page-header/page-header';

// ========== SA-05 : abonnements ==========
@Component({
  selector: 'app-subscriptions',
  imports: [PageHeader, DataTable],
  templateUrl: './subscriptions.html',
})
export class Subscriptions {
  readonly filters: TableFilter[] = [enumFilter('status', 'Statut', ['PENDING', 'ACTIVE', 'GRACE', 'EXPIRED', 'SUSPENDED', 'CANCELLED'])];
  readonly cols: Col[] = [
    { key: 'company.name', label: 'Entreprise' }, { key: 'plan.name', label: 'Forfait' }, { key: 'status', label: 'Statut', type: 'badge' },
    { key: 'startsAt', label: 'Début', type: 'date' }, { key: 'endsAt', label: 'Échéance', type: 'date' }, { key: 'priceSnapshot', label: 'Prix', type: 'money', align: 'right' },
  ];
}
