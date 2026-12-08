import { Component, ElementRef, HostListener, computed, inject, input, signal, viewChild } from '@angular/core';
import { BreakpointObserver } from '@angular/cdk/layout';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenavModule } from '@angular/material/sidenav';
import { filter, map } from 'rxjs';
import { Api } from '../core/api';
import { AuthStore } from '../core/auth';
import { SiteStore } from '../core/site';

export interface NavItem { path: string; label: string; icon: string; perms?: string[]; anyPerms?: string[]; group?: string }

// ========== Coquille commune : menu filtré par permissions, responsive (tiroir sur mobile) ==========
@Component({
  selector: 'app-shell',
  imports: [FormsModule, RouterOutlet, RouterLink, RouterLinkActive, MatSidenavModule, MatIconModule, MatMenuModule],
  template: `
    <mat-sidenav-container class="root">
      <mat-sidenav [mode]="mobile() ? 'over' : 'side'" [opened]="!mobile() || open()" (closedStart)="open.set(false)" class="nav" role="navigation" aria-label="Navigation principale">
        <div class="side">
          <div class="brand"><span class="logo">A</span><span>Averi</span></div>
          <nav>
            @for (n of visible(); track n.path; let i = $index) {
              @if (n.group && n.group !== visible()[i - 1]?.group) { <p class="grp">{{ n.group }}</p> }
              <a class="item" [routerLink]="n.path" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: n.path === base() }" (click)="open.set(false)">
                <mat-icon>{{ n.icon }}</mat-icon><span>{{ n.label }}</span>
              </a>
            }
          </nav>
          <div class="org">
            <span class="oa">{{ orgName().charAt(0) }}</span>
            <span class="ot"><b [title]="orgName()">{{ orgName() }}</b><small>Espace {{ space().toLowerCase() }}</small></span>
          </div>
        </div>
      </mat-sidenav>
      <mat-sidenav-content>
        <header class="bar">
          @if (mobile()) { <button class="ib" type="button" (click)="open.set(!open())" aria-label="Ouvrir le menu"><mat-icon>menu</mat-icon></button> }
          <div class="crumb"><span>{{ space() }}</span><mat-icon>chevron_right</mat-icon><b>{{ current() }}</b></div>
          <span class="spacer"></span>
          @if (sites().length > 1) {
            <label class="site" [class.on]="!!site.id()">
              <mat-icon>location_on</mat-icon>
              <select [ngModel]="site.id()" (ngModelChange)="site.select($event)" aria-label="Établissement affiché">
                <option value="">Tous les sites</option>
                @for (s of sites(); track s.id) { <option [value]="s.id">{{ s.name }}</option> }
              </select>
            </label>
          }
          <div class="gs" (focusout)="closeSoon()">
            <mat-icon>search</mat-icon>
            <input #gsInput [ngModel]="q()" (ngModelChange)="q.set($event); gsOpen.set(true)" (focus)="gsOpen.set(true)" (keydown.enter)="goFirst()" (keydown.escape)="gsOpen.set(false)" placeholder="Rechercher un écran" aria-label="Recherche rapide" />
            <kbd>⌘K</kbd>
            @if (gsOpen() && results().length) {
              <ul class="res">@for (r of results(); track r.path) { <li><a [routerLink]="r.path" (click)="pick()"><mat-icon>{{ r.icon }}</mat-icon>{{ r.label }}</a></li> }</ul>
            }
          </div>
          @if (!auth.isPlatform()) {
            <button class="ib" type="button" (click)="goNotifications()" aria-label="Notifications">
              <mat-icon>notifications</mat-icon>@if (unread()) { <i>{{ unread() > 9 ? '9+' : unread() }}</i> }
            </button>
          }
          <button class="user" type="button" [matMenuTriggerFor]="menu" aria-label="Menu du compte"><span class="ava">{{ initials() }}</span><span class="un">{{ auth.fullName() }}</span><mat-icon>expand_more</mat-icon></button>
          <mat-menu #menu="matMenu">
            @for (m of otherCompanies(); track m.companyId) {
              <button mat-menu-item (click)="switch(m.companyId)"><mat-icon>swap_horiz</mat-icon> {{ m.companyName }}</button>
            }
            @if (auth.can('self.read') && !auth.isEmployeeOnly) {
              <button mat-menu-item (click)="go('/me')"><mat-icon>badge</mat-icon> Mon espace employé</button>
            }
            <button mat-menu-item (click)="logout()"><mat-icon>logout</mat-icon> Se déconnecter</button>
          </mat-menu>
        </header>
        @if (auth.isReadOnly()) {
          <div class="banner" role="status">Compte en lecture seule : l'abonnement est expiré ou l'entreprise est suspendue. Contactez l'administrateur de la plateforme.</div>
        }
        @if (site.id() && siteName()) {
          <div class="filtered" role="status"><mat-icon>filter_alt</mat-icon> Affichage limité à <b>{{ siteName() }}</b>. La paie reste préparée et approuvée pour toute l'entreprise.</div>
        }
        <!-- ========== Changer de site recrée la page courante pour recharger ses données ========== -->
        <main class="content" [attr.data-r]="rk()">@for (key of [site.id()]; track key) { <router-outlet /> }</main>
      </mat-sidenav-content>
    </mat-sidenav-container>`,
  styles: `
    .root { height: 100vh; background: #f6f7fb; }
    mat-sidenav-content { background: #f6f7fb; }
    mat-icon { flex: none; }
    /* ========== Menu latéral blanc, groupé par rubriques ========== */
    .nav { width: 244px; background: #fff; border-right: 1px solid #eceff5; border-radius: 0; }
    .side { display: flex; flex-direction: column; height: 100%; }
    .brand { height: 60px; flex: none; padding: 0 20px; display: flex; align-items: center; gap: 10px; font-size: 19px; font-weight: 800; color: #0f172a; letter-spacing: -.02em; }
    .logo { width: 32px; height: 32px; border-radius: 10px; background: linear-gradient(135deg, #6366f1, #4f46e5); color: #fff; display: grid; place-items: center; font-size: 16px; box-shadow: 0 6px 14px rgba(79, 70, 229, .3); }
    nav { flex: 1; overflow-y: auto; padding: 4px 12px 12px; }
    .grp { margin: 16px 10px 6px; font-size: 10.5px; font-weight: 700; letter-spacing: .09em; text-transform: uppercase; color: #a3adc2; }
    .item { position: relative; display: flex; align-items: center; gap: 11px; height: 38px; padding: 0 10px; margin-bottom: 2px; border-radius: 10px; color: #475569; text-decoration: none; font-size: 13.5px; font-weight: 500; transition: background .15s, color .15s; }
    .item mat-icon { font-size: 19px; width: 19px; height: 19px; color: #94a3b8; transition: color .15s; }
    .item:hover { background: #f4f5fb; color: #0f172a; } .item:hover mat-icon { color: #4f46e5; }
    .item.active { background: #eef0ff; color: #4338ca; font-weight: 600; } .item.active mat-icon { color: #4f46e5; }
    .item.active::before { content: ''; position: absolute; left: -12px; top: 8px; bottom: 8px; width: 3px; border-radius: 0 3px 3px 0; background: #4f46e5; }
    .org { margin: 12px; padding: 10px; display: flex; align-items: center; gap: 10px; border-radius: 12px; background: #f6f7fb; border: 1px solid #eceff5; }
    .oa { width: 34px; height: 34px; border-radius: 10px; background: #0f172a; color: #fff; display: grid; place-items: center; font-weight: 700; flex: none; }
    .ot { display: flex; flex-direction: column; min-width: 0; line-height: 1.3; } .ot b { font-size: 12.5px; color: #0f172a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .ot small { font-size: 11px; color: #94a3b8; }
    /* ========== Barre du haut compacte ========== */
    .bar { position: sticky; top: 0; z-index: 3; height: 60px; display: flex; align-items: center; gap: 10px; padding: 0 24px; background: rgba(255, 255, 255, .9); backdrop-filter: blur(10px); border-bottom: 1px solid #eceff5; font-size: 13px; }
    .crumb { display: flex; align-items: center; gap: 4px; color: #94a3b8; white-space: nowrap; } .crumb mat-icon { font-size: 16px; width: 16px; height: 16px; } .crumb b { color: #0f172a; font-weight: 600; }
    .spacer { flex: 1; }
    .gs { position: relative; display: flex; align-items: center; gap: 8px; width: 240px; height: 34px; padding: 0 8px 0 10px; border: 1px solid #e6e9f2; border-radius: 9px; background: #fff; transition: border-color .15s, box-shadow .15s, width .2s; }
    .gs:focus-within { width: 300px; border-color: #4f46e5; box-shadow: 0 0 0 3px rgba(79, 70, 229, .12); }
    .gs > mat-icon { font-size: 17px; width: 17px; height: 17px; color: #94a3b8; }
    .gs input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; font: inherit; font-size: 13px; color: #0f172a; }
    kbd { font: 600 10.5px/1 inherit; color: #94a3b8; border: 1px solid #e6e9f2; border-radius: 5px; padding: 3px 5px; background: #f8fafc; }
    .res { position: absolute; top: 40px; right: 0; width: 100%; background: #fff; border: 1px solid #eceff5; border-radius: 12px; box-shadow: 0 16px 40px rgba(15, 23, 42, .14); list-style: none; margin: 0; padding: 5px; animation: pop .15s ease; z-index: 10; }
    .res a { display: flex; align-items: center; gap: 10px; padding: 7px 9px; border-radius: 8px; color: #1e293b; text-decoration: none; } .res a:hover { background: #eef0ff; color: #4338ca; } .res mat-icon { font-size: 18px; width: 18px; height: 18px; color: #4f46e5; }
    .ib { position: relative; width: 34px; height: 34px; display: grid; place-items: center; border: 1px solid #e6e9f2; border-radius: 9px; background: #fff; cursor: pointer; color: #64748b; } .ib:hover { color: #4f46e5; border-color: #c7ccf5; }
    .ib mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .ib i { position: absolute; top: -5px; right: -5px; min-width: 16px; height: 16px; padding: 0 4px; border-radius: 8px; background: #ef4444; color: #fff; font: 700 10px/16px sans-serif; font-style: normal; }
    .user { display: flex; align-items: center; gap: 8px; height: 38px; padding: 0 6px 0 4px; border: 0; border-radius: 999px; background: transparent; cursor: pointer; font: inherit; } .user:hover { background: #f4f5fb; }
    .ava { width: 30px; height: 30px; border-radius: 50%; background: linear-gradient(135deg, #6366f1, #8b5cf6); color: #fff; display: grid; place-items: center; font-weight: 700; font-size: 11px; }
    .un { font-size: 13px; font-weight: 600; color: #0f172a; white-space: nowrap; } .user mat-icon { font-size: 17px; width: 17px; height: 17px; color: #94a3b8; }
    /* ========== Contenu : occupe toute la largeur disponible ========== */
    .content { display: block; width: 100%; padding: 24px; }
    .banner { background: #fef3c7; color: #92400e; padding: 10px 24px; }
    .site { display: flex; align-items: center; gap: 6px; height: 34px; padding: 0 6px 0 10px; border: 1px solid #e6e9f2; border-radius: 9px; background: #fff; } .site.on { border-color: #4f46e5; background: #eef0ff; }
    .site mat-icon { font-size: 17px; width: 17px; height: 17px; color: #4f46e5; } .site select { border: 0; outline: 0; background: transparent; font: inherit; font-weight: 600; color: #0f172a; max-width: 220px; cursor: pointer; }
    .filtered { display: flex; align-items: center; gap: 6px; padding: 8px 24px; background: #eef0ff; color: #3730a3; font-size: 13px; } .filtered mat-icon { font-size: 16px; width: 16px; height: 16px; }
    @keyframes pop { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }
    @media (max-width: 900px) { .bar { padding: 0 12px; } .un, .crumb, kbd { display: none; } .gs, .gs:focus-within { width: auto; flex: 1; } .spacer { display: none; } }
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
  readonly orgName = computed(() => (this.auth.isPlatform() ? 'Plateforme Averi' : this.auth.companyName()) || 'Averi');
  // ========== Fil d'Ariane : entrée de menu dont le chemin correspond le mieux à l'URL courante ==========
  readonly current = computed(() => {
    const url = this.rk() || this.router.url;
    return [...this.items()].sort((a, b) => b.path.length - a.path.length).find((i) => url.startsWith(i.path))?.label ?? '';
  });
  readonly results = computed(() => { const t = this.q().trim().toLowerCase(); return t ? this.visible().filter((i) => i.label.toLowerCase().includes(t)).slice(0, 6) : this.visible().slice(0, 6); });
  readonly initials = computed(() => this.auth.fullName().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join(''));
  readonly unread = signal(0);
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
