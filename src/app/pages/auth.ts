import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { firstValueFrom } from 'rxjs';
import { Api, errorMessage } from '../core/api';
import { AuthStore } from '../core/auth';

const STYLES = `
  /* ========== Fond bleu marine commun aux pages d'authentification ========== */
  .wrap { min-height: 100vh; display: grid; place-items: center; padding: 16px; background: radial-gradient(circle at 15% 10%, #1e3a8a 0%, #0f1d3a 55%, #0a1226 100%); }
  mat-card { width: min(440px, 100%); padding: 28px 24px; border-radius: 20px; box-shadow: 0 24px 60px rgba(0, 0, 0, .35); }
  form { display: flex; flex-direction: column; gap: 4px; }
  h1 { font: var(--mat-sys-headline-small); font-weight: 700; margin: 0 0 4px; color: #0f1d3a; }
  p { color: var(--mat-sys-on-surface-variant); margin: 0 0 16px; }
  .err { color: #8a1c1c; background: #fdecec; padding: 8px 12px; border-radius: 8px; } .ok { color: #14532d; background: #e6f6ec; padding: 8px 12px; border-radius: 8px; }
  a { color: #2563eb; font-weight: 500; }
  button[type=submit] { height: 48px; font-size: 16px; --mat-button-filled-container-color: #2563eb; --mat-button-filled-label-text-color: #fff; }
  /* ========== Connexion : panneau de marque + formulaire ========== */
  .split { width: min(960px, 100%); display: grid; grid-template-columns: 1.1fr 1fr; border-radius: 24px; overflow: hidden; box-shadow: 0 30px 80px rgba(0, 0, 0, .45); background: #fff; }
  .hero { color: #fff; padding: 48px 40px; display: flex; flex-direction: column; justify-content: space-between; gap: 32px; background: linear-gradient(160deg, #2563eb 0%, #1e3a8a 60%, #0f1d3a 100%); }
  .brand { display: flex; align-items: center; gap: 12px; font-size: 28px; font-weight: 700; letter-spacing: .5px; }
  .brand .logo { width: 44px; height: 44px; border-radius: 12px; background: #fff; color: #2563eb; display: grid; place-items: center; font-size: 24px; font-weight: 800; }
  .hero h2 { font-size: 26px; line-height: 1.25; margin: 0 0 12px; font-weight: 700; }
  .hero ul { list-style: none; padding: 0; margin: 0; display: grid; gap: 14px; }
  .hero li { display: flex; align-items: center; gap: 12px; opacity: .95; }
  .hero li mat-icon { background: rgba(255, 255, 255, .16); border-radius: 10px; padding: 6px; box-sizing: content-box; }
  .hero small { opacity: .7; }
  .panel { padding: 48px 40px; display: flex; flex-direction: column; justify-content: center; }
  .panel h1 { font-size: 26px; }
  @media (max-width: 800px) { .split { grid-template-columns: 1fr; } .hero { padding: 28px 24px; } .hero ul, .hero h2 { display: none; } .panel { padding: 28px 24px; } }
`;

@Component({
  selector: 'app-login',
  imports: [FormsModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatIconModule, RouterLink],
  template: `
    <div class="wrap"><div class="split">
      <section class="hero" aria-hidden="true">
        <div class="brand"><span class="logo">A</span> Averi</div>
        <div>
          <h2>La gestion RH et la paie de votre entreprise, simplement.</h2>
          <ul>
            <li><mat-icon>groups</mat-icon> Dossiers du personnel et contrats centralisés</li>
            <li><mat-icon>payments</mat-icon> Paie, bulletins et paiements des salaires</li>
            <li><mat-icon>verified_user</mat-icon> Accès sécurisés et traçabilité complète</li>
          </ul>
        </div>
        <small>© 2026 Averi · Burkina Faso</small>
      </section>
      <section class="panel">
        <h1>Bon retour 👋</h1><p>Connectez-vous à votre espace RH et paie.</p>
        <form (ngSubmit)="submit()">
          <mat-form-field appearance="outline"><mat-label>Adresse e-mail</mat-label><mat-icon matPrefix>mail</mat-icon><input matInput type="email" name="email" [(ngModel)]="email" required autocomplete="username" /></mat-form-field>
          <mat-form-field appearance="outline"><mat-label>Mot de passe</mat-label><mat-icon matPrefix>lock</mat-icon>
            <input matInput [type]="show() ? 'text' : 'password'" name="password" [(ngModel)]="password" required autocomplete="current-password" />
            <button mat-icon-button matSuffix type="button" (click)="show.set(!show())" [attr.aria-label]="show() ? 'Masquer le mot de passe' : 'Afficher le mot de passe'"><mat-icon>{{ show() ? 'visibility_off' : 'visibility' }}</mat-icon></button>
          </mat-form-field>
          @if (error()) { <p class="err" role="alert">{{ error() }}</p> }
          <button mat-flat-button type="submit" [disabled]="busy()">{{ busy() ? 'Connexion…' : 'Se connecter' }}</button>
          <p style="margin-top:16px"><a routerLink="/forgot">Mot de passe oublié ?</a></p>
        </form>
      </section>
    </div></div>`,
  styles: STYLES,
})
export class Login {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  email = ''; password = '';
  readonly show = signal(false);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  async submit() {
    this.busy.set(true); this.error.set(null);
    try { await this.auth.login(this.email.trim(), this.password); await this.router.navigate(['/']); }
    catch (e) { this.error.set(errorMessage(e)); }
    finally { this.busy.set(false); }
  }
}

@Component({
  selector: 'app-forgot',
  imports: [FormsModule, MatCardModule, MatFormFieldModule, MatInputModule, MatButtonModule, RouterLink],
  template: `
    <div class="wrap"><mat-card>
      <h1>Mot de passe oublié</h1><p>Saisissez votre e-mail : si un compte existe, un lien de réinitialisation sera envoyé.</p>
      <form (ngSubmit)="submit()">
        <mat-form-field appearance="outline"><mat-label>Adresse e-mail</mat-label><input matInput type="email" name="email" [(ngModel)]="email" required /></mat-form-field>
        @if (done()) { <p class="ok" role="status">Si ce compte existe, un e-mail vient d'être envoyé.</p> }
        <button mat-flat-button type="submit" [disabled]="busy()">Envoyer le lien</button>
        <p style="margin-top:12px"><a routerLink="/login">Retour à la connexion</a></p>
      </form>
    </mat-card></div>`,
  styles: STYLES,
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

// ========== Page partagée : réinitialisation (?token=) ou acceptation d'invitation (?invitation=) ==========
@Component({
  selector: 'app-token-page',
  imports: [FormsModule, MatCardModule, MatFormFieldModule, MatInputModule, MatButtonModule, RouterLink],
  template: `
    <div class="wrap"><mat-card>
      <h1>{{ invite ? 'Activer mon compte' : 'Nouveau mot de passe' }}</h1>
      <p>Choisissez un mot de passe d'au moins 12 caractères.</p>
      <form (ngSubmit)="submit()">
        @if (invite) {
          <mat-form-field appearance="outline"><mat-label>Prénom</mat-label><input matInput name="fn" [(ngModel)]="firstName" /></mat-form-field>
          <mat-form-field appearance="outline"><mat-label>Nom</mat-label><input matInput name="ln" [(ngModel)]="lastName" /></mat-form-field>
        }
        <mat-form-field appearance="outline"><mat-label>Mot de passe</mat-label><input matInput type="password" name="pw" [(ngModel)]="password" required minlength="12" autocomplete="new-password" /></mat-form-field>
        @if (error()) { <p class="err" role="alert">{{ error() }}</p> }
        @if (done()) { <p class="ok" role="status">C'est fait. <a routerLink="/login">Se connecter</a></p> }
        <button mat-flat-button type="submit" [disabled]="busy() || done()">Valider</button>
      </form>
    </mat-card></div>`,
  styles: STYLES,
})
export class TokenPage {
  private readonly api = inject(Api);
  private readonly route = inject(ActivatedRoute);
  readonly invite = this.route.snapshot.queryParamMap.has('invitation');
  private readonly token = this.route.snapshot.queryParamMap.get(this.invite ? 'invitation' : 'token') ?? '';
  password = ''; firstName = ''; lastName = '';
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

@Component({
  selector: 'app-choose-company',
  imports: [MatCardModule, MatButtonModule],
  template: `
    <div class="wrap"><mat-card>
      <h1>Choisir une entreprise</h1><p>Votre compte est rattaché à plusieurs entreprises.</p>
      @for (m of auth.me()?.memberships ?? []; track m.companyId) {
        <button mat-stroked-button style="width:100%;margin-bottom:8px" (click)="pick(m.companyId)">{{ m.companyName }}</button>
      }
      <button mat-button (click)="out()">Se déconnecter</button>
    </mat-card></div>`,
  styles: STYLES,
})
export class ChooseCompany {
  readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  async pick(id: string) { await this.auth.switchCompany(id); await this.router.navigate(['/']); }
  async out() { await this.auth.logout(); await this.router.navigate(['/login']); }
}

@Component({
  selector: 'app-forbidden',
  imports: [MatCardModule, MatButtonModule, RouterLink],
  template: `<div class="wrap"><mat-card><h1>Accès refusé</h1><p>Vous n'avez pas les droits nécessaires pour consulter cette page.</p><a mat-flat-button routerLink="/">Retour à l'accueil</a></mat-card></div>`,
  styles: STYLES,
})
export class Forbidden {}

@Component({
  selector: 'app-not-found',
  imports: [MatCardModule, MatButtonModule, RouterLink],
  template: `<div class="wrap"><mat-card><h1>Page introuvable</h1><p>Cette page n'existe pas.</p><a mat-flat-button routerLink="/">Retour à l'accueil</a></mat-card></div>`,
  styles: STYLES,
})
export class NotFound {}
