import { Component, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatTabsModule } from '@angular/material/tabs';
import { tap } from 'rxjs';
import { temporaryPassword } from '../../../core/password';
import { Api, errorMessage } from '../../../core/api';
import { AuthStore } from '../../../core/auth';
import { dateFr, label } from '../../../core/format';
import { Col } from '../../../shared/data-table.shared';
import { DataTable } from '../../../shared/data-table/data-table';
import { Dialogs } from '../../../shared/dialog.service';
import { Notify } from '../../../shared/notify';
import { Badge } from '../../../shared/badge/badge';
import { PageHeader } from '../../../shared/page-header/page-header';
import { State } from '../../../shared/state/state';

// ========== EN-03 : fiche employé (informations, contrats, documents, historique, rémunération) ==========
@Component({
  selector: 'app-employee-detail',
  imports: [PageHeader, State, Badge, DataTable, MatButtonModule, MatCardModule, MatTabsModule, RouterLink],
  templateUrl: './employee-detail.html',
  styleUrl: './employee-detail.scss',
})
export class EmployeeDetail {
  readonly auth = inject(AuthStore);
  private readonly api = inject(Api);
  private readonly dialogs = inject(Dialogs);
  private readonly notify = inject(Notify);
  readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id')!;
  readonly dateFr = dateFr;
  readonly e = signal<any>(null);
  readonly loading = signal(true); readonly error = signal<string | null>(null);
  private readonly ct = viewChild<DataTable>('ct');
  private readonly dt = viewChild<DataTable>('dt');
  private readonly st = viewChild<DataTable>('st');
  readonly contractCols: Col[] = [
    { key: 'contractType', label: 'Type' }, { key: 'startDate', label: 'Début', type: 'date' }, { key: 'endDate', label: 'Fin', type: 'date' }, { key: 'effectiveStatus', label: 'Statut', type: 'badge' },
  ];
  readonly docCols: Col[] = [{ key: 'title', label: 'Titre' }, { key: 'category', label: 'Catégorie', type: 'label' }, { key: 'createdAt', label: 'Ajouté le', type: 'date' }, { key: 'isPublished', label: 'Visible employé', type: 'fn', fn: (r) => (r.isPublished ? 'Oui' : 'Non') }];
  readonly histCols: Col[] = [{ key: 'createdAt', label: 'Date', type: 'datetime' }, { key: 'eventType', label: 'Événement' }];
  readonly salaryCols: Col[] = [{ key: 'baseSalary', label: 'Salaire de base', type: 'money', align: 'right' }, { key: 'effectiveFrom', label: 'Depuis', type: 'date' }, { key: 'effectiveTo', label: 'Jusqu\'au', type: 'date' }, { key: 'reason', label: 'Motif' }];

  constructor() { this.load(); }
  load() { this.api.get<unknown>(`/employees/${this.id}`).subscribe({ next: (r) => { this.e.set(r); this.loading.set(false); }, error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); } }); }

  async edit() {
    const e = this.e();
    const ok = await this.dialogs.form({
      title: 'Modifier l\'employé',
      fields: [{ name: 'firstName', label: 'Prénom', value: e.firstName }, { name: 'lastName', label: 'Nom', value: e.lastName }, { name: 'email', label: 'E-mail', type: 'email', value: e.email }, { name: 'phone', label: 'Téléphone', value: e.phone }, { name: 'address', label: 'Adresse', value: e.address }, { name: 'cnssNumber', label: 'N° CNSS', value: e.cnssNumber }],
      submit: (v) => this.api.patch(`/employees/${this.id}`, v),
    });
    if (ok) { this.notify.ok('Dossier mis à jour'); this.load(); }
  }
  async changeStatus() {
    const ok = await this.dialogs.form({
      title: 'Changer le statut', intro: 'Une sortie clôture les contrats actifs et suspend l\'accès de l\'employé.',
      fields: [{ name: 'status', label: 'Nouveau statut', type: 'select', required: true, options: ['ACTIVE', 'SUSPENDED', 'NOTICE', 'EXITED'].map((s) => ({ value: s, label: label(s) })) }, { name: 'exitDate', label: 'Date de sortie (si sortie)', type: 'date' }, { name: 'reason', label: 'Motif', type: 'textarea' }],
      submit: (v) => this.api.post(`/employees/${this.id}/status`, v),
    });
    if (ok) { this.notify.ok('Statut mis à jour'); this.load(); }
  }
  async invite() {
    let result = { email: '', passwordCreated: true };
    let password = '';
    const ok = await this.dialogs.form({
      title: 'Accès à l\'espace employé', submitLabel: 'Créer l\'accès',
      intro: `Identifiant : ${this.e().email}. La personne devra changer ce mot de passe à sa première connexion.`,
      fields: [{ name: 'temporaryPassword', label: 'Mot de passe provisoire', required: true, value: temporaryPassword(), hint: '8 caractères minimum. Modifiable.' }],
      submit: (v) => { password = String(v['temporaryPassword']); return this.api.post<typeof result>(`/employees/${this.id}/account`, v).pipe(tap((r) => (result = r))); },
    });
    if (!ok) return;
    this.load();
    await this.dialogs.inform('Accès créé', result.passwordCreated
      ? `À transmettre — E-mail : ${result.email} · Mot de passe provisoire : ${password} (il ne sera plus affiché).`
      : `${result.email} avait déjà un compte dans l'entreprise : l'espace employé y est ajouté, son mot de passe ne change pas.`, 'J\'ai noté');
  }
  async newContract() {
    const ok = await this.dialogs.form({
      title: 'Nouveau contrat',
      fields: [{ name: 'contractType', label: 'Type', type: 'select', required: true, options: [{ value: 'CDI', label: 'CDI' }, { value: 'CDD', label: 'CDD' }, { value: 'STAGE', label: 'Stage' }, { value: 'PRESTATION', label: 'Prestation' }] }, { name: 'startDate', label: 'Début', type: 'date', required: true }, { name: 'endDate', label: 'Fin', type: 'date' }, { name: 'jobTitle', label: 'Intitulé du poste' }, { name: 'status', label: 'Activer immédiatement', type: 'checkbox' }],
      submit: (v) => this.api.post(`/employees/${this.id}/contracts`, { ...v, status: v['status'] ? 'ACTIVE' : 'DRAFT' }),
    });
    if (ok) { this.notify.ok('Contrat créé'); this.ct()?.reload(); }
  }
  async terminate(c: { id: string }) {
    const ok = await this.dialogs.form({ title: 'Terminer le contrat', fields: [{ name: 'endDate', label: 'Date de fin', type: 'date', required: true }, { name: 'reason', label: 'Motif', type: 'textarea' }], submit: (v) => this.api.post(`/contracts/${c.id}/terminate`, v) });
    if (ok) { this.notify.ok('Contrat terminé'); this.ct()?.reload(); }
  }
  async newSalary() {
    const ok = await this.dialogs.form({
      title: 'Nouvelle rémunération', intro: 'La nouvelle période d\'effet clôt la précédente ; l\'historique est conservé.',
      fields: [{ name: 'baseSalary', label: 'Salaire de base (FCFA)', required: true }, { name: 'effectiveFrom', label: 'Date d\'effet', type: 'date', required: true }, { name: 'reason', label: 'Motif' }],
      submit: (v) => this.api.post(`/employees/${this.id}/salaries`, { ...v, baseSalary: String(v['baseSalary']) }),
    });
    if (ok) { this.notify.ok('Rémunération enregistrée'); this.st()?.reload(); }
  }
  upload(input: HTMLInputElement) {
    const f = input.files?.[0]; if (!f) return;
    const form = new FormData(); form.append('file', f); form.append('category', 'OTHER'); form.append('title', f.name);
    this.api.upload(`/employees/${this.id}/documents`, form).subscribe({ next: () => { this.notify.ok('Document ajouté'); this.dt()?.reload(); input.value = ''; }, error: (e) => { this.notify.fail(e); input.value = ''; } });
  }
  download(d: { id: string }) { this.api.get<{ url: string }>(`/documents/${d.id}/download-url`).subscribe({ next: (r) => window.open(r.url, '_blank', 'noopener'), error: (e) => this.notify.fail(e) }); }
}
