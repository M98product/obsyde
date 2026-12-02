# Obsyd — mise en route du backend (Vercel)

Le site est statique + des fonctions serverless dans `api/`. Vercel les déploie tout seul
(il lit `package.json` et installe `viem`). Les adresses publiques :

| Adresse | Rôle |
|---|---|
| `/api/status` | ce qui est configuré (aucun secret affiché) |
| `/v1/run/{model}` | appel de modèle payé en x402 (Groq) |
| `/v1/jobs` | location GPU payée en x402 (Vast.ai) |
| `/v1/jobs/{id}` · `/v1/jobs/{id}/stop` | statut · arrêt signé par le payeur |
| `/v1/receipts/{id}` | reçu |
| `/api/v1/gpus` · `/api/v1/gpu/offers` · `/api/v1/models` | prix GPU et modèles, gratuits |
| `/app` | l'app : wallet, paiement, résultats, reçus |

## Variables d'environnement (Vercel → Settings → Environment Variables)

| Variable | Obligatoire | Quoi mettre |
|---|---|---|
| `GROQ_API_KEY` | pour les modèles | ta clé sur console.groq.com/keys |
| `ELYSIUM_RPC_URL` | pour les paiements | une URL RPC Elysium mainnet (chain 99901), ex. Alchemy `https://elysium-mainnet.g.alchemy.com/v2/TA_CLE` |
| `OBSYD_PAY_TO` | pour les paiements | **ton** adresse de wallet qui reçoit les USDC |
| `KV_REST_API_URL` + `KV_REST_API_TOKEN` | pour les paiements | Vercel → Storage → Marketplace → **Upstash Redis** (gratuit) → Connect : les 2 variables sont ajoutées toutes seules |
| `VAST_API_KEY` | pour prix GPU + location | clé sur cloud.vast.ai/manage-keys (+ du crédit sur le compte Vast) |
| `RUNPOD_API_KEY` | optionnel | ajoute les prix RunPod au tableau |
| `OBSYD_SIGNER_KEY` | optionnel | clé privée d'un **wallet séparé** (petit solde HYPE + USDC) : écrit les reçus on chain et renvoie les remboursements. Sans elle, les remboursements sont notés « refund_due » dans le reçu et tu les fais à la main. |
| `ELYSIUM_PUBLIC_RPC_URL` | optionnel | RPC public à proposer aux wallets qui n'ont pas encore Elysium |
| `ELYSIUM_EXPLORER_URL` | optionnel | explorateur Elysium, pour des liens dans les reçus |
| `CRON_SECRET` | si location GPU | un mot de passe au hasard ; voir « Arrêt auto » |
| `OBSYD_MARGIN` | optionnel | 0.10 par défaut (10 %) |

Après avoir ajouté les variables : **Deployments → … → Redeploy**. Vérifie ensuite
`https://obsyd.online/api/status` : chaque fonction doit être à `true`.

## Arrêt auto des GPU
Les machines louées doivent être coupées à la fin du temps payé. Crée une tâche gratuite sur
cron-job.org qui appelle toutes les 5 minutes :
`https://obsyd.online/api/cron/sweep?key=TON_CRON_SECRET`

## Comment se passe un paiement (x402 « exact-tx » sur Elysium)
1. Le client appelle l'endpoint → réponse **402** avec le prix, l'adresse USDC, `payTo` et un `quoteId`.
2. Il envoie un transfert USDC sur Elysium de ce montant vers `payTo`.
3. Il rappelle avec `X-PAYMENT` = base64 de `{"x402Version":1,"scheme":"exact-tx","network":"elysium","payload":{"txHash":"0x…","quoteId":"q_…"}}`.
4. Obsyd lit la transaction sur Elysium (montant, destinataire, USDC officiel `0xb47c…0b65`), refuse un hash déjà utilisé, exécute, écrit le reçu.

## Tester en 30 secondes
```bash
curl -s https://obsyd.online/api/status
curl -s https://obsyd.online/api/v1/models
curl -s -X POST https://obsyd.online/v1/run/llama-3.1-8b-instant -H "content-type: application/json" -d '{"prompt":"hi","max_tokens":64}'
# → 402 avec le prix. Puis paye depuis /app avec ton wallet.
```

## Sécurité
- Ne mets jamais la clé du wallet `OBSYD_PAY_TO` dans Vercel : seule son **adresse** y va.
- `OBSYD_SIGNER_KEY` = un wallet à part, avec juste de quoi payer le gas et les remboursements.
- Les clés API ne sont jamais renvoyées par l'API (`/api/status` n'affiche que vrai/faux).
