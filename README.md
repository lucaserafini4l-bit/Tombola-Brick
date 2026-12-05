# 🎉 Tombola del Trece – 30 anni

Tombola in tempo reale con **90 figure** (una per ogni nome della lista "Giochi del Trece"), tabellone,
**30 schede stampabili** e schede **generate a caso sul telefono** di chi scansiona il QR code.

Sito statico: funziona su GitHub Pages, senza server e senza account.

## Come si gioca

1. Pubblica il sito (vedi sotto) e apri **`host.html`** sul PC/tablet del banco.
2. Mostra il **QR code** che compare nel banco: ogni giocatore lo scansiona e riceve **una scheda casuale** (3 righe × 5 figure, ognuna col suo numero in alto a destra).
3. Il banco preme **ESTRAI** (o attiva l'estrazione automatica): il numero compare in tempo reale su tutti i telefoni, le figure uscite si illuminano e il banco legge ad alta voce numero + nome.
4. Quando un giocatore fa ambo/terno/quaterna/cinquina/tombola il pulsante sul suo telefono si accende: lo preme e il banco vede la chiamata **già verificata** (✅ valido / ❌ non valido).
5. Nel banco la sezione **👥 Giocatori** mostra in tempo reale chi è entrato (nome, scheda, quanti numeri usciti sulla sua scheda e premio raggiunto). Il tabellone mostra il contatore e i nomi.
6. **`tabellone.html`** è la vista da proiettore (griglia 10×9 con le 90 figure, quelle uscite illuminate).
7. **`schede.html`** mostra le **30 schede** nel formato classico 3×9 pronte per la stampa (A4 orizzontale, 2 per foglio / Salva come PDF). Dal telefono si possono scegliere anche loro (⚙️ → "scegli una delle 30 schede").

## Pagine

| Pagina | A cosa serve |
| --- | --- |
| `index.html?room=TRECE30` | App giocatore (il QR punta qui) |
| `host.html` | Banco: estrazione, QR, verifica premi, nuova partita |
| `tabellone.html` | Tabellone da proiettore (segue la stanza in tempo reale) |
| `schede.html` | Le 30 schede stampabili |
| `qr.html` | Manifesto con il QR code da stampare/proiettare |
| `qr/locandina-tombola-trece.png` | Locandina pronta da inoltrare nel gruppo (stanza TRECE30); rigenerabile con `node tools/make_qr.js && python tools/make_qr_png.py` |

## Tempo reale senza server

Il banco pubblica i numeri su un topic pubblico di [ntfy.sh](https://ntfy.sh) (`tombola-trece-<stanza>`); i telefoni lo ascoltano via SSE.
Chi entra in ritardo riceve lo storico automaticamente. Il codice stanza si cambia dal banco (default `TRECE30`).
Presenza giocatori: ogni telefono invia **un solo** messaggio `hello` all'ingresso (e se cambia nome/scheda), mai battiti continui, per restare nei limiti anonimi di ntfy (250 messaggi/giorno per IP). Per questo l'elenco mostra chi è *entrato*, non chi ha il telefono acceso in questo istante.
È un gioco tra amici: chiunque conosca il codice stanza può leggere i numeri usciti, nient'altro.

## Le figure

- `data/names.json` – i 90 nomi (dal Google Doc "Giochi del trece", n. 37 mancante → **"Il Trentenne"**) con il prompt usato per generare ogni immagine.
- `images/NN.jpg` – le 90 immagini (01.jpg … 90.jpg), create con Higgsfield partendo dalle foto di riferimento.
  Finché un'immagine manca, l'app mostra un segnaposto con emoji e nome: tutto funziona comunque.
- Il numero in alto a destra e il nome sono sovrapposti dall'app (testo sempre nitido, mai dentro l'immagine).

## Ricostruire i dati

```bash
python tools/make_data.py     # rigenera data/names.json (nomi + prompt)
node tools/make_cards.js 30   # rigenera data/cards.json (30 schede valide, tutti i 90 numeri coperti)
```

Le schede rispettano le regole classiche: 15 numeri, 5 per riga, 1–3 per colonna, colonne per decina (1‑9, 10‑19 … 80‑90).

## Pubblicare su GitHub Pages

*Settings → Pages → Deploy from a branch → `main` / root.* Il sito sarà su `https://<utente>.github.io/<repo>/`
e il banco genera il QR code in automatico con l'indirizzo giusto.

## Licenze

QR code: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT) in `js/qrcode.js`.
