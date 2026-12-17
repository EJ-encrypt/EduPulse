# EduPulse School Server Guide

EduPulse runs on one computer in the lab (the **server**). The other computers open
it in a web browser over the school's own network. No internet is needed.

## What you need

- **Server:** a 64-bit Windows 10 or 11 computer with at least 4 GB of memory
  (8 GB is better). It must be switched on whenever students use EduPulse.
- **A Wi-Fi router** (or a network switch and cables). It doesn't need internet.
- **The lab computers** connected to that router, by Wi-Fi adapter or cable.
- **A USB flash drive** that stays plugged into the server, for backups.
- **A UPS** (backup battery) for the server, strongly recommended. A power cut while
  the database is saving can damage it.

## First-time setup (about 10 minutes)

1. Copy the whole **EduPulse-Server** folder to the server's C: drive and rename it
   **C:\EduPulse**. It must not be on the Desktop or in Documents.
2. Open C:\EduPulse and double-click **Set up EduPulse**. Click **Yes** when Windows
   asks for permission.
3. Wait for "EduPulse is running". It lists the address students will use, such as
   `http://192.168.1.10`.
4. **Give the server a fixed address.** In the router's settings page, find
   "DHCP reservation" (sometimes "address reservation" or "static lease") and reserve
   the server's current address. Otherwise the address can change and students won't
   find the site.
5. **Prepare the backup USB drive.** Plug it into the server, double-click
   **Back up EduPulse now** on the desktop, and answer **y** when asked to use the
   drive. Leave the drive plugged in.
6. On the server, double-click **Open EduPulse** on the desktop, click **Register**,
   and create the school and the administrator account. Then add classes, subjects,
   teachers and students from the admin dashboard.
   **Student passwords are shown only once, when each student is created.** Write
   them down or print them.
7. On one lab computer, open the browser, type the server's address, and log in as a
   student to check it works.

## Every school day

- **Turn the server on.** EduPulse starts by itself in about a minute.
- Students open the browser and go to the server's address. Bookmark it on each
  lab computer.
- Shut the server down normally at the end of the day (Start, Power, Shut down).
  Don't just switch it off at the wall.

Backups run automatically every day at 12:30, or as soon as the server is on after
that time. Each backup is saved on the server and copied to the USB drive.

## Desktop shortcuts on the server

| Shortcut | Use it to |
|---|---|
| **Open EduPulse** | Open the site on the server itself. |
| **EduPulse status** | Check everything is running, see the address for students, and see when the last backup was made. |
| **Restart EduPulse** | Fix the site when it stops responding. |
| **Back up EduPulse now** | Make an extra backup, e.g. before a big change. |

## When something goes wrong

| Problem | What to do |
|---|---|
| Students can't open the site | On the server, open **EduPulse status**. If it shows FAIL, use **Restart EduPulse**. If everything is OK, check the lab computer is connected to the same router and is using the address shown in the status window. |
| The address stopped working | The server's address changed. Check **EduPulse status** for the new one, then set the reservation on the router (setup step 4). |
| The site is slow | Close other programs on the server. Make sure it isn't also being used as a lab computer during lessons. |
| "Last backup" shows FAIL | Make sure the USB drive is plugged in, then use **Back up EduPulse now**. |
| Data was deleted by mistake | In C:\EduPulse, double-click **Restore a backup** and choose a backup from before the mistake. Your current data is backed up first, so this can be undone. |

Log files are in **C:\EduPulse\logs** if more detail is needed (supervisor.log, api.log,
web.log, backup.log).

## Past BECE questions for Practice

Each time EduPulse starts, it loads the past questions that ship with it, so
updates that include new questions appear without extra steps. The school
administrator can also upload the school's own questions under
**Past Questions** in the admin menu (a CSV from Excel, or a JSON file).

The bundled BECE-style sample questions are not from real papers, so they are
not loaded. To load them for a trial, add `LOAD_SAMPLE_QUESTIONS=1` to
`config\edupulse.env` and use **Restart EduPulse**.

## Updating EduPulse

1. Make a backup with **Back up EduPulse now**.
2. Replace the **app** folder in C:\EduPulse with the **app** folder from the new
   package. Don't touch **config**, **data** or **backups**.
3. Use **Restart EduPulse**. Any database changes are applied automatically.

## Moving to the internet later

The same EduPulse runs online. Moving means copying a backup into the online database
and giving students the new web address. No data is lost and nothing needs to be
re-entered.

## Removing EduPulse

Double-click **Remove EduPulse** in C:\EduPulse. It removes the service, startup tasks
and shortcuts, and keeps the data and backups.
