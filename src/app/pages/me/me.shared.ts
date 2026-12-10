import { inject } from '@angular/core';
import { Api } from '../../core/api';
import { monthLabel } from '../../core/format';
import { Notify } from '../../shared/notify';

export interface Profile { firstName: string; lastName: string; employeeNumber: string; email: string | null; phone: string | null; address: string | null; hireDate: string; status: string; department: string | null; position: string | null; establishment: string | null }

export interface Period { year: number; month: number }

export interface Payslip { id: string; number: string; publishedAt: string; payroll: { netAmount: string; period: Period } }

export const period = (p: Period) => monthLabel(p.year, p.month);

// ========== Ouvre le lien temporaire d'un fichier privé ==========
export function downloader(base: string) {
  const api = inject(Api);
  const notify = inject(Notify);
  return (id: string) => api.get<{ url: string }>(`${base}/${id}/download-url`).subscribe({ next: (x) => window.open(x.url, '_blank', 'noopener'), error: (e) => notify.fail(e) });
}
