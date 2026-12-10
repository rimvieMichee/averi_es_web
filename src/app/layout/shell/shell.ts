import { Component, ElementRef, HostListener, computed, inject, input, signal, viewChild } from '@angular/core';
import { BreakpointObserver } from '@angular/cdk/layout';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenavModule } from '@angular/material/sidenav';
import { filter, map } from 'rxjs';
import { Api } from '../../core/api';
import { AuthStore } from '../../core/auth';
import { Realtime } from '../../core/realtime';
import { SiteStore } from '../../core/site';
import { NavItem } from '../shell.shared';

// ========== Coquille commune : menu filtré par permissions, responsive (tiroir sur mobile) ==========
@Component({
  selector: 'app-shell',
  imports: [FormsModule, RouterOutlet, RouterLink, RouterLinkActive, MatSidenavModule, MatIconModule, MatMenuModule],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell {
  readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly api = inject(Api);
  readonly items = input.required<NavItem[]>();
  readonly base = input.required<string>();
  readonly space = input('');
  readonly open = signal(false);
  readonly q = signal('');
  readonly gsOpen = signal(false);
  private readonly gsInput = viewChild<ElementRef<HTMLInputElement>>('gsInput');
  // ========== Clé de route : relance l'animation d'entrée à chaque navigation ==========
  readonly rk = toSignal(inject(Router).events.pipe(filter((e) => e instanceof NavigationEnd), map((e) => (e as NavigationEnd).urlAfterRedirects)), { initialValue: '' });
  readonly orgName = computed(() => (this.auth.isPlatform() ? 'Plateforme Averi' : this.auth.companyName()) || 'Averi');
  // ========== Fil d'Ariane : entrée de menu dont le chemin correspond le mieux à l'URL courante ==========
  readonly current = computed(() => {
    const url = this.rk() || this.router.url;
    return [...this.items()].sort((a, b) => b.path.length - a.path.length).find((i) => url.startsWith(i.path))?.label ?? '';
  });
  readonly results = computed(() => { const t = this.q().trim().toLowerCase(); return t ? this.visible().filter((i) => i.label.toLowerCase().includes(t)).slice(0, 6) : this.visible().slice(0, 6); });
  readonly initials = computed(() => this.auth.fullName().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join(''));
  readonly realtime = inject(Realtime);
  readonly unread = this.realtime.notifications;
  readonly site = inject(SiteStore);
  readonly sites = signal<{ id: string; name: string }[]>([]);
  readonly siteName = computed(() => this.sites().find((s) => s.id === this.site.id())?.name ?? '');
  readonly mobile = toSignal(inject(BreakpointObserver).observe('(max-width: 900px)').pipe(map((r) => r.matches)), { initialValue: false });
  readonly visible = computed(() => this.items().filter((i) => (!i.perms || this.auth.can(...i.perms)) && (!i.anyPerms || this.auth.canAny(...i.anyPerms))));
  readonly otherCompanies = computed(() => (this.auth.me()?.memberships ?? []).filter((m) => m.companyId !== this.auth.me()?.companyId));

  constructor() {
    if (!this.auth.isPlatform() && this.auth.canAny('employees.read', 'organization.manage')) {
      this.api.get<{ items: { id: string; name: string }[] }>('/establishments', { pageSize: 100, active: 'true' }).subscribe({ next: (r) => this.sites.set(r.items), error: () => undefined });
    }
    // ========== WebSocket : compteurs du menu mis à jour en direct ==========
    if (!this.auth.isPlatform()) this.realtime.start();
  }
  count(b?: 'payouts' | 'notifications') { return b === 'payouts' ? this.realtime.payouts() : b === 'notifications' ? this.realtime.notifications() : 0; }
  closeSoon() { setTimeout(() => this.gsOpen.set(false), 150); }
  pick() { this.q.set(''); this.gsOpen.set(false); }
  goFirst() { const r = this.results()[0]; if (r) { void this.router.navigate([r.path]); this.pick(); } }
  @HostListener('document:keydown', ['$event']) onKey(e: KeyboardEvent) { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); this.gsInput()?.nativeElement.focus(); } }
  go(path: string) { void this.router.navigate([path]); }
  goNotifications() { void this.router.navigate([this.base() === '/me' ? '/me/notifications' : '/app/notifications']); }
  async switch(id: string) { await this.auth.switchCompany(id); await this.router.navigate(['/']); location.reload(); }
  async logout() { await this.auth.logout(); await this.router.navigate(['/login']); }
}
