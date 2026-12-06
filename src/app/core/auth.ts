import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Api } from './api';

export interface Me {
  user: { id: string; email: string; firstName: string; lastName: string };
  isSuperAdmin: boolean;
  companyId: string | null;
  roles: string[];
  permissions: string[];
  memberships: { companyId: string; companyName: string; companyStatus: string }[];
}
export interface Subscription { state: string; subscription?: { endsAt: string; plan: { name: string } } | null }

// ========== État d'authentification (signals) : l'interface masque, le serveur autorise ==========
@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly api = inject(Api);
  readonly me = signal<Me | null>(null);
  readonly loaded = signal(false);
  readonly subscription = signal<Subscription | null>(null);
  readonly isAuthenticated = computed(() => !!this.me());
  readonly isPlatform = computed(() => !!this.me()?.isSuperAdmin);
  readonly needsCompany = computed(() => !!this.me() && !this.me()!.isSuperAdmin && !this.me()!.companyId);
  readonly isReadOnly = computed(() => {
    const s = this.subscription()?.state;
    const status = this.me()?.memberships.find((m) => m.companyId === this.me()?.companyId)?.companyStatus;
    return status === 'SUSPENDED' || (!!s && !['ACTIVE', 'GRACE', 'TRIALING'].includes(s) && !this.isPlatform());
  });
  readonly fullName = computed(() => (this.me() ? `${this.me()!.user.firstName} ${this.me()!.user.lastName}` : ''));
  readonly companyName = computed(() => this.me()?.memberships.find((m) => m.companyId === this.me()?.companyId)?.companyName ?? '');

  can(...perms: string[]) { const mine = this.me()?.permissions ?? []; return perms.every((p) => mine.includes(p)); }
  canAny(...perms: string[]) { const mine = this.me()?.permissions ?? []; return perms.some((p) => mine.includes(p)); }
  // ========== Un compte qui ne possède que self.read est dirigé vers l'espace employé ==========
  get isEmployeeOnly() { return this.can('self.read') && !this.canAny('employees.read', 'employees.read.limited', 'payroll.read', 'users.manage', 'reports.read', 'payments.read'); }

  async load(): Promise<void> {
    try {
      this.me.set(await firstValueFrom(this.api.get<Me>('/auth/me')));
      await this.loadSubscription();
    } catch {
      this.me.set(null);
    } finally {
      this.loaded.set(true);
    }
  }
  private async loadSubscription() {
    if (this.me()?.companyId) {
      try { this.subscription.set(await firstValueFrom(this.api.get<Subscription>('/subscriptions/current'))); } catch { this.subscription.set(null); }
    } else this.subscription.set(null);
  }
  async login(email: string, password: string) {
    await firstValueFrom(this.api.post('/auth/login', { email, password }));
    await this.load();
  }
  async switchCompany(companyId: string) {
    await firstValueFrom(this.api.post('/auth/switch-company', { companyId }));
    await this.load();
  }
  async refresh(): Promise<boolean> {
    try { await firstValueFrom(this.api.post('/auth/refresh')); return true; } catch { return false; }
  }
  async logout() {
    try { await firstValueFrom(this.api.post('/auth/logout')); } catch { /* session déjà invalide */ }
    this.clear();
  }
  clear() { this.me.set(null); this.subscription.set(null); }
}
