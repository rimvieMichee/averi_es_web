import { Component, inject, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Api, newKey } from '../../../core/api';
import { fcfa } from '../../../core/format';
import { Col, TableFilter, enumFilter } from '../../../shared/data-table.shared';
import { DataTable } from '../../../shared/data-table/data-table';
import { Dialogs } from '../../../shared/dialog.service';
import { Notify } from '../../../shared/notify';
import { PageHeader } from '../../../shared/page-header/page-header';

const METHODS = [{ value: 'BANK_TRANSFER', label: 'Virement' }, { value: 'MOBILE_MONEY', label: 'Mobile money' }, { value: 'CASH', label: 'Espèces' }, { value: 'CHEQUE', label: 'Chèque' }];

// ========== SA-06 : factures et règlements ==========
@Component({
  selector: 'app-invoices',
  imports: [PageHeader, DataTable, MatButtonModule],
  templateUrl: './invoices.html',
})
export class Invoices {
  private readonly api = inject(Api);
  private readonly dialogs = inject(Dialogs);
  private readonly notify = inject(Notify);
  private readonly table = viewChild.required<DataTable>('t');
  readonly filters: TableFilter[] = [enumFilter('status', 'Statut', ['DRAFT', 'ISSUED', 'PAID', 'VOID'])];
  readonly cols: Col[] = [
    { key: 'number', label: 'N°' }, { key: 'company.name', label: 'Entreprise' }, { key: 'amount', label: 'Montant', type: 'money', align: 'right' },
    { key: 'paidAmount', label: 'Réglé', type: 'money', align: 'right' }, { key: 'status', label: 'Statut', type: 'badge' }, { key: 'dueAt', label: 'Échéance', type: 'date' },
  ];
  async pay(inv: { id: string; number: string; amount: string; paidAmount: string }) {
    const key = newKey();
    const rest = Number(inv.amount) - Number(inv.paidAmount);
    const ok = await this.dialogs.form({
      title: `Règlement de ${inv.number}`, intro: `Solde restant : ${fcfa(rest)}`,
      fields: [{ name: 'amount', label: 'Montant', required: true, value: String(rest) }, { name: 'method', label: 'Mode', type: 'select', required: true, options: METHODS, value: 'BANK_TRANSFER' }, { name: 'reference', label: 'Référence' }, { name: 'paidAt', label: 'Date', type: 'date' }],
      submit: (v) => this.api.post(`/platform/invoices/${inv.id}/payments`, { ...v, amount: String(v['amount']) }, { 'Idempotency-Key': key }),
    });
    if (ok) { this.notify.ok('Règlement enregistré'); this.table().reload(); }
  }
}
