# Dokmio releases

This repository holds Dokmio's Windows installers and the signed files Dokmio uses to update
itself. It has no source code: Dokmio is closed source, and using it is covered by the
license shipped with the installer.

## Install

1. Open the [latest release](https://github.com/rhit-nayeems/dokmio-releases/releases/latest)
   and download `Dokmio-Setup-<version>.exe`.
2. Check the file before you run it. In PowerShell, in the folder you downloaded it to:

   ```powershell
   Get-FileHash .\Dokmio-Setup-<version>.exe -Algorithm SHA256
   ```

   The `Hash` it prints must match the SHA-256 on the release page (also in
   `SHA256SUMS.txt`). If it doesn't, delete the file and tell us.
3. Run the installer. It installs for your Windows account and needs no administrator
   prompt.

### "Windows protected your PC"

The beta installer isn't code-signed yet, so Windows SmartScreen warns on first run. After
checking the SHA-256 above, choose **More info**, then **Run anyway**. If Windows Smart App
Control is on, it blocks unsigned installers outright.

## Updates

Once installed, Dokmio checks this page about once a day and asks before it installs a
newer release. It installs only a release whose files are signed with Dokmio's own key and
whose installer matches that signature, so a changed or fake file here is ignored. Set the
environment variable `DOKMIO_NO_UPDATE_CHECK=1` to turn the check off.

## What each release contains

| File | What it is |
| --- | --- |
| `Dokmio-Setup-<version>.exe` | The Windows installer |
| `SHA256SUMS.txt` | The installer's SHA-256, to check by hand |
| `latest.json` | Version, download address, size and SHA-256, read by Dokmio's updater |
| `latest.json.sig` | Ed25519 signature over `latest.json` |

## Problems

Tell the person who invited you to the beta, with your Windows version and Dokmio version
(**Settings → About**).
