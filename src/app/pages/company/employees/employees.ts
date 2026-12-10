import { Component, inject, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { firstValueFrom } from 'rxjs';
import { Api, Page } from '../../../core/api';
import { AuthStore } from '../../../core/auth';
import { label } from '../../../core/format';
import { Col, TableFilter, enumFilter } from '../../../shared/data-table.shared';
import { DataTable } from '../../../shared/data-table/data-table';
import { Dialogs } from '../../../shared/dialog.service';
import { Field } from '../../../shared/dialogs.shared';
import { Notify } from '../../../shared/notify';
import { PageHeader } from '../../../shared/page-header/page-header';
import { Opt } from '../hr.shared';

const opts = async (api: Api, path: string, lbl: (r: any) => string): Promise<Opt[]> =>
  (await firstValueFrom(api.get<Page<any>>(path, { pageSize: 100, active: 'true' }))).items.map((r) => ({ value: r.id, label: lbl(r) }));

// ========== EN-02 : liste des employés + création ==========
@Component({
  selector: 'app-employees',
  imports: [PageHeader, DataTable, MatButtonModule],
  templateUrl: './employees.html',
})
export class Employees {
  readonly auth = inject(AuthStore);
  private readonly api = inject(Api);
  private readonly dialogs = inject(Dialogs);
  private readonly router = inject(Router);
  private readonly notify = inject(Notify);
  private readonly table = viewChild.required<DataTable>('t');
  readonly label = label;
  readonly statuses = ['ACTIVE', 'SUSPENDED', 'NOTICE', 'EXITED'];
  // ========== Filtres : statut (fixe), service et site (chargés depuis l'organisation) ==========
  readonly filters = signal<TableFilter[]>([enumFilter('status', 'Statut', ['ACTIVE', 'SUSPENDED', 'NOTICE', 'EXITED'])]);
  readonly cols: Col[] = [
    { key: 'name', label: 'Employé', type: 'avatar', fn: (r) => `${r.firstName} ${r.lastName}`, sub: 'employeeNumber', sort: 'lastName' },
    { key: 'assignment.department.name', label: 'Département' }, { key: 'assignment.position.title', label: 'Fonction' },
    { key: 'hireDate', label: 'Embauche', type: 'date', sort: 'hireDate' }, { key: 'status', label: 'Statut', type: 'badge' },
  ];
  constructor() {
    void Promise.all([opts(this.api, '/departments', (r) => r.name), opts(this.api, '/establishments', (r) => r.name)]).then(([dep, est]) =>
      this.filters.update((f) => [...f, { param: 'departmentId', label: 'Service', options: dep }, { param: 'establishmentId', label: 'Site', options: est }])).catch(() => undefined);
  }
  open(r: { id: string }) { void this.router.navigate(['/app/employees', r.id]); }
  export() {
    this.api.csv('/reports/employees.csv').subscribe({ next: (b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'employes.csv'; a.click(); URL.revokeObjectURL(a.href); }, error: (e) => this.notify.fail(e) });
  }
  async create() {
    const [est, dep, pos] = await Promise.all([
      opts(this.api, '/establishments', (r) => r.name), opts(this.api, '/departments', (r) => r.name), opts(this.api, '/positions', (r) => r.title),
    ]);
    const canSalary = this.auth.can('compensation.manage');
    const fields: Field[] = [
      { name: 'firstName', label: 'Prénom', required: true }, { name: 'lastName', label: 'Nom', required: true },
      { name: 'hireDate', label: 'Date d\'embauche', type: 'date', required: true },
      { name: 'email', label: 'E-mail', type: 'email' }, { name: 'phone', label: 'Téléphone' },
      { name: 'establishmentId', label: 'Établissement', type: 'select', required: true, options: est },
      { name: 'departmentId', label: 'Département', type: 'select', required: true, options: dep },
      { name: 'positionId', label: 'Fonction', type: 'select', required: true, options: pos },
      { name: 'contractType', label: 'Type de contrat', type: 'select', options: [{ value: 'CDI', label: 'CDI' }, { value: 'CDD', label: 'CDD' }, { value: 'STAGE', label: 'Stage' }, { value: 'PRESTATION', label: 'Prestation' }] },
      { name: 'endDate', label: 'Fin de contrat (CDD)', type: 'date' },
      ...(canSalary ? [{ name: 'baseSalary', label: 'Salaire de base (FCFA)' } as Field] : []),
    ];
    const ok = await this.dialogs.form({
      title: 'Nouvel employé', submitLabel: 'Créer', fields,
      submit: (v) => this.api.post('/employees', {
        firstName: v['firstName'], lastName: v['lastName'], hireDate: v['hireDate'], email: v['email'], phone: v['phone'],
        assignment: { establishmentId: v['establishmentId'], departmentId: v['departmentId'], positionId: v['positionId'] },
        ...(v['contractType'] ? { contract: { contractType: v['contractType'], startDate: v['hireDate'], endDate: v['endDate'], status: 'ACTIVE' } } : {}),
        ...(v['baseSalary'] ? { initialSalary: { baseSalary: String(v['baseSalary']) } } : {}),
      }),
    });
    if (ok) { this.notify.ok('Employé créé'); this.table().reload(); }
  }
}
