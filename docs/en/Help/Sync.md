# Setting up sync

Sync keeps your data the same across your devices, for example phone and computer. It is
optional; without it, DojoDay works fully on one device.

The data is stored on a WebDAV storage, for example a Nextcloud. It is encrypted on the device
before it is uploaded. The server receives no readable content. How that works is described
(in German) in [Security and encryption](../../Technik/Sicherheit.md).

## What you need

- The **WebDAV address** of a folder that already exists. For Nextcloud:
  `https://SERVER/remote.php/dav/files/USER/FOLDER`
- **User name** and **WebDAV password**. For Nextcloud an app password, not your login
  password.
- A **sync password** that encrypts your data. It is independent of the WebDAV password and
  must be at least 12 characters long.

On Linux, a keyring must also be running and unlocked, for example KWallet or GNOME Keyring.
DojoDay stores the credentials there.

## First device

1. **Settings** → **Sync** → **Create new (first device)**. If you chose a cloud storage with
   WebDAV for the backup during setup, the assistant offers this step right away; address and
   credentials are already filled in then.
2. Enter the address, user name, WebDAV password and the sync password twice.
3. **Create sync**.
4. DojoDay shows your **recovery key**.

> **Important:** Write down the recovery key and keep it separate from the device, for example
> printed or in a password manager. It is shown only this one time. With it you get to your data
> if you forget the password. **Without password and recovery key, the data on the server cannot
> be recovered.** Nobody, not even the operator of the server, can decrypt it then.

5. Check **I have written down the key safely.** and tap **Continue**.

## More devices

1. **Settings** → **Sync** → **Join an existing sync**. On a new device, choose **Connect with
   another device** in the assistant.
2. Enter the same address and credentials, plus the sync password or the recovery key.
3. **Join**.

## Day to day

Your own changes are uploaded right away; new ones from other devices are fetched about every 30
seconds while the app is open. Without a network you just keep working; syncing happens as soon
as there is a connection again. The icon at the top right of the main page shows the status.

## Problems

- **"The server cannot be reached"** on Android, although it runs in your home network: DojoDay
  lacks the permission for devices in the local network. Grant it in the Android settings of the
  app under "Permissions".
- **"The folder was not found on the server":** The folder must already exist. Watch upper and
  lower case.
- **"The system keystore is not available":** On Linux, enable and unlock KWallet or GNOME
  Keyring.

## Stopping

- **Stop on this device** removes credentials and keys from the device. The data stays on the
  device and on the server.
- **Delete data on the server** removes everything from the server. The other devices can no
  longer sync until you create the sync again. The data on the devices is kept.

If a device got lost, change the WebDAV password, delete the data on the server from another
device and create the sync again.
