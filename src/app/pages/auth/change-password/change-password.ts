import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { errorMessage } from '../../../core/api';
import { AuthStore } from '../../../core/auth';

// ========== Changement de mot de passe imposé à la première connexion (accès créé par un administrateur) ==========
@Component({
  selector: 'app-change-password',
  imports: [FormsModule, MatCardModule, MatButtonModule, MatIconModule],
  templateUrl: './change-password.html',
  styleUrl: './change-password.scss',
})
export class ChangePassword {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  readonly fields = [
    { name: 'current', label: 'Mot de passe provisoire', icon: 'key', auto: 'current-password' },
    { name: 'next', label: 'Nouveau mot de passe', icon: 'lock', auto: 'new-password' },
    { name: 'confirm', label: 'Confirmer le nouveau mot de passe', icon: 'lock', auto: 'new-password' },
  ];
  model: Record<string, string> = { current: '', next: '', confirm: '' };
  readonly show = signal(false); readonly busy = signal(false); readonly error = signal<string | null>(null);
  async submit() {
    const { current, next, confirm } = this.model as { current: string; next: string; confirm: string };
    if (!current || !next) { this.error.set('Veuillez remplir tous les champs.'); return; }
    if (next !== confirm) { this.error.set('Les deux nouveaux mots de passe ne correspondent pas.'); return; }
    this.busy.set(true); this.error.set(null);
    try { await this.auth.changePassword(current, next); await this.router.navigate(['/']); }
    catch (e) { this.error.set(errorMessage(e)); }
    finally { this.busy.set(false); }
  }
  async out() { await this.auth.logout(); await this.router.navigate(['/login']); }
}
