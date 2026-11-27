# Huit temps

Tu déposes une vidéo de West Coast Swing. Huit temps la regarde 8 temps par 8 temps et te rend le retour d'un prof : ce qu'il relève à chaque passage, le squelette des deux danseurs sur l'image, six notes et trois priorités.

**Voir l'appli :** https://nilsdavoine.github.io/huit-temps/

La page en ligne montre une danse d'exemple. Pour analyser ta propre vidéo, il faut lancer le moteur sur ton PC (voir plus bas).

## Ce que fait l'appli

1. **Tu déposes ta vidéo.** 3 minutes et 300 Mo au plus, les deux danseurs en entier.
2. **Tu te désignes sur l'image**, puis ton partenaire. Le moteur ne suit que vous deux.
3. **Le moteur écoute la musique**, trouve les temps et découpe la danse en morceaux de 8 temps.
4. **Chaque morceau arrive dès qu'il est prêt** : l'extrait vidéo, deux ou trois remarques, et le squelette posé sur l'image.
5. **Tu corriges le squelette à la souris** s'il se trompe. Les mesures (coude, écart des pieds, buste) se recalculent tout de suite.
6. **Le bilan arrive à la fin** : six notes, leur degré de certitude, trois priorités avec un exercice chacune.
7. **Tu poses tes questions au coach.** Il répond à partir de ton rapport et de ce que sait un prof, et il cite le morceau dont il parle. Il ne revoit pas la vidéo.

Tout tient dans un écran, sans défilement. On avance de gauche à droite, avec les flèches de l'écran ou du clavier.

## Ce que l'appli ne sait pas faire

- Le moteur voit **une image par temps**. Il ne voit pas le mouvement entre deux images et il n'entend pas la musique. La note de Timing est donc au mieux « probable », et celle de Musicality « peu sûre ».
- Le squelette est placé par un modèle généraliste (Claude). Il est juste à quelques pixels près, pas plus. C'est pour cela qu'on peut le corriger.
- Les notes et leurs poids sont construits pour ce projet. Aucun règlement ne donne de barème chiffré.
- La connexion se sent dans les mains. Aucune caméra ne la mesure.
- Un seul style : le West Coast Swing.

## Lancer le moteur sur ton PC

Il te faut :

- Python 3.10 ou plus, avec les bibliothèques de `requirements.txt` (`pip install -r requirements.txt`) ;
- `ffmpeg` dans le chemin du système ;
- [Claude Code](https://claude.com/claude-code) installé et connecté. Le moteur l'appelle avec `claude -p`. Aucune clé d'API n'est demandée.

Puis :

```
python moteur/serveur.py
```

Ouvre ensuite http://127.0.0.1:8787/ . Le badge en haut à droite passe à « Moteur branché ». Sous Windows, `moteur\lancer-huit-temps.bat` fait les deux gestes d'un coup. Si ton Python ou ton Git Bash ne sont pas dans le chemin du système, écris leurs emplacements dans `moteur\reglages-locaux.bat` (le lanceur donne un exemple).

Tu peux aussi rester sur la page en ligne : clique sur « J'ai lancé le moteur sur ce PC ». Ton navigateur peut te demander d'autoriser la page à joindre ton PC. Sans ce clic, la page en ligne ne cherche jamais rien sur ton PC.

### Combien de temps

Mesuré le 26.11.2026 sur un PC de bureau modeste, avec une danse de 2 minutes (26 morceaux) :

- le premier morceau arrive après 40 secondes environ ;
- toute la danse et le bilan prennent 7 à 8 minutes ;
- le coach répond en 7 secondes environ.

### Combien ça consomme

Mesuré le 27.11.2026 sur la même danse, avec le modèle `sonnet` :

- 28 questions à Claude pour l'analyse, soit environ 2,56 $ au prix public ;
- environ 0,07 $ par question au coach.

Le moteur additionne ce chiffre pour chaque analyse et l'écrit dans sa fenêtre à la fin. Avec un abonnement Claude, ces questions sont prises sur ton quota et non facturées à l'unité. Le coach est limité à 30 questions par danse.

### Ce que le moteur garde

- Le moteur écoute seulement sur ton PC. Seules des images de la vidéo partent vers Claude pour être analysées.
- Quand l'analyse est finie, il efface la vidéo d'origine. Il garde les extraits et les images clés dans `moteur/travaux/`.
- Si tu recommences avec une autre vidéo, il arrête l'analyse en cours et efface ce qu'elle avait produit.
- À chaque démarrage, il efface les analyses de plus de 7 jours.

### Réglages

| Variable | Rôle | Valeur par défaut |
|---|---|---|
| `HUIT_TEMPS_CLAUDE` | chemin de `claude` | celui du système |
| `HUIT_TEMPS_MODELE` | modèle utilisé | `sonnet` |
| `HUIT_TEMPS_OUVRIERS` | morceaux analysés en même temps | `2` |
| `HUIT_TEMPS_MAX_MORCEAUX` | limite le nombre de morceaux, pour un essai | `0` (toute la danse) |
| `HUIT_TEMPS_QUESTIONS_MAX` | questions au coach par danse | `30` |
| `HUIT_TEMPS_PORT` | port du serveur | `8787` |

## Les fichiers

- `index.html`, `app.css`, `app.js` : l'appli. Aucune dépendance, aucune étape de fabrication.
- `demo/` : la danse d'exemple, déjà analysée.
- `moteur/analyse.py` : le découpage, les images, les questions posées à Claude.
- `moteur/consignes.md` : ce que sait un prof, donné à Claude à chaque question.
- `moteur/serveur.py` : le petit serveur local.
- `tests/` : les tests des calculs. `python -m unittest discover tests`

## La danse d'exemple

Les extraits viennent d'un tour préliminaire Jack & Jill, niveau Novice. Si tu apparais sur ces images et que tu veux qu'elles soient retirées, ouvre un ticket sur ce dépôt.
