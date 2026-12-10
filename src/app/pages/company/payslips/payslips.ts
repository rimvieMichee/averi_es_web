import { Component, inject, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { firstValueFrom } from 'rxjs';
import { Api } from '../../../core/api';
import { AuthStore } from '../../../core/auth';
import { Col } from '../../../shared/data-table.shared';
import { DataTable } from '../../../shared/data-table/data-table';
import { Notify } from '../../../shared/notify';
import { PageHeader } from '../../../shared/page-header/page-header';

// ========== Bulletins (côté gestion) ==========
@Component({
  selector: 'app-payslips',
  imports: [PageHeader, DataTable, MatButtonModule],
  templateUrl: './payslips.html',
})
export class Payslips {
  readonly auth = inject(AuthStore);
  private readonly api = inject(Api);
  private readonly notify = inject(Notify);
  private readonly table = viewChild.required<DataTable>('t');
  readonly cols: Col[] = [
    { key: 'number', label: 'Numéro' }, { key: 'version', label: 'Version' }, { key: 'generatedAt', label: 'Généré le', type: 'date' },
    { key: 'st', label: 'État', type: 'fn', fn: (r) => (r.supersededAt ? 'Remplacé' : r.publishedAt ? 'Publié' : 'Non publié') },
  ];
  download(r: { id: string }) { this.api.get<{ url: string }>(`/payslips/${r.id}/download-url`).subscribe({ next: (x) => window.open(x.url, '_blank', 'noopener'), error: (e) => this.notify.fail(e) }); }
  async publish(r: { id: string }) {
    try { await firstValueFrom(this.api.post(`/payslips/${r.id}/publish`)); this.notify.ok('Bulletin publié, l\'employé est notifié'); this.table().reload(); } catch (e) { this.notify.fail(e); }
  }
}
