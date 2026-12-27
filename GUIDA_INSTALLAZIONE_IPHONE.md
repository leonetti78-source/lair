# LAIR (PWA) — Installazione su iPhone a 0 € + Apple Salute & Watch Ultra 3

Nessun Xcode, nessun abbonamento Apple Developer (0 €/anno), nessuna scadenza ogni 7 giorni.
**LAIR** gira in locale offline sul tuo iPhone a schermo intero con il **Logo A**, e sincronizza HRV, FC a riposo, Sonno e Workout dell'Apple Watch Ultra 3 tramite **Apple Comandi Rapidi**.

---

## Passo 1 — Pubblica GRATIS su GitHub Pages (2 minuti, una tantum)

1. Accedi a [github.com](https://github.com) (con il tuo account Google / GitHub) e crea un nuovo repository (es. `lair`, **Pubblico** per GitHub Pages gratuito — contiene solo il codice dell'app; **tutti i tuoi dati personali, carichi, storico e foto restano salvati solo sul tuo iPhone!**).
2. Carica i file di `LAIR-PWA` dal Terminale (oppure trascinandoli dal browser con *Add file → Upload files*):
   ```bash
   cd "/Users/tizianapaonessa/Documents/AI Antigravity/LAIR-PWA"
   git remote add origin https://github.com/leonetti78-source/lair.git
   git push -u origin main
   ```
3. Nel repository GitHub vai su **Settings → Pages**:
   - **Source**: *Deploy from a branch*
   - **Branch**: `main` → cartella `/ (root)` → **Save**.
4. Dopo ~60 secondi la tua app sarà online all'indirizzo:
   `https://leonetti78-source.github.io/lair/`

---

## Passo 2 — Installa LAIR sull'iPhone (10 secondi)

1. Apri `https://leonetti78-source.github.io/lair/` in **Safari** su iPhone.
2. Tocca il pulsante **Condividi** (quadrato con freccia verso l'alto) → **Aggiungi alla schermata Home**.
3. Conferma il nome **LAIR** → **Aggiungi**.
4. Ora hai **LAIR** sulla Home con il **Logo A**, a schermo intero e funzionante anche **offline** in palestra!

---

## Passo 3 — Crea il Comando Rapido «Sincronizza LAIR» per Apple Watch Ultra 3 (2 minuti)

Su iPhone apri l'app **Comandi (Shortcuts)** → **`+` (Nuovo comando)** → chiamalo esattamente **`Sincronizza LAIR`** e aggiungi queste 5 azioni:

1. **Trova campioni Salute**
   - Tipo: *Variabilità battito cardiaco* • Data fine negli ultimi `1` giorni • Ordina per *Data fine (più recente)* • Limite `1`.
2. **Trova campioni Salute**
   - Tipo: *Frequenza cardiaca a riposo* • Data fine negli ultimi `1` giorni • Ordina per *Data fine (più recente)* • Limite `1`.
3. **Trova campioni Salute**
   - Tipo: *Analisi sonno* • Data fine negli ultimi `1` giorni.
4. **Trova campioni Salute** *(opzionale, per fine allenamento)*
   - Tipo: *Energia attiva* • Data fine nelle ultime `2` ore.
5. **Apri URL**
   - URL: `https://leonetti78-source.github.io/lair/#sync?hrv=[Valore passo 1]&rhr=[Valore passo 2]&sleep=[Durata passo 3]&kcal=[Valore passo 4]`

> **Tip Apple Watch Ultra 3:** nelle impostazioni del Comando Rapido attiva **«Mostra su Apple Watch»** (o assegnalo al Tasto Azione / widget iPhone). Ogni volta che lo tocchi prima o dopo l'allenamento, **LAIR** aggiorna automaticamente HRV, FC riposo, Sonno, Kcal e ricalcola i consigli dello **Smart Coach (Atletica / Ibrido / Massa)**!

---

## Aggiungere le GIF degli esercizi
- **Opzione 1 (da iPhone)**: apri un esercizio in LAIR (o nella tab **Libreria**) e tocca **`+ Media`** per scegliere qualsiasi GIF/video/foto dal rullino (salvata permanentemente in offline su iPhone).
- **Opzione 2 (nel repository)**: metti i file `.gif` / `.mp4` dentro `LAIR-PWA/gifs/` con i nomi elencati in `gifs/README_GIFS.md` e fai `git push`.
