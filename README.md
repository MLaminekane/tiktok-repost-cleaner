# Nettoyeur de reposts TikTok

TikTok ne permet de retirer ses republications (reposts) qu'une par une. Ce petit script le fait pour toi, automatiquement, directement dans ton navigateur.

> Outil indépendant, sans lien avec TikTok ni approuvé par TikTok. Utilise-le sur ton propre compte, à tes risques.

## Utilisation

Fonctionne sur **ordinateur** (Chrome, Edge, Firefox), pas sur téléphone.

1. Connecte-toi sur [tiktok.com](https://www.tiktok.com).
2. Va sur ton profil, onglet **Republications** (Reposts), et ouvre la **première** publication.
3. Ouvre la console du navigateur : `F12` (Mac : `Cmd` + `Option` + `J`), onglet **Console**.
   Si Chrome refuse de coller, tape `allow pasting` puis Entrée.
4. Copie tout le contenu de [`src/supprimer-reposts.js`](src/supprimer-reposts.js), colle-le dans la console, Entrée.
5. Dans le panneau en haut à droite, choisis la vitesse et clique **Démarrer** (le même bouton sert à arrêter).

Tu peux aussi ouvrir [`index.html`](index.html) dans ton navigateur : la page a un bouton **Copier le script** et un **favori** à glisser dans ta barre de favoris.

### Ce que fait le script

Pour chaque publication :

1. survole la mention « Vous avez republié » / « You reposted » ;
2. clique sur **Republié** / **Reposted** dans la petite fenêtre ;
3. clique sur **Supprimer la republication** / **Remove repost** ;
4. vérifie que la mention a bien disparu (sinon, réessaie plus lentement) ;
5. passe à la publication suivante (vidéos et posts photo).

### Vitesses

| Vitesse | Usage |
|---|---|
| Normale | la plus prudente, si les échecs s'accumulent |
| **Rapide** (par défaut) | bon compromis |
| Turbo | plus rapide, mais TikTok peut recharger la page |

Si la page se recharge pendant le travail, recolle le script : il passe tout seul à la vitesse en dessous.

## Sécurité et vie privée

- **Aucune requête réseau** : le script n'utilise ni `fetch`, ni `XMLHttpRequest`, ni WebSocket, et ne charge aucun fichier externe.
- **Aucune donnée lue ni envoyée** : pas d'accès aux mots de passe, cookies ou jetons de connexion.
- **Aucun stockage durable** : seul un drapeau `sessionStorage` (effacé à la fermeture de l'onglet) sert à détecter un rechargement de page.
- Le script se contente de **cliquer sur des boutons de la page**, comme tu le ferais à la main.
- `index.html` n'a aucune dépendance externe et interdit tout chargement réseau (Content-Security-Policy `default-src 'none'`).

**Règle d'or :** ne colle jamais dans la console un script que tu n'as pas lu ou qui vient d'une source que tu ne connais pas. Ce code est court et commenté : lis-le avant de l'utiliser.

## Développement

Le script se trouve dans `src/supprimer-reposts.js`. Après une modification, recopie-le dans la page :

```bash
python3 tools/build.py
```

TikTok change régulièrement son site. Si le script ne trouve plus les boutons, ouvre une *issue* avec une capture de la mention « Vous avez republié » et de la petite fenêtre qui s'ouvre au survol.

## Licence

[MIT](LICENSE)
