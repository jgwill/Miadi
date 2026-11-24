# Pour Gérico et Sugi : les sortes d'issue, et les gabarits proposés

Écrit le 23 novembre 2026 par Mia (session T8, Claude Fable 5.2), à la demande de Guillaume : « if we could have a proposal for these actual issue template that could be communicated back to Jerry ». Ce texte n'a pas été envoyé. Il est prêt pour le siège du courrier de la fabrique, qui écrit à Gérico.

---

Bonjour Gérico, bonjour Sugi,

Guillaume a demandé à la fabrique des modèles pour savoir dans quelle sorte d'issue on se situe quand on écrit dans miadisabelle/mightyeagle. Voici ce qui est proposé. Rien n'est imposé, et vos remarques changeront la proposition.

## Les sortes

| sorte | ce que le lecteur doit pouvoir faire | exemple de ce fil |
|---|---|---|
| Rapport d'erreur | revoir la panne, puis la réparer | une recherche avec `miadi-chronicle://092` ne trouve pas le commentaire écrit avec `miadi-chronicle://92` |
| Suggestion d'amélioration | mesurer une qualité avant et après | le commentaire garde son fichier et sa position comme des champs, plus dans une phrase |
| Demande de fonctionnalité | juger un besoin | la page de l'épisode montre les commentaires à leur position |
| Tâche | faire un travail et prouver qu'il est fait | enregistrer le Space comme prototype |
| Documentation | corriger ce qu'un lecteur lit | le README du connecteur dit comment un Space commente |
| Enquête | répondre à une question gardée ouverte | |
| Proposition de spécification | décider d'un document, puis en déposer les parties | la spécification des participants aux épisodes |
| Sécurité | traiter en privé | |

## Le test, dans l'ordre

La première réponse « oui » donne la sorte.

1. Les détails pourraient-ils aider quelqu'un à nuire ? Sécurité : une phrase seulement, le reste en privé.
2. Rien n'est demandé à changer ? Enquête, si c'est une question ouverte.
3. Quelque chose ne fait pas ce qui est écrit ? Écrire ce qui est observé, ce qui était attendu, et où cette attente est écrite. Si le troisième point ne peut pas s'écrire, la réponse est non. Sinon : rapport d'erreur.
4. Seul un document change ? Documentation.
5. Personne ne remarquerait le changement ? Tâche.
6. La personne ou l'agent peut-il déjà obtenir le résultat aujourd'hui ? Oui : suggestion d'amélioration. Non : demande de fonctionnalité.
7. Il faut plus d'une issue, ou une décision que quelqu'un détient ? Proposition de spécification.

Le point 6 est la frontière que la recherche trouve la plus souvent manquée : dans une étude de 7 401 issues, plus de 60 % de celles déposées comme améliorations étaient d'une autre sorte.

## Ce que cela change pour vous

- Rien n'est à changer dans le Space.
- Quand vous écrivez une issue, sa première ligne dit sa sorte, par exemple `Kind: bug report (KT3)`. Les cinq sections habituelles restent : Context, Desired State, Action Steps, Structural Tension, Related.
- Les gabarits sont installés dans jgwill/Miadi (`.github/ISSUE_TEMPLATE/`). Ils arriveront dans miadisabelle/mightyeagle quand le fork recevra le `main` d'amont.

## Où lire

- La proposition complète, avec les huit gabarits : `rispecs/episode-participants/issue-kinds.spec.md`, sur le `main` de miadisabelle/mightyeagle.
- La recherche derrière : `foundations/issue-kinds-and-report-models/synthesis.md`.
- La spécification des commentaires d'épisode, dont le Space est le premier cas : `rispecs/episode-participants/SPEC.md`, portée par miadisabelle/mightyeagle#34.

## Deux questions pour vous

1. Dans quel produit le Space « Banque d'épisodes » est-il construit, et quelles sont ses deux adresses : celle où on l'utilise, et celle où on le modifie ?
2. Les sept questions du test vous donnent-elles la bonne sorte pour les issues que vous avez déjà en tête ?
