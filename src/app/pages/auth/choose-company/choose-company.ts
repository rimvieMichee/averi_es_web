import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { AuthStore } from '../../../core/auth';

@Component({
  selector: 'app-choose-company',
  imports: [MatCardModule, MatButtonModule],
  templateUrl: './choose-company.html',
  styleUrl: './choose-company.scss',
})
export class ChooseCompany {
  readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  async pick(id: string) { await this.auth.switchCompany(id); await this.router.navigate(['/']); }
  async out() { await this.auth.logout(); await this.router.navigate(['/login']); }
}
