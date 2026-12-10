import { Component, inject, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Api } from '../../../core/api';
import { AuthStore } from '../../../core/auth';
import { Col } from '../../../shared/data-table.shared';
import { DataTable } from '../../../shared/data-table/data-table';
import { Dialogs } from '../../../shared/dialog.service';
import { Notify } from '../../../shared/notify';
import { PageHeader } from '../../../shared/page-header/page-header';

@Component({
  selector: 'app-corrections',
  imports: [PageHeader, DataTable, MatButtonModule],
  templateUrl: './corrections.html',
})
export class Corrections {
  readonly auth = inject(AuthStore);
  private readonly api = inject(Api);
  private readonly dialogs = inject(Dialogs);
  private readonly notify = inject(Notify);
  private readonly table = viewChild.required<DataTable>('t');
  readonly fields: Record<string, string> = { phone: 'Téléphone', email: 'E-mail', address: 'Adresse', emergencyContact: 'Contact d\'urgence' };
  readonly cols: Col[] = [
    { key: 'emp', label: 'Employé', type: 'fn', fn: (r) => `${r.employee.firstName} ${r.employee.lastName}` },
    { key: 'field', label: 'Champ', type: 'fn', fn: (r) => this.fields[r.field] ?? r.field }, { key: 'proposedValue', label: 'Valeur proposée' },
    { key: 'status', label: 'Statut', type: 'badge' }, { key: 'createdAt', label: 'Demandée le', type: 'date' },
  ];
  async decide(r: { id: string }, approve: boolean) {
    const ok = await this.dialogs.form({
      title: approve ? 'Approuver la correction' : 'Refuser la correction', submitLabel: approve ? 'Approuver' : 'Refuser',
      fields: [{ name: 'note', label: approve ? 'Commentaire (facultatif)' : 'Motif (obligatoire)', type: 'textarea', required: !approve }],
      submit: (v) => this.api.post(`/correction-requests/${r.id}/${approve ? 'approve' : 'reject'}`, v),
    });
    if (ok) { this.notify.ok('Demande traitée'); this.table().reload(); }
  }
}
