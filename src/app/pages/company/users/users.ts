import { Component, inject, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatTabsModule } from '@angular/material/tabs';
import { firstValueFrom } from 'rxjs';
import { Api } from '../../../core/api';
import { temporaryPassword } from '../../../core/password';
import { AuthStore } from '../../../core/auth';
import { Col } from '../../../shared/data-table.shared';
import { DataTable } from '../../../shared/data-table/data-table';
import { Dialogs } from '../../../shared/dialog.service';
import { Notify } from '../../../shared/notify';
import { PageHeader } from '../../../shared/page-header/page-header';

interface LinkableEmployee { id: string; employeeNumber: string; firstName: string; lastName: string; email: string | null }

const NO_FILE = 'none';

// ========== EN-06 : utilisateurs et rôles ==========
@Component({
  selector: 'app-users',
  imports: [PageHeader, DataTable, MatButtonModule, MatTabsModule],
  templateUrl: './users.html',
  styleUrl: './users.scss',
})
export class Users {
  readonly auth = inject(AuthStore);
  private readonly api = inject(Api);
  private readonly dialogs = inject(Dialogs);
  private readonly notify = inject(Notify);
  private readonly table = viewChild.required<DataTable>('t');
  private roleOptions: { value: string; label: string }[] = [];
  readonly cols: Col[] = [
    { key: 'email', label: 'E-mail' }, { key: 'n', label: 'Nom', type: 'fn', fn: (r) => `${r.firstName} ${r.lastName}` },
    { key: 'r', label: 'Rôles', type: 'fn', fn: (r) => r.roles.map((x: any) => x.name).join(', ') },
    { key: 'f', label: 'Fiche employé', type: 'fn', fn: (r) => (r.employee ? `${r.employee.lastName} ${r.employee.firstName} (${r.employee.employeeNumber})` : '—') }, { key: 'status', label: 'Statut', type: 'badge' }, { key: 'lastLoginAt', label: 'Dernière connexion', type: 'datetime' },
  ];
  readonly roleCols: Col[] = [
    { key: 'name', label: 'Rôle' }, { key: 'memberCount', label: 'Membres' }, { key: 'p', label: 'Permissions', type: 'fn', fn: (r) => `${r.permissions.length} permission(s) : ${r.permissions.join(', ')}` },
  ];
  private async loadRoles() { if (!this.roleOptions.length) this.roleOptions = (await firstValueFrom(this.api.get<any[]>('/roles'))).map((r) => ({ value: r.code, label: r.name })); return this.roleOptions; }
  private async loadFiles() {
    const files = await firstValueFrom(this.api.get<LinkableEmployee[]>('/users/linkable-employees'));
    return { files, options: files.map((e) => ({ value: e.id, label: `${e.lastName} ${e.firstName} — ${e.employeeNumber}` })) };
  }
  async invite() {
    const [options, { files, options: fileOptions }] = await Promise.all([this.loadRoles(), this.loadFiles()]);
    // ========== Choisir une fiche préremplit l'identité et propose le rôle Employé ==========
    const prefill = (id: unknown, model: Record<string, unknown>) => {
      const e = files.find((x) => x.id === id);
      if (!e) { if (model['role'] === 'EMPLOYEE') model['role'] = ''; return; }
      model['firstName'] = e.firstName; model['lastName'] = e.lastName; model['email'] = e.email ?? '';
      model['role'] ||= 'EMPLOYEE';
    };
    let created = { email: '', password: '' };
    const ok = await this.dialogs.form({
      title: 'Nouvel utilisateur', submitLabel: 'Créer l\'accès',
      intro: 'La personne se connecte avec cet e-mail et ce mot de passe provisoire, puis doit en choisir un nouveau.',
      fields: [{ name: 'employeeId', label: 'Employé concerné', type: 'select', required: true, wide: true, onChange: prefill, options: [{ value: NO_FILE, label: 'Aucune fiche (personne externe)' }, ...fileOptions], hint: 'Seules les fiches sans compte sont proposées.' },
        { name: 'firstName', label: 'Prénom', required: true }, { name: 'lastName', label: 'Nom', required: true }, { name: 'email', label: 'E-mail', type: 'email', required: true }, { name: 'role', label: 'Rôle', type: 'select', required: true, options },
        { name: 'temporaryPassword', label: 'Mot de passe provisoire', required: true, value: temporaryPassword(), hint: '8 caractères minimum. Modifiable.' }],
      submit: (v) => {
        created = { email: String(v['email']), password: String(v['temporaryPassword']) };
        return this.api.post('/users/invite', { firstName: v['firstName'], lastName: v['lastName'], email: v['email'], roleCodes: [v['role']], temporaryPassword: v['temporaryPassword'], employeeId: v['employeeId'] === NO_FILE ? undefined : v['employeeId'] });
      },
    });
    if (!ok) return;
    this.table().reload();
    await this.dialogs.inform('Accès créé', `À transmettre à la personne — E-mail : ${created.email} · Mot de passe provisoire : ${created.password} (il ne sera plus affiché).`, 'J\'ai noté');
  }
  async link(r: { membershipId: string; email: string }) {
    const { options } = await this.loadFiles();
    const ok = await this.dialogs.form({
      title: 'Relier à un employé', submitLabel: 'Relier', intro: `${r.email} aura accès à l'espace employé de la fiche choisie (bulletins, documents, réunions).`,
      fields: [{ name: 'employeeId', label: 'Employé', type: 'select', required: true, wide: true, options }],
      submit: (v) => this.api.post(`/users/${r.membershipId}/link-employee`, { employeeId: v['employeeId'] }),
    });
    if (ok) { this.notify.ok('Compte relié à la fiche'); this.table().reload(); }
  }
  async roles(r: { membershipId: string; roles: { code: string }[] }) {
    const options = await this.loadRoles();
    const ok = await this.dialogs.form({
      title: 'Modifier le rôle', intro: 'Le dernier administrateur ne peut pas être retiré ; certains cumuls de rôles sont interdits (séparation des tâches).',
      fields: [{ name: 'role', label: 'Rôle', type: 'select', required: true, options, value: r.roles[0]?.code }],
      submit: (v) => this.api.put(`/users/${r.membershipId}/roles`, { roleCodes: [v['role']] }),
    });
    if (ok) { this.notify.ok('Rôle mis à jour'); this.table().reload(); }
  }
  async act(r: { membershipId: string }, action: string) {
    try { await firstValueFrom(this.api.post(`/users/${r.membershipId}/${action}`)); this.notify.ok('Action effectuée'); this.table().reload(); } catch (e) { this.notify.fail(e); }
  }
}
