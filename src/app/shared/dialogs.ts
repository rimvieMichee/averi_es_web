import { Component, inject, signal, viewChild } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { Observable } from 'rxjs';
import { errorMessage } from '../core/api';

export interface Field {
  name: string; label: string;
  type?: 'text' | 'email' | 'password' | 'number' | 'date' | 'select' | 'textarea' | 'checkbox';
  options?: { value: string; label: string }[];
  required?: boolean; hint?: string; value?: unknown; wide?: boolean;
  // ========== Liste : permet de préremplir d'autres champs au choix d'une valeur ==========
  onChange?: (value: unknown, model: Record<string, unknown>) => void;
}
export interface FormDialogData {
  title: string; fields: Field[]; submitLabel?: string; intro?: string;
  submit: (value: Record<string, unknown>) => Observable<unknown>;
}

// ========== Icône d'un champ, déduite de son type puis de son nom ==========
function iconFor(f: Field): string {
  const n = f.name.toLowerCase();
  if (f.type === 'email' || n.includes('email')) return 'mail';
  if (f.type === 'password') return 'lock';
  if (n.includes('phone')) return 'call';
  if (/salary|amount|price|montant/.test(n)) return 'payments';
  if (/first|last/.test(n)) return 'person';
  if (n.includes('address')) return 'location_on';
  if (/code|number|ifu|reference/.test(n)) return 'tag';
  if (/name|title|label/.test(n)) return 'badge';
  return f.type === 'number' ? 'numbers' : 'edit';
}

// ========== Formulaire générique en tiroir à droite : valide côté client (confort), le serveur reste l'autorité ==========
@Component({
  selector: 'app-form-dialog',
  imports: [FormsModule, MatDialogModule, MatButtonModule, MatIconModule, MatSelectModule],
  template: `
    <form #f="ngForm" (ngSubmit)="go(f.valid === true)" novalidate>
      <header>
        <div><h2 mat-dialog-title>{{ data.title }}</h2>@if (data.intro) { <p>{{ data.intro }}</p> }</div>
        <button class="x" type="button" (click)="close()" aria-label="Fermer"><mat-icon>close</mat-icon></button>
      </header>
      <div class="body" [class.two]="data.fields.length > 3">
        @for (fl of data.fields; track fl.name) {
          @if (fl.type === 'checkbox') {
            <label class="switch wide">
              <span><b>{{ fl.label }}</b>@if (fl.hint) { <small>{{ fl.hint }}</small> }</span>
              <input type="checkbox" role="switch" [name]="fl.name" [(ngModel)]="model[fl.name]" /><i></i>
            </label>
          } @else {
            <div class="f" [class.wide]="fl.wide || fl.type === 'textarea' || fl.type === 'email'">
              <label [for]="'fd-' + fl.name">{{ fl.label }}@if (fl.required) { <em aria-hidden="true">*</em> }</label>
              <div class="in" [class.area]="fl.type === 'textarea'" [class.bad]="invalid(f, fl.name)">
                @switch (fl.type) {
                  @case ('select') {
                    <mat-select [id]="'fd-' + fl.name" [name]="fl.name" [(ngModel)]="model[fl.name]" (selectionChange)="fl.onChange?.($event.value, model)" [required]="!!fl.required" placeholder="Choisir…" [aria-label]="fl.label">
                      @if (!fl.required) { <mat-option [value]="''">—</mat-option> }
                      @for (o of fl.options; track o.value) { <mat-option [value]="o.value">{{ o.label }}</mat-option> }
                    </mat-select>
                  }
                  @case ('textarea') { <textarea [id]="'fd-' + fl.name" rows="4" [name]="fl.name" [(ngModel)]="model[fl.name]" [required]="!!fl.required" placeholder="Saisir…"></textarea> }
                  @default {
                    @if (fl.type !== 'date') { <mat-icon>{{ icon(fl) }}</mat-icon> }
                    <input [id]="'fd-' + fl.name" [type]="fl.type === 'password' && show() ? 'text' : (fl.type ?? 'text')" [name]="fl.name" [(ngModel)]="model[fl.name]" [required]="!!fl.required" [attr.autocomplete]="fl.type === 'password' ? 'new-password' : 'off'" />
                    @if (fl.type === 'password') { <button class="eye" type="button" (click)="show.set(!show())" aria-label="Afficher ou masquer"><mat-icon>{{ show() ? 'visibility_off' : 'visibility' }}</mat-icon></button> }
                  }
                }
              </div>
              @if (invalid(f, fl.name)) { <small class="bad-msg">Ce champ est obligatoire.</small> }
              @else if (fl.hint) { <small>{{ fl.hint }}</small> }
            </div>
          }
        }
      </div>
      @if (error()) { <p class="err" role="alert"><mat-icon>error_outline</mat-icon>{{ error() }}</p> }
      <footer>
        <button mat-stroked-button type="button" (click)="close()">Annuler</button>
        <button mat-flat-button type="submit" [disabled]="busy()">{{ busy() ? 'Enregistrement…' : (data.submitLabel ?? 'Enregistrer') }}</button>
      </footer>
    </form>`,
  styles: `
    :host, form { display: flex; flex-direction: column; height: 100%; min-height: 0; }
    header { display: flex; align-items: flex-start; gap: 12px; padding: 20px 24px 16px; border-bottom: 1px solid #eef1f6; }
    header > div { flex: 1; } h2[mat-dialog-title] { margin: 0; padding: 0; font-size: 19px; font-weight: 700; color: #0f172a; letter-spacing: -.01em; } h2::before { display: none; }
    header p { margin: 4px 0 0; font-size: 13px; color: #64748b; }
    .x { width: 34px; height: 34px; border: 1px solid #e6e9f2; border-radius: 10px; background: #fff; cursor: pointer; display: grid; place-items: center; color: #64748b; } .x:hover { color: #4f46e5; border-color: #c7ccf5; } .x mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .body { flex: 1; overflow-y: auto; padding: 22px 24px; display: grid; grid-template-columns: 1fr; gap: 18px 14px; align-content: start; grid-auto-flow: row dense; }
    .body.two { grid-template-columns: 1fr 1fr; } .wide { grid-column: 1 / -1; }
    .f { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
    .f > label { font-size: 12.5px; font-weight: 600; color: #334155; } em { color: #ef4444; font-style: normal; margin-left: 3px; }
    .in { display: flex; align-items: center; gap: 9px; height: 46px; padding: 0 12px; border-radius: 12px; border: 1.5px solid #e6e9f2; background: #f8f9fd; transition: border-color .18s, box-shadow .18s, background .18s; }
    .in:hover { border-color: #cfd5e6; }
    .in:focus-within { background: #fff; border-color: #4f46e5; box-shadow: 0 0 0 4px rgba(79, 70, 229, .13); }
    .in > mat-icon { font-size: 18px; width: 18px; height: 18px; color: #94a3b8; flex: none; } .in:focus-within > mat-icon { color: #4f46e5; }
    input, textarea { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; font: inherit; font-size: 14px; color: #0f172a; } input { height: 100%; }
    .in.area { height: auto; padding: 10px 12px; } textarea { resize: vertical; min-height: 80px; line-height: 1.5; }
    mat-select { flex: 1; min-width: 0; font-size: 14px; --mat-select-trigger-text-size: 14px; }
    .in.bad { border-color: #ef4444; background: #fff7f7; }
    .f > small { font-size: 12px; color: #94a3b8; } .f > small.bad-msg { color: #dc2626; font-weight: 500; }
    .eye { border: 0; background: transparent; cursor: pointer; padding: 4px; color: #94a3b8; display: grid; place-items: center; }
    .switch { position: relative; display: flex; align-items: center; gap: 12px; padding: 12px 14px; border: 1.5px solid #e6e9f2; border-radius: 12px; cursor: pointer; }
    .switch span { flex: 1; display: flex; flex-direction: column; } .switch b { font-size: 13.5px; font-weight: 600; color: #1e293b; } .switch small { font-size: 12px; color: #94a3b8; }
    .switch input { position: absolute; opacity: 0; width: 1px; height: 1px; }
    .switch i { width: 40px; height: 23px; border-radius: 99px; background: #d5dbe8; position: relative; flex: none; transition: background .2s; }
    .switch i::after { content: ''; position: absolute; top: 3px; left: 3px; width: 17px; height: 17px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.25); transition: transform .2s; }
    .switch input:checked + i { background: #4f46e5; } .switch input:checked + i::after { transform: translateX(17px); } .switch input:focus-visible + i { outline: 2px solid #4f46e5; outline-offset: 2px; }
    .err { display: flex; align-items: center; gap: 8px; margin: 0 24px 12px; padding: 10px 12px; border-radius: 10px; background: #fdecec; color: #b91c1c; font-size: 13px; }
    footer { display: flex; justify-content: flex-end; gap: 10px; padding: 14px 24px; border-top: 1px solid #eef1f6; background: #fff; }
    @media (max-width: 560px) { .body.two { grid-template-columns: 1fr; } }
  `,
})
export class FormDialog {
  readonly data = inject<FormDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<FormDialog, boolean>);
  private readonly form = viewChild.required<NgForm>('f');
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly show = signal(false);
  readonly icon = iconFor;
  model: Record<string, unknown> = Object.fromEntries(this.data.fields.map((f) => [f.name, f.value ?? (f.type === 'checkbox' ? false : '')]));

  constructor() {
    // ========== Clic à côté : ferme seulement si rien n'a été saisi (évite de perdre un formulaire) ; Échap ferme ==========
    this.ref.backdropClick().subscribe(() => { if (!this.form().dirty) this.close(); });
    this.ref.keydownEvents().subscribe((e) => { if (e.key === 'Escape') this.close(); });
  }

  // ========== Fermeture avec glissement vers la droite ==========
  close(result = false) {
    this.ref.addPanelClass('av-drawer-out');
    setTimeout(() => this.ref.close(result), 200);
  }

  // ========== Erreur affichée après passage sur le champ ou tentative d'envoi ==========
  invalid(form: NgForm, name: string): boolean {
    const c = form.controls[name];
    return !!c && c.invalid && (!!c.touched || form.submitted);
  }

  go(valid: boolean) {
    if (!valid) { this.error.set('Veuillez remplir les champs obligatoires.'); return; }
    const out: Record<string, unknown> = {};
    for (const f of this.data.fields) {
      const v = this.model[f.name];
      if (v === '' || v === null || v === undefined) continue;
      out[f.name] = f.type === 'number' ? Number(v) : v;
    }
    this.busy.set(true); this.error.set(null);
    this.data.submit(out).subscribe({
      next: () => this.close(true),
      error: (e) => { this.busy.set(false); this.error.set(errorMessage(e)); },
    });
  }
}

@Component({
  selector: 'app-confirm-dialog',
  imports: [MatDialogModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>{{ data.title }}</h2>
    <mat-dialog-content>{{ data.message }}</mat-dialog-content>
    <mat-dialog-actions align="end">
      @if (!data.single) { <button mat-button mat-dialog-close>Annuler</button> }
      <button mat-flat-button [mat-dialog-close]="true">{{ data.confirm ?? 'Confirmer' }}</button>
    </mat-dialog-actions>`,
})
export class ConfirmDialog {
  readonly data = inject<{ title: string; message: string; confirm?: string; single?: boolean }>(MAT_DIALOG_DATA);
}
