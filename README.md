# BestDesk — l'outil de gestion interne de BestCall

**Plannings, paie, absences et formation des conseillères d'un centre d'appels, réunis dans une seule application web.**

BestCall est un centre d'appels multilingue installé au Portugal. Avant BestDesk, les plannings, les heures, les primes et la
formation vivaient dans des tableurs et des messages. BestDesk rassemble tout au même endroit : chaque conseillère voit ses
horaires et sa facturation du mois, la direction pilote l'équipe et édite la facture mensuelle en un clic, et la formation
des nouvelles recrues se fait dans l'outil, avec un suivi de progression.

Conçu, développé et maintenu par Nermine Khadhraoui (alternance data & IA), utilisé chaque jour par l'équipe.

---

## En chiffres

| | |
|---|---|
| Rôles | 4 : administrateur, direction, conseiller, accès formation |
| Écrans | 10 (Conseillers, Plannings, Signalements, Paie, Mon planning, Signaler, Facturation, Formation, Academia, Suivi) |
| Langues de l'interface | 2 : portugais et français, au choix de chaque personne |
| Formation | 20 modules bilingues répartis en 5 étapes, 107 questions de quiz, 49 questions d'entraînement |
| Academia | 19 thèmes en vidéo, 75 flashcards, 5 niveaux, XP, badges et défi du jour |
| Code | environ 3 200 lignes de JavaScript pour l'application, plus 2 900 lignes de contenus pédagogiques bilingues |
| Coût d'hébergement | 0 € (GitHub Pages + offre gratuite de Firebase) |

## Ce que fait chaque rôle

**Conseillère**
- *Mon planning* : ses horaires de la semaine, une vue du mois façon agenda et le total d'heures mois par mois.
  Elle ajuste elle-même un jour (retard rattrapé, départ plus tôt) ; chaque modification est gardée dans un historique.
- *Signaler* : déclarer un retard, une absence, une maladie ou un congé ; un e-mail part automatiquement à la direction.
- *Facturation* : l'estimation de son mois en direct — heures × taux, dimanches et jours fériés, primes — avec le détail
  jour par jour et l'impact de chaque modification de planning.
- *Formation* et *Academia* : son parcours de formation et ses révisions.

**Direction et administrateur**
- *Conseillers* : fiches, statut, taux horaires (semaine, dimanche/férié), primes de langue et de télétravail, création des comptes.
- *Plannings* : la semaine de toute l'équipe et le salaire estimé de chacune.
- *Signalements* : tous les retards et absences déclarés.
- *Paie* : le récapitulatif mensuel, l'export CSV et la **facture du mois au format Excel**, prête à envoyer.
- *Suivi* (confidentiel) : où en est chaque conseillère dans la formation, l'entraînement et l'Academia.

**Accès formation** : un compte limité qui ne voit que Formation et Academia (pour une nouvelle recrue ou une formatrice).

## Les deux espaces de formation

- **Formation** : le guide des conseillers transformé en parcours. Chaque module a ses explications, des captures d'écran
  (toutes floutées), un quiz, une fiche mémo et les contacts utiles. Un onglet *Entraînement* propose des séries de questions
  (éclair, nouvelles, mes erreurs, par module).
- **Academia** : des thèmes courts en vidéo, des flashcards en rappel actif et un petit système de jeu (niveaux, XP, badges,
  série de jours) pour donner envie de revenir réviser.

## La pile technique

- **JavaScript natif, sans framework ni étape de build** : ouvrir `index.html`, c'est lancer l'application.
- **Firebase** : authentification par e-mail ou code agent, base Firestore (10 collections).
- **EmailJS** : e-mails automatiques à la direction lors d'un signalement.
- **ExcelJS** (chargé à la demande) : génération de la facture mensuelle.
- **Traduction PT/FR** maison (`i18n.js`) : un dictionnaire et un observateur qui traduit l'interface à la volée.
- **GitHub Pages** : chaque push sur `main` met l'application en ligne en une minute environ.

## Organisation du code

```
index.html        toutes les vues, les fenêtres et l'ordre des scripts
app.js            connexion, navigation par rôle, conseillers, plannings, signalements, paie, comptes
facturation.js    calcul du mois jour par jour, onglet Facturation, facture Excel
suivi.js          tableau de suivi de la formation (direction et administrateur)
i18n.js           traduction de l'interface FR → PT
config.js         configuration Firebase et EmailJS (clés publiques côté client)
formation/        moteur de formation, contenus des 20 modules, banque d'entraînement, captures floutées
academy/          Academia : thèmes, vidéos, quiz, flashcards et moteur de jeu
```

## Lancer et installer

### Essayer en local

```bash
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

Sans projet Firebase configuré, seul l'écran de connexion s'affiche.

### Mettre en place un nouveau projet

1. Créer un projet Firebase (offre gratuite) avec **Authentication → E-mail/Mot de passe** et **Firestore**.
2. Renseigner la configuration Firebase et les identifiants EmailJS dans `config.js`.
   Le modèle d'e-mail EmailJS utilise `{{to_email}}`, `{{conseiller_nom}}`, `{{type_signal}}`, `{{date_signal}}` et `{{message_signal}}`.
3. Créer le premier compte administrateur à la main : dans Authentication, ajouter un utilisateur et copier son UID,
   puis dans Firestore créer le document `users/{UID}` avec `email` et `role: "admin"`.
   Les comptes suivants se créent depuis l'écran *Conseillers*.
4. Coller les règles de sécurité ci-dessous dans **Firestore → Règles**, puis **Publier**.

### Règles Firestore à ajouter

Les règles ne sont pas versionnées dans ce dépôt : elles se collent dans la console Firebase, à l'intérieur de
`match /databases/{database}/documents { ... }`.

```
match /formation/{uid} {
  allow read, write: if request.auth != null && request.auth.uid == uid;
  allow read: if request.auth != null
    && get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role in ['admin', 'direction'];
}
match /primesMensuelles/{id} {
  allow read: if request.auth != null
    && resource.data.conseillerId == get(/databases/$(database)/documents/users/$(request.auth.uid)).data.conseillerId;
}
match /academyProgress/{uid} {
  allow read, write: if request.auth != null && request.auth.uid == uid;
  allow read: if request.auth != null
    && get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role in ['admin', 'direction'];
}
match /academy/{id} {
  allow read: if request.auth != null;
  allow write: if request.auth != null
    && get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role in ['admin', 'direction'];
}
```

Sans la règle `formation`, la progression reste dans le navigateur de la personne et le tableau de suivi reste vide.
Sans la règle `primesMensuelles`, l'onglet Facturation affiche « Pas encore fixée » pour la prime variable.

## Faire évoluer l'outil

- **Ajouter un texte d'interface** : l'écrire en français dans le code, puis ajouter sa traduction dans `DICT` (`i18n.js`).
- **Ajouter du contenu de formation** : chaque texte est une paire `["portugais", "français"]` dans `formation/contenu-*.js`.
  Une capture se dépose dans `formation/img/` après avoir flouté noms, e-mails, numéros et montants.
- **Ajouter une vidéo ou une ressource à l'Academia** : depuis l'application, onglet Academia → « + Ajouter une ressource »
  (direction et administrateur), sans toucher au code.
- **Après chaque modification d'un fichier JS ou CSS** : incrémenter son `?v=N` dans `index.html`, sinon les navigateurs
  gardent l'ancienne version.

## Données personnelles

Le dépôt est public. Aucune donnée réelle n'y est stockée : tout vit dans Firestore, protégé par les règles ci-dessus.
Les captures de la formation sont floutées et les vidéos de l'Academia restent dans un Drive privé, partagé uniquement
aux comptes de l'équipe.
