import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Api } from '../../../core/api';
import { dateFr } from '../../../core/format';
import { Dialogs } from '../../../shared/dialog.service';
import { Notify } from '../../../shared/notify';
import { Badge } from '../../../shared/badge/badge';
import { State } from '../../../shared/state/state';
import { initials, resource } from '../me.resource';
import { Profile } from '../me.shared';

interface Correction { id: string; field: string; proposedValue: string; status: string; decisionNote: string | null; createdAt: string }

const FIELDS: Record<string, string> = { phone: 'Téléphone', email: 'E-mail', address: 'Adresse', emergencyContact: 'Contact d\'urgence' };

// ========== EM-03 : mon profil et demandes de correction ==========
@Component({
  selector: 'app-me-profile',
  imports: [State, Badge, MatButtonModule, MatIconModule],
  templateUrl: './me-profile.html',
  styleUrl: './me-profile.scss',
})
export class MeProfile {
  private readonly api = inject(Api);
  private readonly dialogs = inject(Dialogs);
  private readonly notify = inject(Notify);
  readonly profile = resource<Profile>('/me');
  readonly corrections = resource<Correction[]>('/me/correction-requests');
  readonly dateFr = dateFr; readonly initials = initials; readonly fields = FIELDS;
  async request() {
    const ok = await this.dialogs.form({
      title: 'Demande de correction', submitLabel: 'Envoyer',
      fields: [{ name: 'field', label: 'Information à corriger', type: 'select', required: true, options: Object.entries(FIELDS).map(([value, text]) => ({ value, label: text })) }, { name: 'proposedValue', label: 'Nouvelle valeur', required: true }, { name: 'reason', label: 'Motif', type: 'textarea' }],
      submit: (v) => this.api.post('/me/correction-requests', v),
    });
    if (ok) { this.notify.ok('Demande envoyée à votre RH'); this.corrections.load(); }
  }
}
