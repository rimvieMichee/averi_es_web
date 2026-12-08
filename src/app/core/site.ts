import { Injectable, signal } from '@angular/core';

const KEY = 'averi.site';

// ========== Établissement affiché ('' = tous). Mémorisé par entreprise ; envoyé à l'API sur les lectures ==========
@Injectable({ providedIn: 'root' })
export class SiteStore {
  readonly id = signal('');
  private companyId = '';

  restore(companyId: string | null | undefined) {
    this.companyId = companyId ?? '';
    const [company, site] = (localStorage.getItem(KEY) ?? '').split(':');
    this.id.set(company && company === this.companyId ? (site ?? '') : '');
  }
  select(site: string) {
    this.id.set(site);
    if (site) localStorage.setItem(KEY, `${this.companyId}:${site}`); else localStorage.removeItem(KEY);
  }
}
