import { inject, signal } from '@angular/core';
import { Api, errorMessage } from '../../core/api';

export interface Page<T> { items: T[]; total: number; page: number; pageSize: number }

// ========== Chargement d'une ressource de l'espace employé (données, attente, erreur) ==========
export function resource<T>(url: string) {
  const api = inject(Api);
  const data = signal<T | null>(null);
  const loading = signal(true);
  const error = signal<string | null>(null);
  const load = (params?: Record<string, string | number>) => api.get<T>(url, params).subscribe({
    next: (r) => { data.set(r); loading.set(false); error.set(null); },
    error: (e) => { error.set(errorMessage(e)); loading.set(false); },
  });
  load();
  return { data, loading, error, load };
}

export const initials = (first?: string, last?: string) => `${first?.[0] ?? ''}${last?.[0] ?? ''}`.toUpperCase();
