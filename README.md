<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/banner-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="docs/banner-light.png">
    <img src="docs/banner-light.png" width="100%" alt="AirSafe: stay safe in your Airbnb rental">
  </picture>
</p>

<p align="center"><strong>Stay safe in your Airbnb rental.</strong></p>

<p align="center">A project of <a href="https://undoxgroup.com/"><img src="docs/undox-mask.png" height="20" alt="" align="absmiddle">&nbsp;Undox</a></p>

AirSafe looks for hidden cameras and Bluetooth trackers when you arrive in a rental. It runs from a laptop, needs no administrator rights and does not depend on nmap. Each device found on the local network, over Bluetooth Low Energy or among nearby Wi-Fi networks gets a verdict, a probable kind and the findings that led to it.

The project is aimed at people with no knowledge of cybersecurity and gives them a tool that is easy to pick up. The scan starts from a single button and needs no configuration. Each verdict comes with a plain-language explanation of what was found, and a checklist guides the visual inspection of the rental.

AirSafe is a project of [Undox](https://undoxgroup.com), a French agency that maps the digital footprint of individuals and companies and helps businesses integrate artificial intelligence. The app's design follows the Undox website.

## How it works

The local network scan reads the system neighbour table, then sweeps the subnet with ARP on Windows or a UDP poke elsewhere. It listens for mDNS, SSDP and ONVIF WS-Discovery answers, fetches the UPnP description each device announces, and probes 27 common camera and service ports over TCP (48 with the deep port scan option), reading HTTP and RTSP answers and FTP, SSH or Telnet banners. It also sends the discovery requests of camera families that announce themselves on the local network: PPPP/CS2 peer-to-peer cameras, Xiongmai DVRIP, Dahua DHDiscover, Hikvision SADP, TP-Link Kasa and Xiaomi miIO. Vendor names come from the IEEE OUI registries, which are compressed into the executable.

The Bluetooth scan decodes manufacturer data, service UUIDs and Matter advertisements. It recognises AirTag and other Find My accessories, Tile, Samsung SmartTag, Chipolo, Pebblebee, Google Find Hub (formerly Find My Device) tags and trackers that use the IETF DULT format. It also matches the Bluetooth names of cheap trackers (iTAG, Nut, Cube and others), mini cameras, camera glasses, action cameras, audio recorders and the setup names of Wi-Fi cameras. For Find My, SmartTag, Chipolo, Google and DULT trackers, it also tells whether the tracker is away from its owner.

The Wi-Fi scan lists nearby access points and flags the setup networks that many cheap cameras broadcast, such as `IPC-…`, `MV…`, `LookCam…` or `robot_…`.

The results can be exported as a laid-out PDF report, a self-contained web page, a CSV table for a spreadsheet or a JSON file with the raw data. The PDF and the web page list each device with its verdict and findings, followed by the checklist and the steps to take if you find a device. An option masks the MAC addresses before you share the report. The "I found something" page lists the flagged devices, the steps to follow with Airbnb, Booking.com or Vrbo, the law and the complaint procedure of the chosen country (42 countries), with ready-to-copy messages for the platform and the host.

Every observation is matched against the 311 rules of `src-tauri/data/signatures.json`, plus a few built-in checks for the network gateway, private MAC addresses, an answering RTSP port and connected or open Wi-Fi networks. By default a strong signal adds 60 points, a medium one 30 and a weak one 10, and a reassuring one removes 40. Some rules set their own weight, for example a phone or TV maker's MAC prefix removes 20 and an Apple proximity advertisement removes 30. The total is kept between 0 and 100. A device with 60 points or more is marked Suspicious when its probable kind is a camera or a tracker. Any other device with 25 points or more is marked To check. Each rule carries an explanation, translated into the six languages of the interface (French, English, German, Spanish, Italian and Russian), that the app shows next to the verdict.

AirSafe only detects devices that emit something on the network, over Bluetooth or as a Wi-Fi access point. A camera that records to an SD card without any network connection, or one that uses a mobile data link, will not show up. The scan complements a visual inspection of the rooms.

## Platforms

The packages for each system are on the [releases page](https://github.com/UndoxGroup/AirSafe/releases/latest).

| System | Packages | Notes |
| --- | --- | --- |
| Windows 10 and 11 | Setup (NSIS, per user) and Portable exe | Uses WebView2, already present on current systems. The portable build keeps its data in an `AirSafe-data` folder next to the executable. |
| Linux | deb, rpm, AppImage | Needs WebKitGTK 4.1, BlueZ for Bluetooth and NetworkManager (`nmcli`) for Wi-Fi. |
| macOS 11 and later | dmg (universal from CI) | Asks for Bluetooth access when the app starts and for local network access on the first scan. Wi-Fi scanning is not available. Built by CI, not yet tested on hardware. |

## Building

You need Node.js 22.12 or later and a stable Rust toolchain, version 1.85 or later. On Linux, install a C toolchain and the WebKitGTK and D-Bus headers first:

```sh
sudo apt install build-essential pkg-config libwebkit2gtk-4.1-dev libdbus-1-dev librsvg2-dev patchelf
```

Then install the dependencies and start the app in development mode:

```sh
npm ci
npm run tauri dev
```

`npm run release` builds the Windows installer and the portable executable into `release/`. On Linux, `scripts/release.sh` builds the deb, rpm and AppImage into `release/`. On macOS it builds a dmg for the architecture of that Mac only. The universal dmg comes from CI, which passes `--target universal-apple-darwin`. The GitHub Actions workflow in `.github/workflows/build.yml` runs the checks, the Rust tests and the Windows and Linux builds. It builds macOS only for a version tag or a manual run (Actions, build, Run workflow), because GitHub often has no macOS runner free. A commit that touches only `docs/` or Markdown files starts no build.

`npm run data` rebuilds `src-tauri/data/oui.bin` and `bt.bin` from the copies in `data/raw` (Wireshark's export of the IEEE OUI registries and the Bluetooth SIG lists). It needs Python 3 available as `python`. Run `npm run data -- --download` to fetch fresh copies of the registries first.

`npm run pdf-fonts` merges the latin and cyrillic font subsets into the TTF files in `src/assets/pdf`, which the PDF report embeds.

The CI signs the packages of a version tag when the matching secrets exist, and skips signing otherwise. Windows uses Azure Artifact Signing (secrets `AZURE_TENANT_ID`, `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET`, variables `ARTIFACT_SIGNING_ENDPOINT`, `ARTIFACT_SIGNING_ACCOUNT`, `ARTIFACT_SIGNING_PROFILE`). macOS needs a Developer ID certificate and an App Store Connect API key for notarization (`APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY`, `APPLE_API_KEY`, `APPLE_API_ISSUER`, `APPLE_API_KEY_P8`). The optional `MINISIGN_SECRET_KEY` signs `SHA256SUMS.txt`. Every release file also gets a GitHub build attestation.

`npm run brand` writes the logo to `src/assets/logo.svg` and renders `docs/banner.html` to the two banner images with a headless Chrome or Edge. The app icons come from the logo with `npx tauri icon src/assets/logo.svg`.

## Privacy

The scan only talks to devices on the local network, with one exception. For each device found, AirSafe asks the computer's DNS server for the name registered to its address (reverse DNS). That server is usually the router, which may forward the question to the internet provider, or a public resolver if the computer is set to use one. Apart from these lookups, AirSafe sends nothing to the internet.

Between sessions it keeps a few things in the WebView's local storage: the language and theme, the report options, the checklist ticks and the devices you marked as known, identified by their IP address, Bluetooth address or Wi-Fi BSSID. It writes a report to your Downloads folder only when you ask for one.

## Credits

The interface uses IBM Plex Sans, IBM Plex Mono and Cormorant Garamond, all under the SIL Open Font License 1.1 (see `src/assets/fonts/OFL.txt`).

## License

AirSafe is released under the GNU General Public License v3.0 (see `LICENSE`).
AirSafe is an independent project by Undox. It is not affiliated with, endorsed by, or sponsored by Airbnb. Airbnb is a trademark of its respective owner.
