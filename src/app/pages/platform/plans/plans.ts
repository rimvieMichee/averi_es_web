import { Component, inject, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Api } from '../../../core/api';
import { Col } from '../../../shared/data-table.shared';
import { DataTable } from '../../../shared/data-table/data-table';
import { Dialogs } from '../../../shared/dialog.service';
import { Notify } from '../../../shared/notify';
import { PageHeader } from '../../../shared/page-header/page-header';

// ========== SA-04 : forfaits ==========
@Component({
  selector: 'app-plans',
  imports: [PageHeader, DataTable, MatButtonModule],
  templateUrl: './plans.html',
})
export class Plans {
  private readonly api = inject(Api);
  private readonly dialogs = inject(Dialogs);
  private readonly notify = inject(Notify);
  private readonly table = viewChild.required<DataTable>('t');
  readonly cols: Col[] = [
    { key: 'code', label: 'Code' }, { key: 'name', label: 'Nom' }, { key: 'billingPeriod', label: 'Période', type: 'label' },
    { key: 'price', label: 'Prix', type: 'money', align: 'right' }, { key: 'isActive', label: 'Statut', type: 'fn', fn: (r) => (r.isActive ? 'Actif' : 'Inactif') },
  ];
  async edit(p?: { id: string; name: string; price: string; description?: string; isActive: boolean }) {
    const ok = await this.dialogs.form({
      title: p ? `Modifier ${p.name}` : 'Nouveau forfait',
      fields: [
        ...(p ? [] : [{ name: 'code', label: 'Code (MAJUSCULES-CHIFFRES)', required: true }, { name: 'billingPeriod', label: 'Période', type: 'select' as const, required: true, options: [{ value: 'MONTHLY', label: 'Mensuel' }, { value: 'YEARLY', label: 'Annuel' }] }]),
        { name: 'name', label: 'Nom', required: true, value: p?.name }, { name: 'price', label: 'Prix (FCFA)', required: true, value: p?.price, hint: 'Montant entier ou à 2 décimales' },
        { name: 'description', label: 'Description', type: 'textarea', value: p?.description },
        ...(p ? [{ name: 'isActive', label: 'Forfait actif', type: 'checkbox' as const, value: p.isActive }] : []),
      ],
      submit: (v) => (p ? this.api.patch(`/platform/plans/${p.id}`, { ...v, price: String(v['price']) }) : this.api.post('/platform/plans', { ...v, price: String(v['price']) })),
    });
    if (ok) { this.notify.ok('Forfait enregistré'); this.table().reload(); }
  }
}
