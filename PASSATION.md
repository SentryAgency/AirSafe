# Passation AirSafe v2

Ce document permet de reprendre le travail en cours. Le code de la branche `main` compile, `svelte-check` ne signale aucune erreur et les 74 tests Rust passent. La version 2.1.0 n'est pas encore publiée, et les binaires présents dans `release/` datent d'avant ces changements.

## Demande en cours

> Fais la signature, les caméras bon marché (on doit avoir une grande base de données pour bien tout détecter), le kit « J'ai trouvé quelque chose » conforme à la règlementation de Airbnb (et à adapter à celle du pays), et les six langages de Sentry. Puis commit et pousse. Mais avant fais des tests.

## Règles de travail

Les réponses à l'utilisateur sont en français et restent concises. Quand une tâche s'y prête, un script l'automatise afin d'économiser des tokens. Les commentaires de code, les manifestes et les descriptions sont rédigés en anglais. Le slogan « Stay safe in your Airbnb rental. » reste en anglais dans toutes les langues. L'ancien dossier `D:\Bureau\AirSafe\airsafe` ne doit pas être modifié.

Les commits utilisent l'identité `Osiris <96602209+YourHacktivist@users.noreply.github.com>`, déjà réglée dans la configuration git locale. Ils ne comportent aucune ligne `Co-Authored-By` ni aucune mention d'un outil de rédaction. Aucun fichier livré ne doit contenir de métadonnées ou de mention montrant qu'un outil d'IA a participé.

## Règles de style des textes

Ces règles s'appliquent à tout texte rédigé pour l'utilisateur : interface, rapports, documents, notes de version et courriels.

La ponctuation exclut le tiret cadratin et le demi-cadratin, y compris dans les titres, les listes, les tableaux et les pieds de page. On les remplace par une virgule, un deux-points, des parenthèses ou une nouvelle phrase. Le trait d'union reste permis dans les mots composés et les références (sous-traitant, loi 09-08).

Les tournures suivantes sont interdites :

- les constructions par opposition, comme « Ce n'est pas X, c'est Y », « X ne suffit pas : Y », « Plus qu'un X, un Y » ou « Il ne s'agit pas seulement de X, mais de Y » ;
- les formules choc suivies d'un deux-points, comme « Le constat est simple : » ;
- les maximes et les phrases sentencieuses ;
- les phrases sans verbe employées pour l'effet ;
- les questions rhétoriques suivies de leur réponse ;
- les accroches dramatiques ;
- les étiquettes en gras répétées en début de paragraphe ;
- les énumérations en trois termes ajoutées pour le rythme ;
- les mots creux suivants : crucial, essentiel, véritable, majeur, clé (adjectif), levier, enjeu de taille, au cœur de, dans un monde où, à l'ère de, en somme, force est de constater, il convient de noter ;
- les conclusions grandiloquentes ou moralisatrices.

Le style attendu est celui d'un expert qui rédige une note. Chaque phrase est complète et factuelle, avec un sujet, un verbe et un complément. Les connecteurs restent simples (or, donc, en outre, par ailleurs, néanmoins). La prose est préférée aux listes, sauf si la structure l'exige. Chaque phrase porte une seule affirmation, sourcée ou vérifiable lorsqu'elle concerne un fait. La typographie est française, avec une espace insécable avant `: ; ? !` et à l'intérieur des guillemets « ». Un document Word est justifié et correctement mis en page. Avant de livrer un texte, on le relit pour repérer les tirets interdits et chacune de ces tournures, puis on réécrit les phrases concernées.

## Travail déjà fait

Le bouton Exporter ouvre un menu qui propose PDF, HTML, CSV et JSON. Le menu se trouve dans `src/components/ExportMenu.svelte`, la construction des rapports dans `src/lib/report.ts` et `src/lib/report-pdf.ts` (pdfmake). Le PDF passe par la commande Rust `save_report_bytes`, qui reçoit les octets bruts. La page À propos présente Sentry comme une agence de cartographie d'empreinte numérique. Les fichiers `package.json`, `tauri.conf.json` et `Cargo.toml` portent le numéro 2.1.0.

La structure des six langues (fr, en, de, es, it, ru) est en place. Les dictionnaires se trouvent dans `src/lib/locales/`. Le fichier `fr.ts` sert de référence et `en.ts` est complet, tandis que `de.ts`, `es.ts`, `it.ts` et `ru.ts` sont vides, si bien qu'une clé absente s'affiche en anglais. Le Rust n'envoie plus de textes mais des clés (`Txt { k, p }`), et les textes des règles de détection sont les clés `r.<t>` et `l.<l>`. Le test `locale_has_every_key` vérifie que chaque clé envoyée par le Rust existe dans `fr.ts`. Les pluriels passent par `Intl.PluralRules`, avec deux formes (« one|many ») ou trois en russe (« one|few|many »). Le sélecteur de langue se trouve dans `src/components/LangMenu.svelte`, et la langue du système est détectée au premier lancement.

L'interface charge les polices cyrilliques déclarées dans `src/assets/fonts.css`, et le rapport HTML les intègre quand il contient du cyrillique. Les polices du PDF réunissent les jeux latin et cyrillique. La commande `npm run pdf-fonts` les régénère ; elle demande Python avec fontTools, et la variable `PYTHON` permet de choisir l'interpréteur.

L'installeur indique désormais Sentry comme éditeur, avec les champs `copyright` et `homepage`, et l'installeur NSIS existe dans les six langues.

Le module `src-tauri/src/lan/vendor.rs` interroge déjà deux protocoles de caméras bon marché, PPPP/CS2 (UDP 32108) et Xiongmai DVRIP (UDP 34569), et il est couvert par des tests. Leurs réponses arrivent dans `DiscoveryInfo.vendor`. Une règle de détection peut utiliser la condition `"on": "proto"`, qui compare le texte `<proto> id=<préfixe> model=<modèle>`, mais aucune règle ne l'utilise encore.

La page du kit, nommée `found`, apparaît dans le menu Outils avec le libellé `nav.found`. Le composant `src/components/Kit.svelte` est encore vide. Le fichier `src/lib/kit.ts` devine le pays d'après le fuseau horaire et nomme les pays avec `Intl.DisplayNames`. La commande Rust `open_link` n'ouvre que les adresses `https://` inscrites dans `src-tauri/data/kit.json`, qui contient pour l'instant `{}`.

## Travail restant, dans l'ordre

1. Caméras bon marché. Dans `vendor.rs`, la boucle d'envoi doit fixer le champ `proto` à la place de chaque décodeur. Il faut ajouter Dahua DHDiscover (239.255.255.251:37810), Hikvision SADP (239.255.255.250:37020) et les variantes chiffrées de PPPP, puis TUTK (32761), Tuya (6666 et 6667), V380, Yoosee, CamHi, Reolink et Tapo (20002) lorsque leur protocole le permet. Chaque appareil doit répondre en unicast au port source, car l'écoute d'un port fixe déclencherait le pare-feu Windows. Il faut ensuite enrichir `src-tauri/data/signatures.json` avec des règles `proto` (préfixes PPPP par marque) et de nouvelles règles HTTP, RTSP, SSID et OUI, dont les textes fr et en vont dans les dictionnaires. Les recherches sur les protocoles et sur la base de règles n'ont pas abouti et sont à refaire.

2. Kit « J'ai trouvé quelque chose ». Le fichier `kit.json` doit recevoir les plateformes (Airbnb, Booking.com, Vrbo) avec leurs liens d'aide, puis, pour chaque pays, les numéros d'urgence, les références légales et les liens vers la police et l'autorité de protection des données. Le composant `Kit.svelte` présente ensuite cinq étapes : se mettre en sécurité, garder des preuves sans toucher l'appareil, prévenir la plateforme (relogement et remboursement), porter plainte selon le pays, et écrire à l'hôte avec une mise en garde. Il propose des messages prêts à copier, préremplis avec les appareils suspects, ainsi que le bouton d'export. Un test dans `lib.rs` doit vérifier qu'une adresse de `kit.json` est acceptée et qu'une autre est refusée. Le rapport cite l'article 226-1 du Code pénal (clé `found.3`) et doit suivre le pays choisi. Les lois de 21 pays hors d'Europe et une règle générique figurent dans `docs/research/law-world.json`. La recherche sur les règles d'Airbnb et les lois européennes n'a pas abouti et est à refaire.

3. Signature. Le fichier `docs/research/signing.json` compare Azure Artifact Signing, SignPath et les certificats OV ou EV. Il faut ajouter à `.github/workflows/build.yml` des étapes de signature qui s'ignorent en l'absence de secrets : un `--config` qui définit `signCommand` pour Windows, les variables `APPLE_*` et la notarisation pour macOS. Les notes de version doivent être mises à jour. L'utilisateur crée lui-même les comptes et les certificats, car ils exigent ses identifiants ; il faut lui indiquer précisément lesquels.

4. Traductions. Une fois tous les textes fr et en terminés, il faut remplir `de.ts`, `es.ts`, `it.ts` et `ru.ts`, faire relire chaque langue, puis vérifier les pluriels russes et les espaces insécables du français.

5. Tests. Il faut lancer `npm run check` à la racine et `cargo test --lib` dans `src-tauri`. L'aperçu se teste dans les six langues avec la configuration de lancement `airsafe-ui` (port 1420), qui utilise le backend simulé `src/lib/mock.ts`. Chaque format d'export doit être vérifié, y compris un PDF en russe. L'application compilée doit aussi être testée, notamment l'enregistrement d'un PDF, et il faut demander l'accord de l'utilisateur avant de piloter son interface graphique.

6. Relecture et binaires. Après une relecture complète du code et des textes, il faut reconstruire tous les binaires, car ceux de `release/` sont obsolètes. La commande `npm run release` produit sous Windows l'installeur `AirSafe-2.1.0-Setup.exe` et la version `AirSafe-2.1.0-Portable.exe`. Le script `scripts/linux_build.sh`, lancé sous WSL, produit les paquets `.deb`, `.rpm` et `AppImage`. La CI GitHub construit en outre la version macOS, mais seulement pour un tag de version ou un lancement manuel (Actions, build, Run workflow). Les anciens fichiers 2.0.0 de `release/` peuvent ensuite être supprimés.

7. Livraison. Il faut ensuite faire un commit et pousser sur `main`. Le tag `v2.1.0` déclenche la publication de la release par la CI, donc il ne se pousse qu'avec l'accord de l'utilisateur.

## Repères

Le dépôt principal est `UndoxGroup/AirSafe`, que git connaît sous le nom de remote `undox`. Le remote `origin` pointe vers `SentryAgency/AirSafe`. La branche locale `ancien-main` conserve l'ancien historique. L'outil `gh` n'est pas installé, si bien que les opérations GitHub passent par `git` et par l'API publique. Les commandes courantes sont `npm run check`, `cargo test --lib`, `npm run release` et `npm run pdf-fonts`.
