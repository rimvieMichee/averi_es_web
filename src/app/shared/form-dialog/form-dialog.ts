import { Component, inject, signal, viewChild } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { errorMessage } from '../../core/api';
import { Field, FormDialogData } from '../dialogs.shared';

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
  templateUrl: './form-dialog.html',
  styleUrl: './form-dialog.scss',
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
