# Spec — choix du compte dans le formulaire de session d'équipe

_Fichier de spécification préparé le 2026-12-15 pour un PR dans la fabrique. Emplacement : `rispecs/community/11-account-choice-in-team-session-form.spec.md` (suite de `rispecs/community/10-trust-between-accounts.spec.md`, vérifié au dépôt le 2026-12-15)._

## Intention

Une personne dont les comptes sont liés par une relation de confiance pleine peut démarrer une session d'équipe sous le compte de son choix parmi les comptes que la confiance autorise — et le sait avant de démarrer, parce que le formulaire et le plan généré nomment ce compte.

## État actuel (vérifié 2026-12-13)

- La page de choix d'équipe offre, sous « In your own account », les comptes de la personne (guillaume@gaia, jgi@gaia) — mais seulement comme shell nu (nom + Start).
- Le formulaire de session d'équipe ne porte aucun compte ; le service roule sous le compte de Mia par défaut.
- Le choix fait sur la page de choix ne suit pas dans le formulaire d'équipe.

## Comportement attendu

1. **Le compte suit.** Quand un compte est sélectionné sur la page de choix d'équipe, ouvrir une équipe (« T8 Software development ») présente le formulaire de cette équipe **avec ce compte attaché et affiché**.
2. **Sélecteur dans le formulaire.** Le formulaire de session d'équipe offre aussi le choix directement : la liste des comptes que la personne connectée peut atteindre en confiance pleine (elle-même incluse), avec le compte par défaut présélectionné et visible.
3. **Le plan nomme le compte.** Le plan généré avant Start inclut une ligne compte (« Account: jgi@gaia »), au même titre que l'équipe, le dossier, l'agent, le modèle et le Code Mode. Un démarrage ne se vérifie pas sans cette ligne.
4. **La session roule sous ce compte.** Le processus de la session et ses données (`~/.miadi/sessiondata/`) vivent dans le compte nommé. La session elle-même peut le confirmer (qui elle est, sous quel compte).
5. **La confiance gouverne le choix.** Seuls les comptes liés par une relation de confiance pleine à la personne connectée sont proposés. Un compte sans relation n'apparaît pas dans la liste. (La couche de relations est celle de la spec 10 : `session_full`, lien `reaches-sessions-of`, consignées dans held.md de l'Épisode 585.)
6. **Défaut explicite.** Sans choix, la session roule sous le compte par défaut du service, et ce défaut est affiché dans le formulaire et dans le plan — jamais silencieux.

## Hors portée

- Le shell nu (« A shell alone, started as you ») reste tel quel ; cette spec ne le change pas.
- Aucune nouvelle relation de confiance n'est créée par ce mécanisme ; il consomme les relations existantes.
- Le partage d'une session déjà démarrée (chantier du partage, vague 2) n'est pas touché.

## Vérification

Les cinq critères de l'issue compagnon (jgwill/Miadi#1301) : compte affiché après le passage page de choix → équipe ; compte nommé dans le plan ; session de test roulant sous le compte choisi, confirmée depuis la session ; compte sans confiance non proposé ; démarrage sans choix inchangé, défaut affiché.
