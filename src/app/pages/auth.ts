import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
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
  a { color: #4f46e5; font-weight: 500; }
  button[type=submit] { height: 48px; font-size: 16px; --mat-button-filled-container-color: #4f46e5; --mat-button-filled-label-text-color: #fff; }
  /* ========== Champs de saisie : libellé au-dessus, grande zone, halo au focus, erreurs lisibles ========== */
  .f { display: flex; flex-direction: column; gap: 7px; margin-bottom: 18px; }
  .f > label { font-size: 13px; font-weight: 600; color: #334155; }
  .in { display: flex; align-items: center; gap: 10px; height: 54px; padding: 0 14px; border-radius: 14px; background: #f6f7fb; border: 1.5px solid #e6e9f2; transition: border-color .18s, box-shadow .18s, background .18s; cursor: text; }
  .in:hover { border-color: #cfd5e6; }
  .in:focus-within { background: #fff; border-color: #4f46e5; box-shadow: 0 0 0 4px rgba(79, 70, 229, .14); }
  .in > mat-icon { color: #94a3b8; flex: none; transition: color .18s; } .in:focus-within > mat-icon { color: #4f46e5; }
  .in input { flex: 1; min-width: 0; height: 100%; border: 0; outline: 0; background: transparent; font: inherit; font-size: 15px; color: #0f172a; }
  .in input::placeholder { color: #a3adc2; }
  .in input:-webkit-autofill { -webkit-box-shadow: 0 0 0 40px #f6f7fb inset; -webkit-text-fill-color: #0f172a; }
  .in:focus-within input:-webkit-autofill { -webkit-box-shadow: 0 0 0 40px #fff inset; }
  .in.bad { border-color: #ef4444; background: #fff7f7; } .in.bad:focus-within { box-shadow: 0 0 0 4px rgba(239, 68, 68, .14); } .in.bad > mat-icon { color: #ef4444; }
  .eye { border: 0; background: transparent; padding: 6px; margin-right: -6px; border-radius: 8px; cursor: pointer; display: grid; place-items: center; color: #94a3b8; } .eye:hover, .eye:focus-visible { color: #4f46e5; background: #eef0ff; }
  .hint { color: #dc2626; font-size: 12px; font-weight: 500; } .hint.caps { color: #b45309; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  button[type=submit] { margin-top: 4px; }
  /* ========== Connexion plein écran : photo et texte à gauche, formulaire à droite ========== */
  .login { min-height: 100vh; display: grid; grid-template-columns: 1.15fr 1fr; background: #fff; }
  .visual { position: relative; overflow: hidden; color: #fff; display: flex; flex-direction: column; justify-content: space-between; padding: 40px 48px; }
  .visual img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center top; animation: zoom 14s ease-out both; }
  .visual::after { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(15, 23, 42, .45) 0%, rgba(15, 23, 42, 0) 28%, rgba(15, 23, 42, .15) 50%, rgba(15, 23, 42, .93) 100%); }
  .visual > div { position: relative; z-index: 1; }
  .brand { display: flex; align-items: center; gap: 12px; font-size: 26px; font-weight: 800; letter-spacing: -.02em; }
  .brand .logo { width: 44px; height: 44px; border-radius: 13px; background: linear-gradient(135deg, #6366f1, #4f46e5); display: grid; place-items: center; font-size: 22px; box-shadow: 0 8px 20px rgba(79, 70, 229, .45); }
  .caption { max-width: 540px; animation: rise .7s .15s cubic-bezier(.2, .8, .2, 1) both; }
  .caption h2 { color: #fff; font-size: 34px; line-height: 1.18; margin: 0 0 12px; font-weight: 800; letter-spacing: -.02em; }
  .caption p { color: rgba(255, 255, 255, .86); font-size: 16px; line-height: 1.55; margin: 0 0 20px; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .chips span { display: flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 500; padding: 7px 12px; border-radius: 999px; background: rgba(255, 255, 255, .14); border: 1px solid rgba(255, 255, 255, .22); backdrop-filter: blur(8px); }
  .chips mat-icon { font-size: 17px; width: 17px; height: 17px; }
  .side { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 48px 32px; }
  .box { width: min(400px, 100%); animation: rise .6s cubic-bezier(.2, .8, .2, 1) both; }
  .box h1 { font-size: 30px; letter-spacing: -.02em; margin-bottom: 6px; }
  .box p { margin-bottom: 28px; }
  .row { display: flex; justify-content: flex-end; margin: -4px 0 18px; font-size: 14px; }
  .legal { margin-top: 40px; color: #94a3b8; font-size: 12px; }
  @keyframes zoom { from { transform: scale(1.08); } to { transform: scale(1); } }
  @keyframes rise { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: none; } }
  @media (max-width: 900px) {
    .login { grid-template-columns: 1fr; grid-template-rows: 260px 1fr; }
    .visual { padding: 20px 24px; } .caption h2 { font-size: 22px; margin: 0; } .caption p, .chips { display: none; }
    .side { justify-content: flex-start; padding: 32px 24px; }
  }
  @media (prefers-reduced-motion: reduce) { .visual img, .caption, .box { animation: none; } }
`;

@Component({
  selector: 'app-login',
  imports: [FormsModule, MatButtonModule, MatIconModule, RouterLink],
  template: `
    <div class="login">
      <section class="visual">
        <img src="imageconnexion.jpg" alt="Une équipe travaille ensemble autour d'un ordinateur portable" />
        <div class="brand"><span class="logo">A</span> Averi</div>
        <div class="caption">
          <h2>Vos équipes avancent, Averi s'occupe de la paie.</h2>
          <p>Dossiers du personnel, contrats, bulletins et paiements des salaires réunis dans un seul espace sécurisé.</p>
          <div class="chips">
            <span><mat-icon>groups</mat-icon> Personnel</span>
            <span><mat-icon>payments</mat-icon> Paie et bulletins</span>
            <span><mat-icon>verified_user</mat-icon> Accès sécurisés</span>
          </div>
        </div>
      </section>
      <section class="side">
        <div class="box">
          <h1>Connexion</h1><p>Accédez à votre espace RH et paie.</p>
          <form #form="ngForm" (ngSubmit)="form.valid && submit()" novalidate>
            <div class="f">
              <label for="email">Adresse e-mail</label>
              <div class="in" [class.bad]="mail.invalid && (mail.touched || form.submitted)">
                <mat-icon>mail</mat-icon>
                <input id="email" #mail="ngModel" type="email" name="email" [(ngModel)]="email" required email autocomplete="username" placeholder="vous@entreprise.com" />
              </div>
              @if (mail.invalid && (mail.touched || form.submitted)) { <small class="hint">Saisissez une adresse e-mail valide.</small> }
            </div>
            <div class="f">
              <label for="password">Mot de passe</label>
              <div class="in" [class.bad]="pwd.invalid && (pwd.touched || form.submitted)">
                <mat-icon>lock</mat-icon>
                <input id="password" #pwd="ngModel" [type]="show() ? 'text' : 'password'" name="password" [(ngModel)]="password" required autocomplete="current-password" placeholder="Votre mot de passe" (keyup)="checkCaps($event)" />
                <button class="eye" type="button" (click)="show.set(!show())" [attr.aria-label]="show() ? 'Masquer le mot de passe' : 'Afficher le mot de passe'"><mat-icon>{{ show() ? 'visibility_off' : 'visibility' }}</mat-icon></button>
              </div>
              @if (pwd.invalid && (pwd.touched || form.submitted)) { <small class="hint">Le mot de passe est obligatoire.</small> }
              @else if (caps()) { <small class="hint caps">La touche Verr. Maj est activée.</small> }
            </div>
            <div class="row"><a routerLink="/forgot">Mot de passe oublié ?</a></div>
            @if (error()) { <p class="err" role="alert">{{ error() }}</p> }
            <button mat-flat-button type="submit" [disabled]="busy()">{{ busy() ? 'Connexion…' : 'Se connecter' }}</button>
          </form>
        </div>
        <small class="legal">© 2026 Averi · Burkina Faso</small>
      </section>
    </div>`,
  styles: STYLES,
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

@Component({
  selector: 'app-forgot',
  imports: [FormsModule, MatCardModule, MatButtonModule, MatIconModule, RouterLink],
  template: `
    <div class="wrap"><mat-card>
      <h1>Mot de passe oublié</h1><p>Saisissez votre e-mail : si un compte existe, un lien de réinitialisation sera envoyé.</p>
      <form (ngSubmit)="submit()">
        <div class="f"><label for="f-email">Adresse e-mail</label><div class="in"><mat-icon>mail</mat-icon><input id="f-email" type="email" name="email" [(ngModel)]="email" required autocomplete="username" placeholder="vous@entreprise.com" /></div></div>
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
  imports: [FormsModule, MatCardModule, MatButtonModule, MatIconModule, RouterLink],
  template: `
    <div class="wrap"><mat-card>
      <h1>{{ invite ? 'Activer mon compte' : 'Nouveau mot de passe' }}</h1>
      <p>Choisissez un mot de passe d'au moins 12 caractères.</p>
      <form (ngSubmit)="submit()">
        @if (invite) {
          <div class="two">
            <div class="f"><label for="fn">Prénom</label><div class="in"><mat-icon>person</mat-icon><input id="fn" type="text" name="fn" [(ngModel)]="firstName" autocomplete="given-name" /></div></div>
            <div class="f"><label for="ln">Nom</label><div class="in"><mat-icon>badge</mat-icon><input id="ln" type="text" name="ln" [(ngModel)]="lastName" autocomplete="family-name" /></div></div>
          </div>
        }
        <div class="f"><label for="pw">Mot de passe</label><div class="in"><mat-icon>lock</mat-icon>
          <input id="pw" [type]="show() ? 'text' : 'password'" name="pw" [(ngModel)]="password" required minlength="12" autocomplete="new-password" placeholder="12 caractères minimum" />
          <button class="eye" type="button" (click)="show.set(!show())" [attr.aria-label]="show() ? 'Masquer le mot de passe' : 'Afficher le mot de passe'"><mat-icon>{{ show() ? 'visibility_off' : 'visibility' }}</mat-icon></button>
        </div></div>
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
  readonly show = signal(false);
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

// ========== Changement de mot de passe imposé à la première connexion (accès créé par un administrateur) ==========
@Component({
  selector: 'app-change-password',
  imports: [FormsModule, MatCardModule, MatButtonModule, MatIconModule],
  template: `
    <div class="wrap"><mat-card>
      <h1>Choisissez votre mot de passe</h1>
      <p>Pour votre sécurité, remplacez le mot de passe provisoire avant de continuer.</p>
      <form (ngSubmit)="submit()">
        @for (c of fields; track c.name) {
          <div class="f"><label [for]="c.name">{{ c.label }}</label><div class="in"><mat-icon>{{ c.icon }}</mat-icon>
            <input [id]="c.name" [type]="show() ? 'text' : 'password'" [name]="c.name" [(ngModel)]="model[c.name]" required [autocomplete]="c.auto" />
            @if (c.name === 'current') { <button class="eye" type="button" (click)="show.set(!show())" aria-label="Afficher ou masquer les mots de passe"><mat-icon>{{ show() ? 'visibility_off' : 'visibility' }}</mat-icon></button> }
          </div></div>
        }
        <p style="font-size:12px">12 caractères minimum, avec au moins 3 types parmi : minuscule, majuscule, chiffre, symbole.</p>
        @if (error()) { <p class="err" role="alert">{{ error() }}</p> }
        <button mat-flat-button type="submit" [disabled]="busy()">{{ busy() ? 'Enregistrement…' : 'Enregistrer et continuer' }}</button>
        <button mat-button type="button" (click)="out()">Se déconnecter</button>
      </form>
    </mat-card></div>`,
  styles: STYLES,
})
export class ChangePassword {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  readonly fields = [
    { name: 'current', label: 'Mot de passe provisoire', icon: 'key', auto: 'current-password' },
    { name: 'next', label: 'Nouveau mot de passe', icon: 'lock', auto: 'new-password' },
    { name: 'confirm', label: 'Confirmer le nouveau mot de passe', icon: 'lock', auto: 'new-password' },
  ];
  model: Record<string, string> = { current: '', next: '', confirm: '' };
  readonly show = signal(false); readonly busy = signal(false); readonly error = signal<string | null>(null);
  async submit() {
    const { current, next, confirm } = this.model as { current: string; next: string; confirm: string };
    if (!current || !next) { this.error.set('Veuillez remplir tous les champs.'); return; }
    if (next !== confirm) { this.error.set('Les deux nouveaux mots de passe ne correspondent pas.'); return; }
    this.busy.set(true); this.error.set(null);
    try { await this.auth.changePassword(current, next); await this.router.navigate(['/']); }
    catch (e) { this.error.set(errorMessage(e)); }
    finally { this.busy.set(false); }
  }
  async out() { await this.auth.logout(); await this.router.navigate(['/login']); }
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
