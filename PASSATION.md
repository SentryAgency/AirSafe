# Passation AirSafe v2

Ce document permet de reprendre le travail sur AirSafe v2.

## Règles de travail

Les réponses à l'utilisateur sont en français et restent concises. Quand une tâche s'y prête, un script l'automatise afin d'économiser des tokens. Les commentaires de code, les manifestes et les descriptions sont rédigés en anglais. Le slogan « Stay safe in your Airbnb rental. » reste en anglais dans toutes les langues. L'ancien dossier `D:\Bureau\AirSafe\airsafe` ne doit pas être modifié.

Les commits utilisent l'identité `Osiris <96602209+YourHacktivist@users.noreply.github.com>`, déjà réglée dans la configuration git locale. Ils ne comportent aucune ligne `Co-Authored-By` ni aucune mention d'un outil de rédaction. Aucun fichier livré ne doit contenir de métadonnées ou de mention montrant qu'un outil d'IA a participé.

## Règles de style des textes

Ces règles s'appliquent à tout texte rédigé pour l'utilisateur : interface, rapports, documents, notes de version et courriels.

La ponctuation exclut le tiret cadratin et le demi-cadratin, y compris dans les titres, les listes, les tableaux et les pieds de page. On les remplace par une virgule, un deux-points, des parenthèses ou une nouvelle phrase. Le trait d'union reste permis dans les mots composés et les références (sous-traitant, loi 09-08).

Les tournures suivantes sont interdites :

- les constructions par opposition, comme « Ce n'est pas X, c'est Y », « X ne suffit pas : Y », « Plus qu'un X, un Y » ou « Il ne s'agit pas seulement de X, mais de Y » ;
- les formules choc suivies d'un deux-points, comme « Le constat est simple : » ;
- les maximes et les phrases sentencieuses ;
- les phrases sans verbe employées pour l'effet ;
- les questions rhétoriques suivies de leur réponse ;
- les accroches dramatiques ;
- les étiquettes en gras répétées en début de paragraphe ;
- les énumérations en trois termes ajoutées pour le rythme ;
- les mots creux suivants : crucial, essentiel, véritable, majeur, clé (adjectif), levier, enjeu de taille, au cœur de, dans un monde où, à l'ère de, en somme, force est de constater, il convient de noter ;
- les conclusions grandiloquentes ou moralisatrices.

Le style attendu est celui d'un expert qui rédige une note. Chaque phrase est complète et factuelle, avec un sujet, un verbe et un complément. Les connecteurs restent simples (or, donc, en outre, par ailleurs, néanmoins). La prose est préférée aux listes, sauf si la structure l'exige. Chaque phrase porte une seule affirmation, sourcée ou vérifiable lorsqu'elle concerne un fait. La typographie est française, avec une espace insécable avant `: ; ? !` et à l'intérieur des guillemets « ». Un document Word est justifié et correctement mis en page. Avant de livrer un texte, on le relit pour repérer les tirets interdits et chacune de ces tournures, puis on réécrit les phrases concernées.

## État de la version 2.1.0

La version 2.1.0 est terminée sur la branche `main`. Le code compile, `svelte-check` ne signale aucune erreur et les tests Rust passent. Les binaires Windows et Linux du dossier `release/` correspondent à ce code. La release 2.1.0 est publiée sur GitHub depuis le tag `v2.1.0` (commit 961e93d), avec les paquets Windows, Linux et macOS. Dans la CI, la variable qui active la signature s'appelle `SIGN_PACKAGES`, car linuxdeploy lit une variable `SIGN` comme une demande de signature GPG de l'AppImage.

## Contenu de la version

La base `src-tauri/data/signatures.json` compte désormais 311 règles. Elle couvre les serveurs web, les noms de flux RTSP, les services mDNS, les réseaux Wi-Fi de configuration des caméras bon marché, les puces vidéo courantes et les noms Bluetooth des petits traceurs, des mini-caméras, des lunettes à caméra et des micros espions. Les textes des règles se trouvent dans les dictionnaires, sous les clés `r.<t>` et `l.<l>`.

Le module `src-tauri/src/lan/vendor.rs` envoie les requêtes de découverte de six familles de caméras : PPPP/CS2, Xiongmai DVRIP, Dahua DHDiscover, Hikvision SADP, TP-Link Kasa et Xiaomi miIO. Chaque décodeur est couvert par un test. Une règle `"on": "proto"` compare la chaîne `<proto> id=<id> model=<modèle>` produite par la réponse. Le scan rapide teste aussi les ports 34599 (flux Xiongmai) et le scan approfondi le port 7447.

La page « J'ai trouvé quelque chose » (`src/components/Kit.svelte`) guide l'utilisateur en cinq étapes. Elle reprend les règles d'Airbnb, de Booking.com et de Vrbo, puis la loi et la procédure de plainte de 42 pays, avec un texte générique pour les autres. Les faits et les liens se trouvent dans `src-tauri/data/kit.json`, et la commande Rust `open_link` n'ouvre que les adresses https de ce fichier. Le pays se devine d'après le fuseau horaire et reste modifiable. Les rapports PDF et HTML reprennent la loi du pays choisi.

L'interface est traduite en allemand, espagnol, italien et russe. Les pluriels russes utilisent trois formes.

La CI signe les paquets d'un tag de version quand les secrets existent et ignore la signature sinon. Windows passe par Azure Artifact Signing, macOS par un certificat Developer ID et une notarisation par clé d'API, et chaque fichier de la release reçoit une attestation GitHub. Le README liste les secrets et les variables à créer dans les réglages du dépôt.

## Points à vérifier

Les sondes Dahua et Hikvision passent par des groupes multicast, et leur réponse vers le port source n'a pas été vérifiée sur du matériel réel. Les règles fondées sur des noms Wi-Fi ou Bluetooth viennent de sources publiques et méritent d'être confrontées à des appareils réels. Les pays marqués avec une confiance faible dans `docs/research/law-world.json` (Grèce, Autriche, Tchéquie, Hongrie, Roumanie, Argentine, Russie, Ukraine, Tunisie et Thaïlande) demandent une relecture juridique. La signature n'a pas été testée, faute de comptes Azure et Apple.

## Pistes suivantes

Les protocoles TUTK, V380, Yoosee, Foscam, Reolink et la variante chiffrée de PPPP n'ont pas de sonde, car leurs octets n'ont pas pu être confirmés par une source primaire. La découverte Tapo demande une clé RSA dans la requête.

## Repères

Le dépôt est `UndoxGroup/AirSafe`, que git connaît sous le nom de remote `origin`. La branche locale `ancien-main` conserve l'ancien historique. L'outil `gh` n'est pas installé, si bien que les opérations GitHub passent par `git` et par l'API publique. Les commandes courantes sont `npm run check`, `cargo test --lib`, `npm run release` et `npm run pdf-fonts`.
