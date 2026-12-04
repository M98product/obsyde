# Obsyd — launchpad caritatif sur Robinhood Chain

Chaque coin lancé sur Obsyd soutient une association choisie par son créateur.

- **Le créateur choisit les frais de son coin** : entre 0,5 % et 2 % par trade.
- **Une part de ces frais va à l'association** : 50 % par défaut, réglable dans `/admin`, minimum 30 %. Elle est envoyée directement dans le wallet de l'association à chaque trade.
- **Une part optionnelle peut aller à la plateforme** : 0 % par défaut, maximum 30 %.
- **Le reste revient au créateur (creator rewards)**. Les rewards s'accumulent et le créateur les récupère avec le bouton « Claim » en haut du site ou sur son profil.

Ces parts sont figées à la création de chaque coin. Si tu changes la répartition dans `/admin`, elle s'applique seulement aux coins créés ensuite.

## Fonctionnalités du site

- Accueil : scène 3D, statistiques, « King of the hill » (le coin le plus proche d'Uniswap), onglets (Nouveaux, Tendance, Bientôt Uniswap, Sur Uniswap, Plus de dons, Market cap), recherche, fil des trades en direct.
- Header : bandeau défilant des derniers trades, creator rewards avec bouton « Claim », solde du wallet (ETH et $), menu du wallet.
- Création d'un coin : nom (64 caractères max), symbole (16), description, image (glisser-déposer, 2 Mo max, avec aperçu), X, Telegram, site web, association, curseur des frais, achat initial, et aperçu 3D de la carte en direct.
- Page d'un coin : graphique en bougies, achat et vente, holders, transactions (avec tag DEV pour le créateur), répartition des frais, bonding curve, association, partage sur X, copie de l'adresse du contrat.
- Profil : solde, rewards à réclamer et rewards gagnés, coins créés, activité.
- Classement : créateurs, coins, traders, associations.
- Associations : total reçu par chacune, avec un lien vers l'explorateur.

## Fonctionnement technique

- **Bonding curve** : produit constant avec réserves virtuelles (1,5 ETH / 1,073 Md de tokens au départ). Supply de 1 Md : 793,1 M sont vendus sur la curve et 200 M sont réservés pour Uniswap.
- **Migration** : quand la curve est vide (environ 4,25 ETH), n'importe qui peut cliquer sur « Migrer vers Uniswap ». La paire Uniswap V2 est créée, les LP tokens sont brûlés, et les tokens restants aussi.
- **Anti-manipulation** : avant la migration, un token peut seulement être acheté ou vendu sur Obsyd. Les transferts entre wallets sont bloqués.

## Structure

```
app/            pages Next.js (accueil, /create, /coin/[address], /associations, /admin)
components/     header + connexion wallet, cartes, graphique (lightweight-charts)
lib/            config réseau Robinhood Chain (4663), ABI + bytecode, hooks de lecture
contracts/      ObsydLaunchpad.sol, ObsydToken.sol, compile.js, test.js
```

## Mise en ligne

1. Mets le dossier `obsyd-launchpad` dans le repo GitHub relié à Vercel. Dans Vercel, le Root Directory doit être `obsyd-launchpad` et le Framework Preset doit être Next.js.
2. Ouvre **obsyd.online/admin** avec le wallet qui sera propriétaire, connecté à Robinhood Chain avec un peu d'ETH pour le gas.
3. Vérifie l'adresse du router Uniswap V2 sur Blockscout. Elle est préremplie avec `0x89e5db8b5aa49aa85ac63f691524311aeb649eba`, l'adresse de la doc Uniswap. Ensuite, clique sur **Déployer**.
4. Copie les 2 variables affichées dans Vercel → Settings → Environment Variables :
   - `NEXT_PUBLIC_LAUNCHPAD_ADDRESS`
   - `NEXT_PUBLIC_LAUNCHPAD_BLOCK`
5. Redéploie sur Vercel, puis retourne sur `/admin` pour ajouter les associations.
6. **Recommandé** : dans Vercel → Storage, crée un **Blob store** et connecte-le au projet. Il sert à l'upload d'images par glisser-déposer. Sans lui, les créateurs doivent coller un lien d'image.
7. Optionnel : `NEXT_PUBLIC_RPC_URL` pour un RPC Alchemy ou un autre RPC, plus rapide que le RPC public.

## Tests des contrats

```
cd contracts && npm install && npm test
```

Les tests vérifient les points suivants :
- les frais choisis par le créateur sont limités (0,5–2 %) ;
- la part de l'association et les creator rewards sont bien calculés, et le claim fonctionne ;
- la vente fonctionne sans `approve` ;
- les transferts sont bloqués avant la migration ;
- le surplus est remboursé sur le dernier achat ;
- la migration vers Uniswap fonctionne, LP brûlés ;
- une association dont le wallet refuse l'ETH ne bloque pas les trades ;
- la migration fonctionne même si quelqu'un a manipulé la paire avant.

## Avant de mettre de l'argent réel

- Fais auditer les contrats. Ils ont été testés en local, mais ils n'ont pas été audités.
- Ajoute seulement des associations qui ont donné leur accord et qui ont fourni elles-mêmes leur adresse de réception.
- Exploiter une plateforme d'échange de tokens peut tomber sous la réglementation (MiCA en Europe). Renseigne-toi auprès d'un juriste.
