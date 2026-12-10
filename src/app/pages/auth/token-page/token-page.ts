import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { firstValueFrom } from 'rxjs';
import { Api, errorMessage } from '../../../core/api';

// ========== Page partagée : réinitialisation (?token=) ou acceptation d'invitation (?invitation=) ==========
@Component({
  selector: 'app-token-page',
  imports: [FormsModule, MatCardModule, MatButtonModule, MatIconModule, RouterLink],
  templateUrl: './token-page.html',
  styleUrl: './token-page.scss',
})
export class TokenPage {
  private readonly api = inject(Api);
  private readonly route = inject(ActivatedRoute);
  readonly invite = this.route.snapshot.queryParamMap.has('invitation');
  private readonly token = this.route.snapshot.queryParamMap.get(this.invite ? 'invitation' : 'token') ?? '';
  password = ''; firstName = ''; lastName = '';
  readonly show = signal(false);
  readonly busy = signal(false); readonly done = signal(false); readonly error = signal<string | null>(null);
  async submit() {
    this.busy.set(true); this.error.set(null);
    try {
      if (this.invite) await firstValueFrom(this.api.post('/auth/accept-invitation', { token: this.token, password: this.password || undefined, firstName: this.firstName || undefined, lastName: this.lastName || undefined }));
      else await firstValueFrom(this.api.post('/auth/reset-password', { token: this.token, newPassword: this.password }));
      this.done.set(true);
    } catch (e) { this.error.set(errorMessage(e)); }
    finally { this.busy.set(false); }
  }
}
