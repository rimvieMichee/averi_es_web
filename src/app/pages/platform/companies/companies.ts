import { Component, inject, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { firstValueFrom } from 'rxjs';
import { Api } from '../../../core/api';
import { Col, TableFilter, enumFilter } from '../../../shared/data-table.shared';
import { DataTable } from '../../../shared/data-table/data-table';
import { Dialogs } from '../../../shared/dialog.service';
import { temporaryPassword } from '../../../core/password';
import { Notify } from '../../../shared/notify';
import { PageHeader } from '../../../shared/page-header/page-header';

// ========== SA-02 : liste des entreprises + création ==========
@Component({
  selector: 'app-companies',
  imports: [PageHeader, DataTable, MatButtonModule],
  templateUrl: './companies.html',
})
export class Companies {
  private readonly api = inject(Api);
  private readonly dialogs = inject(Dialogs);
  private readonly router = inject(Router);
  private readonly notify = inject(Notify);
  private readonly table = viewChild.required<DataTable>('t');
  readonly filters: TableFilter[] = [enumFilter('status', 'Statut', ['DRAFT', 'ACTIVE', 'SUSPENDED', 'ARCHIVED'])];
  readonly cols: Col[] = [
    { key: 'name', label: 'Entreprise' }, { key: 'ifu', label: 'IFU' }, { key: 'status', label: 'Statut', type: 'badge' },
    { key: 'subscription.plan.name', label: 'Forfait' }, { key: 'subscription.endsAt', label: 'Échéance', type: 'date' }, { key: 'createdAt', label: 'Créée le', type: 'date' },
  ];
  open(r: { id: string }) { void this.router.navigate(['/platform/companies', r.id]); }
  async create() {
    const plans = await firstValueFrom(this.api.get<{ id: string; name: string; isActive: boolean }[]>('/platform/plans'));
    const ok = await this.dialogs.form({
      title: 'Nouvelle entreprise', submitLabel: 'Créer',
      intro: 'Un abonnement, une facture et le compte administrateur seront créés. Notez l\'e-mail et le mot de passe provisoire avant de valider.',
      fields: [
        { name: 'name', label: 'Nom commercial', required: true }, { name: 'legalName', label: 'Raison sociale', required: true },
        { name: 'ifu', label: 'IFU' }, { name: 'contactEmail', label: 'E-mail de contact', type: 'email' },
        { name: 'planId', label: 'Forfait', type: 'select', required: true, options: plans.filter((p) => p.isActive).map((p) => ({ value: p.id, label: p.name })) },
        { name: 'adminFirstName', label: 'Administrateur : prénom', required: true }, { name: 'adminLastName', label: 'Administrateur : nom', required: true },
        { name: 'adminEmail', label: 'Administrateur : e-mail', type: 'email', required: true },
        { name: 'adminPassword', label: 'Mot de passe provisoire', required: true, value: temporaryPassword(), hint: 'Notez-le : l\'administrateur devra le changer à sa première connexion.' },
      ],
      submit: (v) => this.api.post('/platform/companies', { name: v['name'], legalName: v['legalName'], ifu: v['ifu'], contactEmail: v['contactEmail'], planId: v['planId'], admin: { firstName: v['adminFirstName'], lastName: v['adminLastName'], email: v['adminEmail'], temporaryPassword: v['adminPassword'] } }),
    });
    if (ok) { this.notify.ok('Entreprise créée'); this.table().reload(); }
  }
}
