# Pratikar Android Phone Manual QA Checklist (10 December Demo)

Test on a real Android phone (Chrome, 360px+ portrait viewport) before the 10 December demo and assessment.

## 1. Install (Normal & Notes)
- [ ] Open the app URL in Android Chrome.
- [ ] In **Settings -> Advanced -> Install app**, verify both install options appear (**Install as Pratikar** and **Install as Notes**).
- [ ] Install as **Pratikar** -> verify home screen icon is the blue rounded square with white shield/check mark and name `Pratikar`.
- [ ] Install as **Notes** -> verify home screen icon is the yellow paper notepad and name `Notes`.

## 2. Offline Use
- [ ] Enable **Airplane Mode** (Wi-Fi and mobile data OFF).
- [ ] Launch the installed app from the home screen.
- [ ] Verify it loads cleanly, including Marathi (`मराठी`) and Hindi (`हिन्दी`) fonts, with zero network errors.
- [ ] Hard-reload / close and reopen while still offline -> verify app still loads.

## 3. Private Space, Sample Data & Guided Path
- [ ] Pick **English**, then tap **My cases** -> create a 6+ character passcode.
- [ ] Verify **Home** shows `Last backup: never` and **Back up now**.
- [ ] Under **Settings -> Advanced**, tap **Try with sample data** -> verify a clearly labelled fake demo case loads.
- [ ] Tap **Erase sample data** -> verify the fake demo case is removed.
- [ ] Tap **I need help now** -> complete Steps 1–5 (including pasting a link so the app auto-detects, copying the removal request, and seeing `"You are done. Here is what happens next."`).
- [ ] Return to **Home** -> verify the dismissible **Save a backup** reminder card appears, then tap **Dismiss** and confirm it stays hidden.

## 4. Quick Capture (Audio, Photo, Video) & Lock
- [ ] Tap **Lock** in the top bar -> verify immediate return to the lock screen.
- [ ] On the lock screen, record **Audio** (stop after 5s), capture a **Photo**, and record **Video** (stop after 5s).
- [ ] Verify **Saved** confirmation appears and recordings do **not** appear in the phone's Gallery / Downloads.
- [ ] Unlock with your passcode -> go to **More -> Recordings** -> verify all 3 recordings appear, play/view, and can be moved to a case or deleted.

## 5. Proof List, PDF Summary & Backup
- [ ] Open a case -> add a proof entry -> tap **Check proof timeline** -> verify `"Proof timeline is intact"`.
- [ ] Open **Case & Evidence Summary** -> tap Print / Save as PDF -> verify clean black-on-white A4 layout with blue headings and no clipped text.
- [ ] Open **Settings -> Backup** -> export a `.dat` backup with a backup password -> verify `Last backup: today` on Home.
- [ ] Test **Import backup** (wrong password shows clear error; right password restores).

## 6. Notes Mode (Wrong vs Right Passcode)
- [ ] Launch the installed **Notes** app (or visit `#/notes`).
- [ ] Verify warm cream/yellow Notes look, `"Create a passcode"` / `"Locked notes"`, and **zero** Pratikar words, teal/blue Pratikar branding, or recording counts.
- [ ] Record a **Voice note** -> verify only `"Saved"` appears.
- [ ] Enter a **wrong passcode** -> verify the realistic **Notes** app opens with 12 sample notes, folders, search, checklists, and **no error message**; verify no real Pratikar data is visible.
- [ ] Tap **Lock** in Notes -> verify return to `"Locked notes"`.
- [ ] Enter the **real passcode** -> verify Pratikar opens and **More -> Recordings** contains the Voice note.

## 7. Safer Emergency Delete & Auto-Lock
- [ ] Leave app idle or switch apps -> verify auto-lock returns to the lock screen.
- [ ] Open **Settings -> Emergency delete** -> verify **Cancel** has default focus and **Back up first** is shown.
- [ ] Press and hold **Hold 3s to delete** for 1 second and release -> verify nothing is deleted.
- [ ] Press and hold **Hold 3s to delete** for 3 full seconds -> verify reset to first-run screen, then create a new passcode and verify **Lock** and page reload work.

## 8. Marathi & Hindi Screens
- [ ] Switch language to **मराठी (Marathi)** -> check Home, Guided Path, Settings, and Notes app for clipped text or overflow.
- [ ] Switch language to **हिन्दी (Hindi)** -> check Home, Guided Path, Settings, and Notes app for clipped text or overflow.
