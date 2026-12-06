import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { Observable } from 'rxjs';
import { errorMessage } from '../core/api';

export interface Field {
  name: string; label: string;
  type?: 'text' | 'email' | 'password' | 'number' | 'date' | 'select' | 'textarea' | 'checkbox';
  options?: { value: string; label: string }[];
  required?: boolean; hint?: string; value?: unknown;
}
export interface FormDialogData {
  title: string; fields: Field[]; submitLabel?: string; intro?: string;
  submit: (value: Record<string, unknown>) => Observable<unknown>;
}

// ========== Formulaire générique en dialogue : valide côté client (confort), le serveur reste l'autorité ==========
@Component({
  selector: 'app-form-dialog',
  imports: [FormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatCheckboxModule],
  template: `
    <h2 mat-dialog-title>{{ data.title }}</h2>
    <form #f="ngForm" (ngSubmit)="go(f.valid === true)">
      <mat-dialog-content>
        @if (data.intro) { <p class="intro">{{ data.intro }}</p> }
        @for (fl of data.fields; track fl.name) {
          @if (fl.type === 'checkbox') {
            <mat-checkbox [name]="fl.name" [(ngModel)]="model[fl.name]">{{ fl.label }}</mat-checkbox>
          } @else {
            <mat-form-field appearance="outline" class="full">
              <mat-label>{{ fl.label }}</mat-label>
              @switch (fl.type) {
                @case ('select') {
                  <mat-select [name]="fl.name" [(ngModel)]="model[fl.name]" [required]="!!fl.required">
                    @if (!fl.required) { <mat-option [value]="''">—</mat-option> }
                    @for (o of fl.options; track o.value) { <mat-option [value]="o.value">{{ o.label }}</mat-option> }
                  </mat-select>
                }
                @case ('textarea') { <textarea matInput rows="3" [name]="fl.name" [(ngModel)]="model[fl.name]" [required]="!!fl.required"></textarea> }
                @default { <input matInput [type]="fl.type ?? 'text'" [name]="fl.name" [(ngModel)]="model[fl.name]" [required]="!!fl.required" [attr.autocomplete]="fl.type === 'password' ? 'new-password' : 'off'" /> }
              }
              @if (fl.hint) { <mat-hint>{{ fl.hint }}</mat-hint> }
            </mat-form-field>
          }
        }
        @if (error()) { <p class="err" role="alert">{{ error() }}</p> }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Annuler</button>
        <button mat-flat-button type="submit" [disabled]="busy()">{{ data.submitLabel ?? 'Enregistrer' }}</button>
      </mat-dialog-actions>
    </form>`,
  styles: `.full { width: 100%; } mat-dialog-content { display: flex; flex-direction: column; min-width: min(420px, 80vw); padding-top: 8px !important; } .err { color: #8a1c1c; } .intro { color: var(--mat-sys-on-surface-variant); margin-top: 0; }`,
})
export class FormDialog {
  readonly data = inject<FormDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<FormDialog, boolean>);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  model: Record<string, unknown> = Object.fromEntries(this.data.fields.map((f) => [f.name, f.value ?? (f.type === 'checkbox' ? false : '')]));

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
      next: () => this.ref.close(true),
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
      <button mat-button mat-dialog-close>Annuler</button>
      <button mat-flat-button [mat-dialog-close]="true">{{ data.confirm ?? 'Confirmer' }}</button>
    </mat-dialog-actions>`,
})
export class ConfirmDialog {
  readonly data = inject<{ title: string; message: string; confirm?: string }>(MAT_DIALOG_DATA);
}
