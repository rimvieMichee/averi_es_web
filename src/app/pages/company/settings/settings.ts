import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { Api, errorMessage } from '../../../core/api';
import { AuthStore } from '../../../core/auth';
import { Dialogs } from '../../../shared/dialog.service';
import { Field } from '../../../shared/dialogs.shared';
import { Notify } from '../../../shared/notify';
import { PageHeader } from '../../../shared/page-header/page-header';
import { State } from '../../../shared/state/state';

// ========== EN-07 : paramètres de l'entreprise ==========
@Component({
  selector: 'app-settings',
  imports: [PageHeader, State, MatCardModule, MatButtonModule],
  templateUrl: './settings.html',
  styleUrl: './settings.scss',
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
