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

// ========== Styles communs : cartes, grilles, en-têtes colorés et états vides ==========
export const ME_STYLES = `
  .card { background: #fff; border-radius: 18px; padding: 20px 22px; border: 1px solid #eef0f6; box-shadow: 0 1px 2px rgba(15, 23, 42, .04), 0 10px 28px rgba(15, 23, 42, .05); animation: rise .4s ease both; }
  .card h3 { display: flex; align-items: center; gap: 10px; margin: 0 0 14px; font-size: 15px; font-weight: 700; color: #0f172a; }
  .grid { display: grid; gap: 16px; grid-template-columns: repeat(auto-fill, minmax(270px, 1fr)); }
  .tile { width: 42px; height: 42px; flex: none; border-radius: 13px; display: grid; place-items: center; background: #eef0ff; color: #4f46e5; }
  .tile.green { background: #dcfce7; color: #15803d; } .tile.amber { background: #fef3c7; color: #b45309; } .tile.pink { background: #fce7f3; color: #be185d; }
  .muted { color: #64748b; font-size: 13px; margin: 0; }
  .amount { font-size: 24px; font-weight: 700; color: #0f172a; letter-spacing: -.02em; }
  .banner { display: flex; flex-wrap: wrap; align-items: center; gap: 18px; padding: 24px 26px; border-radius: 20px; color: #fff; background: radial-gradient(circle at 85% 0%, rgba(255, 255, 255, .18), transparent 45%), linear-gradient(120deg, #4338ca, #7c3aed); box-shadow: 0 16px 36px rgba(79, 70, 229, .25); margin-bottom: 18px; }
  .banner h1 { margin: 0; font-size: 24px; color: #fff; letter-spacing: -.02em; } .banner p { margin: 4px 0 0; opacity: .85; font-size: 13.5px; }
  .avatar { width: 62px; height: 62px; flex: none; border-radius: 18px; display: grid; place-items: center; background: rgba(255, 255, 255, .18); font-weight: 700; font-size: 21px; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
  .chip { display: inline-flex; align-items: center; gap: 6px; padding: 5px 11px; border-radius: 999px; background: rgba(255, 255, 255, .15); font-size: 12.5px; font-weight: 600; }
  .chip mat-icon { font-size: 16px; width: 16px; height: 16px; }
  .empty { grid-column: 1 / -1; text-align: center; padding: 54px 20px; background: #fff; border: 1.5px dashed #dfe3f0; border-radius: 18px; color: #94a3b8; }
  .empty mat-icon { font-size: 40px; width: 40px; height: 40px; color: #c7ccf5; } .empty b { display: block; margin: 10px 0 4px; color: #334155; font-size: 15px; }
  @keyframes rise { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
`;
