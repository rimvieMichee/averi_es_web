import { Observable } from 'rxjs';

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
