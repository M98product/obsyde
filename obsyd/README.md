# Obsyd

**Invest in the dev, not in every launch.** Une pièce de dev par développeur, appairée à chaque coin qu'il lance ensuite.

- Un dev connecte son wallet (et son compte X), puis crée **son dev coin** sur pump.fun, appairé à SOL.
- Chaque **projet** qu'il lance ensuite est appairé à son dev coin : on l'achète avec le dev coin, pas avec du SOL.
- Les investisseurs achètent le dev coin sur pump.fun, avec leur propre wallet. Obsyd ne garde ni argent ni clé.
- Le dev suit ses coins, ses frais de créateur (et les réclame) et ses wallets.

Les coins sont créés avec l'instruction `create_v2` de pump.fun, via le SDK officiel `@pump-fun/pump-sdk`.
Un projet utilise le dev coin comme « quote mint ».

## Pages

| Page | Rôle |
| --- | --- |
| `/` | Accueil, top devs, derniers lancements |
| `/leaderboard` | Tous les devs, recherche et tri |
| `/dev/<handle ou wallet>` | Page publique d'un dev : son dev coin et ses projets |
| `/launch` | Créer son dev coin, puis lancer des projets ; lier un coin déjà créé |
| `/dashboard` | Ses coins, leur market cap, l'avancement de chaque curve |
| `/fees` | Frais en attente, coin par coin, et bouton « Claim everything » |
| `/wallets` | Ce que chaque wallet du dev détient de ses coins (la liste reste dans le navigateur) |
| `/portfolio` | Les dev coins et projets détenus par un wallet |
| `/setup` | État du site : stockage, Solana, X, sessions |

## Le coin officiel (CA)

Ouvre `obsyd/CA.txt` sur GitHub (icône crayon), colle l'adresse du coin et enregistre. Vercel redéploie tout seul, puis :
le bouton « CA » en haut du site copie l'adresse, et le coin passe en première page, dans le classement et sur
`/dev/Obsydb`. Le nom, l'image et le market cap sont lus sur Solana. Pour l'enlever, efface l'adresse.

## Lancer en local

```
npm install
npm run dev
```

Le site tourne sur http://localhost:3000 sans aucune configuration. Le registre est gardé dans le dossier `.data`.

## Mise en ligne sur Vercel

1. Dans Vercel, crée un projet relié à ce dépôt, avec **Root Directory = `obsyd`** (Framework : Next.js).
2. **Storage → Blob → Create**, puis connecte le store au projet. Sans stockage, le site s'affiche mais les
   lancements sont bloqués : il oublierait les coins à chaque redémarrage.
3. Ajoute `SOLANA_RPC_URL` (une adresse RPC gratuite Helius ou QuickNode suffit). L'adresse publique de Solana
   marche pour essayer, mais elle est lente et limite les requêtes.
4. Pour la connexion X : crée une app sur developer.x.com (OAuth 2.0, type « Web App »), déclare l'adresse de
   callback affichée sur `/setup`, puis ajoute `X_CLIENT_ID` et `X_CLIENT_SECRET`.
5. Redéploie, puis ouvre `/setup` : chaque ligne doit être verte.

Tant que X n'est pas configuré, un dev coin demande seulement un wallet (un par wallet). Dès que X est
configuré, il faut un compte X, et c'est un dev coin par compte X.

Toutes les variables sont décrites dans `.env.example`.

## Ce qui est vérifié, et ce qui ne l'est pas

Vérifié ici, avec une fausse chaîne Solana locale (`tests/mock-chain.cjs`) qui garde ses comptes au format exact
de pump.fun :

- connexion par signature du wallet, sessions, refus des signatures d'une autre clé ;
- création du dev coin, puis d'un projet dont la transaction référence bien le dev coin ;
- un seul dev coin par dev, pas de projet avant le dev coin ;
- premier achat, frais, claim, wallets, portfolio, page d'état.

```
npm run mock        # terminal 1 : la fausse chaîne
npm run dev:mock    # terminal 2 : le site branché dessus
npm test            # terminal 3 : le parcours complet
```

**Pas encore vérifié sur le vrai réseau** : aucune transaction n'a été envoyée sur Solana mainnet, la connexion X
n'a pas été testée avec de vraies clés, et le stockage Vercel Blob n'a pas été testé en ligne. Fais un premier
lancement avec un petit wallet avant d'annoncer le site.

## Limites connues

- **Le premier achat n'est pas dans la transaction de création.** `create_v2` + un achat dépasse la taille
  maximale d'une transaction Solana (1 232 octets) sans « address lookup table ». Le site propose donc l'achat
  juste après la création, dans une deuxième transaction : quelqu'un peut acheter entre les deux.
- Les market caps viennent des curves et des pools lus sur Solana. Si le RPC ne répond pas, ils sont masqués.
- L'historique (achats, ventes, claims passés) n'est pas encore lu : le site montre l'état présent.

## Avant de mettre de l'argent réel

- Exploiter une plateforme liée à des tokens peut tomber sous une réglementation (MiCA en Europe). Renseigne-toi
  auprès d'un juriste.
- Les coins créés ici sont des memecoins : ils peuvent perdre toute leur valeur. Le site le dit sur chaque page
  d'achat, ne retire pas ces mentions.
