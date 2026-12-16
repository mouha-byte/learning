# Cap Bac · V1

Cours vidéo, séries corrigées et cours en direct d'Histoire-Géographie (Bac Économie-gestion et Lettres).
Web responsive (mobile, tablette, ordinateur), sans IA.

## Lancer en local (mode démo, sans aucun compte)

```bash
npm install
npm run dev
```

Ouvrez http://localhost:5173. Sans clés Supabase, l'application tourne en **mode démo** : les données sont stockées dans
le navigateur. Comptes de démo (mot de passe `demo1234`) : `admin@capbac.tn`, `prof@capbac.tn`, `eleve@capbac.tn`, `attente@capbac.tn`.

## Les plateformes (toutes gratuites)

| Besoin du cahier des charges | Plateforme | Clé / réglage |
|---|---|---|
| Base PostgreSQL, comptes par e-mail, fichiers PDF, chat temps réel, région Europe | **Supabase** (supabase.com) | `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` |
| Cours et séries | **Supabase Storage** (PDF) | aucune clé de plus |
| Direct depuis le site (caméra + micro de l'enseignant, sans logiciel) | **Cloudflare Realtime** (1 000 Go/mois gratuits ≈ 40 h de cours pour 50 élèves) | `CF_REALTIME_APP_ID` + `CF_REALTIME_APP_TOKEN` (secrète, côté serveur Vercel) |
| Replay automatique du direct | **YouTube** (chaîne de l'enseignant), via **Google Cloud** | `VITE_GOOGLE_CLIENT_ID` (identifiant public) |
| Code source + sauvegarde quotidienne | **GitHub** (Actions) | secret `SUPABASE_DB_URL` |
| Hébergement, HTTPS, déploiement continu, test + production | **Vercel** (vercel.com) | les 2 variables Supabase |
| Domaine | Sous-domaine `*.vercel.app` gratuit ; domaine `.tn` payant chez un registrar agréé ATI | DNS vers Vercel |
| Envoi des e-mails de confirmation (optionnel) | **Resend** (resend.com, 3 000 e-mails/mois) | SMTP dans Supabase |

Seules les **2 clés Supabase** sont nécessaires pour faire marcher l'application.

## Mise en ligne pas à pas

### 1. Supabase (environ 10 min)
1. Créez un compte sur supabase.com, puis **New project**, région **Central EU (Frankfurt)**. Notez le mot de passe de la base.
2. **SQL Editor**, collez `supabase/schema.sql`, cliquez sur **Run**. Facultatif : `supabase/seed.sql` (chapitres de départ).
3. **Authentication > Sign In / Providers > Email** : désactivez **Confirm email**. L'administrateur valide de toute façon chaque
   inscription, et le service d'e-mails gratuit de Supabase est limité à quelques envois par heure. Pour garder la confirmation,
   branchez Resend dans **Authentication > Emails > SMTP Settings**.
4. **Authentication > URL Configuration** : *Site URL* = l'adresse Vercel (étape 3).
5. **Project Settings > API** : copiez *Project URL* et la clé *anon public*.

### 2. En local avec Supabase
```bash
cp .env.example .env.local
```
Collez les 2 valeurs dans `.env.local`, puis `npm run dev`. Inscrivez-vous sur le site, puis dans le **SQL Editor** :
```sql
update public.profiles set role = 'admin', status = 'active' where email = 'VOTRE_EMAIL';
```
Vous êtes administrateur. Depuis **Inscriptions**, passez un compte en *Enseignant* pour un professeur.

### 3. GitHub + Vercel (environ 5 min)
1. Créez un dépôt **privé** sur GitHub et poussez le code.
2. Sur vercel.com, connectez-vous avec GitHub, **Add New > Project**, choisissez le dépôt (Vite est détecté tout seul).
3. **Environment Variables** : ajoutez `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`, puis **Deploy**.
4. Chaque `git push` sur `main` met la **production** à jour. Chaque autre branche ou PR crée une **URL de test** (preview).
   Pour une base de test séparée, créez un 2e projet Supabase gratuit et mettez ses clés sur l'environnement *Preview* de Vercel.

### 4. Sauvegarde quotidienne
Le plan gratuit de Supabase ne fait pas de sauvegarde. Le fichier `.github/workflows/backup.yml` exporte la base chaque nuit
(conservée 30 jours dans GitHub). Dans GitHub > **Settings > Secrets and variables > Actions**, créez `SUPABASE_DB_URL` :
Supabase > **Connect** > *Session pooler*, URI avec votre mot de passe.

### 5. Direct depuis le site (environ 5 min)
L'enseignant clique sur **Démarrer la diffusion** dans la salle : sa caméra et son micro partent vers les élèves, qui regardent
dans la même salle. Aucun logiciel, aucune appli. Une seule personne diffuse par direct ; les élèves regardent et écrivent.
1. dash.cloudflare.com : créez un compte gratuit.
2. Menu **Realtime** (ou *Calls*) > **Serverless SFU** > **Create** : nom « Cap Bac ». Copiez l'**App ID** et l'**App Token**.
3. Vercel > projet > **Settings > Environment Variables** : `CF_REALTIME_APP_ID` et `CF_REALTIME_APP_TOKEN` (cochez *Sensitive*),
   puis **Deployments > Redeploy**. Le token ne va jamais dans le navigateur : la fonction `api/rtc.js` l'utilise côté serveur.
4. Supabase > SQL Editor : lancez `supabase/003_direct_navigateur.sql` puis `supabase/004_admin_pdf.sql`.

Fonctionne sur ordinateur (Chrome, Edge, Firefox, Safari) et sur téléphone ; une connexion fibre ou 4G stable est conseillée.

### 6. Replay automatique sur YouTube (environ 10 min)
Le cours est enregistré dans le navigateur de l'enseignant. À la fin du direct, il est envoyé sur sa chaîne YouTube
(« Non répertoriée ») et devient le replay de la salle. Au démarrage, la salle demande une fois de connecter YouTube.
1. console.cloud.google.com : créez un projet (gratuit, sans carte bancaire).
2. **API et services > Bibliothèque** : activez **YouTube Data API v3**.
3. **Google Auth Platform > Audience** : type **Externe**, état *En test*, et ajoutez comme **utilisateurs test** les comptes
   Google des enseignants (100 au maximum).
4. **Clients > Créer un client** : type **Application Web**. Dans **Origines JavaScript autorisées**, mettez
   `https://learning-mauve-eight.vercel.app` et `http://localhost:5173`. Copiez l'**ID client** (`…apps.googleusercontent.com`).
5. Ajoutez-le dans `.env.local` et dans Vercel (*Environment Variables*) sous `VITE_GOOGLE_CLIENT_ID`, puis redéployez.
6. **Important** : tant que le projet Google n'a pas passé l'**audit YouTube** (formulaire gratuit « YouTube API Services – Audit
   and Quota Extension », réponse en quelques jours ou semaines), YouTube **verrouille en privé** les vidéos envoyées par l'app :
   les élèves ne peuvent pas les voir. La salle le signale et garde une copie téléchargeable. Après l'audit, plus rien à faire.

Google affiche « Google n'a pas validé cette application » : cliquez sur **Continuer**, c'est normal pour une application en test.
L'app ne peut qu'envoyer des vidéos (droit « youtube.upload ») ; elle ne lit, ne modifie ni ne supprime rien d'autre.

## Utilisation
- **Gestion** (administrateur uniquement) : chapitres, cours (un PDF), séries (énoncé en PDF, réponses en PDF facultatives),
  directs (titre, date, heure). **Inscriptions** : accepter, refuser, suspendre, donner le rôle *Enseignant*.
- **Enseignant** : dans la salle du direct, **Démarrer la diffusion**, répondre aux questions, **Terminer le direct**.
- **Élève** : lit les cours, fait les séries, regarde les directs et écrit dans le chat ou pose une question (5 s entre deux messages).

## Limites du gratuit, à connaître
- **Supabase gratuit** : 500 Mo de base, 1 Go de fichiers, 50 000 utilisateurs, **200 connexions temps réel simultanées**.
  Au-delà de 200 spectateurs dans le chat, l'application passe automatiquement en rafraîchissement toutes les 5 s.
  Pour 500 élèves en direct avec un chat vraiment instantané, passez au plan **Pro (25 $/mois)**, qui inclut aussi les sauvegardes quotidiennes.
- Un projet Supabase gratuit est **mis en pause après 7 jours sans activité** (il se relance en un clic).
- **Cloudflare Realtime gratuit** : 1 000 Go par mois (un élève consomme environ 0,45 Go par heure de direct).

## Structure
```
src/lib/api.js           choisit Supabase ou le mode démo
src/lib/supabaseApi.js   accès aux données (Supabase)
src/lib/demoApi.js       mode démo (localStorage)
src/components/BrowserLive.jsx   diffusion (enseignant) et lecteur du direct (élèves)
api/rtc.js               fonction serveur vers Cloudflare Realtime (verrou : une seule personne diffuse)
src/pages/               écrans (cours, séries, directs, gestion, inscriptions…)
supabase/schema.sql      tables, rôles et sécurité (RLS)
```
