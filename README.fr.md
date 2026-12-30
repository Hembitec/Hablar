<div align="center">

<a href="https://github.com/Hembitec/Hablar"><img src="src-tauri/icons/128x128@2x.png" width="96" height="96" alt="Icône de l'app Hablar" /></a>

# Hablar

**La dictée vocale open source pour Mac, Windows et Linux.**<br />
Maintenez un raccourci, parlez, relâchez : vos mots s'écrivent dans n'importe quelle app.

[![Dernière version](https://img.shields.io/github/v/release/Hembitec/Hablar?include_prereleases&sort=semver&label=version)](https://github.com/Hembitec/Hablar/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/Hembitec/Hablar/ci.yml?branch=main&label=CI)](https://github.com/Hembitec/Hablar/actions/workflows/ci.yml)
[![Licence MIT](https://img.shields.io/badge/licence-MIT-blue)](LICENSE)
[![Systèmes : macOS, Windows, Linux](https://img.shields.io/badge/syst%C3%A8mes-macOS%20%7C%20Windows%20%7C%20Linux-lightgrey)](#installer)
[![Fait avec Tauri 2](https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white)](https://tauri.app)
[![Contributions bienvenues](https://img.shields.io/badge/PR-bienvenues-brightgreen)](docs/contributing.md)

[**Télécharger**](https://github.com/Hembitec/Hablar/releases) · [**Documentation**](docs/) · [**Contribuer**](docs/contributing.md) · [English](README.md)

</div>

## Hablar, c'est quoi ?

Hablar est une app de dictée libre et gratuite pour votre ordinateur : **la saisie vocale qui marche dans toutes vos apps**, vos mails, votre messagerie, vos documents, votre navigateur ou votre éditeur de code. Maintenez un raccourci, parlez naturellement, relâchez. Hablar transcrit votre voix, sur votre ordinateur ou avec un service de transcription, et écrit le texte là où se trouve votre curseur.

Vous choisissez qui transcrit : **cet ordinateur**, en privé et hors ligne, avec plusieurs modèles légers à télécharger ; ou votre propre clé d'API chez **Groq**, **Google** ou **Deepgram** (chacun avec un accès gratuit pour commencer), ou **votre propre serveur**, qui reste sur votre ordinateur. Aucune télémétrie.

Vous cherchez une alternative open source à Wispr Flow, SuperWhisper ou à la dictée intégrée de votre système, qui marche pareil sous macOS, Windows et Linux ? C'est exactement ce que fait Hablar.

## Comment ça marche

1. **Maintenez** <kbd>fn</kbd> sur macOS, ou <kbd>Ctrl</kbd> + <kbd>Espace</kbd> sous Windows et Linux, et parlez. Une petite pastille en bas de l'écran montre le niveau de votre voix.
2. **Relâchez.** Hablar retire les silences et ne transcrit que votre voix, sur votre ordinateur ou chez le service choisi.
3. **C'est écrit.** Le texte apparaît là où se trouve votre curseur, et votre presse-papiers est remis comme il était.

Un appui bref au lieu d'un appui long garde l'écoute ouverte jusqu'au suivant. Vous pouvez cliquer et changer de fenêtre pendant que vous parlez : le texte s'écrit là où se trouve votre curseur quand vous relâchez. Appuyez deux fois sur <kbd>Échap</kbd> pour annuler. Le raccourci se change dans les réglages.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/home-dark.webp" />
    <img src="docs/images/home-light.webp" width="760" alt="Écran d'accueil de Hablar : maintenir fn et parler, avec les mots dictés, le temps gagné et les dernières dictées" />
  </picture>
</p>

## Fonctionnalités

| Fonctionnalité | Ce qu'elle fait |
| --- | --- |
| **Marche dans toutes les apps** | Écrit dans la fenêtre active, puis rétablit votre presse-papiers. Vous préférez coller vous-même ? Passez en copie seule. |
| **Un raccourci, trois modes** | Intelligent (maintenir pour parler, appui bref pour continuer d'écouter), Maintenir ou Basculer. Sur macOS, une seule touche comme fn ou ⌘ droite ; partout, la combinaison de votre choix. |
| **N'envoie jamais de silence** | Sur un audio vide, Whisper invente du texte (« Sous-titres réalisés par la communauté d'Amara.org »…), donc les enregistrements sans parole ne quittent pas votre machine. |
| **Fonctionne aussi sur votre ordinateur** | Transcrivez hors ligne et gratuitement, avec un modèle téléchargé une fois. Rien ne quitte votre machine. |
| **Utiliser un modèle déjà présent** | Indiquez à Hablar un modèle GGUF déjà sur votre ordinateur (téléchargé par HEX ou Handy, par exemple) au lieu de le retélécharger. Choisissez-le avec le sélecteur de fichiers, ou laissez Hablar le trouver. |
| **Vocabulaire** | Noms, marques et jargon bien orthographiés. |
| **Nettoyage IA facultatif** | Un modèle de langage compatible OpenAI, chez le service de votre choix, retire les mots parasites et corrige la ponctuation, avec une instruction modifiable. Désactivé par défaut. |
| **Historique avec recherche** | Retrouvez une dictée et recopiez-la si elle a atterri dans la mauvaise fenêtre. Réessayez quand le réseau a lâché. |
| **Prise en main guidée** | Télécharger le modèle ou coller sa clé, puis faire sa première dictée. Environ deux minutes. |
| **Barre des menus et zone de notification** | Lancer une dictée, copier la dernière transcription, ouvrir l'historique. Peut se lancer à l'ouverture de session. |
| **31 langues parlées** | Détection automatique, ou choisissez la vôtre pour une transcription plus rapide et plus juste. |
| **Clair ou sombre** | Ou selon votre système. Interface en 12 langues. |
| **Votre micro** | Celui du système ou celui de votre choix. Les sons peuvent être coupés. |
| **Se met à jour seul** | Les nouvelles versions s'installent d'elles-mêmes entre deux dictées. |

## Services de transcription et tarifs

Hablar est gratuit. Il transcrit sur votre ordinateur, ou avec un service d'hébergement que vous payez directement, à ses tarifs. Hablar ne prend aucune commission. Groq, Google et Deepgram offrent tous un accès gratuit pour commencer.

| Service | Modèle par défaut | Accès gratuit | Clé d'API |
| --- | --- | --- | --- |
| **Groq** (par défaut) | `whisper-large-v3-turbo` | Inscription gratuite, quota quotidien généreux | [console.groq.com/keys](https://console.groq.com/keys) |
| **Google** | `gemini-transcribe-1` | Offre gratuite (30 RPM, 300 requêtes/jour ; l'audio du niveau gratuit sert à améliorer les produits Google) | [aistudio.google.com/apikey](https://aistudio.google.com/apikey) |
| **Deepgram** | `nova-3` | 200 $ de crédit offert, sans carte bancaire ni expiration | [console.deepgram.com](https://console.deepgram.com/signup?jump=keys) |
| **Votre serveur** | `whisper-1` | Gratuit, auto-hébergé | Facultative. Compatible [speaches](https://github.com/speaches-ai/speaches), [LocalAI](https://localai.io) et autres serveurs compatibles OpenAI. |

Tout autre modèle proposé par un service peut être saisi dans les réglages, et vous pouvez changer de service à tout moment : chacun garde sa propre clé.

### Sur cet ordinateur

Choisissez **Sur cet ordinateur** et Hablar transcrit en local, avec [transcribe.cpp](https://github.com/handy-computer/transcribe.cpp) : rien n'est envoyé nulle part, ça fonctionne hors ligne, et c'est gratuit. Choisissez le modèle adapté à votre ordinateur et à vos langues :

| Modèle | Taille | Langues | Vocabulaire |
| --- | --- | --- | --- |
| **Cohere Transcribe 2.0 Nano** (par défaut : léger et rapide, idéal pour les portables) | 528 Mo | 14 langues | Non |
| **Parakeet Ultra** (le plus rapide sur Apple Silicon) | 740 Mo | 25 langues européennes | Non |
| **Whisper Large v3 Turbo** (toutes les langues, utilise votre vocabulaire) | 620 Mo | Toutes les langues | Oui |

La transcription utilise la puissance de votre ordinateur : elle peut être plus lente quand il est occupé, et elle est un peu moins précise que les services de transcription dans le cloud. Les modèles viennent de [Hugging Face](https://huggingface.co/handy-computer), à une version précise, et leur empreinte SHA-256 est vérifiée avant usage.

Vous avez déjà téléchargé un modèle vocal pour une autre app, comme HEX ou Handy ? **Utiliser un modèle déjà sur cet ordinateur** cherche ces fichiers GGUF dès l'installation et dans les Réglages → Transcription, et en utilise un là où il est, sans retélécharger le même modèle. Il pointe seulement vers le fichier ; il ne le modifie ni ne le supprime jamais.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/settings-dark.webp" />
    <img src="docs/images/settings-light.webp" width="600" alt="Réglages de Hablar : choisir Sur cet ordinateur et un modèle local, ou connecter Groq, Google, Deepgram ou son propre serveur" />
  </picture>
</p>

## Installer

### Télécharger

| Système | Dernière version |
| --- | --- |
| macOS 11 ou plus récent (Apple Silicon et Intel) | [Hablar-macOS.dmg](https://github.com/Hembitec/Hablar/releases/latest/download/Hablar-macOS.dmg), universel, non notarisé |
| Windows 10 et 11 | [Installeur (.exe)](https://github.com/Hembitec/Hablar/releases/latest/download/Hablar-Windows-x64-setup.exe) ou [.msi](https://github.com/Hembitec/Hablar/releases/latest/download/Hablar-Windows-x64.msi) |
| Linux (x64) | [.AppImage](https://github.com/Hembitec/Hablar/releases/latest/download/Hablar-Linux-x86_64.AppImage), [.deb](https://github.com/Hembitec/Hablar/releases/latest/download/Hablar-Linux-amd64.deb) ou [.rpm](https://github.com/Hembitec/Hablar/releases/latest/download/Hablar-Linux-x86_64.rpm) |

**À savoir :** les téléchargements ne sont **pas signés par Apple ni Microsoft** pour l'instant, donc macOS et Windows afficheront un avertissement la première fois (voir la section Dépannage). La mise à jour intégrée, elle, est signée avec la clé du projet et fonctionne.

Hablar cherche une nouvelle version sur GitHub au lancement puis toutes les quelques heures, et l'installe entre deux dictées. Une mise à jour doit porter la signature du projet, sinon Hablar la refuse. Seul le `.rpm` fait exception : installez les nouvelles versions depuis ici.

Chaque téléchargement se vérifie avec le fichier `SHA256SUMS` joint à la version : lancez `sha256sum -c SHA256SUMS` sous macOS ou Linux, ou comparez avec `Get-FileHash` sous Windows.

### Compiler depuis les sources

Nécessite [Rust](https://rustup.rs) 1.88+, [Node.js](https://nodejs.org) 20+ et [pnpm](https://pnpm.io) 10.

```sh
git clone https://github.com/Hembitec/Hablar.git
cd Hablar
pnpm install
pnpm tauri dev      # lancer en développement
pnpm tauri build    # produire un installeur pour votre système
```

Sous Linux, installez aussi les [prérequis de Tauri](https://tauri.app/start/prerequisites/#linux) et `libasound2-dev libpulse-dev libxtst-dev libxkbcommon-dev`. Pour travailler sur l'interface seule, lancez `pnpm dev` et ouvrez <http://localhost:1420/preview.html> : pas besoin de compiler le Rust. Plus de détails dans [docs/contributing.md](docs/contributing.md).

## Dépannage

<details>
<summary><b>macOS n'ouvre pas l'app</b></summary>

Le build actuel n'est ni signé ni notarisé, donc Gatekeeper le bloque la première fois : cliquez du bouton droit sur l'app dans le Finder puis choisissez **Ouvrir** (ou lancez `xattr -dr com.apple.quarantine /Applications/Hablar.app`), puis autorisez-la dans **Réglages Système → Confidentialité et sécurité**.

Hablar demande aussi deux autorisations : **Micro** (pour vous entendre) et **Accessibilité** (pour écrire le texte à votre place), et n'écoute que pendant la dictée. Si rien ne s'écrit, vérifiez les deux dans **Réglages Système → Confidentialité et sécurité**.

</details>

<details>
<summary><b>Avertissement Windows SmartScreen</b></summary>

Les builds actuels ne sont pas signés, donc SmartScreen signale un éditeur inconnu : cliquez sur **Informations complémentaires → Exécuter quand même**. Vous pouvez d'abord vérifier l'installeur avec `SHA256SUMS`.

</details>

<details>
<summary><b>Linux : le raccourci ou le collage ne marche pas</b></summary>

Les raccourcis globaux fonctionnent sous X11. Sous Wayland, associez un raccourci dans les réglages de votre bureau à cette commande :

```sh
hablar --toggle
```

Sous Wayland, le collage passe par `wtype` ou `ydotool` si l'un des deux est installé. Sinon, le texte reste dans le presse-papiers, à vous de le coller.

Si l'AppImage ne démarre pas, rendez-la exécutable (`chmod +x`) et vérifiez que FUSE est installé ; `--appimage-extract-and-run` marche sans.

</details>

<details>
<summary><b>Les mises à jour ne s'installent pas</b></summary>

Si vous avez encore un ancien build non signé (0.2.0), la mise à jour intégrée y est désactivée : installez une fois la dernière version depuis la [page des versions](https://github.com/Hembitec/Hablar/releases) par-dessus l'ancienne. À partir de la 0.2.1, Hablar se met à jour tout seul ; le `.rpm` se met toujours à jour depuis la page des versions.

</details>

<details>
<summary><b>Un modèle de cet ordinateur ne se charge pas</b></summary>

**Utiliser un modèle déjà sur cet ordinateur** accepte les fichiers GGUF (et les fichiers Whisper `.bin`), mais le moteur ne fait tourner que les architectures qu'il prend en charge : Cohere Transcribe 2, Whisper et Parakeet. Un modèle d'une autre famille peut être listé, puis refusé au chargement. Les trois modèles de Hablar fonctionnent toujours : choisissez-en un sous **Sur cet ordinateur → Modèles à télécharger**.

</details>

<details>
<summary><b>Où est le journal ?</b></summary>

**Réglages → À propos → Afficher le fichier journal** l'ouvre. Rien n'est envoyé automatiquement.

</details>

## Confidentialité

- L'audio n'est enregistré que pendant la dictée et n'est envoyé qu'au service choisi ; sur cet ordinateur, il n'est envoyé nulle part. Il n'est jamais écrit sur le disque, sauf pour une dictée qui n'a pas pu être envoyée (faute de connexion, par exemple) : son audio reste sur cet ordinateur, lisible par votre seul compte utilisateur, jusqu'à son envoi ou sa suppression, 7 jours au plus.
- Les enregistrements sans parole ne sont jamais envoyés.
- Votre clé d'API et vos réglages restent dans un fichier local lisible par votre seul compte utilisateur.
- Vos transcriptions (les 5 000 dernières) restent sur votre ordinateur pour pouvoir les retrouver et les recopier. Effacez-les quand vous voulez.
- Ni statistiques, ni télémétrie. Votre audio ne va qu'au service choisi : votre fournisseur directement. Sur cet ordinateur, il ne va nulle part : Hablar ne se connecte à Hugging Face qu'une fois, pour télécharger le modèle.
- Hablar cherche les nouvelles versions sur GitHub et les télécharge depuis GitHub (les empaqueteurs peuvent le désactiver avec `HABLAR_DISABLE_UPDATER=1`).
- **Réglages → À propos → Afficher le fichier journal** ouvre le journal technique de Hablar dans votre gestionnaire de fichiers, pour dépanner. Rien n'est envoyé automatiquement.
- **Nettoyage IA facultatif** : quand vous l'activez, chaque transcription est envoyée au service de nettoyage que vous configurez (un modèle de langage compatible OpenAI, que vous payez directement). Hablar ne collecte toujours rien.
- Ce que le service fait de votre audio dépend de sa propre politique. Avec votre propre serveur, rien ne sort de votre réseau.

## Langues

**Parlées :** Hablar détecte la langue dans laquelle vous parlez, ou vous en choisissez une parmi 31 : anglais, français, espagnol, allemand, italien, portugais, néerlandais, breton, catalan, basque, polonais, tchèque, roumain, hongrois, suédois, danois, norvégien, finnois, grec, turc, ukrainien, russe, arabe, hébreu, hindi, indonésien, vietnamien, thaï, chinois, japonais et coréen. La qualité dépend du service et du modèle. Sur cet ordinateur, Cohere Transcribe 2.0 Nano est recommandé pour ses 14 langues, Parakeet Ultra connaît 25 langues européennes, et Whisper Large v3 Turbo prend en charge toutes les autres (et utilise votre vocabulaire).

**Interface :** anglais, français, espagnol, allemand, italien, portugais, néerlandais, polonais, turc, japonais, chinois et coréen. [Ajoutez la vôtre](docs/contributing.md#conventions).

## Questions fréquentes

<details>
<summary><b>Hablar est-il gratuit ?</b></summary>

Oui. L'app est libre et gratuite, sous licence MIT. Vous la reliez à votre propre compte chez un service de transcription et vous payez ce service directement, à ses tarifs ; Groq propose une inscription gratuite pour démarrer. Transcrire sur cet ordinateur ne coûte rien du tout.

</details>

<details>
<summary><b>Quel service choisir ?</b></summary>

Sur cet ordinateur si vous tenez à la confidentialité et au hors-ligne, quitte à un peu moins de précision. Avec votre propre clé, Groq est le choix par défaut : il fait tourner Whisper large-v3 turbo, répond vite et propose une inscription gratuite. Google Gemini Transcribe propose un niveau gratuit (son audio sert à améliorer les produits Google), et Deepgram Nova 3 arrive avec 200 $ de crédit gratuit sans expiration. Ou utilisez votre propre serveur pour tout maîtriser. Vous pouvez en changer à tout moment dans les réglages.

</details>

<details>
<summary><b>Est-ce que ça marche hors ligne ?</b></summary>

Oui, si vous choisissez **Sur cet ordinateur** : après un seul téléchargement du modèle, la transcription se fait sur votre ordinateur, sans internet. Les autres services demandent une connexion, sauf si vous faites tourner un serveur compatible OpenAI sur votre réseau (speaches, LocalAI…).

</details>

<details>
<summary><b>Quelle différence avec Wispr Flow, SuperWhisper ou la dictée de macOS ?</b></summary>

Même idée : parler plutôt que taper, dans n'importe quelle app. L'approche de Hablar : le code est ouvert (MIT), l'app est gratuite, elle tourne sous macOS, Windows et Linux, et vous choisissez qui transcrit votre voix : votre propre ordinateur, hors ligne, ou Groq, Google, Deepgram ou un serveur que vous hébergez. Hablar écrit ce que vous avez dit ; il ne le réécrit pas.

</details>

<details>
<summary><b>Ma voix est-elle conservée ou utilisée pour entraîner des modèles ?</b></summary>

Hablar ne conserve pas votre audio, sauf celui d'une dictée qui n'a pas pu être envoyée : il attend sur votre ordinateur jusqu'à son envoi ou sa suppression, 7 jours au plus. Pour le reste, Hablar ne garde que le texte de vos dictées, que vous pouvez effacer à tout moment. Ce que le service fait de l'audio dépend de sa propre politique : lisez-la avant de choisir. Sur cet ordinateur, il n'y a pas de service : l'audio reste chez vous.

</details>

## Contribuer

Signalements de bugs, traductions et pull requests sont bienvenus. Commencez par [docs/contributing.md](docs/contributing.md) (installation, vérifications, conventions), puis lisez l'[architecture](docs/architecture.md) et le [design system](docs/design-system.md). Hablar veut rester simple et évident : avant d'ajouter un réglage, demandez-vous si un meilleur choix par défaut suffirait.

- [Signaler un bug](https://github.com/Hembitec/Hablar/issues/new?template=bug_report.yml)
- [Proposer une amélioration](https://github.com/Hembitec/Hablar/issues/new?template=feature_request.yml)
- Une faille de sécurité ? Voir [SECURITY.md](SECURITY.md).
- Pour tout le reste : [ouvrir un ticket](https://github.com/Hembitec/Hablar/issues)

Si Hablar vous fait gagner du temps, une étoile aide d'autres personnes à le trouver.

## Remerciements

Hablar est un fork de [Parler](https://github.com/Synapsr/Parler), l'app de dictée open source créée par Synapsr et ses contributeurs. Merci pour la base qu'ils nous ont laissée : le moteur de dictée, l'interface et l'intégration desktop multiplateforme. Nous faisons évoluer Hablar à notre façon : Groq par défaut, une interface rafraîchie, pas de service Cloud. Les mentions des composants tiers sont dans [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Licence

[MIT](LICENSE) © Hembitec

