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
| Vidéo à la demande (pas de vidéo sur notre serveur) | **YouTube**, vidéos « Non répertoriées » | aucune clé, on colle le lien |
| Direct | **YouTube Live** (YouTube Studio, webcam ou OBS) | aucune clé, chaîne vérifiée par téléphone, 24 h d'attente la 1re fois |
| Direct depuis le navigateur de l'enseignant (caméra + micro, sans logiciel) | **Cloudflare Realtime** (1 000 Go/mois gratuits ≈ 40 h de cours pour 50 élèves) | `CF_REALTIME_APP_ID` + `CF_REALTIME_APP_TOKEN` (secrète, côté serveur Vercel) |
| Direct trouvé automatiquement (facultatif) | **Google Cloud**, API YouTube Data v3 | `VITE_GOOGLE_CLIENT_ID` (identifiant public) |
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

### 5. Direct depuis le navigateur (environ 5 min)
L'enseignant clique sur **🎥 Diffuser depuis ce navigateur** dans la salle : sa caméra et son micro partent vers les élèves, qui
regardent dans la même salle. Aucun logiciel, aucune appli.
1. dash.cloudflare.com : créez un compte gratuit.
2. Menu **Realtime** (ou *Calls*) > **Serverless SFU** > **Create** : nom « Cap Bac ». Copiez l'**App ID** et l'**App Token**.
3. Vercel > projet > **Settings > Environment Variables** : `CF_REALTIME_APP_ID` et `CF_REALTIME_APP_TOKEN` (cochez *Sensitive*),
   puis **Deployments > Redeploy**. Le token ne va jamais dans le navigateur : la fonction `api/rtc.js` l'utilise côté serveur.
4. Supabase > SQL Editor : lancez `supabase/003_direct_navigateur.sql`.

Le cours est enregistré dans le navigateur de l'enseignant ; à la fin, la salle propose de télécharger la vidéo. Mettez-la sur
YouTube en « Non répertoriée » et collez son lien dans **Lien du replay**. (L'envoi automatique sur YouTube n'est pas possible :
YouTube verrouille en « privé » les vidéos envoyées par une application qu'il n'a pas auditée.)
Fonctionne sur ordinateur (Chrome, Edge, Firefox, Safari) et sur téléphone ; une connexion fibre ou 4G stable est conseillée.

### 6. Directs YouTube automatiques (facultatif, environ 10 min)
Sans ce réglage, l'enseignant colle le lien YouTube dans la salle. Avec lui, il ouvre le direct **depuis la plateforme** :
**Connecter YouTube**, puis **🔴 Ouvrir le direct**. La plateforme crée le direct YouTube « Non répertorié » et affiche une adresse et
une clé de diffusion permanentes, à coller une seule fois dans OBS Studio (ordinateur) ou Larix Broadcaster (téléphone, gratuit).
Ensuite : « Démarrer le streaming » → les élèves voient le cours ; « Arrêter » → la salle se termine et la vidéo devient le replay.
Un direct lancé depuis YouTube Studio (webcam) est aussi trouvé automatiquement.
1. console.cloud.google.com : créez un projet (gratuit, sans carte bancaire).
2. **API et services > Bibliothèque** : activez **YouTube Data API v3**.
3. **Écran de consentement OAuth** (*Google Auth Platform*) : type **Externe**, nom « Cap Bac », votre e-mail. Dans **Audience**,
   laissez l'état *En test* et ajoutez comme **utilisateurs test** les comptes Google des enseignants (100 au maximum).
4. **Clients > Créer un client** : type **Application Web**. Dans **Origines JavaScript autorisées**, mettez
   `https://learning-mauve-eight.vercel.app` et `http://localhost:5173`. Copiez l'**ID client** (`…apps.googleusercontent.com`).
5. Ajoutez-le dans `.env.local` et dans Vercel (*Environment Variables*) sous `VITE_GOOGLE_CLIENT_ID`, puis redéployez.

Google affiche « Google n'a pas validé cette application » : cliquez sur **Continuer**, c'est normal pour une application en test.
La connexion dure une heure. L'app crée et lit vos directs ; elle ne publie ni ne supprime aucune autre vidéo.

## Utilisation par l'enseignant
- **Gestion > Cours** : chapitre, titre, lien YouTube de la vidéo (mise en ligne en « Non répertoriée »), PDF.
- **Gestion > Séries** : énoncé (texte et/ou PDF), étapes de correction, vidéo de correction.
- **Gestion > Directs** : titre, date, heure. Dans la salle : **Connecter YouTube**, **🔴 Ouvrir le direct**, puis « Démarrer le
  streaming » dans OBS ou Larix ; la salle démarre et se termine toute seule (sinon : lien manuel, *Démarrer*, *Terminer*).
  Marquez les questions « répondu ».
  Le replay est la vidéo du direct, YouTube l'enregistre automatiquement.

## Limites du gratuit, à connaître
- **Supabase gratuit** : 500 Mo de base, 1 Go de fichiers, 50 000 utilisateurs, **200 connexions temps réel simultanées**.
  Au-delà de 200 spectateurs dans le chat, l'application passe automatiquement en rafraîchissement toutes les 5 s.
  Pour 500 élèves en direct avec un chat vraiment instantané, passez au plan **Pro (25 $/mois)**, qui inclut aussi les sauvegardes quotidiennes.
- Un projet Supabase gratuit est **mis en pause après 7 jours sans activité** (il se relance en un clic).
- La vidéo YouTube supporte sans problème 500 spectateurs et plus.

## Structure
```
src/lib/api.js           choisit Supabase ou le mode démo
src/lib/supabaseApi.js   accès aux données (Supabase)
src/lib/demoApi.js       mode démo (localStorage)
src/components/VideoPlayer.jsx   lecteur avec reprise (YouTube ou .mp4/.m3u8)
src/pages/               écrans (cours, séries, directs, gestion, inscriptions…)
supabase/schema.sql      tables, rôles et sécurité (RLS)
```
