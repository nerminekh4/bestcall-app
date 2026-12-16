# CLAUDE.md — BestCall, outil interne (lis-moi avant de toucher au code)

**BestDesk** — nom de l'appli choisi le 15/12/2026 (logo `logo-bestdesk.png` = logo BestCall avec « BEST desk » à la place de « BEST call », polices Saira + Share Tech Mono ; écran de connexion, menu, titre de l'onglet ; le lien du site reste /bestcall-app/). Outil interne de BestCall (MyBestPro), centre d'appels multilingue qui travaille surtout pour le client **Wengo**.
Créé et maintenu par **Nermine** (admin technique, alternante data/IA). Utilisé par **Marta Alves** (directrice générale, rôle `direction`) et par les **conseillères** (rôle `conseiller`, identifiées par un code agent « Best NN »).

- Site en ligne : https://nerminekhadraoui-blip.github.io/bestcall-app/ (GitHub Pages, branche `main`, racine du dépôt)
- Dépôt : `nerminekhadraoui-blip/bestcall-app` — **public** (attention aux données personnelles, voir plus bas)
- Données : Firebase projet `nomme-le-gestion-bestcall-v3` (Auth email/mot de passe + Firestore), plan gratuit Spark
- E-mails automatiques : EmailJS (signalements → Marta)
- Contrainte : tout doit rester **gratuit**. Nermine travaille sur un Chromebook géré (pas de terminal, pas de VS Code) : le déploiement = un push sur `main`, GitHub Pages republie tout seul en ~1 minute.

## Stack et architecture
- **Vanilla JS, aucun build, aucun framework.** Firebase compat 10.13 chargé par CDN dans `index.html`. Ouvrir `index.html` = l'appli.
- `index.html` : toutes les vues (`<section id="view-…" data-roles="…">`), les modales, l'ordre des scripts.
- `app.js` : auth, navigation par rôle (`NAV`), conseillers, plannings, signalements, paie, comptes, init Formation / Academia / Suivi.
- `config.js` : config Firebase + EmailJS (clés publiques côté client, c'est normal).
- `i18n.js` : traduction FR → PT/EN/ES de l'interface par `DICT` + `PATTERNS`, via un MutationObserver sur les nœuds texte. Ignore `#formation-root`, `#academy-root`, `.name-cell`, `.bc-lang`, `[data-no-i18n]`. Langue dans `localStorage.bc_lang`, événement `bc-lang` à chaque changement. Conseiller sans préférence = PT. **Tout nouveau texte d'interface en français doit avoir son entrée dans `DICT`.**
- `facturation.js` (`window.BCPay`) : calcul mensuel jour par jour (semaines à cheval sur deux mois), onglet Facturation du conseiller, facture Excel du mois (ExcelJS chargé à la demande depuis jsdelivr) au format « Fatura_Mybestpro ».
- `formation/` : formation bilingue PT/FR (moteur `formation.js`, contenus `contenu-1/2/3.js` = `BCF.modules`, 20 modules ; `treino.js` = banque de questions de l'onglet Entraînement ; `img/` = 210 captures **floutées**).
- `academy/` : BestCall Academia (`dados.js` = thèmes/vidéos/quiz/75 flashcards, `academy.js` = moteur, `academy.css`).
- `suivi.js` (`window.BCSuivi`) : onglet confidentiel « Suivi » (admin/direction) — progression formation + entraînement + Academia par conseillère.

## Rôles
`admin` (Nermine) · `direction` (Marta) · `conseiller` · `formation` (accès limité Formation + Academia, ex. Ece). Navigation définie dans `NAV` (app.js) + attribut `data-roles` des sections.

## Collections Firestore
`users/{uid}` (role, email, conseillerId, nom) · `agentLogins/{slug}` (code agent → email, lecture publique) · `conseillers/{id}` (prenom, nom, codeAgent, email, statut, tauxHoraireSemaine, tauxHoraireDimancheFerie, primeLangue, primeTeletravail) · `plannings/{semaine}_{conseillerId}` (jours, historique[]) · `signalements/{id}` · `primesMensuelles/{mois}_{conseillerId}` · `formation/{uid}` (seen, quiz, done, treino) · `academy/{id}` (ressources ajoutées par Marta) · `academyProgress/{uid}` (seen, quiz, flash, xp, days, daily, badges).
Les règles Firestore ne sont PAS dans le dépôt : elles se collent à la main dans la console Firebase (voir README / fichier de contexte du projet). Quand une nouvelle collection est ajoutée, **toujours fournir le bloc de règle à coller**.

## Règles métier importantes
- Paie : depuis **novembre 2026**, seules les heures du **planning** comptent. Les signalements (absence, congé, retard…) sont informatifs pour Marta ; les conseillères modifient elles-mêmes leur planning. Octobre 2026 laissé tel quel.
- Dimanche et jours fériés = taux `tauxHoraireDimancheFerie`. Prime variable du mois visible par la conseillère seulement quand Marta l'a saisie (sinon « Pas encore fixée par Marta »).
- Facture : une ligne par conseiller (semaine + dimanche/férié), la ligne **Best Sup** (Marta) reste vide à remplir à la main.
- Marta ne veut des e-mails que pour absences, retards, congés — pas pour les changements de pause/planning.
- Vidéos Academia : restent dans le Drive de Marta, lues via `drive.google.com/file/d/ID/preview`. Partage du dossier aux comptes Google `@ext.wengo.com` des conseillères, **jamais « tous les utilisateurs disposant du lien »** (les vidéos montrent de vraies fiches clients et le dépôt est public).

## Sécurité (audit du 15/12/2026, à respecter)
- Règles Firestore « sécurisées » (fichier `firestore.rules.txt` du projet Claude) : un compte n'a accès à rien tant qu'il n'a pas de document `users/{uid}` (l'inscription Firebase est ouverte avec la clé publique, donc `isSignedIn()` seul ne protège RIEN). Une conseillère ne lit que SA fiche `conseillers`, SES plannings/signalements/primes. `agentLogins` : `get` public, `list` interdit. Signalements validés (types autorisés, champs limités). `historique` des plannings : ajout seulement, jamais d'effacement par la conseillère. Toute nouvelle collection est fermée par défaut : écrire sa règle explicitement.
- Toute donnée Firestore insérée en HTML passe par `esc()` (qui échappe aussi les guillemets), y compris les libellés de type. Liens saisis par l'admin : uniquement http(s) (`safeUrl` dans academy.js).
- EmailJS : le destinataire doit être fixé dans le modèle EmailJS (adresse de Marta), pas pris de `to_email`, et le domaine du site autorisé seul.
- Projet Graam (en cours de réflexion, demande de Nermine/Marta) : comparer les connexions Graam des conseillères avec leurs plannings pour fiabiliser les factures. Données de connexion = admin/direction uniquement, collection dédiée fermée aux conseillères (sauf éventuellement leurs propres lignes), jamais dans le dépôt public. Informer les conseillères avant (RGPD).

## Mise en ligne : toujours proposer le bouton
La personne qui demande un changement n'est pas forcément technique et ne sait pas qu'il faut autoriser la mise en ligne. Après chaque changement codé, testé et commité, **pose toi-même la question** avec l'outil de questions à choix (AskUserQuestion) : « Je mets ce changement en ligne sur l'outil BestCall ? » → « Oui, mettre en ligne (Recommandé) » / « Non, pas encore ». Sans cet outil : finir par « Réponds simplement oui pour que je le mette en ligne. » Dès le oui : push sur `main`, vérifier, confirmer. Ne jamais terminer une réponse avec un changement prêt sans avoir posé la question.

## Conventions de travail
- **Cache-busting obligatoire** : à chaque modif d'un JS/CSS, incrémenter son `?v=N` dans `index.html`, sinon les utilisatrices gardent l'ancienne version.
- Contenu pédagogique (formation, academia) : chaque texte = `[portugais, français]`.
- Ne jamais committer de données personnelles : captures floutées (noms, e-mails, téléphones, montants clients), pas d'IBAN, pas de mots de passe.
- Garder la DA : navy `#1B2C54`, or `#D4A017`, polices Manrope (titres) / Inter (texte), fonds clairs (Nermine n'aime pas les rendus sombres).
- Tester avant de pousser : `node --check` sur chaque JS modifié, et si possible un test Playwright avec un faux Firebase (stub en mémoire) pour les 3 rôles.
- Commits en français, petits et explicites. Puis **push sur `main`** (= mise en ligne). Après le push, dire à Nermine de recharger avec Ctrl+Maj+R et lui donner les éventuelles règles Firestore à coller.
- Si `git push` est refusé (403), ne pas abandonner : passer par le navigateur (extension Claude in Chrome) → `github.com/nerminekhadraoui-blip/bestcall-app/upload/main/<dossier>` → déposer les fichiers → Commit changes, en vérifiant ensuite avec `git fetch` que le distant = le local.
- Répondre à Nermine en **français**, simplement, avec les étapes concrètes à faire de son côté (console Firebase, Drive…).
