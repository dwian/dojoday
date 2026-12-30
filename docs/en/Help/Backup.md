# Backup

DojoDay backs up your data regularly, so you can restore it after losing the device or the app.
Every backup is compressed and encrypted with your backup password. Whoever finds the files can't
read anything in them without the password, not even the provider of your cloud storage.

## Setting up

On first start, the assistant sets up the backup; later you find it under **Settings** →
**Backup**.

1. **Choose a target**, preferably in this order:
   - **Cloud storage with WebDAV**, for example Nextcloud, MagentaCLOUD, GMX, WEB.DE, HiDrive,
     Koofr or a Hetzner Storage Box. Address, user name and password are usually in the
     provider's help. The backups go into the folder `backup` there.
   - **Folder of a cloud app**: Many cloud storages without WebDAV (such as Dropbox, OneDrive,
     Google Drive, pCloud) have an app that makes the storage available as a folder.
   - **External medium**: NAS, external hard drive or USB stick.
   - **On this device**: only as a last resort. If the device gets lost or breaks, the backup is
     gone too.
2. Set a **backup password**, at least 12 characters. Use a different one than for sync and keep
   it in a password manager, for example KeePass. **Without the password, no backup can be
   opened.**

## Day to day

- The backup runs when the app starts, daily or weekly depending on the setting. You can switch
  off the automatic backup in the settings; the main page then reminds you.
- If the target can't be reached, for example without a network or because the USB stick is
  missing, DojoDay asks: **Try again**, **Change target** or **Later**.
- DojoDay cleans up old backups by itself: it keeps the last 7 days, 4 weeks and 6 months.
- **Back up now** creates a backup right away, **Save as file …** puts a copy in a place of your
  choice.

## Restoring

For the case that your data is lost, for example on a new device or after deleting the app:

- **On first start:** choose **Restore a backup** in the assistant. You enter the target where
  your backups are, and the password; then you choose a backup from the target or from a file.
- **Later:** **Settings** → **Backup** → **Restore**.

Existing data is kept; only what is missing is added. To return to an earlier state, there is the
[time machine](Time-Machine.md).

The detailed rules are in [Backup](../Features/Backup.md).
