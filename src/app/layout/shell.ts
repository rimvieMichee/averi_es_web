import { Component, ElementRef, HostListener, computed, inject, input, signal, viewChild } from '@angular/core';
import { BreakpointObserver } from '@angular/cdk/layout';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatBadgeModule } from '@angular/material/badge';
import { filter, map } from 'rxjs';
import { Api } from '../core/api';
import { AuthStore } from '../core/auth';

export interface NavItem { path: string; label: string; icon: string; perms?: string[]; anyPerms?: string[] }

// ========== Coquille commune : menu filtré par permissions, responsive (tiroir sur mobile) ==========
@Component({
  selector: 'app-shell',
  imports: [FormsModule, RouterOutlet, RouterLink, RouterLinkActive, MatSidenavModule, MatToolbarModule, MatListModule, MatIconModule, MatButtonModule, MatMenuModule, MatBadgeModule],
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
          <div class="gs" (focusout)="closeSoon()">
            <mat-icon>search</mat-icon>
            <input #gsInput [ngModel]="q()" (ngModelChange)="q.set($event); gsOpen.set(true)" (focus)="gsOpen.set(true)" (keydown.enter)="goFirst()" (keydown.escape)="gsOpen.set(false)" placeholder="Aller à… (Ctrl + K)" aria-label="Recherche rapide" />
            @if (gsOpen() && results().length) {
              <ul class="res">@for (r of results(); track r.path) { <li><a [routerLink]="r.path" (click)="pick()"><mat-icon>{{ r.icon }}</mat-icon>{{ r.label }}</a></li> }</ul>
            }
          </div>
          <span class="spacer"></span>
          @if (!auth.isPlatform()) {
            <button mat-icon-button (click)="goNotifications()" aria-label="Notifications">
              <mat-icon [matBadge]="unread()" [matBadgeHidden]="unread() === 0" matBadgeSize="small">notifications</mat-icon>
            </button>
          }
          <button class="user" [matMenuTriggerFor]="menu" aria-label="Menu du compte"><span class="ava">{{ initials() }}</span><span class="un">{{ auth.fullName() }}</span><mat-icon>expand_more</mat-icon></button>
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
        <main class="content" [attr.data-r]="rk()"><router-outlet /></main>
      </mat-sidenav-content>
    </mat-sidenav-container>`,
  styles: `
    .root { height: 100vh; background: #f6f7fb; }
    /* ========== Menu latéral blanc ========== */
    .nav { width: 256px; background: #fff; color: #475569; border-right: 1px solid #eceff5; border-radius: 0; box-shadow: 4px 0 24px rgba(15, 23, 42, .03);
      --mat-list-list-item-label-text-color: #475569; --mat-list-list-item-leading-icon-color: #94a3b8;
      --mat-list-list-item-hover-label-text-color: #4f46e5; --mat-list-list-item-hover-leading-icon-color: #4f46e5;
      --mat-list-list-item-hover-state-layer-color: #4f46e5; --mat-list-list-item-hover-state-layer-opacity: .06;
      --mat-list-list-item-focus-state-layer-color: #4f46e5; --mat-list-list-item-container-shape: 12px; }
    .nav mat-nav-list { padding: 8px 14px; display: flex; flex-direction: column; gap: 2px; }
    .brand { padding: 22px 22px 14px; font-size: 22px; font-weight: 800; color: #0f172a; display: flex; align-items: center; gap: 10px; letter-spacing: -.02em; }
    .brand small { font-size: 10px; font-weight: 600; color: #4f46e5; background: #eef0ff; padding: 3px 8px; border-radius: 999px; margin-left: auto; text-transform: uppercase; letter-spacing: .06em; }
    .logo { background: linear-gradient(135deg, #6366f1, #4f46e5); color: #fff; width: 36px; height: 36px; border-radius: 11px; display: grid; place-items: center; font-weight: 800; box-shadow: 0 8px 18px rgba(79, 70, 229, .35); }
    .active { background: #eef0ff !important; --mat-list-list-item-label-text-color: #4f46e5; --mat-list-list-item-leading-icon-color: #4f46e5; font-weight: 600; }
    a[mat-list-item] { transition: transform .15s; } a[mat-list-item]:hover { transform: translateX(3px); }
    .bar { position: sticky; top: 0; z-index: 3; background: rgba(255, 255, 255, .85); backdrop-filter: blur(10px); border-bottom: 1px solid #eceff5; height: 68px; gap: 12px; }
    .spacer { flex: 1; }
    .company { font-size: 16px; font-weight: 700; color: #0f172a; white-space: nowrap; }
    .gs { position: relative; display: flex; align-items: center; gap: 8px; background: #f3f5fa; border-radius: 12px; padding: 0 12px; height: 42px; width: min(340px, 40vw); margin-left: 12px; transition: box-shadow .2s, background .2s; }
    .gs:focus-within { background: #fff; box-shadow: 0 0 0 2px #4f46e5; } .gs mat-icon { color: #94a3b8; } .gs input { border: 0; outline: 0; background: transparent; font: inherit; flex: 1; min-width: 0; }
    .res { position: absolute; top: 48px; left: 0; right: 0; background: #fff; border-radius: 14px; box-shadow: 0 16px 40px rgba(15, 23, 42, .18); list-style: none; margin: 0; padding: 6px; animation: pop .15s ease; z-index: 10; }
    .res a { display: flex; align-items: center; gap: 10px; padding: 9px 10px; border-radius: 10px; color: #1e293b; text-decoration: none; } .res a:hover { background: #eef0ff; color: #4f46e5; } .res mat-icon { color: #4f46e5; }
    .user { display: flex; align-items: center; gap: 8px; border: 0; background: transparent; cursor: pointer; padding: 4px 8px 4px 4px; border-radius: 999px; font: inherit; transition: background .15s; } .user:hover { background: #f3f5fa; }
    .ava { width: 36px; height: 36px; border-radius: 50%; background: linear-gradient(135deg, #6366f1, #8b5cf6); color: #fff; display: grid; place-items: center; font-weight: 700; font-size: 13px; }
    .un { font-weight: 600; color: #0f172a; } .user mat-icon { color: #94a3b8; }
    .content { padding: 28px; max-width: 1360px; margin: 0 auto; }
    .banner { background: #fef3c7; color: #92400e; padding: 10px 24px; }
    mat-sidenav-content { background: #f6f7fb; }
    @keyframes pop { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }
    @media (max-width: 900px) { .un { display: none; } .gs { width: auto; flex: 1; } .company { display: none; } }
    @media (max-width: 600px) { .content { padding: 14px; } }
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
  readonly q = signal('');
  readonly gsOpen = signal(false);
  private readonly gsInput = viewChild<ElementRef<HTMLInputElement>>('gsInput');
  // ========== Clé de route : relance l'animation d'entrée à chaque navigation ==========
  readonly rk = toSignal(inject(Router).events.pipe(filter((e) => e instanceof NavigationEnd), map((e) => (e as NavigationEnd).urlAfterRedirects)), { initialValue: '' });
  readonly results = computed(() => { const t = this.q().trim().toLowerCase(); return t ? this.visible().filter((i) => i.label.toLowerCase().includes(t)).slice(0, 6) : this.visible().slice(0, 6); });
  readonly initials = computed(() => this.auth.fullName().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join(''));
  readonly unread = signal(0);
  readonly mobile = toSignal(inject(BreakpointObserver).observe('(max-width: 900px)').pipe(map((r) => r.matches)), { initialValue: false });
  readonly visible = computed(() => this.items().filter((i) => (!i.perms || this.auth.can(...i.perms)) && (!i.anyPerms || this.auth.canAny(...i.anyPerms))));
  readonly otherCompanies = computed(() => (this.auth.me()?.memberships ?? []).filter((m) => m.companyId !== this.auth.me()?.companyId));

  constructor() {
    if (!this.auth.isPlatform()) this.api.get<{ unread: number }>('/notifications', { pageSize: 1 }).subscribe({ next: (r) => this.unread.set(r.unread ?? 0), error: () => undefined });
  }
  closeSoon() { setTimeout(() => this.gsOpen.set(false), 150); }
  pick() { this.q.set(''); this.gsOpen.set(false); }
  goFirst() { const r = this.results()[0]; if (r) { void this.router.navigate([r.path]); this.pick(); } }
  @HostListener('document:keydown', ['$event']) onKey(e: KeyboardEvent) { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); this.gsInput()?.nativeElement.focus(); } }
  go(path: string) { void this.router.navigate([path]); }
  goNotifications() { void this.router.navigate([this.base() === '/me' ? '/me/notifications' : '/app/notifications']); }
  async switch(id: string) { await this.auth.switchCompany(id); await this.router.navigate(['/']); location.reload(); }
  async logout() { await this.auth.logout(); await this.router.navigate(['/login']); }
}
