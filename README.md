# Averi — interface web (Angular 22 + Angular Material)

Espaces : plateforme (Super Admin), entreprise (RH, paie, direction, comptabilité, administrateur), employé.

```bash
source ~/.nvm/nvm.sh && nvm use 24
npm install
npm start          # http://localhost:4200, proxy /api -> http://localhost:3000
npm test           # tests unitaires (Vitest)
npm run build
```

Principes : cookies httpOnly (aucun jeton en JavaScript), en-tête CSRF relu à chaque requête, menus filtrés par permissions (le serveur reste l'autorité), pages chargées à la demande, textes en français, montants en FCFA.
Les règles de paie affichées sont des règles de DÉMONSTRATION fictives, signalées dans l'interface.
