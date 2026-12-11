# Line of Contact

A squad shooter: Frontline, Zombies, City and Battle Royale. Play solo with bots, or squad up with friends over the internet (PC to PC, the squad leader hosts).

## Download (Windows)

Get **Line-of-Contact-Setup.exe** from the [Releases](../../releases) page and run it. It installs for your Windows user (no admin needed), adds **Line of Contact** to the Start menu and, if you want, the desktop. Uninstall it from **Settings → Apps**.
If Windows says "Windows protected your PC", click **More info → Run anyway**. Allow it through the firewall when asked so friends can connect.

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

## Source for the app

`app/` holds the desktop app (Electron 33): `main.js` (windows and updater), `preload.js`, `launcher.html`, `package.json`, `icon.png`. `build/` has the installer script (`installer.nsi`, built with NSIS), `stamp.js` (puts the icon into the exe) and `icon.ico`. To build it yourself, put `game/index.html`, `game/version.json` and `game/notes.json` into `app/`, then:

```bash
npm install --save-dev electron@33 @electron/packager
npx @electron/packager app "Line of Contact" --platform=win32 --arch=x64 --asar --executable-name=LineOfContact
```
