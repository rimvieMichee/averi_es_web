import { Component, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { Api, errorMessage } from '../../../core/api';
import { AuthStore } from '../../../core/auth';
import { dateFr, fcfa, label, monthLabel } from '../../../core/format';
import { Col } from '../../../shared/data-table.shared';
import { DataTable } from '../../../shared/data-table/data-table';
import { Dialogs } from '../../../shared/dialog.service';
import { Notify } from '../../../shared/notify';
import { Badge } from '../../../shared/badge/badge';
import { Kpi } from '../../../shared/kpi/kpi';
import { PageHeader } from '../../../shared/page-header/page-header';
import { State } from '../../../shared/state/state';
import { ResultDialog } from '../result-dialog/result-dialog';

// ========== PA-02..PA-06 : détail d'une période (résultats, anomalies, workflow, bulletins) ==========
@Component({
  selector: 'app-payroll-detail',
  imports: [PageHeader, State, Badge, Kpi, DataTable, MatButtonModule, MatCardModule, RouterLink],
  templateUrl: './payroll-detail.html',
  styleUrl: './payroll-detail.scss',
})
export class PayrollDetail {
  readonly auth = inject(AuthStore);
  private readonly api = inject(Api);
  private readonly dialogs = inject(Dialogs);
  private readonly dialog = inject(MatDialog);
  private readonly notify = inject(Notify);
  readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id')!;
  readonly fcfa = fcfa; readonly dateFr = dateFr; readonly label = label; readonly monthLabel = monthLabel;
  readonly p = signal<any>(null);
  readonly loading = signal(true); readonly error = signal<string | null>(null); readonly busy = signal(false);
  private readonly table = viewChild<DataTable>('t');
  readonly cols: Col[] = [
    { key: 'employee.employeeNumber', label: 'Matricule' }, { key: 'n', label: 'Employé', type: 'fn', fn: (r) => `${r.employee.lastName} ${r.employee.firstName}` },
    { key: 'gross', label: 'Brut', type: 'money', align: 'right' }, { key: 'deductions', label: 'Retenues', type: 'money', align: 'right' }, { key: 'net', label: 'Net', type: 'money', align: 'right' },
    { key: 'paid', label: 'Payé', type: 'money', align: 'right' }, { key: 'status', label: 'Statut', type: 'badge' },
    { key: 'a', label: 'Anomalies', type: 'fn', fn: (r) => (r.blocking ? `${r.blocking} bloquante(s)` : r.warnings ? `${r.warnings} avert.` : '—') },
  ];
  constructor() { this.load(); }
  load() { this.api.get<unknown>(`/payroll/periods/${this.id}`).subscribe({ next: (r) => { this.p.set(r); this.loading.set(false); }, error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); } }); }
  private refresh() { this.load(); this.table()?.reload(); }

  async calculate() {
    this.busy.set(true);
    try { await firstValueFrom(this.api.post(`/payroll/periods/${this.id}/calculate`)); this.notify.ok('Calcul terminé'); this.refresh(); } catch (e) { this.notify.fail(e); } finally { this.busy.set(false); }
  }
  async act(action: string, title: string, comment = false) {
    if (comment) {
      const ok = await this.dialogs.form({ title, submitLabel: 'Confirmer', intro: 'Vous ne pouvez pas approuver une paie que vous avez préparée.', fields: [{ name: 'comment', label: 'Commentaire (facultatif)', type: 'textarea' }], submit: (v) => this.api.post(`/payroll/periods/${this.id}/${action}`, v) });
      if (ok) { this.notify.ok('Décision enregistrée'); this.refresh(); }
      return;
    }
    if (!(await this.dialogs.confirm(title, 'Cette action est tracée dans le journal d\'audit.'))) return;
    try { await firstValueFrom(this.api.post(`/payroll/periods/${this.id}/${action}`)); this.notify.ok('Action effectuée'); this.refresh(); } catch (e) { this.notify.fail(e); }
  }
  async reject() {
    const ok = await this.dialogs.form({ title: 'Rejeter la paie', submitLabel: 'Rejeter', fields: [{ name: 'comment', label: 'Motif du rejet (obligatoire)', type: 'textarea', required: true }], submit: (v) => this.api.post(`/payroll/periods/${this.id}/reject`, v) });
    if (ok) { this.notify.ok('Paie rejetée, le préparateur est notifié'); this.refresh(); }
  }
  async variables() {
    const [comps, pop, current] = await Promise.all([
      firstValueFrom(this.api.get<any[]>('/salary-components')),
      firstValueFrom(this.api.get<any[]>(`/payroll/periods/${this.id}/population`)),
      firstValueFrom(this.api.get<any[]>(`/payroll/periods/${this.id}/variables`)),
    ]);
    const vars = comps.filter((c) => c.nature === 'VARIABLE' && c.isActive);
    if (vars.length === 0) { this.notify.fail({ error: { message: 'Aucun élément de paie variable défini.' } }); return; }
    const ok = await this.dialogs.form({
      title: 'Ajouter une variable du mois', intro: `${current.length} variable(s) déjà saisie(s) (conservées).`,
      fields: [
        { name: 'employeeId', label: 'Employé', type: 'select', required: true, options: pop.map((e) => ({ value: e.id, label: `${e.employeeNumber} — ${e.lastName} ${e.firstName}` })) },
        { name: 'componentId', label: 'Élément', type: 'select', required: true, options: vars.map((c) => ({ value: c.id, label: c.label })) },
        { name: 'amount', label: 'Montant (FCFA)', required: true }, { name: 'note', label: 'Note' },
      ],
      submit: (v) => {
        const keep = current.filter((c) => !(c.employeeId === v['employeeId'] && c.componentId === v['componentId'])).map((c) => ({ employeeId: c.employeeId, componentId: c.componentId, amount: String(c.amount), note: c.note ?? undefined }));
        return this.api.put(`/payroll/periods/${this.id}/variables`, { items: [...keep, { employeeId: v['employeeId'], componentId: v['componentId'], amount: String(v['amount']), note: v['note'] }] });
      },
    });
    if (ok) this.notify.ok('Variable enregistrée : relancez le calcul');
  }
  detail(r: { id: string }) { this.dialog.open(ResultDialog, { data: { periodId: this.id, payrollId: r.id }, width: '720px', maxWidth: '95vw' }); }
  async payslip(r: { id: string }) {
    try { const s = await firstValueFrom(this.api.post<{ number: string }>(`/payroll/payrolls/${r.id}/payslips`)); this.notify.ok(`Bulletin ${s.number} généré (non publié)`); } catch (e) { this.notify.fail(e); }
  }
  csv() { this.api.csv(`/reports/payroll/${this.id}.csv`).subscribe({ next: (b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'paie.csv'; a.click(); URL.revokeObjectURL(a.href); }, error: (e) => this.notify.fail(e) }); }
}
