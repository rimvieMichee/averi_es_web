import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { errorMessage } from '../../../core/api';
import { AuthStore } from '../../../core/auth';

@Component({
  selector: 'app-login',
  imports: [FormsModule, MatButtonModule, MatIconModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  email = ''; password = '';
  readonly show = signal(false);
  readonly caps = signal(false);
  checkCaps(e: Event) { if (e instanceof KeyboardEvent) this.caps.set(e.getModifierState('CapsLock')); }
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  async submit() {
    this.busy.set(true); this.error.set(null);
    try { await this.auth.login(this.email.trim(), this.password); await this.router.navigate(['/']); }
    catch (e) { this.error.set(errorMessage(e)); }
    finally { this.busy.set(false); }
  }
}
