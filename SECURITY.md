# Sécurité

Ce projet est un script qui s'exécute uniquement dans ton navigateur, sur la page TikTok que tu as ouverte.

- Il ne fait **aucune requête réseau** et ne charge aucun code externe.
- Il ne lit ni n'envoie **aucun identifiant, cookie, jeton ou donnée personnelle**.
- Il ne stocke qu'un drapeau `sessionStorage` (`ttc-running`), effacé à la fermeture de l'onglet.

Avant de l'utiliser, vérifie toi-même :

```bash
grep -nE "fetch|XMLHttpRequest|WebSocket|sendBeacon|cookie|localStorage|eval\(|new Function|import\(" src/supprimer-reposts.js
```

Cette commande ne doit rien trouver.

Méfie-toi des copies de ce script publiées ailleurs : une version modifiée pourrait voler ta session. Utilise uniquement le code de ce dépôt, après l'avoir lu.

## Signaler un problème

Si tu trouves une faille, ouvre une *issue* sans y mettre de données personnelles (pas de cookies, pas de jetons, pas de captures montrant des informations privées).
