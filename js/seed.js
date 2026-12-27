// Catalogo iniziale LAIR: 28 esercizi (18 delle 2 schede + 10 fondamentali extra)
// e le 2 sessioni precaricate complete di guide passo-passo "Come farlo bene".

window.LAIR_ENUMS = {
  TRAINING_GOALS: [
    {
      id: 'athletic',
      name: 'Atletica & Forza',
      short: 'Atletica',
      subtitle: 'Qualità esecutiva, esplosività, freschezza neurale (HRV prioritaria)',
      color: '#58B4D1'
    },
    {
      id: 'balanced',
      name: 'Ibrido',
      short: 'Ibrido',
      subtitle: 'Equilibrio tra forza funzionale, condizionamento e volume',
      color: '#EAECEF'
    },
    {
      id: 'hypertrophy',
      name: 'Massa Muscolare',
      short: 'Massa',
      subtitle: 'Sovraccarico progressivo, volume controllato e tempo eccentrico',
      color: '#E87A24'
    }
  ],
  BLOCK_TYPES: {
    warmup:   { label: 'Riscaldamento', color: '#E5A93B' },
    mobility: { label: 'Mobilità',      color: '#58B4D1' },
    strength: { label: 'Forza',         color: '#E87A24' },
    circuit:  { label: 'Circuito',      color: '#E04F45' },
    cooldown: { label: 'Defaticamento', color: '#8CB8E0' }
  },
  CATEGORIES: [
    { id: 'legs',     label: 'Gambe & Glutei',          short: 'Gambe' },
    { id: 'pull',     label: 'Tirata & Dorso',          short: 'Tirata' },
    { id: 'push',     label: 'Spinta & Spalle',         short: 'Spinta' },
    { id: 'core',     label: 'Core & Anti-Rotazione',   short: 'Core' },
    { id: 'mobility', label: 'Mobilità',                short: 'Mobilità' },
    { id: 'power',    label: 'Potenza / Esplosività',   short: 'Potenza' },
    { id: 'cardio',   label: 'Cardio & Condizionamento', short: 'Cardio' }
  ],
  EQUIPMENT: [
    { id: 'bodyweight',    label: 'Corpo Libero' },
    { id: 'dumbbell',      label: 'Manubri (DB)' },
    { id: 'kettlebell',    label: 'Kettlebell (KT)' },
    { id: 'cable',         label: 'Cavi / Puleggia' },
    { id: 'machine',       label: 'Macchina / EGYM' },
    { id: 'medball',       label: 'Palla Medica' },
    { id: 'bandOrBox',     label: 'Elastico / Box / Sbarra' },
    { id: 'cardioMachine', label: 'Cardio / Treadmill' }
  ]
};

window.LAIR_SEED = (function () {
  function buildLibrary() {
    return [
      {
        id: 'lib-treadmill-warmup',
        name: 'Camminata su Treadmill',
        category: 'cardio',
        equipment: 'cardioMachine',
        setsCount: 1,
        metricMode: 'duration',
        targetReps: 0,
        isUnilateral: false,
        durationSeconds: 360,
        defaultWeightKg: 0,
        restSeconds: 0,
        roundLabels: [],
        guidePosture: 'Busto eretto, sguardo avanti (non sui piedi), spalle rilassate e lontane dalle orecchie. Non appoggiarti ai corrimano.',
        guideTrajectory: 'Passo fluido con rullata completa tallone-avampiede e oscillazione naturale delle braccia a 90°. Imposta velocità 5–6 km/h e pendenza 2–4% per attivare glutei e polpacci.',
        guideBreathing: 'Respirazione nasale regolare e ritmica (es. 3 passi inspiro, 3 passi espiro) per restare in Zona 1–2.',
        guideCommonMistakes: 'Aggrapparsi alle maniglie laterali, fare falcate troppo lunghe impattando sul tallone rigido, partire subito a ritmo troppo alto.',
        personalNotes: 'Velocità consigliata 5,5 km/h – pendenza leggera 2-3%.',
        mediaAssetName: 'treadmill_camminata.gif'
      },
      {
        id: 'lib-treadmill-cooldown',
        name: 'Camminata su Treadmill (Defaticamento)',
        category: 'cardio',
        equipment: 'cardioMachine',
        setsCount: 1,
        metricMode: 'duration',
        targetReps: 0,
        isUnilateral: false,
        durationSeconds: 300,
        defaultWeightKg: 0,
        restSeconds: 0,
        roundLabels: [],
        guidePosture: 'Postura morbida e decontratta, spalle basse, sguardo avanti, braccia libere di oscillare naturalmente.',
        guideTrajectory: 'Camminata lenta in piano (3,5–4,5 km/h, pendenza 0%) riducendo progressivamente la frequenza cardiaca sotto i 110–115 bpm.',
        guideBreathing: 'Respirazione parasimpatica lenta: inspira 4 secondi dal naso, espira 6–8 secondi dolcemente dalla bocca per accelerare il recupero HRV.',
        guideCommonMistakes: 'Fermarsi di colpo dopo il circuito ad alta frequenza cardiaca, guardare lo smartphone piegando la cervicale.',
        personalNotes: 'Obiettivo: riportare la FC in Zona 1 prima di chiudere il workout su Apple Watch.',
        mediaAssetName: 'treadmill_defaticamento.gif'
      },
      {
        id: 'lib-mob-caviglia-anca',
        name: 'Mob caviglia/anca',
        category: 'mobility',
        equipment: 'bodyweight',
        setsCount: 3,
        metricMode: 'reps',
        targetReps: 8,
        isUnilateral: true,
        durationSeconds: 0,
        defaultWeightKg: 0,
        restSeconds: 15,
        roundLabels: [],
        guidePosture: 'Posizione di affondo in mezzo inginocchiamento (half-kneeling), piede anteriore completamente piatto a terra, busto eretto e gluteo della gamba posteriore leggermente attivo.',
        guideTrajectory: 'Spingi dolcemente il ginocchio anteriore in avanti oltre la punta del piede (mantenendo il tallone ben incollato a terra) aprendo contemporaneamente l\'anca posteriore. Mantieni 1–2s in massima escursione e torna.',
        guideBreathing: 'Espira lentamente mentre avanzi nella fase di allungamento, inspira tornando alla posizione iniziale.',
        guideCommonMistakes: 'Sollevare il tallone anteriore da terra, inarcare la zona lombare invece di flettere caviglia e distendere l\'ileopsoas, forzare con rimbalzi bruschi.',
        personalNotes: '3 giri in sequenza con 90/90 e World stretch.',
        mediaAssetName: 'mob_caviglia_anca.gif'
      },
      {
        id: 'lib-90-90',
        name: '90/90',
        category: 'mobility',
        equipment: 'bodyweight',
        setsCount: 3,
        metricMode: 'reps',
        targetReps: 8,
        isUnilateral: true,
        durationSeconds: 0,
        defaultWeightKg: 0,
        restSeconds: 15,
        roundLabels: [],
        guidePosture: 'Seduto a terra con entrambe le ginocchia flesse a 90°: gamba anteriore in rotazione esterna, gamba posteriore in rotazione interna. Schiena alta (usa le mani dietro solo se necessario all\'inizio).',
        guideTrajectory: 'Ruota le ginocchia da un lato all\'altro passando sul tallone, cercando di mantenere la colonna dritta e controllare la transizione d\'anca senza slanci.',
        guideBreathing: 'Inspira al centro, espira ruotando le anche e scendendo leggermente in avanti sulla tibia anteriore se comodo.',
        guideCommonMistakes: 'Arrotondare completamente la schiena, lasciar scivolare i piedi troppo vicino al bacino perdendo gli angoli di 90°, eseguire frettolosamente.',
        personalNotes: 'Prova gradualmente a staccare le mani da terra per migliorare il controllo attivo.',
        mediaAssetName: 'hip_90_90.gif'
      },
      {
        id: 'lib-world-stretch',
        name: 'World stretch elastico',
        category: 'mobility',
        equipment: 'bandOrBox',
        setsCount: 3,
        metricMode: 'reps',
        targetReps: 10,
        isUnilateral: true,
        durationSeconds: 0,
        defaultWeightKg: 0,
        restSeconds: 20,
        roundLabels: [],
        guidePosture: 'Affondo lungo con mano interna a terra vicino al piede anteriore, gamba posteriore tesa (o ginocchio appoggiato) ed elastico leggero ancorato/tenuto per assistere la rotazione toracica.',
        guideTrajectory: 'Abbassa prima il gomito interno verso la caviglia per aprire l\'anca, poi ruota il torace verso il soffitto distendendo il braccio in alto (seguendo la mano con lo sguardo) contro la leggera tensione dell\'elastico.',
        guideBreathing: 'Inspira scendendo con il gomito verso il piede, espira profondamente durante l\'apertura toracica verso l\'alto.',
        guideCommonMistakes: 'Ruotare il bacino anziché la colonna toracica, trattenere il respiro, lasciare collassare la spalla del braccio di appoggio.',
        personalNotes: 'Segui sempre la mano con lo sguardo durante la rotazione toracica.',
        mediaAssetName: 'world_stretch_elastico.gif'
      },
      {
        id: 'lib-affondi-statici-db',
        name: 'Affondi statici DB',
        category: 'legs',
        equipment: 'dumbbell',
        setsCount: 3,
        metricMode: 'reps',
        targetReps: 8,
        isUnilateral: true,
        durationSeconds: 0,
        defaultWeightKg: 10,
        restSeconds: 60,
        roundLabels: [],
        guidePosture: 'Posizione split (un piede avanti, uno dietro su avampiede), piedi larghi quanto le anche (su due binari, non in linea). Manubri lungo i fianchi, scapole attive, core compatto.',
        guideTrajectory: 'Scendi verticalmente portando il ginocchio posteriore verso il pavimento (sfiorandolo senza sbatterlo). Busto leggermente inclinato in avanti (10–15°) per caricare gluteo e quadricipite anteriore; spingi dal centro del piede anteriore per risalire.',
        guideBreathing: 'Inspira controllando la discesa (2s), blocca leggermente il core in basso, espira nella spinta verso l\'alto.',
        guideCommonMistakes: 'Ginocchio anteriore che collassa verso l\'interno (valgo), tallone anteriore che si solleva, passi troppo stretti che fanno perdere equilibrio.',
        personalNotes: 'Opzionale 90s per privilegiare qualità e forza.',
        mediaAssetName: 'affondi_statici_db.gif'
      },
      {
        id: 'lib-leg-curl-box',
        name: 'Leg curl BOX 1 leg',
        category: 'legs',
        equipment: 'bandOrBox',
        setsCount: 3,
        metricMode: 'reps',
        targetReps: 10,
        isUnilateral: true,
        durationSeconds: 0,
        defaultWeightKg: 0,
        restSeconds: 60,
        roundLabels: [],
        guidePosture: 'Supino a terra, un tallone appoggiato sul box/panca con ginocchio flesso a ~90–100°, l\'altra gamba sollevata verso il petto o distesa. Braccia lungo i fianchi con palmi a terra.',
        guideTrajectory: 'Spingi il tallone nel box e verso di te (come a volerlo trascinare verso i glutei) sollevando il bacino fino ad allineare ginocchio, anca e spalla. Mantieni 1 secondo di picco e scendi lentamente in 2–3s.',
        guideBreathing: 'Espira durante la spinta verso l\'alto, inspira nella discesa controllata.',
        guideCommonMistakes: 'Iperestendere la zona lombare invece di contrarre gluteo e femorali, lasciare ruotare il bacino di lato, eseguire troppo velocemente.',
        personalNotes: 'Tieni il piede in leggera dorsiflessione (punta verso di te) per reclutare bene i femorali.',
        mediaAssetName: 'leg_curl_box_1leg.gif'
      },
      {
        id: 'lib-row-puleggia-bassa',
        name: 'Row puleggia bassa',
        category: 'pull',
        equipment: 'cable',
        setsCount: 3,
        metricMode: 'reps',
        targetReps: 8,
        isUnilateral: true,
        durationSeconds: 0,
        defaultWeightKg: 15,
        restSeconds: 60,
        roundLabels: [],
        guidePosture: 'Seduto o in mezzo inginocchiamento di fronte al cavo basso, colonna neutra, petto aperto, spalla del braccio che lavora depressa (lontana dall\'orecchio).',
        guideTrajectory: 'Tira l\'impugnatura portando il gomito vicino al fianco verso l\'anca (non verso l\'alto). Prima muovi la scapola indietro e verso il basso, poi chiudi il gomito. Rilascia in controllo fino a estendere il braccio senza perdere la postura.',
        guideBreathing: 'Espira durante la trazione verso il fianco, inspira accompagnando il ritorno del cavo.',
        guideCommonMistakes: 'Slanciare il busto indietro per compensare un carico eccessivo, alzare il trapezio verso l\'orecchio, ruotare eccessivamente il tronco.',
        personalNotes: 'Focus su pausa di 1s in contrazione con gomito aderente al busto.',
        mediaAssetName: 'row_puleggia_bassa.gif'
      },
      {
        id: 'lib-spinte-alto-db',
        name: 'Spinte in alto P neutra DB monolat. in ginocchio',
        category: 'push',
        equipment: 'dumbbell',
        setsCount: 3,
        metricMode: 'reps',
        targetReps: 10,
        isUnilateral: true,
        durationSeconds: 0,
        defaultWeightKg: 8,
        restSeconds: 30,
        roundLabels: [],
        guidePosture: 'In ginocchio (o half-kneeling con ginocchio a terra dallo stesso lato del manubrio). Glutei contratti, costole basse (addome attivo), manubrio all\'altezza della spalla con presa neutra (palmo verso l\'interno).',
        guideTrajectory: 'Spingi il manubrio verticalmente sopra la testa finché il bicipite affianca l\'orecchio, mantenendo il gomito leggermente avanti (~30° sul piano scapolare). Scendi in modo controllato fino alla spalla.',
        guideBreathing: 'Inspira e stabilizza il core prima della spinta, espira mentre estendi il braccio in alto.',
        guideCommonMistakes: 'Inarcare la schiena (iperlordosi lombare) per chiudere la spinta, inclinare il busto dal lato opposto, spingere in avanti invece che sulla verticale.',
        personalNotes: 'Recupero breve 30s tra i lati/serie; priorità stabilità del tronco.',
        mediaAssetName: 'spinte_alto_neutre_db_ginocchio.gif'
      },
      {
        id: 'lib-medball-throw',
        name: 'Lateral medball throw 2kg in ginocchio',
        category: 'power',
        equipment: 'medball',
        setsCount: 3,
        metricMode: 'reps',
        targetReps: 6,
        isUnilateral: true,
        durationSeconds: 0,
        defaultWeightKg: 2,
        restSeconds: 15,
        roundLabels: [],
        guidePosture: 'In ginocchio (o mezzo inginocchiamento) di fianco a un muro solido a circa 1,5–2 metri. Glutei attivi, busto alto, palla medica da 2 kg tenuta vicino all\'anca esterna.',
        guideTrajectory: 'Ruota in modo esplosivo dal core e dal torace (non solo con le braccia) lanciando la palla contro il muro all\'altezza del petto. Ricevi il rimbalzo ammortizzando con il tronco e ripeti con massima velocità esecutiva.',
        guideBreathing: 'Espira in modo netto e potente ("hiss") al momento del lancio esplosivo.',
        guideCommonMistakes: 'Usare solo le braccia senza ruotare il torace, collassare con le anche indietro, perdere controllo lombare nel rimbalzo.',
        personalNotes: 'Intenzione esplosiva su ogni singolo lancio.',
        mediaAssetName: 'lateral_medball_throw.gif'
      },
      {
        id: 'lib-plank-alzata',
        name: 'Plank su mani + alzata frontale',
        category: 'core',
        equipment: 'bodyweight',
        setsCount: 3,
        metricMode: 'reps',
        targetReps: 8,
        isUnilateral: true,
        durationSeconds: 0,
        defaultWeightKg: 0,
        restSeconds: 15,
        roundLabels: [],
        guidePosture: 'Posizione di plank alto su mani (polsi sotto le spalle), piedi leggermente più larghi delle anche per aumentare la stabilità anti-rotazione. Glutei e addome ben serrati.',
        guideTrajectory: 'Stacca una mano da terra e distendi il braccio avanti in linea con l\'orecchio, mantenendo bacino e spalle perfettamente paralleli al pavimento. Riappoggia con controllo e cambia lato.',
        guideBreathing: 'Espira brevemente mentre sollevi il braccio evitando l\'apnea prolungata; inspira al ritorno.',
        guideCommonMistakes: 'Oscillare i fianchi lateralmente quando si solleva il braccio, lasciare cadere il bacino verso terra, incassare il collo nelle spalle.',
        personalNotes: 'Immagina di avere un bicchiere d\'acqua appoggiato sulla zona lombare.',
        mediaAssetName: 'plank_mani_alzata_frontale.gif'
      },
      {
        id: 'lib-cardio-rotazione',
        name: 'Cardio a rotazione',
        category: 'cardio',
        equipment: 'cardioMachine',
        setsCount: 3,
        metricMode: 'duration',
        targetReps: 0,
        isUnilateral: false,
        durationSeconds: 120,
        defaultWeightKg: 0,
        restSeconds: 45,
        roundLabels: ['Giro 1: Ellittica', 'Giro 2: Vogatore', 'Giro 3: Airbike'],
        guidePosture: 'Giro 1 (Ellittica): busto alto, spinta fluida braccia/gambe. Giro 2 (Vogatore): schiena neutra, presa rilassata. Giro 3 (Airbike): sella all\'altezza dell\'anca, core stabile.',
        guideTrajectory: 'Mantieni un passo sostenuto e costante per tutti i 120 secondi su ciascuna macchina. Sul Vogatore rispetta la sequenza Gambe → Busto → Braccia in tirata e l\'inverso al ritorno.',
        guideBreathing: 'Ritmo respiratorio continuo e profondo (Zona 3–4 controllata); evita di andare in affanno totale nei primi 30 secondi.',
        guideCommonMistakes: 'Partire a sprint massimo nei primi 20s crollando nel secondo minuto; sul vogatore piegare subito le braccia prima di spingere di gambe.',
        personalNotes: 'Giro 1: Ellittica • Giro 2: Vogatore • Giro 3: Airbike (2 minuti cad.).',
        mediaAssetName: 'cardio_rotazione.gif'
      },
      {
        id: 'lib-squat-egym',
        name: 'Squat EGYM',
        category: 'legs',
        equipment: 'machine',
        setsCount: 3,
        metricMode: 'reps',
        targetReps: 8,
        isUnilateral: false,
        durationSeconds: 0,
        defaultWeightKg: 40,
        restSeconds: 90,
        roundLabels: [],
        guidePosture: 'Posiziona bene schiena e spalle nei supporti EGYM, piedi larghi poco oltre le spalle con punte extraruotate ~15–20°. Distribuisci il peso su tutto il treppiede del piede (tallone, base alluce, base mignolo).',
        guideTrajectory: 'Segui la curva di resistenza EGYM scendendo con controllo fino al parallelo (o mobilità ottimale senza retroversione del bacino), ginocchia in linea con le punte dei piedi. Spingi in modo fluido e deciso in risalita.',
        guideBreathing: 'Inspira e compatta il core prima di scendere, mantieni pressione intra-addominale nel punto basso, espira superato il punto critico in risalita.',
        guideCommonMistakes: 'Staccare i talloni, lasciare cedere le ginocchia verso l\'interno, rimbalzare velocemente in basso perdendo la curva guida EGYM.',
        personalNotes: 'Segui con precisione la curva sul display EGYM.',
        mediaAssetName: 'squat_egym.gif'
      },
      {
        id: 'lib-stacco-sumo-2kt',
        name: 'Stacco Sumo con 2KT',
        category: 'legs',
        equipment: 'kettlebell',
        setsCount: 3,
        metricMode: 'reps',
        targetReps: 10,
        isUnilateral: false,
        durationSeconds: 0,
        defaultWeightKg: 24,
        restSeconds: 90,
        roundLabels: [],
        guidePosture: 'Stance ampio (piedi ben oltre le spalle, punte extraruotate 30–40°), due kettlebell posizionati tra i piedi. Schiena neutra, petto fiero, scapole chiuse verso le tasche posteriori, braccia tese come funi.',
        guideTrajectory: 'Apri le ginocchia verso l\'esterno in linea con le punte, spingi i piedi nel pavimento ("spacca il pavimento") estendendo contemporaneamente ginocchia e anche. Chiudi stringendo i glutei in alto senza iperestendere la lombare; riappoggia con hip hinge controllato.',
        guideBreathing: 'Inspira profondamente in basso creando bracing addominale, espira nella seconda metà della salita.',
        guideCommonMistakes: 'Arrotondare la schiena lombare, tirare di braccia piegando i gomiti, fare uno squat verticale invece di coinvolgere bene le anche, iperestendersi in chiusura.',
        personalNotes: 'Inserisci il peso totale dei 2 kettlebell (es. 2×12 kg = 24 kg).',
        mediaAssetName: 'stacco_sumo_2kt.gif'
      },
      {
        id: 'lib-pushup-sbarra',
        name: 'Push up alla sbarra',
        category: 'push',
        equipment: 'bandOrBox',
        setsCount: 3,
        metricMode: 'reps',
        targetReps: 8,
        isUnilateral: false,
        durationSeconds: 0,
        defaultWeightKg: 0,
        restSeconds: 60,
        roundLabels: [],
        guidePosture: 'Mani sulla sbarra del rack/multipower poco più larghe delle spalle. Corpo rigido in linea retta dalla testa ai talloni, glutei e addome contratti, scapole libere di muoversi.',
        guideTrajectory: 'Scendi in 2–3 secondi portando lo sterno verso la sbarra con i gomiti a ~45° rispetto al busto (non aperti a 90°). Sfiora la sbarra con controllo e spingi via esplosivamente fino a estendere completamente le braccia protraendo leggermente le scapole in cima.',
        guideBreathing: 'Inspira durante la discesa lenta (2–3s), espira con decisione nella spinta.',
        guideCommonMistakes: 'Lasciare scendere il bacino ("a banana"), aprire i gomiti a T caricando le spalle, portare la testa avanti verso la sbarra prima del petto.',
        personalNotes: 'Controllare la discesa 2-3s; progressione abbassando la sbarra.',
        mediaAssetName: 'pushup_sbarra.gif'
      },
      {
        id: 'lib-facepull',
        name: 'Facepull',
        category: 'pull',
        equipment: 'cable',
        setsCount: 3,
        metricMode: 'reps',
        targetReps: 10,
        isUnilateral: false,
        durationSeconds: 0,
        defaultWeightKg: 12,
        restSeconds: 60,
        roundLabels: [],
        guidePosture: 'Corda su puleggia alta (circa altezza fronte/occhi). Presa neutra con pollici rivolti verso di te/indietro. Stance sfalsato o solido, costole chiuse, spalle basse.',
        guideTrajectory: 'Tira la corda verso la fronte/occhi separando le estremità verso l\'esterno: i gomiti guidano il movimento restando leggermente più alti dei polsi, ruotando esternamente le spalle a fine corsa (posizione "doppio bicipite"). Pausa di 1s in picco, poi ritorno lento.',
        guideBreathing: 'Espira durante la tirata e la rotazione esterna, inspira accompagnando il ritorno della corda.',
        guideCommonMistakes: 'Caricare troppo peso usando lo slancio della schiena, far cadere i gomiti sotto i polsi, alzare il trapezio superiore verso le orecchie.',
        personalNotes: 'Puleggia alta, pollici indietro, gomiti più alti dei polsi.',
        mediaAssetName: 'facepull.gif'
      },
      {
        id: 'lib-chop-and-lift',
        name: 'Chop and lift KT',
        category: 'core',
        equipment: 'kettlebell',
        setsCount: 3,
        metricMode: 'reps',
        targetReps: 8,
        isUnilateral: true,
        durationSeconds: 0,
        defaultWeightKg: 8,
        restSeconds: 15,
        roundLabels: [],
        guidePosture: 'In mezzo inginocchiamento (o in piedi con base stabile), tieni il kettlebell per le corna vicino all\'anca esterna. Colonna neutra, glutei contratti, bacino immobile.',
        guideTrajectory: 'Sposta il kettlebell in diagonale dal basso (anca) verso l\'alto (sopra la spalla opposta) in modo fluido e controllato, resistendo alla rotazione del bacino e della zona lombare. Riporta lungo la stessa diagonale con controllo.',
        guideBreathing: 'Espira durante la fase diagonale di spinta/sollevamento, inspira nel ritorno.',
        guideCommonMistakes: 'Ruotare eccessivamente la zona lombare invece di stabilizzare il core, compensare oscillando il busto indietro, usare un peso che impedisce il controllo.',
        personalNotes: 'Esercizio anti-rotazione per core.',
        mediaAssetName: 'chop_and_lift_kt.gif'
      },
      {
        id: 'lib-side-plank',
        name: 'Side plank',
        category: 'core',
        equipment: 'bodyweight',
        setsCount: 3,
        metricMode: 'duration',
        targetReps: 0,
        isUnilateral: true,
        durationSeconds: 20,
        defaultWeightKg: 0,
        restSeconds: 15,
        roundLabels: [],
        guidePosture: 'Sul fianco, gomito esattamente sotto la spalla, avambraccio a terra. Piedi sovrapposti (o sfalsati per maggiore base). Corpo allineato su un unico piano verticale da orecchio a caviglia.',
        guideTrajectory: 'Solleva il bacino da terra attivando obliqui, medio gluteo e spalla d\'appoggio (spingi il pavimento via con il gomito). Mantieni 20 secondi puliti per lato senza cedere.',
        guideBreathing: 'Respirazione fluida e controllata dal naso/bocca mantenendo l\'addome in tensione (evita di trattenere il fiato).',
        guideCommonMistakes: 'Lasciare cadere l\'anca verso terra, ruotare il petto in avanti verso il pavimento, incassare la spalla d\'appoggio.',
        personalNotes: '20" lato destro + 20" lato sinistro senza pausa lunga tra i lati.',
        mediaAssetName: 'side_plank.gif'
      },
      // --- 10 FONDAMENTALI EXTRA IN LIBRERIA ---
      {
        id: 'lib-goblet-squat',
        name: 'Goblet Squat KT',
        category: 'legs',
        equipment: 'kettlebell',
        setsCount: 3, metricMode: 'reps', targetReps: 10, isUnilateral: false, durationSeconds: 0, defaultWeightKg: 16, restSeconds: 75, roundLabels: [],
        guidePosture: 'Kettlebell tenuto per le corna aderente allo sterno, gomiti chiusi verso il basso, piedi larghezza spalle con punte leggermente extraruotate.',
        guideTrajectory: 'Scendi tra le ginocchia mantenendo il busto alto e il peso ben distribuito sul piede; risali spingendo il pavimento via.',
        guideBreathing: 'Inspira prima di scendere compattando il core, espira superato il punto basso.',
        guideCommonMistakes: 'Lasciare cadere i gomiti o il petto in avanti, alzare i talloni.',
        personalNotes: '', mediaAssetName: 'goblet_squat_kt.gif'
      },
      {
        id: 'lib-rdl-db',
        name: 'Stacco Rumeno (RDL) DB',
        category: 'legs',
        equipment: 'dumbbell',
        setsCount: 3, metricMode: 'reps', targetReps: 8, isUnilateral: false, durationSeconds: 0, defaultWeightKg: 16, restSeconds: 90, roundLabels: [],
        guidePosture: 'Manubri aderenti alle cosce, ginocchia leggermente sbloccate (~15°), colonna neutra e dorsali attivi.',
        guideTrajectory: 'Spingi il bacino indietro (hip hinge) facendo scorrere i manubri vicino alle gambe fino a metà tibia; risali contraendo glutei e femorali.',
        guideBreathing: 'Inspira nella discesa controllata, espira nella risalita.',
        guideCommonMistakes: 'Arrotondare la schiena lombare, allontanare i manubri dalle gambe, piegare troppo le ginocchia.',
        personalNotes: '', mediaAssetName: 'rdl_db.gif'
      },
      {
        id: 'lib-bulgarian-db',
        name: 'Bulgarian Split Squat DB',
        category: 'legs',
        equipment: 'dumbbell',
        setsCount: 3, metricMode: 'reps', targetReps: 8, isUnilateral: true, durationSeconds: 0, defaultWeightKg: 10, restSeconds: 75, roundLabels: [],
        guidePosture: 'Collo del piede posteriore appoggiato su panca/box, busto leggermente inclinato avanti (~15°), manubri lungo i fianchi.',
        guideTrajectory: 'Scendi in controllo portando il ginocchio posteriore verso terra e spingi dal piede anteriore per risalire.',
        guideBreathing: 'Inspira in discesa, espira in spinta.',
        guideCommonMistakes: 'Piede anteriore troppo vicino alla panca, ginocchio anteriore che collassa verso l\'interno.',
        personalNotes: '', mediaAssetName: 'bulgarian_split_squat_db.gif'
      },
      {
        id: 'lib-panca-piana-db',
        name: 'Spinte panca piana DB',
        category: 'push',
        equipment: 'dumbbell',
        setsCount: 3, metricMode: 'reps', targetReps: 8, isUnilateral: false, durationSeconds: 0, defaultWeightKg: 16, restSeconds: 90, roundLabels: [],
        guidePosture: 'Supino su panca, piedi ben piantati a terra, scapole addotte e depresse, leggero arco fisiologico toracico.',
        guideTrajectory: 'Scendi con i gomiti a ~45° fino a sfiorare la linea del petto, poi spingi verticalmente convergendo leggermente.',
        guideBreathing: 'Inspira in eccentrica (2s), espira in spinta.',
        guideCommonMistakes: 'Aprire i gomiti a 90°, perdere la stabilità scapolare.',
        personalNotes: '', mediaAssetName: 'spinte_panca_piana_db.gif'
      },
      {
        id: 'lib-rematore-db',
        name: 'Rematore monolaterale DB su panca',
        category: 'pull',
        equipment: 'dumbbell',
        setsCount: 3, metricMode: 'reps', targetReps: 10, isUnilateral: true, durationSeconds: 0, defaultWeightKg: 16, restSeconds: 60, roundLabels: [],
        guidePosture: 'Mano e ginocchio d\'appoggio su panca, schiena piatta e parallela al suolo, testa in linea con la colonna.',
        guideTrajectory: 'Tira il manubrio verso l\'anca guidando col gomito; pausa 1s in alto e discesa lenta.',
        guideBreathing: 'Espira in tirata, inspira in discesa.',
        guideCommonMistakes: 'Ruotare il tronco per slanciare il peso, tirare verticalmente verso la spalla.',
        personalNotes: '', mediaAssetName: 'rematore_monolat_db.gif'
      },
      {
        id: 'lib-lat-machine',
        name: 'Lat Machine presa neutra',
        category: 'pull',
        equipment: 'cable',
        setsCount: 3, metricMode: 'reps', targetReps: 10, isUnilateral: false, durationSeconds: 0, defaultWeightKg: 40, restSeconds: 75, roundLabels: [],
        guidePosture: 'Seduto con ginocchia bloccate, busto leggermente inclinato indietro (10–15°), presa neutra larghezza spalle.',
        guideTrajectory: 'Deprimi prima le scapole poi porta i gomiti verso i fianchi fino allo sterno alto; risali controllando.',
        guideBreathing: 'Espira tirando verso il petto, inspira accompagnando la risalita.',
        guideCommonMistakes: 'Dondolare eccessivamente con la schiena, chiudere le spalle in avanti in basso.',
        personalNotes: '', mediaAssetName: 'lat_machine_neutra.gif'
      },
      {
        id: 'lib-kt-swing',
        name: 'Kettlebell Swing',
        category: 'power',
        equipment: 'kettlebell',
        setsCount: 3, metricMode: 'reps', targetReps: 15, isUnilateral: false, durationSeconds: 0, defaultWeightKg: 16, restSeconds: 60, roundLabels: [],
        guidePosture: 'Piedi poco oltre le spalle, presa salda sul kettlebell, dorsali ingaggiati, schiena neutra.',
        guideTrajectory: 'Cerniera d\'anca esplosiva: proietta il kettlebell all\'altezza del petto tramite estensione potente di glutei e anche; braccia tese.',
        guideBreathing: 'Espira secco in chiusura d\'anca in alto, inspira nel caricamento tra le gambe.',
        guideCommonMistakes: 'Sollevare il kettlebell con le spalle, piegare le ginocchia come uno squat.',
        personalNotes: '', mediaAssetName: 'kettlebell_swing.gif'
      },
      {
        id: 'lib-pallof-press',
        name: 'Pallof Press al cavo',
        category: 'core',
        equipment: 'cable',
        setsCount: 3, metricMode: 'reps', targetReps: 10, isUnilateral: true, durationSeconds: 0, defaultWeightKg: 10, restSeconds: 45, roundLabels: [],
        guidePosture: 'Di fianco al cavo ad altezza sterno, piedi stabili, maniglia stretta davanti al petto, spalle basse.',
        guideTrajectory: 'Distendi le braccia in avanti resistendo alla trazione laterale; mantieni 2s di isometria e rientra.',
        guideBreathing: 'Espira estendendo le braccia, inspira tornando al petto.',
        guideCommonMistakes: 'Ruotare busto o bacino verso il cavo, compensare alzando le spalle.',
        personalNotes: '', mediaAssetName: 'pallof_press.gif'
      },
      {
        id: 'lib-dead-bug',
        name: 'Dead Bug',
        category: 'core',
        equipment: 'bodyweight',
        setsCount: 3, metricMode: 'reps', targetReps: 8, isUnilateral: true, durationSeconds: 0, defaultWeightKg: 0, restSeconds: 45, roundLabels: [],
        guidePosture: 'Supino a terra, zona lombare completamente aderente al tappetino, braccia verticali e ginocchia a 90° sopra le anche.',
        guideTrajectory: 'Estendi lentamente braccio e gamba controlaterali senza mai staccare la bassa schiena da terra; torna e alterna.',
        guideBreathing: 'Espira profondamente mentre estendi gli arti abbassando le costole, inspira al ritorno.',
        guideCommonMistakes: 'Inarcare la lombare da terra, muovere gli arti troppo velocemente.',
        personalNotes: '', mediaAssetName: 'dead_bug.gif'
      },
      {
        id: 'lib-farmer-walk',
        name: 'Farmer Walk 2KT',
        category: 'core',
        equipment: 'kettlebell',
        setsCount: 3, metricMode: 'duration', targetReps: 0, isUnilateral: false, durationSeconds: 40, defaultWeightKg: 32, restSeconds: 60, roundLabels: [],
        guidePosture: 'Due kettlebell pesanti ai fianchi, busto perfettamente verticale, scapole attive, sguardo avanti.',
        guideTrajectory: 'Cammina a passi brevi, controllati e stabili evitando oscillazioni laterali del tronco.',
        guideBreathing: 'Respirazione controllata con addome compatto (bracing attivo).',
        guideCommonMistakes: 'Farsi trascinare le spalle in avanti/basso, ondeggiare lateralmente.',
        personalNotes: '', mediaAssetName: 'farmer_walk_2kt.gif'
      }
    ];
  }

  function fromLib(libMap, libId, suffix, overrides) {
    const item = libMap[libId];
    return Object.assign(
      {
        id: `${libId}-${suffix}`,
        libraryItemId: item.id,
        name: item.name,
        setsCount: item.setsCount,
        metricMode: item.metricMode,
        targetReps: item.targetReps,
        isUnilateral: item.isUnilateral,
        durationSeconds: item.durationSeconds,
        defaultWeightKg: item.defaultWeightKg,
        restSeconds: item.restSeconds,
        roundLabels: [...item.roundLabels],
        guidePosture: item.guidePosture,
        guideTrajectory: item.guideTrajectory,
        guideBreathing: item.guideBreathing,
        guideCommonMistakes: item.guideCommonMistakes,
        personalNotes: item.personalNotes,
        mediaAssetName: item.mediaAssetName
      },
      overrides || {}
    );
  }

  function buildTemplates(library) {
    const libMap = {};
    library.forEach((i) => { libMap[i.id] = i; });

    const s1 = {
      id: 'tpl-sessione-1',
      name: 'Sessione 1',
      subtitle: 'Forza monolaterale, tirata & circuito metabolico',
      blocks: [
        {
          id: 's1-warmup', name: 'Riscaldamento', blockType: 'warmup', rounds: 1,
          exercises: [fromLib(libMap, 'lib-treadmill-warmup', 's1', { durationSeconds: 360 })]
        },
        {
          id: 's1-mobility', name: 'Blocco Mobilità', blockType: 'mobility', rounds: 3,
          exercises: [
            fromLib(libMap, 'lib-mob-caviglia-anca', 's1'),
            fromLib(libMap, 'lib-90-90', 's1'),
            fromLib(libMap, 'lib-world-stretch', 's1')
          ]
        },
        {
          id: 's1-strength', name: 'Blocco Forza', blockType: 'strength', rounds: 1,
          exercises: [
            fromLib(libMap, 'lib-affondi-statici-db', 's1'),
            fromLib(libMap, 'lib-leg-curl-box', 's1'),
            fromLib(libMap, 'lib-row-puleggia-bassa', 's1'),
            fromLib(libMap, 'lib-spinte-alto-db', 's1')
          ]
        },
        {
          id: 's1-circuit', name: 'Circuito Training', blockType: 'circuit', rounds: 3,
          exercises: [
            fromLib(libMap, 'lib-medball-throw', 's1'),
            fromLib(libMap, 'lib-plank-alzata', 's1'),
            fromLib(libMap, 'lib-cardio-rotazione', 's1')
          ]
        },
        {
          id: 's1-cooldown', name: 'Defaticamento', blockType: 'cooldown', rounds: 1,
          exercises: [fromLib(libMap, 'lib-treadmill-cooldown', 's1', { durationSeconds: 300 })]
        }
      ]
    };

    const s2 = {
      id: 'tpl-sessione-2',
      name: 'Sessione 2',
      subtitle: 'Forza catene cinetiche, spinta/tirata & anti-rotazione',
      blocks: [
        {
          id: 's2-warmup', name: 'Riscaldamento', blockType: 'warmup', rounds: 1,
          exercises: [fromLib(libMap, 'lib-treadmill-warmup', 's2', {
            durationSeconds: 300,
            personalNotes: '5 minuti progressivi prima della mobilità.'
          })]
        },
        {
          id: 's2-mobility', name: 'Blocco Mobilità', blockType: 'mobility', rounds: 3,
          exercises: [
            fromLib(libMap, 'lib-mob-caviglia-anca', 's2'),
            fromLib(libMap, 'lib-90-90', 's2'),
            fromLib(libMap, 'lib-world-stretch', 's2')
          ]
        },
        {
          id: 's2-strength', name: 'Blocco Forza', blockType: 'strength', rounds: 1,
          exercises: [
            fromLib(libMap, 'lib-squat-egym', 's2'),
            fromLib(libMap, 'lib-stacco-sumo-2kt', 's2'),
            fromLib(libMap, 'lib-pushup-sbarra', 's2'),
            fromLib(libMap, 'lib-facepull', 's2')
          ]
        },
        {
          id: 's2-circuit', name: 'Circuito Training', blockType: 'circuit', rounds: 3,
          exercises: [
            fromLib(libMap, 'lib-chop-and-lift', 's2'),
            fromLib(libMap, 'lib-side-plank', 's2'),
            fromLib(libMap, 'lib-cardio-rotazione', 's2')
          ]
        },
        {
          id: 's2-cooldown', name: 'Defaticamento', blockType: 'cooldown', rounds: 1,
          exercises: [fromLib(libMap, 'lib-treadmill-cooldown', 's2', { durationSeconds: 300 })]
        }
      ]
    };

    return [s1, s2];
  }

  return { buildLibrary, buildTemplates };
})();
