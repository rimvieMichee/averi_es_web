import { Component, computed, inject, input, signal } from '@angular/core';
import { BreakpointObserver } from '@angular/cdk/layout';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatBadgeModule } from '@angular/material/badge';
import { map } from 'rxjs';
import { Api } from '../core/api';
import { AuthStore } from '../core/auth';

export interface NavItem { path: string; label: string; icon: string; perms?: string[]; anyPerms?: string[] }

// ========== Coquille commune : menu filtré par permissions, responsive (tiroir sur mobile) ==========
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatSidenavModule, MatToolbarModule, MatListModule, MatIconModule, MatButtonModule, MatMenuModule, MatBadgeModule],
  template: `
    <mat-sidenav-container class="root">
      <mat-sidenav [mode]="mobile() ? 'over' : 'side'" [opened]="!mobile() || open()" (closedStart)="open.set(false)" class="nav" role="navigation" aria-label="Navigation principale">
        <div class="brand"><span class="logo">A</span> Averi <small>{{ space() }}</small></div>
        <mat-nav-list>
          @for (n of visible(); track n.path) {
            <a mat-list-item [routerLink]="n.path" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: n.path === base() }" (click)="open.set(false)">
              <mat-icon matListItemIcon>{{ n.icon }}</mat-icon><span matListItemTitle>{{ n.label }}</span>
            </a>
          }
        </mat-nav-list>
      </mat-sidenav>
      <mat-sidenav-content>
        <mat-toolbar class="bar">
          @if (mobile()) { <button mat-icon-button (click)="open.set(!open())" aria-label="Ouvrir le menu"><mat-icon>menu</mat-icon></button> }
          <span class="company">{{ auth.isPlatform() ? 'Administration plateforme' : auth.companyName() }}</span>
          <span class="spacer"></span>
          @if (!auth.isPlatform()) {
            <button mat-icon-button (click)="goNotifications()" aria-label="Notifications">
              <mat-icon [matBadge]="unread()" [matBadgeHidden]="unread() === 0" matBadgeSize="small">notifications</mat-icon>
            </button>
          }
          <button mat-button [matMenuTriggerFor]="menu"><mat-icon>account_circle</mat-icon> {{ auth.fullName() }}</button>
          <mat-menu #menu="matMenu">
            @for (m of otherCompanies(); track m.companyId) {
              <button mat-menu-item (click)="switch(m.companyId)"><mat-icon>swap_horiz</mat-icon> {{ m.companyName }}</button>
            }
            @if (auth.can('self.read') && !auth.isEmployeeOnly) {
              <button mat-menu-item (click)="go('/me')"><mat-icon>badge</mat-icon> Mon espace employé</button>
            }
            <button mat-menu-item (click)="logout()"><mat-icon>logout</mat-icon> Se déconnecter</button>
          </mat-menu>
        </mat-toolbar>
        @if (auth.isReadOnly()) {
          <div class="banner" role="status">Compte en lecture seule : l'abonnement est expiré ou l'entreprise est suspendue. Contactez l'administrateur de la plateforme.</div>
        }
        <main class="content"><router-outlet /></main>
      </mat-sidenav-content>
    </mat-sidenav-container>`,
  styles: `
    .root { height: 100vh; background: #f4f6fb; }
    /* ========== Menu latéral bleu marine (maquettes) ========== */
    .nav { width: 256px; background: #0f1d3a; color: #cbd5e8; border-right: 0; border-radius: 0;
      --mat-list-list-item-label-text-color: #cbd5e8; --mat-list-list-item-leading-icon-color: #8fa3c7;
      --mat-list-list-item-hover-label-text-color: #fff; --mat-list-list-item-hover-leading-icon-color: #fff;
      --mat-list-list-item-hover-state-layer-color: #fff; --mat-list-list-item-hover-state-layer-opacity: .08;
      --mat-list-list-item-focus-state-layer-color: #fff; --mat-list-list-item-container-shape: 10px; }
    .nav mat-nav-list { padding: 8px 12px; }
    .brand { padding: 22px 20px 14px; font-size: 22px; font-weight: 700; color: #fff; display: flex; align-items: center; gap: 10px; letter-spacing: .3px; }
    .brand small { font-size: 11px; font-weight: 500; color: #8fa3c7; margin-left: auto; text-transform: uppercase; letter-spacing: .6px; }
    .logo { background: #2563eb; color: #fff; width: 36px; height: 36px; border-radius: 10px; display: grid; place-items: center; font-weight: 800; box-shadow: 0 6px 16px rgba(37, 99, 235, .45); }
    .active { background: #2563eb !important; --mat-list-list-item-label-text-color: #fff; --mat-list-list-item-leading-icon-color: #fff; }
    .bar { position: sticky; top: 0; z-index: 2; background: #fff; border-bottom: 1px solid #e3e8f2; height: 64px; }
    .spacer { flex: 1; }
    .company { font: var(--mat-sys-title-medium); font-weight: 600; color: #0f1d3a; }
    .content { padding: 28px; max-width: 1360px; margin: 0 auto; }
    .banner { background: #fff3d6; color: #7a4b00; padding: 10px 24px; }
    mat-sidenav-content { background: #f4f6fb; }
    @media (max-width: 600px) { .content { padding: 12px; } .company { font-size: 14px; } }
  `,
})
export class Shell {
  readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly api = inject(Api);
  readonly items = input.required<NavItem[]>();
  readonly base = input.required<string>();
  readonly space = input('');
  readonly open = signal(false);
  readonly unread = signal(0);
  readonly mobile = toSignal(inject(BreakpointObserver).observe('(max-width: 900px)').pipe(map((r) => r.matches)), { initialValue: false });
  readonly visible = computed(() => this.items().filter((i) => (!i.perms || this.auth.can(...i.perms)) && (!i.anyPerms || this.auth.canAny(...i.anyPerms))));
  readonly otherCompanies = computed(() => (this.auth.me()?.memberships ?? []).filter((m) => m.companyId !== this.auth.me()?.companyId));

  constructor() {
    if (!this.auth.isPlatform()) this.api.get<{ unread: number }>('/notifications', { pageSize: 1 }).subscribe({ next: (r) => this.unread.set(r.unread ?? 0), error: () => undefined });
  }
  go(path: string) { void this.router.navigate([path]); }
  goNotifications() { void this.router.navigate([this.base() === '/me' ? '/me/notifications' : '/app/notifications']); }
  async switch(id: string) { await this.auth.switchCompany(id); await this.router.navigate(['/']); location.reload(); }
  async logout() { await this.auth.logout(); await this.router.navigate(['/login']); }
}
