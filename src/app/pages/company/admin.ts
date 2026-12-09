import { Component, inject, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatTabsModule } from '@angular/material/tabs';
import { firstValueFrom } from 'rxjs';
import { Api, errorMessage } from '../../core/api';
import { temporaryPassword } from '../../core/password';
import { AuthStore } from '../../core/auth';
import { label } from '../../core/format';
import { Col, DataTable } from '../../shared/data-table';
import { Dialogs } from '../../shared/dialog.service';
import { Field } from '../../shared/dialogs';
import { Notify } from '../../shared/notify';
import { PageHeader, State } from '../../shared/ui';

interface LinkableEmployee { id: string; employeeNumber: string; firstName: string; lastName: string; email: string | null }
const NO_FILE = 'none';

// ========== EN-06 : utilisateurs et rôles ==========
@Component({
  selector: 'app-users',
  imports: [PageHeader, DataTable, MatButtonModule, MatTabsModule],
  template: `
    <app-page-header title="Utilisateurs et rôles" subtitle="Accès à l'application, rôles et permissions">
      @if (!auth.isReadOnly()) { <button mat-flat-button (click)="invite()">Nouvel utilisateur</button> }
    </app-page-header>
    <mat-tab-group>
      <mat-tab label="Utilisateurs"><div class="pad">
        <app-data-table #t url="/users" [columns]="cols" emptyText="Aucun utilisateur.">
          <ng-template #actions let-r>
            @if (!auth.isReadOnly()) {
              <button mat-button (click)="roles(r)">Rôles</button>
              @if (!r['employee']) { <button mat-button (click)="link($any(r))">Relier à un employé</button> }
              @if (r.status === 'ACTIVE') { <button mat-button (click)="act(r, 'deactivate')">Désactiver</button><button mat-button (click)="act(r, 'revoke-sessions')">Révoquer les sessions</button> }
              @else { <button mat-button (click)="act(r, 'reactivate')">Réactiver</button> }
            }
          </ng-template>
        </app-data-table></div></mat-tab>
      <mat-tab label="Rôles et permissions"><div class="pad">
        <app-data-table url="/roles" [columns]="roleCols" [searchable]="false" /></div></mat-tab>
    </mat-tab-group>`,
  styles: `.pad { padding: 16px 0; }`,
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

// ========== EN-07 : paramètres de l'entreprise ==========
@Component({
  selector: 'app-settings',
  imports: [PageHeader, State, MatCardModule, MatButtonModule],
  template: `
    <app-page-header title="Paramètres" subtitle="Profil de l'entreprise et règles de fonctionnement">
      @if (!auth.isReadOnly()) { <button mat-stroked-button (click)="editProfile()">Modifier le profil</button><button mat-flat-button (click)="editSettings()">Modifier les paramètres</button> }
    </app-page-header>
    <app-state [loading]="loading()" [error]="error()">
      @if (d(); as d) {
        <div class="grid">
          <mat-card><h3>Profil</h3><p>Raison sociale : {{ d.profile.legalName }}</p><p>IFU : {{ d.profile.ifu ?? '—' }}</p><p>CNSS : {{ d.profile.cnssNumber ?? '—' }}</p><p>Adresse : {{ d.profile.address ?? '—' }}</p><p>Contact : {{ d.profile.contactEmail ?? '—' }}</p></mat-card>
          <mat-card><h3>Paramètres</h3><p>Devise : {{ d.settings.currency }}</p><p>Fuseau : {{ d.settings.timezone }}</p><p>Alerte contrats : {{ d.settings.contractAlertDays }} jours</p><p>Jeu de règles de paie : {{ d.settings.defaultRuleSetCode ?? 'par défaut' }}</p><p>Exception d'auto-approbation : {{ d.settings.allowSelfApprovalException ? 'autorisée (motif obligatoire)' : 'interdite' }}</p></mat-card>
        </div>
      }
    </app-state>`,
  styles: `.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 16px; } mat-card { padding: 16px; } h3 { margin-top: 0; }`,
})
export class Settings {
  readonly auth = inject(AuthStore);
  private readonly api = inject(Api);
  private readonly dialogs = inject(Dialogs);
  private readonly notify = inject(Notify);
  readonly d = signal<any>(null); readonly loading = signal(true); readonly error = signal<string | null>(null);
  constructor() { this.load(); }
  load() { this.api.get<unknown>('/company/settings').subscribe({ next: (r) => { this.d.set(r); this.loading.set(false); }, error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); } }); }
  async editProfile() {
    const p = this.d().profile;
    const f = (name: string, lbl: string, type?: Field['type']): Field => ({ name, label: lbl, type, value: p[name] });
    const ok = await this.dialogs.form({ title: 'Profil de l\'entreprise', fields: [f('legalName', 'Raison sociale'), f('ifu', 'IFU'), f('cnssNumber', 'N° CNSS employeur'), f('address', 'Adresse'), f('contactEmail', 'E-mail de contact', 'email'), f('contactPhone', 'Téléphone')], submit: (v) => this.api.patch('/company/profile', v) });
    if (ok) { this.notify.ok('Profil mis à jour'); this.load(); }
  }
  async editSettings() {
    const s = this.d().settings;
    const ok = await this.dialogs.form({
      title: 'Paramètres',
      fields: [{ name: 'contractAlertDays', label: 'Alerte avant fin de contrat (jours)', type: 'number', value: s.contractAlertDays }, { name: 'allowSelfApprovalException', label: 'Autoriser l\'auto-approbation exceptionnelle (petites entreprises, avec motif)', type: 'checkbox', value: s.allowSelfApprovalException }],
      submit: (v) => this.api.patch('/company/settings', v),
    });
    if (ok) { this.notify.ok('Paramètres mis à jour'); this.load(); }
  }
}

// ========== Journal d'audit entreprise ==========
@Component({
  selector: 'app-audit',
  imports: [PageHeader, DataTable],
  template: `<app-page-header title="Journal d'audit" subtitle="Lecture seule : le journal ne peut être ni modifié ni supprimé" /><app-data-table url="/audit" [columns]="cols" emptyText="Aucune entrée." />`,
})
export class Audit {
  readonly cols: Col[] = [{ key: 'createdAt', label: 'Date', type: 'datetime' }, { key: 'action', label: 'Action' }, { key: 'resourceType', label: 'Ressource' }, { key: 'result', label: 'Résultat', type: 'badge' }, { key: 'ip', label: 'IP' }];
}

// ========== Notifications ==========
@Component({
  selector: 'app-notifications',
  imports: [PageHeader, DataTable, MatButtonModule],
  template: `
    <app-page-header title="Notifications" />
    <app-data-table #t url="/notifications" [columns]="cols" [searchable]="false" emptyText="Aucune notification.">
      <ng-template #actions let-r>@if (!r.readAt) { <button mat-button (click)="read(r)">Marquer comme lue</button> }</ng-template>
    </app-data-table>`,
})
export class Notifications {
  private readonly api = inject(Api);
  private readonly table = viewChild.required<DataTable>('t');
  readonly cols: Col[] = [{ key: 'createdAt', label: 'Date', type: 'datetime' }, { key: 'title', label: 'Notification' }, { key: 'body', label: 'Détail' }, { key: 'st', label: 'État', type: 'fn', fn: (r) => (r.readAt ? 'Lue' : 'Non lue') }];
  async read(r: { id: string }) { await firstValueFrom(this.api.post(`/notifications/${r.id}/read`)); this.table().reload(); }
}
