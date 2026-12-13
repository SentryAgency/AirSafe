# Passation AirSafe v2

Ce document permet de reprendre le travail en cours dans une nouvelle session. Le code est sur `main`. Il compile, `svelte-check` ne signale aucune erreur et les 74 tests Rust passent. La version 2.1.0 n'est pas encore publiée.

## Demande en cours

> Fais la signature, les caméras bon marché (on doit avoir une grande base de données pour bien tout détecter), le kit « J'ai trouvé quelque chose » conforme à la réglementation de Airbnb (et à adapter à celle du pays), et les six langages de Sentry. Puis commit et pousse. Mais avant fais des tests.

## Règles à respecter

- Répondre en français, de façon concise.
- Écrire en anglais les commentaires de code, les manifestes et les descriptions.
- Le slogan « Stay safe in your Airbnb rental. » reste en anglais dans toutes les langues.
- Textes visibles par l'utilisateur :
  - pas de tiret cadratin ni demi-cadratin ;
  - pas de formules d'opposition, de maximes, de questions rhétoriques, de phrases nominales d'effet ni de listes de trois éléments ajoutées pour le rythme ;
  - mots interdits : crucial, essentiel, véritable, majeur, clé (adjectif), levier, au cœur de, en somme ;
  - espace insécable avant `: ; ? !` et à l'intérieur des guillemets « » ;
  - style sobre et factuel.
- Commits :
  - identité `Osiris <96602209+YourHacktivist@users.noreply.github.com>`, déjà réglée dans la config git locale ;
  - aucune ligne `Co-Authored-By` ni aucun crédit à Claude.
- Automatiser les tâches répétitives par un script plutôt qu'à la main.
- Ne jamais toucher à l'ancien dossier `D:\Bureau\AirSafe\airsafe`.

## Fait dans cette version (non publiée)

- **Export.** Un menu propose PDF, HTML, CSV et JSON :
  - composant `src/components/ExportMenu.svelte` ;
  - code dans `src/lib/report.ts` et `report-pdf.ts` (pdfmake) ;
  - commande Rust `save_report_bytes`, qui reçoit le PDF en IPC brut.
- **À propos.** La page présente Sentry comme une agence de cartographie d'empreinte numérique.
- **Version 2.1.0.** Les fichiers `package.json`, `tauri.conf.json` et `Cargo.toml` portent ce numéro.
- **Six langues** (fr, en, de, es, it, ru). La structure est prête :
  - dictionnaires dans `src/lib/locales/*.ts`. `fr.ts` sert de référence et `en.ts` est complet. `de`, `es`, `it` et `ru` sont vides : une clé absente s'affiche en anglais ;
  - le Rust envoie des clés (`Txt { k, p }`) au lieu de textes. Les textes des règles sont les clés `r.<t>` et `l.<l>` des dictionnaires ;
  - le test `locale_has_every_key` vérifie que chaque clé envoyée par le Rust existe dans `fr.ts` ;
  - les pluriels passent par `Intl.PluralRules` (« one|many », et « one|few|many » en russe) ;
  - sélecteur de langue dans `src/components/LangMenu.svelte`. La langue du système est détectée au démarrage.
- **Polices cyrilliques.**
  - L'interface charge les sous-ensembles cyrilliques dans `src/assets/fonts.css`.
  - Le rapport HTML les intègre si besoin.
  - Les polices du PDF fusionnent les sous-ensembles latin et cyrillique. Pour les régénérer : `npm run pdf-fonts`, qui demande Python avec fontTools (variable `PYTHON` pour choisir l'interpréteur).
- **Installeur.** L'éditeur est désormais « Sentry » (avec `copyright` et `homepage`), et l'installeur NSIS est proposé dans les six langues.
- **Sondes des caméras bon marché, début.**
  - Le module `src-tauri/src/lan/vendor.rs` gère PPPP/CS2 (UDP 32108) et Xiongmai DVRIP (UDP 34569), avec tests.
  - Les réponses arrivent dans `DiscoveryInfo.vendor`.
  - Une nouvelle condition de règle `"on": "proto"` est disponible. Elle compare le texte `<proto> id=<préfixe> model=<modèle>`.
  - Aucune règle ne s'en sert encore.
- **Kit, début.**
  - Page `found` ajoutée au menu Outils (libellé `nav.found`, icône `found`).
  - `src/components/Kit.svelte` est encore vide.
  - `src/lib/kit.ts` devine le pays d'après le fuseau horaire et nomme les pays avec `Intl.DisplayNames`.
  - La commande Rust `open_link` n'ouvre que les adresses `https://` écrites dans `src-tauri/data/kit.json`, qui contient pour l'instant `{}`.

## Reste à faire

1. **Caméras bon marché.**
   - Dans `vendor.rs` :
     - faire fixer `proto` par la boucle d'envoi plutôt que par chaque décodeur ;
     - ajouter Dahua DHDiscover (239.255.255.251:37810), Hikvision SADP (239.255.255.250:37020) et les variantes chiffrées de PPPP ;
     - si leur protocole le permet, ajouter aussi TUTK (32761), Tuya (6666/6667), V380, Yoosee, CamHi, Reolink et Tapo (20002).
   - Vérifier à chaque fois que l'appareil répond en unicast au port source. Sinon, ne pas écouter un port fixe : cela déclencherait le pare-feu Windows.
   - Ajouter dans `src-tauri/data/signatures.json` les règles `proto`, avec des préfixes PPPP par marque, et d'autres règles HTTP, RTSP, SSID et OUI. Mettre leurs textes fr et en dans les dictionnaires.
   - La recherche « protocols » et « database » n'a pas abouti : la refaire.
2. **Kit « J'ai trouvé quelque chose ».**
   - Remplir `kit.json` :
     - plateformes (Airbnb, Booking.com, Vrbo) avec leurs liens d'aide ;
     - pays : numéros d'urgence, références légales, liens vers la police et l'autorité de protection des données.
   - Écrire `Kit.svelte` en cinq étapes : sécurité d'abord, preuves sans toucher l'appareil, signalement à la plateforme (relogement et remboursement), plainte selon le pays, message à l'hôte avec mise en garde.
   - Proposer des messages prêts à copier, préremplis avec les appareils suspects, et le bouton d'export.
   - Ajouter dans `lib.rs` un test qui vérifie qu'une adresse de `kit.json` est acceptée et qu'une autre est refusée.
   - Le rapport cite l'article 226-1 du Code pénal (clé `found.3`) : l'adapter au pays choisi.
   - Les lois de 21 pays hors Europe et une règle générique sont dans `docs/research/law-world.json`. Les recherches « airbnb-europe » (règles Airbnb et lois européennes) n'ont pas abouti : les refaire.
3. **Signature.**
   - `docs/research/signing.json` compare Azure Artifact Signing, SignPath et les certificats OV/EV.
   - Ajouter à `.github/workflows/build.yml` des étapes de signature qui s'ignorent sans secrets. Pour Windows, passer par un `--config` qui définit `signCommand`. Pour macOS, utiliser les variables `APPLE_*` et la notarisation.
   - Mettre à jour les notes de version.
   - Indiquer à l'utilisateur les comptes et certificats à créer : Claude ne peut ni créer de compte ni saisir d'identifiants.
4. **Traductions.** Une fois tous les textes fr et en finis, remplir `de.ts`, `es.ts`, `it.ts` et `ru.ts`, puis faire relire. Vérifier les pluriels russes et les espaces insécables.
5. **Tests.**
   - `npm run check` et `cargo test --lib` dans `src-tauri`.
   - Aperçu dans les six langues avec la config de lancement `airsafe-ui` (port 1420, backend simulé `src/lib/mock.ts`).
   - Exports, y compris un PDF en russe.
   - L'application compilée, y compris l'enregistrement d'un PDF. Demander l'accord de l'utilisateur avant de piloter l'interface graphique.
6. **Livraison.**
   - Relecture complète.
   - `npm run release` sous Windows, et `scripts/linux_build.sh` sous WSL pour Linux.
   - Commit, puis push.
   - Publier le tag `v2.1.0` seulement avec l'accord de l'utilisateur : la CI publie la release.

## Repères

- Les dépôts GitHub sont `UndoxGroup/AirSafe` (ce push) et `SentryAgency/AirSafe` (remote `origin`). La branche locale `ancien-main` conserve l'ancien historique.
- `gh` n'est pas installé : passer par `git` et l'API publique.
- Commandes utiles :
  - `npm run check`
  - `cargo test --lib`
  - `npm run release`
  - `npm run pdf-fonts`
