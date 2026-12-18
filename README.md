# Line of Contact

A squad shooter: Frontline, Zombies, City and Battle Royale. Play solo with bots, or squad up with friends over the internet (PC to PC, the squad leader hosts).

## Download (Windows)

Get **Line-of-Contact-Setup.exe** from the [Releases](../../releases) page and run it. It installs for your Windows user (no admin needed), adds **Line of Contact** to the Start menu and, if you want, the desktop. Uninstall it from **Settings → Apps**.
If Windows says "Windows protected your PC", click **More info → Run anyway**. Allow it through the firewall when asked so friends can connect.

## Download (Mac)

From the [Releases](../../releases) page, get the zip for your Mac:
- **Line-of-Contact-Mac-AppleSilicon.zip** for Macs with an M1, M2, M3 or M4 chip (most Macs from 2021 on).
- **Line-of-Contact-Mac-Intel.zip** for older Intel Macs.

Not sure? Apple menu → **About This Mac**: it shows "Chip: Apple M…" or "Processor: Intel".

1. Double-click the zip to unzip it, then drag **Line of Contact** into your **Applications** folder.
2. Double-click it. macOS says it can't check the app for malicious software, because the game isn't registered with Apple. Click **Done** (or **OK**).
3. Open **System Settings → Privacy & Security**, scroll down to "Line of Contact was blocked", click **Open Anyway** and confirm with your password. (On older macOS you can instead right-click the app and choose **Open**.)
4. Allow the microphone if you want squad voice chat, and allow incoming network connections if asked.

You only do steps 2-3 once. Shortcuts on Mac: **Ctrl ⌘ F** fullscreen, **⌘ R** reload, **⌘ Q** quit.

Windows and Mac players can play together.

The launcher keeps the game up to date by itself.

## How updates work

The app checks this repository when it starts (and every 15 minutes while running):

| File | What it is |
|---|---|
| `game/version.json` | The newest version number, e.g. `{"version":33}` |
| `game/index.html` | The whole game in one file |
| `game/notes.json` | Patch notes shown in the launcher |

If `version.json` is higher than what a player has, the launcher downloads `game/index.html` before PLAY. To ship an update, replace those three files and raise the version number. Players on different versions can't squad up, and the FRIENDS list says who needs to update.

This repository must stay **public** so the app can download updates without a password.

## Play in a browser (web version)

The game also runs as a website on a free Cloudflare Worker (`wrangler.jsonc` and `server/worker.js`). The same Worker:

- serves the game from the `game/` folder, so anyone can play without downloading (phones and tablets get touch controls), and
- runs the game's own connection server at `/peerjs`. It introduces players' games to each other and makes sure only one player online holds each username. Game traffic still goes straight between players, so the Worker does very little work.

Set it up once: Cloudflare dashboard → **Workers & Pages** → **Create** → **Import a repository** → pick this repository → **Deploy**. After that, every push to `main` updates the website automatically, the same way the desktop app updates.

Web players and desktop players can play together once `LOC_SIGNAL` in the game is set to the Worker's address, so everyone uses the same connection server.

## Online privacy (IP hiding)

By default all online play goes through the game's Cloudflare Worker (`/relay` in `server/worker.js`):
each player's game keeps one connection to the Worker, which passes game messages and voice on to the
right players. Players only ever see Cloudflare's address, never each other's home IP.

- Players can turn it off in **Settings → Hide my IP online** to connect directly (player to player).
- If the relay can't be reached, the game connects directly instead and says so in the Friends panel.
- On Cloudflare's free plan the relay covers roughly 30 player-hours of matches a day (lobby time barely
  counts). If the daily limit is reached it stops until the next day; the free plan never charges.

`relay/worker.js` is an older, unused helper for Cloudflare's paid TURN service.

## Source for the app

`app/` holds the desktop app (Electron 33): `main.js` (windows and updater), `preload.js`, `launcher.html`, `package.json`, `icon.png`. `build/` has the Windows installer script (`installer.nsi`, built with NSIS), `stamp.js` (puts the icon into the exe), `icon.ico`, and `pack.js` / `packmac.js` (build the Windows and Mac apps; `icon.icns` is the Mac icon). To build it yourself, put `game/index.html`, `game/version.json` and `game/notes.json` into `app/`, then:

```bash
npm install --save-dev electron@33 @electron/packager
npx @electron/packager app "Line of Contact" --platform=win32 --arch=x64 --asar --executable-name=LineOfContact
```
