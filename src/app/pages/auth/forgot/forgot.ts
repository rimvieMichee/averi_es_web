import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { firstValueFrom } from 'rxjs';
import { Api } from '../../../core/api';

@Component({
  selector: 'app-forgot',
  imports: [FormsModule, MatCardModule, MatButtonModule, MatIconModule, RouterLink],
  templateUrl: './forgot.html',
  styleUrl: './forgot.scss',
})
export class Forgot {
  private readonly api = inject(Api);
  email = '';
  readonly busy = signal(false);
  readonly done = signal(false);
  async submit() {
    this.busy.set(true);
    try { await firstValueFrom(this.api.post('/auth/forgot-password', { email: this.email.trim() })); } catch { /* réponse volontairement identique */ }
    this.done.set(true); this.busy.set(false);
  }
}
