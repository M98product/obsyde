# Obsyd — launchpad caritatif sur Robinhood Chain

Chaque coin lancé sur Obsyd soutient une association choisie par son créateur.
Sur chaque achat et chaque vente, il y a 1 % de frais : **0,5 % part directement dans le wallet de l'association**, 0,5 % va à la plateforme.

## Fonctionnement

- **Bonding curve** : produit constant avec réserves virtuelles (1,5 ETH / 1,073 Md de tokens au départ). Supply de 1 Md : 793,1 M sont vendus sur la curve et 200 M sont réservés pour Uniswap.
- **Migration** : quand la curve est vide (environ 4,25 ETH levés), n'importe qui peut cliquer sur « Migrer vers Uniswap ». L'ETH et les 200 M de tokens sont déposés dans une paire Uniswap V2, les LP tokens sont brûlés, et les tokens restants aussi.
- **Anti-manipulation** : avant la migration, un token peut seulement être acheté ou vendu sur Obsyd. Les transferts entre wallets sont bloqués, ce qui empêche de piéger la future paire Uniswap.
- **Dons** : le contrat envoie l'ETH directement au wallet de l'association à chaque trade. Si un wallet refuse l'ETH, le montant reste en attente dans le contrat et le wallet peut le récupérer avec `withdrawPending()`.
- **Associations** : seul le propriétaire du contrat peut en ajouter ou en désactiver. Le créateur d'un coin en choisit une parmi la liste, et ce choix est définitif.

## Structure

```
app/            pages Next.js (accueil, /create, /coin/[address], /associations, /admin)
components/     header + connexion wallet, cartes, graphique (lightweight-charts)
lib/            config réseau Robinhood Chain (4663), ABI + bytecode, hooks de lecture 
contracts/      ObsydLaunchpad.sol, ObsydToken.sol, compile.js, test.js
```

## Mise en ligne

1. Mets ce dossier dans le repo GitHub relié à Vercel (obsyd.online), puis déploie.
2. Ouvre **obsyd.online/admin** avec le wallet qui sera propriétaire, connecté à Robinhood Chain avec un peu d'ETH pour le gas.
3. Vérifie l'adresse du router Uniswap V2 sur Blockscout. Elle est préremplie avec `0x89e5db8b5aa49aa85ac63f691524311aeb649eba`, l'adresse de la doc Uniswap. Ensuite, clique sur **Déployer**.
4. Copie les 2 variables affichées dans Vercel → Settings → Environment Variables :
   - `NEXT_PUBLIC_LAUNCHPAD_ADDRESS`
   - `NEXT_PUBLIC_LAUNCHPAD_BLOCK`
5. Redéploie sur Vercel, puis retourne sur `/admin` pour ajouter les associations.
6. Optionnel : connecte un **Blob store** dans Vercel (Storage) pour permettre l'upload d'images. Sans ça, les créateurs collent un lien d'image.
7. Optionnel : `NEXT_PUBLIC_RPC_URL` pour un RPC Alchemy ou un autre RPC, plus rapide que le RPC public.

## Tests des contrats

```
cd contracts && npm install && npm test
```

Les tests vérifient les points suivants :
- les frais sont partagés 50/50 (association / plateforme) ;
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
