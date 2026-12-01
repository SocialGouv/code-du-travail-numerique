<!-- Plan de tracking métier — rédigé via le skill Claude `/tracking-plan`
     (packages/code-du-travail-stats). Ne pas éditer à la main : régénérer via le
     skill après toute évolution du tracking. Source : events/events.extracted.json
     (catalogue extrait du code) + lecture des modules frontend.
     Repères : 📌 valeur fixe · 🔀 valeur variable (calculée au runtime).
     Liens ↗ : code source sur la branche `dev`. -->

## Liste des events de tracking:

Ce document décrit les évènements Matomo **écrits explicitement dans le code** du site
(`code.travail.gouv.fr`). Il est destiné au métier : pour **chaque** évènement, il explique
**quand** il part et **pourquoi** on le mesure, puis en donne le contenu exact.

**128** events uniques · **140** au total · **33** catégories Matomo. Couverture vérifiée
exhaustivement face au catalogue extrait du code.

#### Règle transverse : un nom d'event n'est jamais « falsy »

Matomo **jette** le nom d'un event quand celui-ci est une chaîne falsy — la chaîne vide,
mais aussi `"0"` (`empty("0")` vaut `true` en PHP). L'event reste compté dans le total de
son action, mais il atterrit **sans nom** : la ligne correspondante n'existe simplement pas
dans le rapport « Noms d'événements ». Silencieux, et invisible tant qu'on ne compare pas le
total d'une action à la somme de ses lignes nommées.

Les events concernés étiquettent donc leur cas falsy : un comptage nul devient `aucun`, la
page d'accueil `index`, une requête de recherche vide `(vide)`. Les autres valeurs restent
inchangées.

#### tracking générique (automatique sur chaque page)

Lors d'une visite sur une page du site, Matomo envoie par défaut un évènement de visite qui
contient le nom de la page et son url. Cet évènement est **automatique** (géré par la librairie
`matomo-next`) — il n'apparaît donc pas dans le catalogue des events « écrits dans le code ».

Exemple d'information envoyée suite à une visite sur la page des thèmes :

| Type        | Donnée                              | Info                                          |
| ----------- | ----------------------------------- | --------------------------------------------- |
| action_name | Thèmes - Code du travail numérique  | Titre de la page                              |
| url         | https://code.travail.gouv.fr/themes | Lien vers la page                             |
| urlref      | /                                   | Origine de l'utilisateur (ici la page d'accueil) |

#### Télémétrie serveur : chatbots IA (hors events, plugin Matomo « BotTracking »)

Les **chatbots IA** qui vont lire une page pour répondre à un usager (`ChatGPT-User`,
`Claude-User`, `Perplexity-User`, `MistralAI-User`, `Gemini-Deep-Research`, `Google-NotebookLM`)
**n'exécutent pas le JavaScript** : le tracker Matomo ne les voit jamais. Le **serveur** (proxy
Next, sur chaque page HTML) reconnaît leur User-Agent et envoie à Matomo un hit dédié
(`recMode=1`) qui ne crée **ni visite ni session** et n'alimente que les rapports
**Assistants IA → AI Chatbot Overview** (quel chatbot a lu quelle page, combien de fois). Ce n'est
donc pas un event : il n'apparaît pas dans le catalogue extrait du code et ne compte dans aucune
statistique de visite. Le hit ne contient que l'**URL de la page sans query string**, le
**User-Agent** du chatbot et la source `cdtn-nextjs-proxy` ; aucune IP, aucun identifiant, aucun
cookie. L'API, les widgets embarqués et les fichiers statiques sont exclus. Les **crawlers
d'entraînement** (`GPTBot`, `ClaudeBot`, `PerplexityBot`…) ne sont pas concernés : Matomo ne les
reconnaît pas dans ce plugin.
[↗ source](https://github.com/SocialGouv/code-du-travail-numerique/blob/dev/packages/code-du-travail-frontend/src/modules/analytics/ai-chatbot-tracking/trackAiChatbotRequest.ts "ai-chatbot-tracking/trackAiChatbotRequest.ts")

---

### Outils

#### Simulateurs

Simulateurs (à base de `SimulatorLayout`) qui émettent du tracking d'étapes, avec leurs étapes
dans l'ordre. Le **titre** est celui utilisé dans l'action `view_step_<titre>` (en production,
`tool.title` chargé en base ; libellés canoniques ci-dessous).

| Titre                                          | Étapes (`name`)                                              |
|------------------------------------------------| ----------------------------------------------------------- |
| Indemnité de licenciement                      | start, info_cc, infos, anciennete, absences, salaires, results |
| Indemnité de rupture conventionnelle           | start, info_cc, infos, anciennete, absences, salaires, results |
| Indemnité de départ ou mise à la retraite      | start, infos, anciennete, absences, salaires, results        |
| Indemnités de précarité                        | start, info_cc, type_contrat, terme_contrat, remuneration, indemnite |
| Préavis de démission                           | start, info_cc, infos, results                              |
| Préavis de licenciement                        | start, status, info_cc, infos, results                      |
| Préavis de départ ou de mise à la retraite     | intro, origine, ccn, infos, anciennete, result              |
| Heures d'absence pour rechercher un emploi     | start, info_cc, infos, results                              |
| Trouver sa convention collective (outil dédié) | start (+ parcours convention collective, voir plus bas)     |

> Les étapes `infos` / `salaires` (indemnités de départ) et `infos` (préavis de licenciement)
> peuvent être **masquées** selon les réponses ; l'event n'est alors pas envoyé.
> Les outils `Procédure de licenciement` et `Simulateur d'embauche` (iframe URSSAF) n'émettent
> **pas** de `view_step`.

##### Évènements génériques sur les simulateurs

Émis par `SimulatorLayout` pour tous les simulateurs.
[↗ source](https://github.com/SocialGouv/code-du-travail-numerique/blob/dev/packages/code-du-travail-frontend/src/modules/outils/common/components/SimulatorLayout/tracking.ts#L14 "SimulatorLayout/tracking.ts:14")

###### Arrivée / affichage d'une étape

Émis à l'affichage de chaque étape : au chargement initial (première étape, `name = start`) puis
à chaque avancée après « Commencer » / « Suivant ». Mesure la vue de chaque étape et la
progression dans le tunnel.

| Type     | Contenu                         | Détail                                                       |
| -------- | ------------------------------- | ------------------------------------------------------------ |
| category | outil                           |                                                              |
| action   | view_step_`Nom du simulateur`   | Le suffixe est le titre du simulateur                        |
| name     | Nom de l'étape (`start` en 1re) | Étape affichée                                               |

###### Étape précédente

Émis quand l'utilisateur clique sur « Précédent » pour revenir à l'étape antérieure. Mesure les
retours en arrière dans le parcours.

| Type     | Contenu                             | Détail                                          |
| -------- | ----------------------------------- | ----------------------------------------------- |
| category | outil                               |                                                 |
| action   | click_previous_`Nom du simulateur`  | Le suffixe est le titre du simulateur           |
| name     | Nom de l'étape                      | Étape ré-affichée                               |

###### Impression du résultat

Émis au clic sur « Imprimer le résultat » à la dernière étape, juste avant la boîte d'impression
du navigateur. Mesure l'intention de conserver le résultat.

| Type     | Contenu             | Détail                              |
| -------- | ------------------- | ----------------------------------- |
| category | outil               |                                     |
| action   | click_print         |                                     |
| name     | `Nom du simulateur` | Titre du simulateur imprimé         |

###### Résultat inéligible

Émis au calcul de l'étape « résultat » quand la simulation conclut à la **non-éligibilité**
(ancienneté / informations / absences non satisfaites). Mesure le taux de simulations
« non éligible ». Concerne les trois simulateurs d'indemnité de départ.
[↗ licenciement](https://github.com/SocialGouv/code-du-travail-numerique/blob/dev/packages/code-du-travail-frontend/src/modules/outils/indemnite-licenciement/events/useIndemniteLicenciementEventEmitter.tsx#L13 "useIndemniteLicenciementEventEmitter.tsx:13") ·
[↗ rupture conventionnelle](https://github.com/SocialGouv/code-du-travail-numerique/blob/dev/packages/code-du-travail-frontend/src/modules/outils/indemnite-rupture-conventionnelle/events/useRuptureCoEventEmitter.tsx#L13 "useRuptureCoEventEmitter.tsx:13") ·
[↗ départ à la retraite](https://github.com/SocialGouv/code-du-travail-numerique/blob/dev/packages/code-du-travail-frontend/src/modules/outils/indemnite-retraite/events/useIndemniteRetraiteEventEmitter.tsx#L13 "useIndemniteRetraiteEventEmitter.tsx:13")

| Type     | Contenu                                                                              | Détail                        |
| -------- | ----------------------------------------------------------------------------------- | ----------------------------- |
| category | outil                                                                               |                               |
| action   | view_step_Indemnité de licenciement · view_step_Indemnité de rupture conventionnelle · view_step_Indemnité de départ ou mise à la retraite | Simulateur concerné |
| name     | results_ineligible                                                                  | L'utilisateur est inéligible  |

###### Issue du résultat (« Indemnités de précarité »)

Émis à chaque affichage de l'écran de résultat, juste avant le `view_step` de l'étape
`indemnite`. Les trois valeurs sont **exhaustives et exclusives** : toute arrivée sur l'écran
en émet exactement une. C'est ce qui permet de distinguer, dans le taux de conversion, les
simulations abouties des culs-de-sac (contrat exclu, rupture anticipée, embauche en CDI…),
que le seul `view_step … indemnite` confondait.
[↗ source](https://github.com/SocialGouv/code-du-travail-numerique/blob/dev/packages/code-du-travail-frontend/src/modules/outils/indemnite-precarite/events/useResultTracking.ts#L27 "useResultTracking.ts:27")

| Type     | Contenu                                                | Détail                                                       |
| -------- | ------------------------------------------------------ | ------------------------------------------------------------ |
| category | outil                                                  |                                                              |
| action   | view_step_`Nom du simulateur`                          | Même action que le reste de l'entonnoir                      |
| name     | results_eligible                                       | Un montant d'indemnité est présenté                          |
| name     | results_ineligible                                     | La situation saisie n'ouvre pas droit à l'indemnité          |
| name     | results_error                                          | Le moteur de calcul est en échec                             |

> **Taux de conversion** : `results_eligible + results_ineligible + results_error` (ou
> `view_step … indemnite`) rapporté à `view_step … info_cc`, qui marque le clic sur
> « Commencer ». `start` est émis au **chargement de la page**, avant toute action : il mesure
> l'audience de l'outil, pas les simulations démarrées.
> **Taux de personnalisation** : `cc_select_p1 + cc_select_p2` rapporté à
> `click_p1 + click_p2 + click_p3` (voir l'étape convention collective ci-dessous).
> Dans les deux cas, retenir la métrique **visites uniques** : un retour en arrière suivi d'un
> « Suivant » ré-émet les events de l'étape.

###### Spécifique « Préavis de retraite »

Deux étapes envoient le choix de l'utilisateur, au clic sur « Suivant ».
[↗ origine](https://github.com/SocialGouv/code-du-travail-numerique/blob/dev/packages/code-du-travail-frontend/src/modules/outils/preavis-retraite/steps/OriginStep/store/store.ts#L44 "OriginStep/store.ts:44") ·
[↗ ancienneté](https://github.com/SocialGouv/code-du-travail-numerique/blob/dev/packages/code-du-travail-frontend/src/modules/outils/preavis-retraite/steps/Seniority/store/store.ts#L46 "Seniority/store.ts:46")

| Type     | Contenu                                          | Détail                                                       |
| -------- | ------------------------------------------------ | ------------------------------------------------------------ |
| category | outil                                            |                                                              |
| action   | mise · depart                                    | Étape origine : mise à la retraite (employeur) ou départ volontaire |
| action   | anciennete_plus_2_ans · anciennete_moins_2_ans   | Étape ancienneté : plus / moins de 2 ans d'ancienneté déclarés |
| name     | —                                                |                                                              |

##### Étape pour renseigner sa convention collective

Cette étape n'est pas présente sur tous les simulateurs. Les events sont de **deux natures** :
ceux envoyés **sur l'action de l'utilisateur** (parcours entreprise), et ceux envoyés **au clic
sur « suivant »** (non envoyés en cas d'erreur de saisie). Trois parcours :

 * **p1** : je connais ma convention collective (je la saisis) → route `agreement`
 * **p2** : je ne la connais pas (je recherche mon entreprise) → route `enterprise`
 * **p3** : je ne souhaite pas la renseigner (je passe l'étape) → route `not-selected`

> ⚠️ **Sur les simulateurs**, la recherche par mots-clés du parcours **p1** **n'émet aucun
> event** (le tracking de saisie n'est pas branché sur cette étape). Le seul event portant une
> requête JSON `{"query":…}` est `enterprise_search` du parcours p2. Le debounce de 300 ms ne
> concerne que l'appel API, pas les events.
> Sur les **contributions**, le bloc de choix de CC est instrumenté beaucoup plus finement —
> début de saisie, recherches infructueuses, retours arrière — par la catégorie
> `cc_search_funnel` décrite dans « Funnel de choix de convention collective » plus bas. Les
> composants de recherche étant partagés, cette instrumentation passe par des callbacks
> optionnels : elle ne s'applique **qu'aux contributions**.

**Émis sur l'action de l'utilisateur** (parcours p2 uniquement)
[↗ source](https://github.com/SocialGouv/code-du-travail-numerique/blob/dev/packages/code-du-travail-frontend/src/modules/enterprise/EnterpriseAgreementSearch/tracking.ts#L14 "EnterpriseAgreementSearch/tracking.ts:14")

1. **Recherche d'une entreprise** — émis à la soumission du formulaire (saisie non vide). Mesure
   les recherches d'entreprise.

| Type     | Contenu               | Détail                                                     |
| -------- | --------------------- | --------------------------------------------------------- |
| category | enterprise_search     | Recherche d'une entreprise (p2)                           |
| action   | `Nom du simulateur`   | Titre du simulateur (contexte appelant)                   |
| name     | `{"query":"odon","apiGeoResult":…}` | JSON : requête saisie + localisation         |

2. **Sélection d'une entreprise** — émis au clic sur une carte entreprise (ou auto-sélection si
   convention unique). Identifie l'entreprise choisie.

| Type     | Contenu             | Détail                                       |
| -------- | ------------------- | -------------------------------------------- |
| category | enterprise_select   |                                              |
| action   | `Nom du simulateur` | Titre du simulateur                          |
| name     | `{"label":"…","siren":"…"}` | Entreprise sélectionnée              |

3. **Convention déduite de l'entreprise** — émis quand la CC rattachée à l'entreprise est
   retenue. Mesure la sélection effective via le parcours entreprise.

| Type     | Contenu             | Détail                                   |
| -------- | ------------------- | ---------------------------------------- |
| category | cc_select_p2        |                                          |
| action   | `Nom du simulateur` | Titre du simulateur                      |
| name     | `idcc<num>`         | IDCC de la convention, préfixé `idcc`    |

**Émis au clic sur « suivant »** (tous parcours, via `pushAgreementEvents`)
[↗ source](https://github.com/SocialGouv/code-du-travail-numerique/blob/dev/packages/code-du-travail-frontend/src/modules/outils/common/events/pushAgreementEvents.ts#L25 "pushAgreementEvents.ts:25")

1. **Choix du parcours** (toujours envoyé) — indique quel parcours l'utilisateur a suivi.
   Mesure la répartition p1/p2/p3.

| Type     | Contenu                            | Détail                                   |
| -------- | ---------------------------------- | ---------------------------------------- |
| category | cc_search_type_of_users            |                                          |
| action   | click_p1 · click_p2 · click_p3     | p1 = par nom de CC · p2 = par entreprise · p3 = sans CC |
| name     | `Nom du simulateur`                | Titre du simulateur                      |

2. **Entreprise retenue, parcours p2** (si une entreprise a été renseignée)

| Type     | Contenu             | Détail                             |
| -------- | ------------------- | ---------------------------------- |
| category | enterprise_select   |                                    |
| action   | `Nom du simulateur` | Titre du simulateur                |
| name     | `{"label":"…","siren":"…"}` | Entreprise sélectionnée    |

3. **Choix de la convention collective** — émis quand une CC a été effectivement sélectionnée.

| Type     | Contenu                        | Détail                                    |
| -------- | ------------------------------ | ----------------------------------------- |
| category | cc_select_p1 · cc_select_p2    | Selon le parcours (p1 = saisie, p2 = entreprise) |
| action   | `Nom du simulateur`            | Titre du simulateur                       |
| name     | `idcc<num>`                    | IDCC choisi, préfixé `idcc`               |

4. **Support de la convention collective** — indique si la CC choisie est **prise en charge**
   par le simulateur (calcul/contenu spécifique disponible). Sert à prioriser les CC à traiter.

| Type     | Contenu                                     | Détail                                       |
| -------- | ------------------------------------------- | -------------------------------------------- |
| category | outil                                       |                                              |
| action   | cc_select_traitée · cc_select_non_traitée   | CC prise en charge ou non par le simulateur  |
| name     | `<num>`                                     | Numéro IDCC **brut** (sans préfixe `idcc`)   |

5. **« Je n'ai pas d'entreprise »** (particulier employeur / assistant maternel) — coché dans le
   parcours entreprise ; repère les utilisateurs sans entreprise identifiable.

| Type     | Contenu                          | Détail                              |
| -------- | -------------------------------- | ----------------------------------- |
| category | cc_search_type_of_users          |                                     |
| action   | select_je_n_ai_pas_d_entreprise  |                                     |
| name     | `Nom du simulateur`              | Titre du simulateur                 |

6. **Convention collective bloquante** — émis quand la CC saisie n'est pas prise en charge et
   **bloque** la poursuite : l'utilisateur est renvoyé vers la consultation de sa CC. Seuls
   **Préavis de démission** et **Heures d'absence pour rechercher un emploi** l'émettent. Mesure
   le volume d'utilisateurs bloqués faute de CC traitée.

| Type     | Contenu                                                                               | Détail                    |
| -------- | ------------------------------------------------------------------------------------ | ------------------------- |
| category | outil                                                                                |                           |
| action   | view_step_Préavis de démission · view_step_Heures d'absence pour rechercher un emploi | Simulateur concerné       |
| name     | user_blocked_info_cc                                                                 |                           |

##### Avis sur les simulateurs (feedback)

Questionnaires de satisfaction affichés après le résultat (simulateurs d'indemnités de départ).
Les catégories `…_rupture_co` sont la variante du simulateur de rupture conventionnelle.
[↗ source](https://github.com/SocialGouv/code-du-travail-numerique/blob/dev/packages/code-du-travail-frontend/src/modules/outils/indemnite-depart/feedback/tracking.tsx#L38 "indemnite-depart/feedback/tracking.tsx:38")

| Catégorie                       | Action                          | Name (📌/🔀)         | Quand / pourquoi |
| ------------------------------- | ------------------------------- | -------------------- | ---------------- |
| feedback_simulateurs · feedback_simulateurs_rupture_co | Comment_s_est_passée_la_simulation | 📌 `<feedback>` (pas_bien / moyen / très_bien) | 1er questionnaire (smileys) à l'envoi, si un smiley est choisi. Satisfaction globale. |
| feedback_simulateurs · feedback_simulateurs_rupture_co | Facilité_utilisation_simulateur | 📌 note 1 à 5 | Questionnaire détaillé, si la question « utilisation du simulateur » est notée. |
| feedback_simulateurs · feedback_simulateurs_rupture_co | Clarté_questions | 📌 note 1 à 5 | Questionnaire détaillé, si la question « informations et instructions » est notée. |
| feedback_simulateurs · feedback_simulateurs_rupture_co | Clarté_résultat | 📌 note 1 à 5 | Questionnaire détaillé, si la question « explications du résultat » est notée. |
| feedback_suggestion · feedback_suggestion_rupture_co | `<texte libre>` | 🔀 `<url sans query>` | Envoi du questionnaire détaillé, si le commentaire libre est renseigné. Verbatim qualitatif. |

---

### Recherche

Barre de recherche (modale / accueil), page de résultats `/recherche` et widget embarqué.
[↗ source](https://github.com/SocialGouv/code-du-travail-numerique/blob/dev/packages/code-du-travail-frontend/src/modules/recherche/tracking.ts#L94 "recherche/tracking.ts")

| Catégorie              | Action                | Name (📌/🔀)                          | Quand / pourquoi |
| ---------------------- | --------------------- | ------------------------------------- | ---------------- |
| search                 | presearch             | 📌 `{"query":…,"class":…,"definition":…}` | À chaque pré-recherche instantanée (modale / accueil), une fois les résultats reçus. Volume et nature des recherches instantanées. |
| search                 | fullsearch            | 📌 `{"query":…,"class":…}`             | Au chargement de `/recherche`, au plus une fois par couple {query, class}. Recherche complète aboutie. |
| search                 | selectPresearchResult | 📌 `{"algo":…,"queryClass":…,"url":…}` | Au clic sur une carte de résultat de pré-recherche. Pertinence des suggestions instantanées. |
| search                 | clickSeeAllResults    | 📌 `{"query":…,"class":…}`             | Au clic sur « Voir tous les résultats », avant la navigation vers `/recherche`. Passage pré-recherche → recherche complète. |
| selectResult           | `{"algo":…,"url":…}`  | 📌 —                                  | Au clic sur une carte de résultat de la page `/recherche` (documents + « Pour aller plus loin »). Clics sortants. |
| selectedSuggestion     | `<query>`             | 🔀 `<suggestion>`                     | Au choix d'une suggestion d'autocomplétion. Usage et pertinence de l'autocomplétion. |
| _matomo_trackSiteSearch (natif) | `<query>`    | 🔀 —                                  | Recherche interne native Matomo : à la pré-recherche (modale/accueil) et automatiquement à la visite de `/recherche`. |
| widget_search          | submit_search         | 📌 `<query>`                          | À la soumission du formulaire du widget embarqué (sites partenaires). |
| widget_search          | click_logo            | 📌 —                                  | Au clic sur le logo CDTN du widget embarqué (ouverture du site). |

> **Définis mais non branchés en production aujourd'hui** (aucun déclencheur utilisateur réel) :
> `search / fullsearch` en [recherche/tracking.ts:64](https://github.com/SocialGouv/code-du-travail-numerique/blob/dev/packages/code-du-travail-frontend/src/modules/recherche/tracking.ts#L64) (variante non dédupliquée) et
> `nextResultPage` (pagination) en [recherche/tracking.ts:104](https://github.com/SocialGouv/code-du-travail-numerique/blob/dev/packages/code-du-travail-frontend/src/modules/recherche/tracking.ts#L104).

---

### Accueil

Clics sur les boutons « voir tout » et les questions guidées de la page d'accueil.
[↗ source](https://github.com/SocialGouv/code-du-travail-numerique/blob/dev/packages/code-du-travail-frontend/src/modules/home/tracking.ts#L20 "home/tracking.ts")

| Catégorie | Action (📌, name = —)                          | Quand / pourquoi |
| --------- | --------------------------------------------- | ---------------- |
| page_home | click_comprendre_le_droit_du_travail          | Bouton « Comprendre le droit du travail » → `/droit-du-travail`. |
| page_home | click_voir_tous_les_outils                    | Bouton « Voir tous les simulateurs » → `/outils`. |
| page_home | click_voir_tous_les_themes                    | Bouton « Voir tous les thèmes » → `/themes`. |
| page_home | Click_voir_tous_modeles_de_documents          | Bouton « Parcourir les modèles » → `/modeles-de-courriers`. |
| page_home | click_voir_toutes_les_actualites              | Bouton « Lire toutes les actualités » → `/actualite`. |
| page_home | click_voir_toutes_les_conventions_collectives | Bouton « Voir toutes les conventions collectives » → `/convention-collective`. |
| page_home | click_voir_toutes_les_fiches_pratiques        | Bouton « Voir toutes les fiches pratiques » → `/contribution`. |
| page_home | click_question_action (name = `<slug>`)       | Clic sur un lien de la section « De la question à l'action » ; le `name` = slug de la ressource ciblée. |

---

### Thèmes

| Catégorie    | Action                  | Name (🔀) | Quand / pourquoi | Code |
| ------------ | ----------------------- | --------- | ---------------- | ---- |
| selectResult | `{"url":"<url cliquée>"}` | —       | Au clic sur une carte de document/résultat lié d'une page thème ; l'action porte l'URL cible (externe ou route interne). | [↗](https://github.com/SocialGouv/code-du-travail-numerique/blob/dev/packages/code-du-travail-frontend/src/modules/themes/tracking.ts#L14 "themes/tracking.ts:14") |

---

### Contributions (fiches pratiques)

Encart de personnalisation par convention collective en tête d'une contribution,
l'agrandissement des tableaux du contenu, la liste des **déclinaisons par convention
collective** de la fiche générique, la rubrique éditoriale **« Explorez nos thématiques »**
(deux sous-thèmes mis en avant sous la réponse, avec son affichage effectif), et un indicateur de **consultation effective
de la réponse** (le contenu a réellement été vu, pas seulement la page chargée).
[↗ source](https://github.com/SocialGouv/code-du-travail-numerique/blob/dev/packages/code-du-travail-frontend/src/modules/contributions/tracking.ts#L24 "contributions/tracking.ts")

| Catégorie    | Action                                    | Name (📌)                     | Quand / pourquoi |
| ------------ | ----------------------------------------- |-------------------------------| ---------------- |
| outil        | cc_select_traitée                         | `<idcc>`                      | CC sélectionnée **prise en charge** par la contribution (contenu dédié disponible). |
| outil        | cc_select_non_traitée                     | `<idcc>`                      | CC sélectionnée **non prise en charge** (l'usager verra la réponse générale). |
| contribution | click_afficher_les_informations_CC        | `<withVariant(path,variant)>` | « Afficher les informations » avec une CC valide et traitée → page dédiée à la CC. |
| contribution | click_afficher_les_informations_générales | `<withVariant(path,variant)>` | « Afficher les informations » avec une CC **non** traitée → informations générales. |
| contribution | click_afficher_les_informations_sans_CC   | `<withVariant(path,variant)>` | « Afficher sans sélectionner de CC » → contenu générique (émis avec `click_p3`). |
| contribution | btn_table_fullscreen                      | `contribution/<slug>`         | Clic sur « Voir le tableau en plein écran » pour agrandir un tableau du contenu (bouton affiché sur mobile) ; `name` = slug de la contribution. |
| contribution | clic_declinaison_cc                       | `contribution/<num>-<slug>`   | Clic sur une convention collective listée dans l'accordéon « Votre réponse en fonction de votre convention collective », affiché sur la fiche générique sous « Références ». Ce bloc existe d'abord pour le **maillage interne / SEO** (les liens sont dans le HTML servi, sans interaction) ; l'event mesure son usage réel par les usagers. `name` = chemin de la page CC atteinte. |
| contribution | clic_explorez_thematique                  | `{"slug":"contribution/<slug>","theme":"<slug du sous-thème>","position":<1 ou 2>}` | Clic sur une des deux cartes de la rubrique « Explorez nos thématiques », affichée sous le corps de la réponse et avant l'accordéon « Références ». Cette rubrique remplace les « Articles liés » (taux de clic plafonné à 6 %) par deux sous-thèmes choisis par le métier ; elle n'apparaît que sur les contributions retenues pour le test. `position` (1 = première carte, 2 = seconde) dit **laquelle des deux mises en avant** a fonctionné ; quand l'un des deux sous-thèmes complémentaires manque, la première carte est le sous-thème de rattachement de la contribution, et `slug` identifie la page de départ — ce que l'ancien event `selectRelated`, sans `name`, ne permettait pas. Se joint à `reponse_consultee`, qui porte le même `slug`. |
| contribution | explorez_thematique_affichee              | `contribution/<slug>`         | Rubrique « Explorez nos thématiques » **entrée dans l'écran** (un pixel dans le viewport, onglet actif, sans temps de présence) ; émis **une seule fois** par page, que les cartes soient visibles d'emblée ou après défilement. C'est le **dénominateur** de `clic_explorez_thematique` : rapporté aux pages vues, il donne la part des visites qui descendent jusqu'aux cartes ; rapporté aux clics, le taux de clic réel de la rubrique. Même `name` que `reponse_consultee`. |
| contribution | reponse_consultee                         | `contribution/<slug>`         | Réponse **réellement consultée** : le titre du bloc réponse (h2) est entré dans le haut de l'écran **et** y est resté ~10 s en continu, onglet actif ; émis **une seule fois** par page. Indicateur clé de la consultation du contenu, notamment sur les arrivées directes via une convention collective. |
| cc_search_type_of_users | click_p1 · click_p2 · click_p3 | `<withVariant(path,variant)>` | Parcours de choix de CC : par nom (p1), par entreprise (p2), sans CC (p3). |

---

### Funnel de choix de convention collective (contributions)

La catégorie **`cc_search_funnel`** couvre le bloc de choix de CC bout en bout, de son
affichage au clic final. Elle est **isolée volontairement** : un rapport Matomo = un funnel,
sans mélanger ces étapes avec `cc_search_type_of_users` (partagée avec les simulateurs) ni
avec `contribution`. Le `name` porte toujours le **chemin de la page** (`contribution/<slug>`
sur la fiche générique, `contribution/<num>-<slug>` sur une fiche CC) : c'est ce qui manquait
aux events historiques pour attribuer chaque étape à une contribution précise.

**Test « citation correcte de nos contributions » (#7493) : catégorie `cc_search_funnel_test`.**
Sur les quatre pages pilotes du test (les deux fiches génériques « salaire minimum d'un
alternant » et « congés pour événements familiaux », et leurs fiches CC 1518 et 3239), la
réponse Code du travail est visible d'emblée, sans passer par le choix de CC : les taux du
funnel n'y sont plus comparables aux autres pages. Les **mêmes 24 events** y partent donc,
avec les mêmes `action` et `name`, mais sous la catégorie **`cc_search_funnel_test`** au lieu
de `cc_search_funnel`. Le funnel historique n'est ainsi pas pollué, et les pilotes se lisent à
part dans Matomo. Les autres events de ces pages (`reponse_consultee`,
`explorez_thematique_affichee`…) gardent leur catégorie d'origine : on les isole par `name`.
À la fin du test, retirer les pages pilotes (`answerScopePilot.ts`) remet tout dans
`cc_search_funnel`.

**Périmètre** : les deux façades contribution (fiche générique et fiche CC personnalisée).
Les composants de recherche étant partagés avec les simulateurs, la page « Trouver sa
convention collective » et les widgets, ils reçoivent des **callbacks optionnels** : hors
contribution, aucun event `cc_search_funnel` ne part.

`click_p1` / `click_p2` / `click_p3` restent **inchangés** (ils partent à la sélection
effective d'une CC) ; `select_p1` / `select_p2` / `select_p3` ci-dessous partent, eux, au clic
sur la radio. Les deux séries coexistent pour ne pas rompre les courbes existantes — elles
vivent dans **deux catégories distinctes**, `cc_search_type_of_users` et `cc_search_funnel` :
une requête qui filtrerait sur la seule `action` les additionnerait à tort.

**Deux réserves de lecture**, à garder en tête avant de comparer des contributions entre
elles :

- `view_bloc_cc` n'a pas tout à fait la même nature selon la façade. Sur la fiche générique le
  bloc est affiché à chaque page vue ; sur une fiche CC il ne l'est qu'à l'ouverture explicite
  du bloc (arrivée externe ou « Réinitialiser »). Le funnel se lit donc **par `name`**, chaque
  page ayant son propre dénominateur — pas en agrégeant les deux familles de pages.
- Sur les contributions **sans réponse Code du travail** (`generic-no-cdt`), le bouton
  « Afficher les informations » n'est rendu qu'une fois une CC valide retenue :
  `click_afficher_les_informations` et les trois `blocked_*` ne peuvent structurellement pas
  y partir tant qu'aucune CC n'est choisie. Ces pages apparaîtront donc sans marche terminale,
  ce qui ne traduit aucun décrochage.
[↗ source](https://github.com/SocialGouv/code-du-travail-numerique/blob/dev/packages/code-du-travail-frontend/src/modules/contributions/tracking.ts#L196 "contributions/tracking.ts")

| Catégorie | Action | Name (📌) | Quand / pourquoi |
| --------- | ------ | --------- | ---------------- |
| cc_search_funnel | view_bloc_cc | `<toPageEventName(path)>` | Affichage du bloc de choix de CC, une fois par page. **Dénominateur du funnel** : toutes les étapes suivantes se lisent en pourcentage de cet event. Exclut les visites que la fiche générique s'apprête à rediriger vers la CC mémorisée : le bloc y est monté mais jamais vu, les compter gonflerait le dénominateur d'une cohorte à 0 % de conversion. |
| cc_search_funnel | click_c_est_quoi_une_cc | `<toPageEventName(path)>` | Clic sur « La convention collective, c'est quoi ? » en tête de la façade. Mesure la part d'usagers qui partent se documenter plutôt que de renseigner leur CC. |
| cc_search_funnel | select_p1 | `<toPageEventName(path)>` | Clic sur la radio « Je sais quelle est ma convention collective ». Première marche du funnel, bien avant la sélection effective mesurée par `click_p1`. |
| cc_search_funnel | select_p2 | `<toPageEventName(path)>` | Clic sur la radio « Je cherche mon entreprise ». Idem, pendant amont de `click_p2`. |
| cc_search_funnel | select_p3 | `<toPageEventName(path)>` | Clic sur la radio « Je ne souhaite pas renseigner ma convention collective ». |
| cc_search_funnel | start_recherche_cc | `<toPageEventName(path)>` | Première recherche dans l'autocomplétion des conventions (parcours p1). Sépare « a coché p1 » de « a réellement cherché ». **Une seule fois par page** : la garde vit dans le bloc, pas dans le champ de recherche, que le formulaire démonte et remonte à chaque bascule de radio. |
| cc_search_funnel | no_result_cc | `<toPageEventName(path)>` | Recherche de plus de deux caractères ne remontant **aucune** convention. Décrochage le plus probable du parcours p1. **Une seule fois par page** : l'autocomplétion cherche à chaque frappe, compter chaque échec placerait cette marche hors d'échelle. Se lit donc « l'usager a rencontré au moins une recherche infructueuse », comme `no_result_entreprise`. |
| cc_search_funnel | start_recherche_entreprise | `<toPageEventName(path)>` | Première frappe dans le champ « nom de l'entreprise » (parcours p2). **Une seule fois par page**, même garde que `start_recherche_cc`. |
| cc_search_funnel | submit_recherche_entreprise | `<toPageEventName(path)>` | Chaque soumission du formulaire de recherche d'entreprise, y compris à champ vide (tentative bloquée). Les recherches automatiques (retour « Précédent », lien direct) en sont exclues. |
| cc_search_funnel | select_localisation | `<toPageEventName(path)>` | Une ville ou un code postal est renseigné pour affiner la recherche. Mesure l'usage réel de ce champ facultatif. |
| cc_search_funnel | no_result_entreprise | `<toPageEventName(path)>` | Recherche d'entreprise sans aucun résultat, **une seule fois par page**. Le volume de tentatives se lit sur `submit_recherche_entreprise`, qui reste compté à chaque soumission. |
| cc_search_funnel | error_recherche_entreprise | `<toPageEventName(path)>` | Incident de l'API entreprises : distingue un décrochage **technique** d'un décrochage d'usage. |
| cc_search_funnel | select_entreprise | `<toPageEventName(path)>` | Clic sur une carte entreprise dans la liste de résultats. |
| cc_search_funnel | entreprise_sans_cc | `<toPageEventName(path)>` | L'entreprise retenue ne déclare **aucune** convention collective : impasse du parcours p2 indépendante de l'usager. |
| cc_search_funnel | select_cc_entreprise | `<toPageEventName(path)>` | Choix d'une convention parmi celles déclarées par l'entreprise (cas « N conventions »). |
| cc_search_funnel | select_particulier_employeur | `<toPageEventName(path)>` | Clic sur la carte « assistants maternels, employés de maison », raccourci hors recherche d'entreprise. |
| cc_search_funnel | click_modifier_entreprise | `<toPageEventName(path)>` | Bouton « Modifier » de l'entreprise sélectionnée : **retour arrière**, l'usager n'a pas reconnu son entreprise. |
| cc_search_funnel | click_modifier_cc | `<toPageEventName(path)>` | Bouton « Modifier » de l'écran « Vous avez sélectionné la convention collective » : retour arrière après coup. |
| cc_search_funnel | click_afficher_les_informations | `<toPageEventName(path)>` | **Toute** tentative de clic sur le bouton principal, aboutie ou non. Les `click_afficher_les_informations_*` de la catégorie `contribution` ne partent qu'en cas de succès : comparés à celui-ci, ils donnent enfin le taux de tentatives bloquées. |
| cc_search_funnel | blocked_sans_option | `<toPageEventName(path)>` | Bouton cliqué sans aucune option cochée → message d'erreur sous les radios. |
| cc_search_funnel | blocked_sans_cc_p1 | `<toPageEventName(path)>` | Bouton cliqué en parcours p1 sans convention choisie. |
| cc_search_funnel | blocked_sans_cc_p2 | `<toPageEventName(path)>` | Bouton cliqué en parcours p2 sans convention choisie. |
| cc_search_funnel | cc_non_traitee_retenue | `<toPageEventName(path)>` | L'usager a retenu une CC pour laquelle **cette contribution** n'a pas de réponse, **une fois par CC** (un aller-retour A → B → A ne recompte pas A). Mesure la fréquence de cette impasse éditoriale, tous parcours confondus. On compte la CC retenue et non l'affichage d'un encart : les trois écrans qui affichent une alerte le font sous des conditions différentes, s'y brancher mêlerait deux sémantiques dans une seule courbe. |
| cc_search_funnel | click_lien_cc_externe | `<toPageEventName(path)>` | Clic sur le lien « ici » de l'alerte « Nous n'avons pas de réponse pour cette convention collective », qui renvoie vers le texte de la convention (Légifrance). Mesure si la porte de sortie proposée est réellement empruntée. |

---

### Notation de la clarté d'une contribution

Widget affiché dans la colonne de droite de chaque contribution (« Aidez-nous à nous améliorer
— Le contenu de cette page est-il clair ? »). L'usager note la **clarté du contenu** sur
**3 étoiles** : 1 « Pas clair », 2 « En partie », 3 « Très clair ». **Le clic sur une étoile
enregistre la note immédiatement** (plus de bouton « Valider »). Les étoiles ne sont **pas
verrouillées** : cliquer une autre étoile **change la note et la renvoie** (un nouvel event
`note_*`), recliquer l'étoile déjà choisie n'émet rien. Un même affichage du widget peut donc
émettre plusieurs notes ; de toute façon rien n'est persisté côté client, et recharger la page
ré-affiche un widget vierge.

- Note **1 ou 2** : un encart « Qu'est-ce qui n'était pas clair ? » propose 4 raisons à cocher
  (« Le texte est difficile à comprendre. », « Je ne sais pas si cela s'applique à ma
  situation. », « Je ne sais pas comment appliquer cela à ma situation. », « Les informations
  me semblent fausses. ») et un champ de suggestion libre (500 caractères max.). « Envoyer »
  n'impose aucune saisie : il affiche toujours le remerciement, mais n'émet un événement que
  pour ce qui a été rempli (raisons et/ou suggestion). Un envoi vide n'émet donc rien : le
  nombre d'envois de l'encart ne peut pas être déduit des événements `raison_*` / suggestion.
- Note **3** : remerciement direct.
- Le bouton **« Une remarque ? »** (visible avant toute note et après un remerciement) ouvre un
  encart de suggestion seule ; il disparaît dès qu'un encart a été envoyé (raisons ou
  remarque).

> **Changement d'échelle (#7587).** La catégorie `clarte_contribution` **remplace**
> `notation_contribution` à partir de la mise en production : l'ancienne échelle à 5 niveaux
> (curseur puis 5 étoiles, `note_1` … `note_5`) n'est plus émise, mais son **historique est
> conservé tel quel sous l'ancienne catégorie**. Les deux échelles ne doivent jamais être
> mélangées : une `note_3` de `notation_contribution` (« Neutre » sur 5) n'a pas le sens d'une
> `note_3` de `clarte_contribution` (« Très clair » sur 3).

Tous les events sont émis même si l'usager a refusé les cookies (le relai ne dépose aucun
cookie), sauf opt-out explicite (« ne jamais être suivi » dans la politique de confidentialité). Dans ce
cas, aucun event n'est émis et le widget affiche à la place un message expliquant que l'avis
n'a pas été envoyé, avec un lien vers la politique de confidentialité pour modifier ce choix.

Particularité technique : pour **contourner les bloqueurs de publicité** (qui filtrent
`matomo.php` côté navigateur), le client fait un POST same-origin vers `/api/contribution-rating`
(une requête par action de l'usager, typée `note` / `raison` / `remarque` / `suggestion`) et
c'est le **serveur** qui relaie l'event vers Matomo. La `category`/`action` sont posées côté
serveur à partir d'ensembles fermés (note bornée 1 à 3, raisons validées contre la liste des 4
clés, texte libre limité à 500 caractères) ; le nom d'event (`e_n`) et la clé d'URL canonique
sont le **slug** de la contribution **préfixé de son type de contenu** (`contribution/<slug>`) —
le type désambiguïse deux slugs identiques portés par des types différents.

La **note voyage dans l'action** de l'event, en clair : `note_1` … `note_3`. Elle n'est
volontairement **pas** envoyée en valeur numérique (`e_v`) : Matomo **additionne** les valeurs
dans ses rapports, alors que la lecture métier attendue est le **décompte de chaque note par
contenu**. Dans Matomo : rapport Événements → catégorie `clarte_contribution` → « Noms
d'événements » → une ligne par contenu (`contribution/<slug>`), puis le détail par action donne
la **répartition des notes** (combien de `note_1`, `note_2`, `note_3`), des **raisons**
(`raison_*`) et des clics `remarque`. Les raisons cochées partent **en une seule requête** ; le
serveur émet **un event par raison** (une même soumission peut donc compter plusieurs
`raison_*`).

Dans Metabase, la table agrégée `notation_contributions` (cdtn-admin, `analysis/`) compte
chaque jour, par device, les visites de pages de contribution et les notes reçues : elle sert
au **taux de réponse** (notes / visites) et à la **note moyenne** du tableau de bord. Elle lit
désormais la catégorie **`clarte_contribution`** : notes (`note_*`), raisons (`raison_*`) et
clics sur « Une remarque ? » (`remarque`), plus le **nombre** de suggestions envoyées
(`clarte_contribution_suggestion`, le texte n'est jamais stocké) ; l'historique à 5 niveaux
reste lisible sous `notation_contribution`. La note étant relayée sans identifiant visiteur,
elle ne peut pas être rattachée à la visite qui a vu la page : le taux de réponse rapporte un
nombre de notes à un nombre de visites. Comme une note peut être changée
(chaque changement émet un nouvel event `note_*`), ce nombre de notes compte des **clics de
note**, pas des votants distincts : un usager qui passe de 3 à 1 compte deux fois.

[↗ source](https://github.com/SocialGouv/code-du-travail-numerique/blob/dev/packages/code-du-travail-frontend/src/modules/contributions/rating/tracking.ts#L78 "rating/tracking.ts")

| Catégorie                      | Action (📌/🔀)     | Name (🔀)             | Quand / pourquoi |
| ------------------------------ | ------------------ | --------------------- | ---------------- |
| clarte_contribution            | `note_<value>`     | `contribution/<slug>` | Au clic sur une étoile, à chaque changement de note (recliquer la note déjà choisie n'émet rien). Mesure la clarté perçue du contenu ; la note **1 à 3** (1 = Pas clair, 2 = En partie, 3 = Très clair) voyage **en chaîne dans l'action** (`note_1` … `note_3`) afin que Matomo compte les occurrences de chaque note au lieu d'en faire la somme. |
| clarte_contribution            | `raison_<key>`     | `contribution/<slug>` | Au clic sur « Envoyer » de l'encart « Qu'est-ce qui n'était pas clair ? » (après une note 1 ou 2), **un event par raison cochée**. Ensemble fermé : `raison_texte_difficile` (texte difficile à comprendre), `raison_applicable_situation` (ne sait pas si cela s'applique à sa situation), `raison_comment_appliquer` (ne sait pas comment l'appliquer), `raison_informations_fausses` (informations qui semblent fausses). Qualifie les notes basses. |
| clarte_contribution            | 📌 `remarque`      | `contribution/<slug>` | Au clic sur « Une remarque ? » (ouverture de l'encart de suggestion seule). Mesure l'intérêt pour la remarque libre, indépendamment de la note. |
| clarte_contribution_suggestion | `<texte libre>`    | `contribution/<slug>` | Au clic sur « Envoyer » de l'un ou l'autre encart, si le champ de suggestion est renseigné. Verbatim qualitatif (espaces de début/fin retirés, 500 caractères max.), sur le modèle de `feedback_suggestion`. |
| notation_contribution          | `note_<value>`     | `contribution/<slug>` | **Historique uniquement — n'est plus émis** depuis la mise en production de `clarte_contribution` (#7587). Note de 1 (« Trop compliqué ») à 5 (« Très clair ») au clic sur « Valider » de l'ancien widget. À ne pas agréger avec `clarte_contribution`. |

---

### Indicateur NPS (recommandation du site)

Widget « Donnez votre avis ! » proposé sur **toutes les pages** (desktop + mobile). Une icône
« main » flottante l'ouvre à la demande — elle **s'agite automatiquement une fois**, ~20 s après
son apparition, pour attirer l'œil sans être intrusive. La modale peut aussi s'ouvrir
**automatiquement** (sortie de page vers le haut, ou clic « Télécharger »/« Copier » sur un modèle
de courrier), **une seule fois par session**. L'usager note de **0 à 10** sa propension à
recommander le site, puis valide.

Trois events Matomo, tous de catégorie **`nps`**, suivent le **cycle de vie de la modale**
(affichage, refus « simple », opt-out). Ils portent le **déclencheur** en suffixe d'`action` et le
**chemin de la page** en `name`, et sont émis via le `sendEvent` standard (soumis à l'opt-out
Matomo). Le déclencheur `<trigger>` vaut `exit_intent` (sortie de page), `download` / `copy` (clic
sur un modèle de courrier) ou `main` (clic sur l'icône).
[↗ source](https://github.com/SocialGouv/code-du-travail-numerique/blob/dev/packages/code-du-travail-frontend/src/modules/nps/tracking.ts#L17 "nps/tracking.ts:17")

| Catégorie | Action (🔀)          | Name (🔀)          | Quand / pourquoi |
| --------- | -------------------- | ------------------ | ---------------- |
| nps       | `display_<trigger>`  | `<page_type/slug>` | À l'affichage de la modale, quel qu'en soit le déclencheur. Mesure le volume de sollicitations et leur canal (`<trigger>`). |
| nps       | `refusal_<trigger>`  | `<page_type/slug>` | À la fermeture « simple » (bouton « Fermer », Échap, clic hors modale) **sans** valider ni cliquer « Ne pas répondre ». Coupe les **déclencheurs automatiques** pendant **7 jours**, tous onglets confondus (cookie), mais la « main » **reste** affichée : l'usager peut encore répondre plus tard. Mesure l'abandon ponctuel de la modale. |
| nps       | `optout_<trigger>`   | `<page_type/slug>` | Au clic sur **« Ne pas répondre »** : refus explicite. Fait **disparaître la main** et coupe toute sollicitation NPS pendant **7 jours**, tous onglets confondus (cookie ; déclencheurs automatiques compris). Mesure les opt-out volontaires, à distinguer du refus « simple » ci-dessus. |

> **La note (0 à 10) n'est pas un event Matomo côté client** : au clic sur « Valider », le score
> part vers l'**API proxy interne** `/api/nps` (POST same-origin — contourne les bloqueurs et
> permettra de router la donnée ailleurs demain). Le serveur relaie alors vers Matomo un event de
> catégorie **`nps`** (posée **en dur** côté serveur) : `action` = **`score_<0..10>`** — la note
> voyage **en chaîne dans l'action** (comme la notation de contribution) pour être **comptée** et
> non sommée par Matomo —, `name` = `page_type/slug`. N'étant pas un `sendEvent` client, il
> n'apparaît pas dans le catalogue extrait du code.

---

### Convention collective (recherche & consultation dédiées)

En dehors des simulateurs : l'outil « Trouver sa convention collective » et la recherche
entreprise/accords.

**Outil « Trouver sa convention collective »**
[↗ source](https://github.com/SocialGouv/code-du-travail-numerique/blob/dev/packages/code-du-travail-frontend/src/modules/convention-collective/tracking.ts#L27 "convention-collective/tracking.ts")

| Catégorie               | Action                                | Name (📌)                          | Quand / pourquoi |
| ----------------------- | ------------------------------------- | ---------------------------------- | ---------------- |
| outil                   | view_step_Trouver sa convention collective | start                         | Affichage de l'écran d'intro de l'outil. |
| cc_search_type_of_users | click_p1                              | Trouver sa convention collective   | « Je cherche uniquement une convention collective » → `/convention`. |
| cc_search_type_of_users | click_p2                              | Trouver sa convention collective   | « Je cherche mon entreprise » → `/entreprise`. |
| cc_select_p1            | `Nom du contexte`                     | `<idcc>`                           | Sélection d'une CC dans l'autocomplétion (action = « Trouver sa convention collective » sur la page dédiée, ou titre du simulateur si réutilisé). |
| view_step_cc_search_p1  | back_step_cc_search_p1                | Trouver sa convention collective   | Clic « Précédent » de l'écran de recherche par CC. |

**Recherche entreprise & accords** (parcours p2)
[↗ recherche](https://github.com/SocialGouv/code-du-travail-numerique/blob/dev/packages/code-du-travail-frontend/src/modules/enterprise/EnterpriseAgreementSearch/tracking.ts#L14 "EnterpriseAgreementSearch/tracking.ts") ·
[↗ accords](https://github.com/SocialGouv/code-du-travail-numerique/blob/dev/packages/code-du-travail-frontend/src/modules/enterprise/EnterpriseAgreementSearch/accords/tracking.ts#L13 "accords/tracking.ts")

| Catégorie               | Action                          | Name (📌/🔀)                      | Quand / pourquoi |
| ----------------------- | ------------------------------- | --------------------------------- | ---------------- |
| enterprise_search       | `Nom du contexte`               | 🔀 `{"query":…,"apiGeoResult":…}` | Soumission du formulaire de recherche d'entreprise. |
| enterprise_select       | `Nom du contexte`               | 🔀 `{"label":…,"siren":…}`        | Sélection d'une entreprise (ou auto-sélection si convention unique). |
| cc_enterprise_search    | show_agreements                 | 📌 `<count>`                      | Affichage des conventions collectives d'une entreprise ; `name` = nombre trouvé, ou **`aucun`** quand l'entreprise n'en déclare aucune (cf. « Règle transverse : un nom d'event n'est jamais falsy » en tête de document). Émis une seule fois par entreprise, sur tous les parcours (simulateurs, contributions, page dédiée, widget). Mesure la distribution 0 / 1 / N CC par entreprise et le taux d'échec de la recherche par SIRET, que les events au clic ci-dessus ne captent pas (ils ignorent les abandons). |
| cc_select_p2            | `Nom du contexte`               | 🔀 `idcc<num>`                    | Validation de la CC rattachée à l'entreprise. |
| view_step_cc_search_p2  | back_step_cc_search_p2          | 📌 Trouver sa convention collective | Clic « Précédent » à l'étape recherche par entreprise. |
| cc_search_type_of_users | click_je_n_ai_pas_d_entreprise  | 📌 Trouver sa convention collective | Carte « assistants maternels / particuliers employeurs » en mode lien → fiche CC 3239 (clic sortant). |
| cc_search_type_of_users | select_je_n_ai_pas_d_entreprise | 📌 Trouver sa convention collective | Même option en mode simulateur (sélection intégrée au parcours). |
| accord_enterprise_search | click_accord                   | 📌 `<url>`                        | Clic sur une carte d'accord d'entreprise (Légifrance). |
| accord_enterprise_search | click_all_accords              | 📌 `<siret>`                      | « Voir tous les accords sur Légifrance ». |
| accord_enterprise_search | show_accords                   | 📌 `<count>`                      | Chargement réussi des accords ; `name` = nombre trouvé, ou **`aucun`** quand il n'y en a pas (cf. « Règle transverse : un nom d'event n'est jamais falsy » en tête de document). Le nombre est le **total** renvoyé par l'API pour le SIRET, pas le nombre de cartes affichées (plafonné à 5). |
| accord_enterprise_search | load_accords_failed            | 📌 `<siret>`                      | Échec de l'appel API des accords (incident). |

**Recherche Légifrance sur une page de CC**
[↗ source](https://github.com/SocialGouv/code-du-travail-numerique/blob/dev/packages/code-du-travail-frontend/src/modules/convention-collective/LegiFranceSearch.tsx#L24 "convention-collective/LegiFranceSearch.tsx")

| Catégorie      | Action                | Name (🔀)  | Quand / pourquoi |
| -------------- | --------------------- | ---------- | ---------------- |
| pagecc_searchcc | `<shortTitle>`       | 🔀 `<q>`   | Soumission du formulaire de recherche Légifrance depuis une page de CC. |

---

### Modèles de courriers

| Catégorie                | Action      | Name (📌) | Quand / pourquoi | Code |
| ------------------------ | ----------- | --------- | ---------------- | ---- |
| page_modeles_de_documents | type_CTRL_C | `<slug>` | Copie d'un modèle (bouton « Copier le modèle » ou raccourci Ctrl/Cmd+C). Mesure les courriers les plus copiés. | [↗](https://github.com/SocialGouv/code-du-travail-numerique/blob/dev/packages/code-du-travail-frontend/src/modules/modeles-de-courriers/tracking.ts#L7 "modeles-de-courriers/tracking.ts:7") |

### Fiches service-public

La rubrique **« Liens recommandés »** (#7539) remplace les « contenus liés » en bas des fiches
service-public : jusqu'à quatre cartes, le sous-thème de rattachement de la fiche d'abord, puis
les sous-thèmes et contenus du site recommandés pour la fiche. La catégorie reprend celle de
`clic_tag_theme` sur ces pages (`fiche-service-public`), pour lire tous les events d'une fiche
ensemble. Comme `selectRelated` ne part plus sur ces pages, l'usage de la rubrique se mesure
avec les deux events ci-dessous.

| Catégorie            | Action                     | Name (📌) | Quand / pourquoi | Code |
| -------------------- | -------------------------- | --------- | ---------------- | ---- |
| fiche-service-public | clic_lien_recommande       | `{"slug":"fiche-service-public/<slug>","cible":"<chemin du contenu>","position":<1 à 4>}` | Clic sur une carte de la rubrique « Liens recommandés ». `cible` = chemin du contenu atteint, sans slash initial (`themes/<thème>#<sous-thème>` pour un sous-thème, `contribution/<slug>`, `information/<slug>`… pour un contenu) ; `position` = rang de la carte (1 = la première, le sous-thème de rattachement de la fiche quand il existe). Dit quels liens fonctionnent, et à quelle place. | [↗](https://github.com/SocialGouv/code-du-travail-numerique/blob/dev/packages/code-du-travail-frontend/src/modules/fiche-service-public/tracking.ts#L26 "fiche-service-public/tracking.ts:26") |
| fiche-service-public | liens_recommandes_affiches | `fiche-service-public/<slug>` | Rubrique « Liens recommandés » **entrée dans l'écran** (un pixel dans le viewport, onglet actif, sans temps de présence) ; émis **une seule fois** par page. C'est le **dénominateur** de `clic_lien_recommande` : rapporté aux pages vues, la part des visites qui descendent jusqu'aux cartes ; rapporté aux clics, le taux de clic réel de la rubrique. | [↗](https://github.com/SocialGouv/code-du-travail-numerique/blob/dev/packages/code-du-travail-frontend/src/modules/fiche-service-public/tracking.ts#L44 "fiche-service-public/tracking.ts:44") |

---

### Avis & contact (bas de page)

Bandeau « Cette page vous a-t-elle été utile ? » et parcours de contact du footer.
[↗ feedback](https://github.com/SocialGouv/code-du-travail-numerique/blob/dev/packages/code-du-travail-frontend/src/modules/layout/feedback/tracking.ts#L29 "layout/feedback/tracking.ts") ·
[↗ contact](https://github.com/SocialGouv/code-du-travail-numerique/blob/dev/packages/code-du-travail-frontend/src/modules/besoin-plus-informations/tracking.ts#L19 "besoin-plus-informations/tracking.ts")

| Catégorie         | Action                  | Name (📌/🔀)         | Quand / pourquoi |
| ----------------- | ----------------------- | -------------------- | ---------------- |
| feedback          | positive                | 📌 `<baseUrl>`       | Clic sur « Oui » (page utile). |
| feedback          | negative                | 📌 `<baseUrl>`       | Clic sur « Non » ; ouvre le formulaire de précision. |
| feedback_category | `<motif de feedback>`   | 📌 `<baseUrl>`       | À l'envoi, un event par motif coché (4 motifs prédéfinis, parcours négatif). |
| feedback_suggestion | `<suggestion>`        | 🔀 `<baseUrl>`       | À l'envoi, si un texte libre est saisi (parcours positif ou négatif). Verbatim (500 car. max). |
| contact           | click_contact_sr_modale | 📌 `<currentPathName>` | Clic sur « Contacter nos services en région » dans le bloc footer, qui mène à la page du questionnaire de pré-qualification SRDT (`/besoin-plus-informations`). `name` = page d'origine. Le libellé de l'action est historique : le parcours était une modale, il est désormais sur une page. |
| contact           | select_theme_contact_sr | 📌 `<theme>`          | Clic sur « Suivant » à l'écran 1 « Précisez votre question » ; `name` = thème choisi (secteur-prive, secteur-public, cotisations-salaire, indemnisation-arret, autorisation-travail-etranger). Mesure la répartition des demandes et le hors-périmètre. |
| contact           | select_canal_contact_sr | 📌 `<channel>`        | Clic sur « Suivant » à l'écran 2 « Choisir votre moyen de contact » (thème secteur privé uniquement) ; `name` = canal choisi (`telephone` ou `rdv`). Mesure la répartition téléphone / rendez-vous sur place. |
| contact           | select_departement_contact_sr | 📌 `<departement>` | Sur action de l'utilisateur : sélection d'un département à l'écran 3 « Prendre rendez-vous » (canal `rdv`) ; `name` = code du département (la liste ne propose que les départements où le rendez-vous est ouvert). Mesure la demande par territoire. |
| contact           | click_rdv_contact_sr    | 📌 `<departement>`    | Clic sur le lien « Prendre rendez-vous » (nouvel onglet vers la page RDV Service Public du département) ; `name` = code du département. Mesure la conversion vers la prise de rendez-vous. |
| contact           | click_phone_number      | 📌 —                 | Clic sur le numéro 0 806 000 126 affiché à l'écran 3 « Par téléphone » (canal `telephone`). |

Les 4 motifs possibles de `feedback_category` (un event par case cochée) :

- `Les informations ne sont pas claires.`
- `Les informations me semblent fausses.`
- `Cette page ne correspond pas à ma recherche ou à ma situation.`
- `Je ne suis pas satisfait de cette réglementation.`

---

### Partage, contenus liés & tags de thème (commun)

| Catégorie      | Action                | Name (🔀)                       | Quand / pourquoi | Code |
| -------------- | --------------------- | ------------------------------- | ---------------- | ---- |
| clic_share     | `<url de la page>`    | `<réseau>` (facebook, twitter, linkedin, email, whatsapp, copier) | Clic sur un bouton du bloc « Partager la page ». Quels contenus, via quels canaux. | [↗](https://github.com/SocialGouv/code-du-travail-numerique/blob/dev/packages/code-du-travail-frontend/src/modules/common/tracking.ts#L30 "common/tracking.ts:30") |
| selectRelated  | `{"selection":"<url>"}` | —                             | Clic sur un lien de la rubrique « contenus liés » en bas de page. Depuis #7455, le groupe « Articles liés » disparaît des contributions retenues pour le test des sous-thèmes (remplacé par `clic_explorez_thematique`) ; « Modèles et simulateurs liés » et les autres types de contenu ne changent pas. Depuis #7539, la rubrique disparaît des fiches service-public (remplacée par `clic_lien_recommande`). | [↗](https://github.com/SocialGouv/code-du-travail-numerique/blob/dev/packages/code-du-travail-frontend/src/modules/common/tracking.ts#L23 "common/tracking.ts:23") |
| `<source>` (ex. `contribution`, `information`, …) | clic_tag_theme | `{"slug":"<slug page>","theme":"<slug thème>"}` (ex. `{"slug":"mon-slug","theme":"themes/conges-et-repos"}`) | Clic sur un des tags de thème (thème racine ou sous-thème) affichés sous le titre des contributions, fiches service-public, fiches ministère du travail, fiches infos, infographies et modèles de courrier. **Catégorie = source de la page** ; `name` = JSON `{slug de la page, thème cliqué}` en slugs, jamais l'URL complète. Mesure l'usage de ce point d'entrée vers la navigation par thème. | [↗](https://github.com/SocialGouv/code-du-travail-numerique/blob/dev/packages/code-du-travail-frontend/src/modules/common/tracking.ts#L43 "common/tracking.ts:43") |
