# Restoring a backup

Backups run on GitHub: text only every Monday (kept 90 days), everything with pictures on the 1st of each month (kept 62 days, so about two copies). Each file is locked with `age`. Only your private key (in your password manager) opens it.

You need: `age` installed, the private key saved to a file on your computer (for example `~/backup-key.txt`, and delete it afterwards), and a Sanity token with the Editor role.

## Steps

1. **Download.** On GitHub open the repo, then Actions, then the "Backup (full)" or "Backup (text)" run you want. Under Artifacts download the zip and unzip it. Inside is a file ending in `.tar.gz.age`.
2. **Make an empty dataset.** In Sanity (sanity.io/manage, Datasets) create a new dataset, for example `restore-test`. Never restore into `production`; the script refuses to.
3. **Restore.** In a terminal in the repo, with the token typed in for this one command:

   ```
   SANITY_AUTH_TOKEN=<editor token> npm run restore -- path/to/full-2026-01-01.tar.gz.age restore-test --identity ~/backup-key.txt
   ```

   The script first counts what is in the target dataset and stops if it is not empty. Then it unlocks the file into a private temporary folder, imports it, and deletes the unlocked copy.
4. **Check counts.** Compare the number of documents by type in the restored dataset with `production` (in Vision: `count(*[_type == "job"])`, and the same for each type). They should match. A text-only backup has no pictures, so pictures will be missing by design.
5. **Tidy up.** Delete the test dataset and the key file when you are done.

To bring the live site back from a backup, restore into a fresh empty dataset, check it, then point the site at it (or import into the emptied production dataset by hand with the Sanity command line).

## Restore test log

A backup is only real once a restore has been proven. Fill this in after the first real restore (Task 4, Step 6), and repeat it now and then.

- Date:
- Backup file used:
- Target dataset:
- Counts matched production (yes/no):
- Notes:
