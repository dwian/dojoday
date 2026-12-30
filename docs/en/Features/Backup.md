# Backup

The backup serves **recovery after complete data loss or with damaged data**, for example when the
device gets lost and no sync is set up, or the server fails. Later it will also protect against
the consequences of the planned consolidation of old data. Returning to an earlier state, on the
other hand, is done with the [time machine](Time-Machine.md); it requires a backup to be set up.

## Setup assistant

On first start (no salutation chosen yet), an assistant guides through the setup
(`src/routes/setup`). The backup is **mandatory** on every path, while motivation is still fresh.
A step indicator shows how many steps are still to come.

1. **Welcome.** Three paths:
   - **Start fresh.**
   - **Restore a backup** (after data loss, see [Restoring](#restoring)).
   - **Connect with another device:** first join the existing
     [sync](../../Technik/Synchronisation.md) (in German), then continue as below.
2. **Backup target.** The assistant explains that every backup is compressed and encrypted and
   that the storage location can't read any content. The choices are, in this order:
   - **Cloud storage with WebDAV** with examples of common providers (see [Providers](#providers)).
   - **Folder of a cloud app:** many providers without WebDAV have an app that makes the storage
     available as a folder (for example pCloud Drive, Dropbox, OneDrive).
   - **External medium:** NAS, external hard drive or USB stick.
   - **On this device**, with the clear note that this doesn't protect against loss or failure of
     the device.

   When restoring, it is the target where the previous backups are.
3. **Backup password** (see [Encryption](#encryption)); when restoring, the password of the
   previous backups.
4. Only when restoring: **choose a backup** (from the target or from a file) and take it over.
5. **Sync:** if the target is a cloud storage with WebDAV and sync isn't set up yet, the assistant
   offers to set it up with the same credentials or to join an existing one. Skipping is possible.
6. **Calendar:** optionally the connection via CalDAV (see [Calendar](Calendar.md)).
7. **Salutation** (see [Salutation](Salutation.md)), unless it already came with the backup or
   the sync.

At the end the assistant creates the first backup. If that fails, it offers **Try again**,
**Change target** or **Back up later**. If the app is closed in the middle of the assistant after
the salutation is already set (for example via sync), it starts on the main page next time; there
a note reminds of the missing backup.

## Settings

The backup can be changed in the settings at any time:

- **Target:** the same four options as in the assistant.
- **Cycle:** daily or weekly.
- **Switch off the automatic backup.** By default it is on. If it is off, the main page shows a
  permanent note.
- **Back up now**, **Save as file …** (to a freely chosen place) and **Restore**.
- The [time machine](Time-Machine.md) is under **Advanced settings**.

## Flow

- A backup is due when the app starts: in the daily cycle once per calendar day, in the weekly
  cycle seven days after the last one. If the last backup is in the future (clock set back), it
  is due as well.
- If the target can't be reached (no network, USB stick not plugged in), the app asks:
  **Try again**, **Change target** or **Later** (again on the next start).
- **Rotation:** the last 7 daily, 4 weekly and 6 monthly backups are kept; the app deletes older
  ones after a successful new backup. Days, weeks and months that have a backup are counted; the
  newest one of each is kept. With the weekly cycle, the daily ones are dropped. Other files in
  the target stay untouched.

## Format

- Content: all [events](../../Technik/Ereignisse.md) (in German) of the database, serialized as
  JSON, plus format version, timestamp and app version. Device-specific data (device ID, sync
  state, credentials, display mode) is not included.
- The JSON is compressed and then **always encrypted**, with the same methods as the log files
  (see [Security](../../Technik/Sicherheit.md), in German).
- File name with the timestamp in UTC, for example `dojoday-20261227T013509Z.backup`, in the
  cloud storage in the subfolder `backup/`.
- If a single event is faulty, the whole backup is rejected instead of being restored partially.

## Encryption

A backup must be possible to open after complete data loss, that is without the old device. It is
therefore encrypted with its own **backup password**, separate from the sync password:

- The assistant recommends choosing a different password than for sync. It doesn't enforce it.
- It recommends storing the password in a password manager, for example KeePass, which can also
  open its database via WebDAV.
- On the device, the password is stored in the keystore, so that automatic backups run without
  asking. When restoring on a new device, it is asked for.
- Without the backup password, a backup can't be opened. There is no recovery key for it.

## Restoring

Restoring is meant for the case that **data is lost** (new device, deleted app, damaged database).
The events of the backup are taken over; what already exists stays unchanged. This is also the
path behind "Restore a backup" in the assistant. The backup can be opened from the backup target
or from a file, in both cases with the backup password.

Limitation with sync: sync only uploads events that the device itself created. If a new device
restores a backup, the events of the old device reach the other devices only if the old device
had already uploaded them itself. Since most people use only one device, this is only documented
for now.

## Providers

Cloud storages with WebDAV that the assistant can name[^cryptomator]:

| Provider | Note |
| --- | --- |
| Nextcloud, ownCloud | own server or hoster |
| MagentaCLOUD (Telekom) | separate protocol password needed |
| GMX MediaCenter, WEB.DE Online-Speicher[^gmx] | |
| HiDrive (Strato, IONOS) | |
| Koofr | separate app password needed |
| kDrive (Infomaniak) | not in the free plan |
| Hetzner Storage Box[^hetzner] | |

Without WebDAV, but with an app that provides a folder: Google Drive, OneDrive, Dropbox, iCloud,
pCloud. Since 2022 pCloud offers WebDAV only in paid plans and, according to its support, doesn't
officially support it[^pcloud]; the assistant recommends the app's folder there. Box has
discontinued WebDAV[^awesome].

## Android

On Android, Tauri's dialog plugin can't choose a folder, and the file system plugin is limited to
the app folder. The local plugin `plugins/folder` (Kotlin, Storage Access Framework) therefore
takes care of choosing folders, file access as well as export and import. Through this picker,
cloud apps, SD cards and USB sticks also offer folders; whether a particular cloud app supports
writing has to be tested case by case.

[^cryptomator]: Cryptomator: [Supported Cloud Services](https://docs.cryptomator.org/misc/supported-cloud-services/)
[^gmx]: ubuntuusers.de: [webdav und GMX](https://forum.ubuntuusers.de/topic/webdav-und-gmx-2/); digital-cleaning.de: [Dateimanager Nemo, NAS und Cloud-Dienste](https://digital-cleaning.de/index.php/mehr-machen-mit-linux-mint-teil-7-dateimanager-nemo-nas-und-cloud-dienste/) (both in German)
[^hetzner]: Hetzner: [Storage Box](https://www.hetzner.com/storage/storage-box/)
[^pcloud]: Zotero Forums: [pcloud ending webdav support for free plan](https://forums.zotero.org/discussion/94430/pcloud-ending-webdav-support-for-free-plan); Duplicacy Forum: [pCloud webdav experience](https://forum.duplicacy.com/t/pcloud-webdav-experience/7293)
[^awesome]: [awesome-webdav](https://github.com/fstanis/awesome-webdav)
