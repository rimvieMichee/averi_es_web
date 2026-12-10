import { Component, inject, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatTabsModule } from '@angular/material/tabs';
import { firstValueFrom } from 'rxjs';
import { Api } from '../../../core/api';
import { AuthStore } from '../../../core/auth';
import { Col } from '../../../shared/data-table.shared';
import { DataTable } from '../../../shared/data-table/data-table';
import { Dialogs } from '../../../shared/dialog.service';
import { Field } from '../../../shared/dialogs.shared';
import { Notify } from '../../../shared/notify';
import { PageHeader } from '../../../shared/page-header/page-header';

// ========== EN-05 : organisation (établissements, départements, fonctions) ==========
@Component({
  selector: 'app-organization',
  imports: [PageHeader, DataTable, MatButtonModule, MatTabsModule],
  templateUrl: './organization.html',
  styleUrl: './organization.scss',
})
export class Organization {
  private readonly auth = inject(AuthStore);
  private readonly api = inject(Api);
  private readonly dialogs = inject(Dialogs);
  private readonly notify = inject(Notify);
  private readonly tEst = viewChild<DataTable>('e');
  private readonly tDep = viewChild<DataTable>('d');
  private readonly tPos = viewChild<DataTable>('p');
  private table(kind: string) { return kind === 'establishments' ? this.tEst() : kind === 'departments' ? this.tDep() : this.tPos(); }
  readonly canManage = () => this.auth.can('organization.manage') && !this.auth.isReadOnly();
  readonly active = (r: any) => (r.isActive ? 'Actif' : 'Inactif');
  readonly estCols: Col[] = [{ key: 'code', label: 'Code' }, { key: 'name', label: 'Nom' }, { key: 'address', label: 'Adresse' }, { key: 'isActive', label: 'Statut', type: 'fn', fn: this.active }];
  readonly depCols: Col[] = [{ key: 'code', label: 'Code' }, { key: 'name', label: 'Nom' }, { key: 'isActive', label: 'Statut', type: 'fn', fn: this.active }];
  readonly posCols: Col[] = [{ key: 'title', label: 'Intitulé' }, { key: 'category', label: 'Catégorie' }, { key: 'level', label: 'Niveau' }, { key: 'isActive', label: 'Statut', type: 'fn', fn: this.active }];
  async add(kind: 'establishments' | 'departments' | 'positions') {
    const fields: Field[] = kind === 'positions'
      ? [{ name: 'title', label: 'Intitulé', required: true }, { name: 'category', label: 'Catégorie' }, { name: 'level', label: 'Niveau' }]
      : [{ name: 'name', label: 'Nom', required: true }, { name: 'code', label: 'Code (2-20 car.)', required: true }];
    const ok = await this.dialogs.form({ title: 'Ajouter', fields, submit: (v) => this.api.post(`/${kind}`, v) });
    if (ok) { this.notify.ok('Ajouté'); this.table(kind)?.reload(); }
  }
  async toggle(kind: 'establishments' | 'departments' | 'positions', r: { id: string; isActive: boolean }) {
    try { await firstValueFrom(this.api.patch(`/${kind}/${r.id}`, { isActive: !r.isActive })); this.notify.ok('Mis à jour'); this.table(kind)?.reload(); } catch (e) { this.notify.fail(e); }
  }
}
