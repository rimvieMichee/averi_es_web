import { Component, inject, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { throwError } from 'rxjs';
import { Api } from '../../../core/api';
import { Col } from '../../../shared/data-table.shared';
import { DataTable } from '../../../shared/data-table/data-table';
import { Dialogs } from '../../../shared/dialog.service';
import { Notify } from '../../../shared/notify';
import { PageHeader } from '../../../shared/page-header/page-header';

// ========== Règles de paie (jeux versionnés ; démonstration clairement signalée) ==========
@Component({
  selector: 'app-rules',
  imports: [PageHeader, DataTable, MatButtonModule],
  templateUrl: './rules.html',
})
export class Rules {
  private readonly api = inject(Api);
  private readonly dialogs = inject(Dialogs);
  private readonly notify = inject(Notify);
  private readonly table = viewChild.required<DataTable>('t');
  readonly cols: Col[] = [
    { key: 'code', label: 'Code' }, { key: 'version', label: 'Version' }, { key: 'country', label: 'Pays' },
    { key: 'effectiveFrom', label: 'Effet', type: 'date' }, { key: 'isDemo', label: 'Nature', type: 'fn', fn: (r) => (r.isDemo ? 'DÉMONSTRATION (fictif)' : 'Validé') }, { key: 'validatedBy', label: 'Validé par' },
  ];
  async create() {
    const ok = await this.dialogs.form({
      title: 'Nouvelle version de règles', intro: 'Collez les paramètres JSON (arrondi, prorata, règles). Aucun taux officiel n\'est fourni par Averi.',
      fields: [{ name: 'code', label: 'Code', required: true }, { name: 'effectiveFrom', label: 'Date d\'effet', type: 'date', required: true }, { name: 'parameters', label: 'Paramètres (JSON)', type: 'textarea', required: true }],
      submit: (v) => { let parameters: unknown; try { parameters = JSON.parse(String(v['parameters'])); } catch { return throwError(() => ({ error: { message: 'JSON invalide' } })); } return this.api.post('/platform/payroll-rules', { code: v['code'], effectiveFrom: v['effectiveFrom'], parameters }); },
    });
    if (ok) { this.notify.ok('Version créée'); this.table().reload(); }
  }
  async validate(r: { id: string; code: string; version: number }) {
    const ok = await this.dialogs.form({
      title: `Valider ${r.code} v${r.version}`, intro: 'À réserver à un professionnel de la paie : la version ne sera plus marquée « démonstration ».',
      fields: [{ name: 'validatedBy', label: 'Validé par (nom, fonction)', required: true }],
      submit: (v) => this.api.post(`/platform/payroll-rules/${r.id}/validate`, { ...v, confirm: 'CONFIRM' }),
    });
    if (ok) { this.notify.ok('Règles validées'); this.table().reload(); }
  }
}
