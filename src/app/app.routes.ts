import { Routes } from '@angular/router';
import { authGuard, companyGuard, homeGuard, permissionGuard, platformGuard, signedInGuard } from './core/guards';

// ========== Routes : chargement différé par espace ; gardes par rôle puis par permission ==========
export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./pages/auth/login/login').then((m) => m.Login), title: 'Connexion — Averi' },
  { path: 'forgot', loadComponent: () => import('./pages/auth/forgot/forgot').then((m) => m.Forgot), title: 'Mot de passe oublié — Averi' },
  { path: 'reset', loadComponent: () => import('./pages/auth/token-page/token-page').then((m) => m.TokenPage), title: 'Nouveau mot de passe — Averi' },
  { path: 'invitation', loadComponent: () => import('./pages/auth/token-page/token-page').then((m) => m.TokenPage), title: 'Activation du compte — Averi' },
  { path: 'change-password', canActivate: [signedInGuard], loadComponent: () => import('./pages/auth/change-password/change-password').then((m) => m.ChangePassword), title: 'Changer le mot de passe — Averi' },
  { path: 'choose-company', canActivate: [authGuard], loadComponent: () => import('./pages/auth/choose-company/choose-company').then((m) => m.ChooseCompany) },
  { path: 'forbidden', loadComponent: () => import('./pages/auth/forbidden/forbidden').then((m) => m.Forbidden) },
  { path: '', pathMatch: 'full', canActivate: [homeGuard], children: [] },
  {
    path: 'platform', canActivate: [authGuard, platformGuard],
    loadComponent: () => import('./layout/platform-shell/platform-shell').then((m) => m.PlatformShell),
    children: [
      { path: '', loadComponent: () => import('./pages/platform/platform-dashboard/platform-dashboard').then((m) => m.PlatformDashboard), title: 'Plateforme — Averi' },
      { path: 'companies', loadComponent: () => import('./pages/platform/companies/companies').then((m) => m.Companies), title: 'Entreprises — Averi' },
      { path: 'companies/:id', loadComponent: () => import('./pages/platform/company-detail-page/company-detail-page').then((m) => m.CompanyDetailPage), title: 'Entreprise — Averi' },
      { path: 'plans', loadComponent: () => import('./pages/platform/plans/plans').then((m) => m.Plans), title: 'Forfaits — Averi' },
      { path: 'subscriptions', loadComponent: () => import('./pages/platform/subscriptions/subscriptions').then((m) => m.Subscriptions), title: 'Abonnements — Averi' },
      { path: 'invoices', loadComponent: () => import('./pages/platform/invoices/invoices').then((m) => m.Invoices), title: 'Factures — Averi' },
      { path: 'rules', loadComponent: () => import('./pages/platform/rules/rules').then((m) => m.Rules), title: 'Règles de paie — Averi' },
      { path: 'audit', loadComponent: () => import('./pages/platform/platform-audit/platform-audit').then((m) => m.PlatformAudit), title: 'Audit — Averi' },
    ],
  },
  {
    path: 'app', canActivate: [authGuard, companyGuard],
    loadComponent: () => import('./layout/company-shell/company-shell').then((m) => m.CompanyShell),
    children: [
      { path: '', canActivate: [permissionGuard], data: { perms: ['reports.read'] }, loadComponent: () => import('./pages/company/company-dashboard/company-dashboard').then((m) => m.CompanyDashboard), title: 'Tableau de bord — Averi' },
      { path: 'employees', canActivate: [permissionGuard], data: { anyPerms: ['employees.read', 'employees.read.limited'] }, loadComponent: () => import('./pages/company/employees/employees').then((m) => m.Employees), title: 'Employés — Averi' },
      { path: 'employees/:id', canActivate: [permissionGuard], data: { anyPerms: ['employees.read', 'employees.read.limited'] }, loadComponent: () => import('./pages/company/employee-detail/employee-detail').then((m) => m.EmployeeDetail), title: 'Employé — Averi' },
      { path: 'contracts', canActivate: [permissionGuard], data: { perms: ['contracts.read'] }, loadComponent: () => import('./pages/company/contracts/contracts').then((m) => m.Contracts), title: 'Contrats — Averi' },
      { path: 'organization', canActivate: [permissionGuard], data: { anyPerms: ['employees.read', 'organization.manage'] }, loadComponent: () => import('./pages/company/organization/organization').then((m) => m.Organization), title: 'Organisation — Averi' },
      { path: 'corrections', canActivate: [permissionGuard], data: { perms: ['employees.update'] }, loadComponent: () => import('./pages/company/corrections/corrections').then((m) => m.Corrections), title: 'Corrections — Averi' },
      { path: 'meetings', canActivate: [permissionGuard], data: { perms: ['meetings.read'] }, loadComponent: () => import('./pages/company/meetings/meetings').then((m) => m.Meetings), title: 'Réunions — Averi' },
      { path: 'payroll', canActivate: [permissionGuard], data: { perms: ['payroll.read'] }, loadComponent: () => import('./pages/company/payroll-list/payroll-list').then((m) => m.PayrollList), title: 'Paie — Averi' },
      { path: 'payroll/:id', canActivate: [permissionGuard], data: { perms: ['payroll.read'] }, loadComponent: () => import('./pages/company/payroll-detail/payroll-detail').then((m) => m.PayrollDetail), title: 'Période de paie — Averi' },
      { path: 'payments', canActivate: [permissionGuard], data: { perms: ['payments.read'] }, loadComponent: () => import('./pages/company/payments/payments').then((m) => m.Payments), title: 'Paiements — Averi' },
      { path: 'payslips', canActivate: [permissionGuard], data: { perms: ['payslips.read'] }, loadComponent: () => import('./pages/company/payslips/payslips').then((m) => m.Payslips), title: 'Bulletins — Averi' },
      { path: 'users', canActivate: [permissionGuard], data: { perms: ['users.manage'] }, loadComponent: () => import('./pages/company/users/users').then((m) => m.Users), title: 'Utilisateurs — Averi' },
      { path: 'settings', canActivate: [permissionGuard], data: { perms: ['company.settings.manage'] }, loadComponent: () => import('./pages/company/settings/settings').then((m) => m.Settings), title: 'Paramètres — Averi' },
      { path: 'audit', canActivate: [permissionGuard], data: { perms: ['audit.read'] }, loadComponent: () => import('./pages/company/audit/audit').then((m) => m.Audit), title: 'Audit — Averi' },
      { path: 'notifications', loadComponent: () => import('./pages/company/notifications/notifications').then((m) => m.Notifications), title: 'Notifications — Averi' },
    ],
  },
  {
    path: 'me', canActivate: [authGuard, companyGuard, permissionGuard], data: { perms: ['self.read'] },
    loadComponent: () => import('./layout/me-shell/me-shell').then((m) => m.MeShell),
    children: [
      { path: '', loadComponent: () => import('./pages/me/me-home/me-home').then((m) => m.MeHome), title: 'Mon espace — Averi' },
      { path: 'meeting', loadComponent: () => import('./pages/me/me-meeting/me-meeting').then((m) => m.MeMeeting), title: 'Réunion — Averi', canDeactivate: [(page: { canLeave(): boolean | Promise<boolean> }) => page.canLeave()] },
      { path: 'payslips', loadComponent: () => import('./pages/me/me-payslips/me-payslips').then((m) => m.MePayslips), title: 'Mes bulletins — Averi' },
      { path: 'payments', loadComponent: () => import('./pages/me/me-payments/me-payments').then((m) => m.MePayments), title: 'Mes paiements — Averi' },
      { path: 'documents', loadComponent: () => import('./pages/me/me-documents/me-documents').then((m) => m.MeDocuments), title: 'Mes documents — Averi' },
      { path: 'profile', loadComponent: () => import('./pages/me/me-profile/me-profile').then((m) => m.MeProfile), title: 'Mon profil — Averi' },
      { path: 'notifications', loadComponent: () => import('./pages/me/me-notifications/me-notifications').then((m) => m.MeNotifications), title: 'Notifications — Averi' },
    ],
  },
  { path: '**', loadComponent: () => import('./pages/auth/not-found/not-found').then((m) => m.NotFound) },
];
