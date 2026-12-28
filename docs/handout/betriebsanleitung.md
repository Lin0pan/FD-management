# FD-Management — Betriebsanleitung

**Testversion · Stand: 28. Dezember 2026**

Diese Software unterstützt die Kundenverwaltung und die Ausgabe des Delbrücker Füllhorns. Sie läuft
auf **einem einzigen Rechner**, ohne Internet und ohne Anmeldung.

> **Diese Version ist zum Ausprobieren gedacht, nicht für den Echtbetrieb.** Die Excel-Liste bleibt
> bis auf Weiteres maßgeblich. Bitte legen Sie noch **keine echten Kundendaten** an — die Daten
> dieser Testphase werden vor dem Echtstart gelöscht.

## Starten und beenden

**Starten.** Im Dock auf das Symbol **FD-Management** klicken (das weiße Füllhorn auf grünem Grund).
Die Software startet, und Safari öffnet sich mit der Startseite. Nach dem Einschalten des Rechners
kann das einen Moment dauern.

**Immer derselbe Klick.** Läuft die Software schon, öffnet der Klick nur die Seite. Haben Sie Safari
versehentlich geschlossen, klicken Sie einfach wieder auf das Symbol — auch während einer Ausgabe. Es
geht nichts verloren.

**Beenden müssen Sie nichts.** Sie können Safari schließen, wenn Sie fertig sind. Die Software läuft
unsichtbar weiter, bis der Rechner ausgeschaltet wird oder Sie sich abmelden. Danach startet sie erst
wieder, wenn jemand auf das Symbol klickt.

Es kann immer nur **ein Rechner** das Programm betreiben. Zwei Personen können nicht gleichzeitig von
zwei Geräten aus arbeiten.

## Wo die Daten liegen

Alle Kundendaten stehen in **einer einzigen Datei**: `data/fd.db` im Programmordner. Diese Datei ist
das gesamte Register — Kunden, Karten, Ausgaben, Einstellungen. Sonst gibt es nichts: keine Kopie in
der Cloud, keinen Server, keinen zweiten Speicherort.

**Wenn diese Datei verloren geht, gilt nur noch, was in der letzten Sicherung steht** (siehe
unten, „Datensicherung“).

## Datensicherung

Die Sicherung ist **die wichtigste Aufgabe** neben der Ausgabe. Sie finden sie ganz unten unter
**Einstellungen → Datensicherung**.

**Sichern.** Auf **„Jetzt sichern"** klicken. Die Software prüft die Sicherung, bevor sie sie
herausgibt, und Safari lädt sie als Datei herunter, zum Beispiel
`fd-backup_2026-12-22_14-05_v0.5.0.db`. Darüber steht danach „Letzte Sicherung: …". Normalerweise
legt Safari die Datei in „Downloads" ab. Wenn Sie jedes Mal selbst wählen möchten, wohin sie kommt:
in Safari **Einstellungen → Allgemein → Speicherort für Downloads → „Bei jedem Download fragen"**.
Wo Sie die Sicherungen aufbewahren, entscheiden Sie.

**Wann.** Die Startseite sagt es Ihnen: Über „Zu erledigen" steht zum Beispiel **„Letzte Sicherung
vor 9 Tagen, seitdem 1 Ausgabe."** — oder „Noch keine Sicherung." — mit dem Link „Jetzt sichern".
Derselbe Satz erscheint, wenn Sie eine Ausgabe beenden. Nach einer Sicherung verschwindet er.

**Eine Sicherung prüfen und einspielen.** Einspielen heißt: Der Stand der Sicherung ersetzt den
jetzigen.

1. Unter „Sicherung einspielen" auf **„Sicherungsdatei auswählen"** klicken, die Datei wählen und
   auf **„Prüfen"** klicken.
   Die Software zeigt, was in der Datei steht, zum Beispiel „Stand vom 12.10.2026, 14:05 ·
   238 Haushalte · letzte Ausgabe am 10.10.2026". **Prüfen verändert nichts** — Sie können es
   jederzeit tun, um eine Sicherung zu kontrollieren.
2. Ist es die richtige, auf **„Stand vom … einspielen"** klicken. **Alles, was nach diesem Stand
   eingegeben wurde, geht verloren.** Sonst „Abbrechen".
3. Die Software startet **von selbst neu** und spielt die Sicherung ein. Das dauert einen Moment;
   danach steht dort „Die Sicherung ist eingespielt." Der bisherige Stand wird vorher als
   Sicherheitskopie aufgehoben.

**Während einer laufenden Ausgabe** lässt sich keine Sicherung einspielen. Erst die Ausgabe beenden.
Umgekehrt lässt sich keine Ausgabe beginnen, **solange eine Sicherung aufs Einspielen wartet** — der
nächste Start würde sie sonst mit dem alten Stand ersetzen.

**Wenn es nicht klappt.** Lehnt die Software eine Datei schon beim Prüfen ab, sagt sie warum, und es
hat sich nichts verändert. Steht dort nach dem Neustart „Die Sicherung konnte beim Neustart nicht
eingespielt werden. Es gilt weiter der bisherige Stand.", dann ist der alte Stand unverändert, aber
die Sicherung wartet weiter und wird beim nächsten Start erneut versucht. Bitte machen Sie ein
Bildschirmfoto mit dem genannten Grund und melden Sie sich; mit **„Wartende Sicherung verwerfen"**
wird der Versuch aufgegeben, und Sie arbeiten mit dem alten Stand weiter. Startet die Software nicht
von selbst neu, starten Sie sie bitte von Hand (siehe oben).

## Eier

Neben den Lebensmitteln erhält jeder Haushalt Eier. Wie viele, hängt davon ab, **wie viele Personen**
zum Haushalt gehören — Kinder und Babys zählen mit, ein Geburtstag ändert daran nichts. Unter
**Ausgabe** steht die Zahl neben Erwachsenen und Kindern, und zwar auch dann, wenn es keine Eier
gibt: dann steht dort **0**. Beim Kunden selbst finden Sie dieselbe Zahl. Auf der Kundenkarte
steht sie nicht — die Eier werden an der Ausgabe übergeben.

Ändern können Sie die Regel unter **Einstellungen**, Abschnitt **Eier**: eine Zeile je Stufe — ab wie
vielen Personen sie gilt und wie viele Eier es dann gibt. **Zeile hinzufügen** legt eine Stufe an,
das **×** rechts neben einer Zeile nimmt sie wieder weg; entfernen Sie alle, erhält niemand Eier.
In welcher Reihenfolge Sie tippen, ist gleichgültig. Zwei Zeilen mit derselben Personenzahl nimmt
die Software nicht an, und eine höhere Stufe muss mehr Eier geben als die darunter — sonst wird
nichts gespeichert und Sie erhalten eine Meldung. Nach dem Speichern gilt die neue Regel sofort;
die bisherige bleibt im Änderungsverlauf darunter stehen.

## Art des Nachweises

Überall dort, wo die Software nach dem Nachweis fragt — bei der Aufnahme, beim Erneuern an der
**Ausgabe** oder beim Kunden und auf der **Warteliste** —, wählen Sie die **Art des Nachweises** aus
einer Liste aus, statt sie zu tippen. So heißt derselbe Bescheid überall gleich.

Welche Arten in der Liste stehen, bestimmen Sie unter **Einstellungen**, Abschnitt **Arten des
Nachweises**: eine Zeile je Art. **Art hinzufügen** legt eine Zeile an, das **×** rechts neben einer
Zeile nimmt sie wieder weg, **Arten speichern** übernimmt die Änderungen. Dieselbe Art zweimal nimmt
die Software nicht an. Nach dem Speichern steht die Liste sofort überall zur Auswahl.

**Eine entfernte Art ändert nichts an dem, was schon gespeichert ist.** Wo ein Nachweis mit dieser
Art erfasst wurde, steht sie weiterhin; sie wird nur nicht mehr zur Auswahl angeboten.

Bringt jemand einen Nachweis, der nicht in der Liste steht, wählen Sie **Sonstiges** — der letzte
Eintrag der Liste. Darunter erscheint das Feld **Welche Art?**, in das Sie die Bezeichnung
schreiben. Sie wird beim Haushalt genau so gespeichert, wie Sie sie eintippen, und rückt nicht von
selbst in die Liste. Solange Sie noch keine Arten eingerichtet haben, steht überall **Sonstiges** —
Sie tippen die Art dann ein wie bisher.

## Die Ausgabe starten und beenden

Eine Ausgabe wird **von Hand begonnen und von Hand beendet**. Erst danach richtet sich alles
Weitere: Erfasst wird nur, solange eine Ausgabe läuft, und ein Eintrag gehört immer zu genau der
Ausgabe, bei der er entstanden ist — nicht zu einem Kalendertag. Deshalb darf eine Ausgabe auch über
Mitternacht hinaus laufen.

**Beginnen.** Unter **Ausgabe** steht, solange keine läuft, **Ausgabe starten**. Davor wählen Sie
die Gruppe:

| Auswahl          | Wer heute abholen darf                                                                 |
| ---------------- | -------------------------------------------------------------------------------------- |
| **Rot**          | Nur Haushalte mit ungerader Kundennummer                                               |
| **Blau**         | Nur Haushalte mit gerader Kundennummer                                                 |
| **Rot und Blau** | Alle Haushalte — die zusammengelegte Ausgabe, für die es keine eigene Einstellung gibt |

Eine Auswahl ist bereits vorbelegt: die Gruppe, die beim letzten Mal **nicht** an der Reihe war —
waren es beide, sind es wieder beide. Sie können jedes Mal davon abweichen; die Software fragt nicht
nach einem Grund und warnt nicht. **Während die Ausgabe läuft, lässt sich die Gruppe nicht mehr
ändern.** Wurde versehentlich die falsche gewählt, verwerfen Sie die Ausgabe (siehe unten) und
starten sie neu.

**Kostenlose Ausgabe.** Wird an diesem Nachmittag nichts berechnet — etwa bei einer Sonderaktion —,
setzen Sie vor dem Start den Haken bei **Kostenlose Ausgabe**. Er ist jedes Mal zunächst leer. Bei
einer kostenlosen Ausgabe wird **kein Geld erfasst**, auch keine alte Schuld: Der Betrag steht für
jeden Haushalt fest auf 0,00 €. Der Saldo bleibt, wie er ist, und wird bei der nächsten gewöhnlichen
Ausgabe beglichen. Auch der Haken **lässt sich nach dem Start nicht mehr ändern** — wie bei der
Gruppe hilft dann nur, die Ausgabe zu verwerfen und neu zu starten, solange noch niemand erfasst
ist.

Es kann immer nur **eine** Ausgabe gleichzeitig laufen.

**Beenden.** Am Ende des Nachmittags **Ausgabe beenden**. Die Software beendet von sich aus nie eine
Ausgabe — nicht um Mitternacht, nicht nach einer Wartezeit und auch nicht, wenn Sie die nächste
starten. Vor dem Beenden nennt sie Ihnen, wie viele Haushalte versorgt wurden und wie viel Geld
eingenommen wurde — bei einer kostenlosen Ausgabe stattdessen, dass sie kostenlos war. Dass nicht alle Haushalte einer Gruppe gekommen sind, ist der Normalfall und wird
nirgends angemahnt.

> **Mit dem Beenden sind die Einträge dieser Ausgabe festgeschrieben.** Betrag ändern und Eintrag
> entfernen sind danach nicht mehr möglich.

**Eine vergessene Ausgabe fällt auf.** Läuft noch eine, steht das ganz oben auf dem
Startbildschirm — mit der Gruppe, dem Zeitpunkt des Beginns und einem Weg direkt zur Ausgabe. Wer am
nächsten Morgen den Rechner einschaltet, sieht also sofort, dass der Nachmittag noch offen ist.

**Versehentlich gestartet: verwerfen.** Solange bei einer laufenden Ausgabe **nichts** erfasst
wurde — keine Lebensmittel, keine Erinnerung — bietet der Bildschirm **Ausgabe verwerfen** an. Eine
verworfene Ausgabe hat es für die Software nie gegeben; es wird nichts darüber festgehalten. Sobald
der erste Haushalt erfasst ist, verschwindet diese Möglichkeit und es bleibt nur das Beenden.

**Was eine beendete Ausgabe festhält.** Mit dem Beenden hält die Software fest, welche Haushalte
versorgt wurden und wie sie an jenem Nachmittag aussahen. Nachzulesen ist das unter
**Frühere Ausgaben nachschlagen** (siehe unten).

**Zu früh beendet: wieder öffnen.** Solange **keine neue** Ausgabe läuft, lässt sich die **zuletzt
beendete** unter **Ausgabe** über **Ausgabe wieder öffnen** noch einmal öffnen. Dafür ist ein Grund
erforderlich, der protokolliert wird. Danach sind ihre Einträge wieder zu korrigieren wie vorher.
Ältere Ausgaben bleiben festgeschrieben.

**Solange keine Ausgabe läuft**, zeigt der Ausgabe-Bildschirm nur den Start und die letzte Ausgabe
mit ihren Zahlen. Eine Kundennummer lässt sich dann nicht nachschlagen — Kunden anlegen, sperren,
ändern und Karten ausstellen geht wie immer.

## Der Ausgabe-Bildschirm

Während eine Ausgabe läuft, passt alles, was Sie an der Theke brauchen, auf **einen Bildschirm** —
ohne zu scrollen. Von oben nach unten:

**Die Kopfzeile.** Datum und Kalenderwoche der Ausgabe, die Gruppe(n) und wie viele Haushalte schon
abgeholt haben („2 von 100 Haushalten abgeholt"; bei Rot und Blau je Gruppe eine Zahl). Rechts
führt **Ausgabetermine** zu den früheren Ausgaben, daneben stehen **Ausgabe beenden** und, solange
noch niemand erfasst ist, **Ausgabe verwerfen**. Das Datum ist der Tag, an dem die Ausgabe begonnen
hat — auch nach Mitternacht.

**Die Ausgabemaske.** Ein einziger Kasten. Was sich ändert, ändert sich **an seinem festen Platz**;
es kommt nie ein weiterer Kasten hinzu.

- **Oben:** **Kundennummer** eintippen, **Eingabetaste** (oder **Nachschlagen**). Daneben steht die
  Schaltfläche **Ausgabe erfassen**. Ist sie **grün**, darf der Haushalt abholen — ein
  zusätzlicher Hinweis erscheint dann nicht. Nur wenn etwas **anders** ist, steht rechts neben der
  Schaltfläche ein Hinweis:

  | Hinweis                                                                    | Bedeutung                                                         |
  | -------------------------------------------------------------------------- | ----------------------------------------------------------------- |
  | **Nachweis abgelaufen** (gelb)                                             | Der Haushalt bekommt trotzdem etwas; die Schaltfläche bleibt grün |
  | **Bereits ausgegeben · Uhrzeit** (grau)                                    | Heute schon erfasst — siehe **Einen Fehler berichtigen**          |
  | **Gesperrt**, **Falsche Gruppe**, **Karte ungültig**, **Archiviert** (rot) | Keine Ausgabe; die Schaltfläche ist grau                          |
  | **Nummer nicht gefunden** (grau)                                           | Unter dieser Nummer gibt es keinen Haushalt                       |

  An derselben Stelle erscheinen auch die Antworten der Software: die Bestätigung nach dem Erfassen,
  die Rückfrage bei einem zu hohen Betrag oder eine Fehlermeldung.

- **Nach dem Nachschlagen** bleibt die Nummer im Feld stehen und ist markiert — tippen Sie einfach
  die nächste darüber. **Solange Sie eine neue Nummer getippt, aber noch nicht nachgeschlagen
  haben, ist Ausgabe erfassen grau.** So kann nichts beim falschen Haushalt gebucht werden, auch
  wenn noch der vorige zu sehen ist. Eingabetaste drücken, und die Schaltfläche gilt wieder.

- **Bemerkung beachten:** Ist beim Haushalt **Bei der Ausgabe beachten** angehakt, steht direkt
  unter der Kundennummer ein farbiger Streifen **Bemerkung beachten** — siehe „Bemerkung beachten".

- **Darunter** Name, Karte, Gruppe und Status, und rechts **Zur Kundenübersicht**. Dann die Felder
  **Erwachsene**, **Kinder**, **Eier**, **Gezahlt**, **Saldo** und — solange eine
  Aktionserinnerung läuft — ihr Kästchen.

- **Danach** die letzte Ausgabe des Haushalts, die Art des Nachweises, bis wann er gilt und wie oft
  schon an ihn erinnert wurde. Ist der Nachweis abgelaufen, stehen dort **Erinnerung erfassen** und
  **Neuer Nachweis**; der neue Nachweis wird gleich in dieser Zeile eingetragen.

- **Ganz unten** die Bemerkung mit **Bemerkung bearbeiten** — ebenfalls an Ort und Stelle — und dem
  Kästchen **Bei der Ausgabe beachten**, bei einem gesperrten Haushalt darüber der **Sperrgrund**.
  Rechts, deutlich abgesetzt, die seltenen Schritte: **Eintrag entfernen** (nur wenn heute schon
  erfasst), **Sperren** bzw. **Sperre aufheben** und **Archivieren**. Jeder fragt vorher nach.

**Die Haushalte dieser Ausgabe.** Unter der Maske steht die ganze Gruppe mit denselben Spalten wie
unter **Kunden verwalten** — nur steht hier **Erinnerungen**, wo dort **Letzte Ausgabe** steht — und
zusätzlich **Heute**: wer schon abgeholt hat, ist dort mit **abgeholt** markiert. Gesperrte
Haushalte stehen mit in der Liste, archivierte nicht. Ein Klick auf einen Namen schlägt den Haushalt
in der Maske nach.

## Übersichten und „Zu erledigen"

**Übersichten.** Der Reiter **Übersichten** sammelt die Listen, in denen man etwas nachschlägt —
nach Bereichen geordnet, jede mit ihrer Anzahl. Heute sind es drei: **Karten neu ausstellen** und
**Karten drucken** (unter _Kunden_) sowie **Ausgabetermine** (unter _Ausgaben_). Eine **0** heißt:
die Liste ist leer.

**Kundenliste als Excel-Datei.** Unter _Kunden_ steht auch **Kundenliste als Excel-Datei
herunterladen**. Ein Klick speichert die Liste mit allen aktiven und gesperrten Haushalten; das Datum
steht im Dateinamen. Filter unter **Kunden verwalten** wirken sich nicht aus. Die Datei ist eine
**Kopie**: Was Sie darin ändern, kommt nicht in die Software. Sie enthält Namen von Kunden — bitte
löschen, wenn sie nicht mehr gebraucht wird.

**Zu erledigen.** Wartet etwas darauf, erledigt zu werden, steht es auf der **Start**-Seite unter
**Zu erledigen** — die Karten, die neu ausgestellt werden müssen, und die Karten, die noch gedruckt
werden müssen. Ein Klick führt zur
selben Liste wie in den Übersichten, mit derselben Zahl. Der Block erscheint **nur, wenn etwas
ansteht**, und verschwindet von selbst, sobald alles erledigt ist.

## Die Kundenliste filtern

Unter **Kunden verwalten** stehen über der Tabelle die Filter. Alle gesetzten Filter gelten
zugleich; welche gerade gelten, steht in der Zeile **„Gefiltert: …"** über der Tabelle. **Filter
zurücksetzen** hebt alle auf.

**Erwachsene und Kinder.** Ein Klick öffnet eine Liste mit Kästchen — eine Zahl für jede Größe, die
es bei Ihren Haushalten gibt. Anfangs ist alles angehakt, also wird nichts gefiltert. Beispiele:

- **Mehr als 5 Kinder:** bei **Kinder** die Häkchen von 0 bis 5 entfernen.
- **Keine Kinder:** bei **Kinder** nur die 0 angehakt lassen.
- **Mit Kindern:** bei **Kinder** das Häkchen bei 0 entfernen.

> **Ein Häkchen zählt erst nach „Filtern".** Bis dahin ändert sich die Tabelle nicht. Wer alle
> Kästchen wieder anhakt und **Filtern** klickt, hebt den Filter auf.

**Letzte Ausgabe vor.** Ein Datum eingeben (TT.MM.JJJJ) zeigt die Haushalte, die zuletzt **vor**
diesem Tag etwas abgeholt haben — so finden Sie, wer **seit einem bestimmten Tag nicht mehr da**
war. Wer an diesem Tag selbst abgeholt hat, zählt nicht dazu.

> **Wer noch nie abgeholt hat, erscheint hier nie** — gleich welches Datum Sie eingeben.

**Nachweis endet vor.** Zeigt die Haushalte, deren Nachweis **vor** dem eingegebenen Tag endet —
etwa alle, die bis Jahresende einen neuen bringen müssen.

**Aktionserinnerung.** Solange eine läuft, steht ein Filter mit ihrem Namen (etwa
„Weihnachtstüte") bei den anderen. **nicht abgehakt** zeigt, wer noch fehlt; **abgehakt**, wer
schon abgehakt ist. Die Zahlen passen zu „x von y abgehakt" in den Einstellungen.

> **Archivierte Haushalte erscheinen in diesem Filter nie** — auch nicht mit **Archivierte
> Haushalte anzeigen**. Sie nehmen an der Aktion nicht teil.

## Karten drucken

Die Software druckt keine Karten. Manchmal bekommt ein Haushalt erst eine vorläufige Karte und die
richtige wird später gedruckt — damit das nicht vergessen wird, merkt sich die Software jede Karte,
die noch nicht gedruckt ist.

**Beim Ausstellen.** Bei der Aufnahme, beim Neuausstellen nach Verlust und in der Liste **Karten neu
ausstellen** steht das Kästchen **„Karte ist bereits gedruckt"**. Haken Sie es an, wenn Sie die
Karte gleich mitdrucken — dann erscheint sie nirgends mehr. Bleibt es leer, kommt die Karte auf die
Liste **Karten drucken**. Eine Karte aus einem **Wechsel der Kundennummer** kommt immer auf die
Liste; dort gibt es kein Kästchen.

**Die Liste.** **Karten drucken** finden Sie unter **Übersichten** und, solange etwas aussteht, auf
der Start-Seite unter **Zu erledigen**. Pro Haushalt steht dort nur seine aktuelle Karte, die am
längsten wartende zuoberst. Ist die Karte gedruckt, klicken Sie in ihrer Zeile auf **Gedruckt** —
die Zeile verschwindet. Gesperrte Haushalte bleiben auf der Liste, archivierte fallen heraus.

> **Zurücknehmen geht nur sofort.** Direkt nach dem Abhaken steht oben **Rückgängig**. Sobald Sie die
> Seite verlassen oder neu laden, ist diese Möglichkeit weg.

An der Ausgabe ändert sich nichts: Eine noch nicht gedruckte Karte gilt genauso wie eine gedruckte.
Wann eine Karte gedruckt wurde, steht in der Kartenansicht des Kunden bei jeder Karte.

**Abschreiben.** Die Kartenansicht zeigt die Karte so, wie sie ausgestellt wurde — mit den Zahlen
von damals und ohne Preis. Hat sich der Haushalt seitdem geändert, steht das unter der Karte; die
neue Karte stellen Sie dann unter **Karten neu ausstellen** aus.

## Bestehende Karten übernehmen

Viele Haushalte haben schon eine Karte, etwa die `33k4`. Damit sie gültig bleibt, geben Sie bei der
Aufnahme ihre Nummer ein: Im Abschnitt **Zuordnung** steht unter der Kundennummer die
**Kartennummer**. Die Software schlägt die nächste freie vor. Tippen Sie stattdessen die Zahl ein,
die auf der Karte **hinter dem k** steht — bei `33k4` also die **4**. Die nächste Karte dieses
Haushalts ist dann die `33k5`.

- **Karte ist bereits gedruckt** anhaken. Vergessen? Dann steht die Karte unter **Karten drucken**
  und lässt sich dort mit **Gedruckt** abhaken.
- **Vorher prüfen, ob die Karte noch stimmt.** Die Software merkt sich zu ihr die heutigen Zahlen der
  Erwachsenen und Kinder. Steht auf dem Papier etwas anderes, fällt ihr das nicht auf.
- **Kleiner als vorgeschlagen geht nicht**, und größer als 99 auch nicht.

> **Nach der Aufnahme lässt sich die Kartennummer nicht mehr ändern.** Vergleichen Sie deshalb beim
> ersten Besuch jedes Haushalts die Karte mit der Nummer auf dem Bildschirm. Ist die Zahl auf der
> Karte **höher**, meldet die Software das nicht.

**Zu niedrig eingetippt?** Beim Kunden **Karte neu ausstellen (Verlust)** — so oft, bis die Nummer
stimmt; beim letzten Mal **Karte ist bereits gedruckt** anhaken. Diese Karten zählen bei dem Haushalt
unter **davon nach Verlust** mit.

**Zu hoch eingetippt?** Dann gilt die Karte des Haushalts als ungültig, und er braucht eine neue mit
der eingetippten Nummer.

## Bemerkung beachten

Manche Bemerkungen müssen bei der **nächsten** Ausgabe gelesen werden — etwa „neue Karte
aushändigen", wenn eine Karte gedruckt an der Theke bereitliegt. Dafür gibt es neben der Bemerkung
das Kästchen **Bei der Ausgabe beachten**, beim Kunden und an der Ausgabe. Ein Klick speichert
sofort; es geht auch, wenn noch keine Bemerkung dasteht.

**An der Ausgabe.** Solange es angehakt ist, erscheint nach dem Nachschlagen oben ein farbiger
Streifen **Bemerkung beachten**, und in der Liste der Haushalte steht hinter dem Namen ein Zeichen —
so sehen Sie vor Beginn, wessen Karte bereitliegen muss. Die Bemerkung selbst lesen Sie unten in der
Maske. Mit **Gesehen** verschwindet der Streifen.

**Zwischen den Ausgaben.** Dasselbe Zeichen steht jederzeit unter **Kunden verwalten** hinter dem
Namen, auch wenn keine Ausgabe läuft. Ein Klick auf den Namen öffnet den Kunden; dort ist die
**Bemerkung** in derselben Farbe umrandet. Archivierte Haushalte tragen kein Zeichen.

> **Nur Sie schalten es ab.** Das Erfassen der Ausgabe ändert nichts daran, und der Streifen hält
> niemanden auf. Eine Zeile, die sich erledigt hat, löschen Sie mit **Bemerkung bearbeiten** gleich
> mit — sonst steht „neue Karte aushändigen" beim nächsten Mal noch da.

## Aktionserinnerung

Für eine Aktion, bei der jeder Haushalt einmal etwas bekommt — etwa eine Weihnachtstüte —, oder für
alles andere, das Sie bei jedem Haushalt einmal abhaken möchten, merkt sich die Software, wer schon
abgehakt ist.

**Erstellen.** Unter **Einstellungen**, Abschnitt **Aktionserinnerung**, geben Sie der Erinnerung
einen Namen (z. B. „Weihnachtstüte") und klicken **Erstellen**. Ab dann ist jeder aktive und jeder
gesperrte Haushalt **noch nicht abgehakt** — auch wer während der Aktion neu aufgenommen wird. Es
gibt immer nur eine Erinnerung. Den Namen können Sie dort jederzeit ändern; die Häkchen bleiben dabei
erhalten.

**Abhaken.** An der **Ausgabe** (nach dem Nachschlagen) und beim Kunden selbst steht ein Kästchen
mit dem Namen der Erinnerung. Solange es leer ist, ist es farbig hervorgehoben und trägt eine
Glocke. Ein Klick hakt ab und ist sofort gespeichert; ein zweiter Klick nimmt das Häkchen wieder
weg. Beim Kunden geht das jederzeit, auch ohne laufende Ausgabe.

> **Das Erfassen der Ausgabe hakt nichts ab.** Geben Sie die Tüte mit, setzen Sie das Häkchen
> selbst. Umgekehrt hält ein leeres Kästchen niemanden auf.

**Fortschritt.** In den Einstellungen steht, wie viele Haushalte schon abgehakt sind („38 von 240
abgehakt") und wann die Erinnerung erstellt wurde. **Wer** noch fehlt, zeigt die Kundenliste (siehe
„Die Kundenliste filtern").

> **Löschen löscht alle Häkchen.** Die Software fragt vorher nach und nennt die Zahl. Danach
> verschwindet das Kästchen überall; erstellen Sie eine neue Erinnerung, beginnt jeder Haushalt
> wieder bei **noch nicht abgehakt**. Die Erinnerung löscht sich nie von selbst.

## Frühere Ausgaben nachschlagen

**Wo die Liste steht.** Unter **Übersichten** führt **Ausgabetermine** zu einer Liste aller
Ausgaben, die neueste zuoberst. Schneller geht es vom Bildschirm **Ausgabe** aus: bei der
laufenden Ausgabe über **Ausgabetermine** in der Kopfzeile, bei der zuletzt beendeten über **Alle
Ausgabetermine**.

**Was eine Zeile sagt.** Datum, Gruppe(n), wie viele Haushalte abgeholt haben und wie viel
eingenommen wurde. Läuft gerade eine Ausgabe, steht sie oben und ist mit **Läuft** gekennzeichnet;
ihre beiden Zahlen sind **vorläufig** und wachsen weiter, solange erfasst wird.

**Was ein Ausgabetermin zeigt.** Ein Klick auf eine Zeile öffnet den Nachmittag: oben Beginn, Ende,
Gruppe(n), Haushalte und Summe, darunter eine Zeile je Haushalt, der etwas abgeholt hat — mit
Nummer, Name, Karte, Gruppe, Erwachsenen und Kindern, Nachweisdatum, Erinnerungen und, nebeneinander
am Ende der Zeile, **Preis** und **Gezahlt**. Wer nicht gekommen ist, steht nicht in der Tabelle, und Sperrungen und
Archivierungen des Nachmittags stehen dort ebenfalls nicht — die stehen beim Haushalt selbst.
Ändern lässt sich hier nichts; Korrekturen laufen weiter über **Ausgabe**.

> **Eine beendete Ausgabe zeigt die Haushalte so, wie sie an jenem Nachmittag waren** — mit dem
> Namen, der Nummer, der Karte, den Erwachsenen und Kindern, dem Nachweisdatum und den
> Erinnerungen, die damals galten. Wird ein Name nächste Woche berichtigt, ein neuer Nachweis
> eingetragen oder eine Nummer geändert, ändert das **nichts** an der Tabelle der letzten Ausgabe.
> Bei der laufenden und bei einer wieder geöffneten Ausgabe ist es umgekehrt: dort gilt der
> aktuelle Stand, und jede Korrektur kommt noch an.

## Verpasste Ausgaben

Bei einem Haushalt steht — beim Kunden selbst und unter **Ausgabe**, sobald Sie ihn nachgeschlagen
haben — die Zahl **Ausgaben in Folge verpasst**. Gezählt werden nur Ausgaben, die **tatsächlich
stattgefunden haben**: beendete Ausgaben, bei denen die Gruppe des Haushalts an der Reihe war und er
nichts abgeholt hat. Eine ausgefallene Woche zählt nicht mit, denn es gab an ihr keine Ausgabe; die
gerade laufende zählt ebenfalls nicht, und Ausgaben vor der Anmeldung des Haushalts auch nicht.
Sobald er wieder abholt, beginnt die Zählung von vorn, und die Zeile verschwindet.

Die Zahl ist ein Hinweis und sonst nichts. Die Software zieht keine Folgerung daraus: niemand wird
deswegen gesperrt oder archiviert. Auch bei einem gesperrten Haushalt läuft die Zählung weiter — was
eine Zahl bedeutet, entscheiden Sie.

## Saldo — Guthaben und offene Beträge

Nicht jeder Haushalt zahlt genau den Betrag, der an diesem Tag fällig ist. Mancher gibt weniger,
mancher gibt mehr, damit er es sich bis zur nächsten Woche nicht merken muss. Bisher stand das
handschriftlich in der Excel-Liste; die Software rechnet es jetzt selbst mit und nennt das Ergebnis
**Saldo**.

Der Saldo steht unter **Ausgabe** neben **Gezahlt**, und beim Kunden selbst über
der Liste **Bisherige Ausgaben**. Ein Vorzeichen sagt, wie der Haushalt dasteht:

| Anzeige          | Bedeutung                                                                  |
| ---------------- | -------------------------------------------------------------------------- |
| **ausgeglichen** | Der Haushalt schuldet nichts und hat nichts gut. Der Normalfall.           |
| **−2,00 €**      | Der Haushalt schuldet noch 2,00 €. Der Betrag wird heute mit gefordert.    |
| **+2,00 €**      | Der Haushalt hat 2,00 € zu viel gezahlt. Der Betrag wird heute verrechnet. |

Unter **Ausgabe** ist das Feld zusätzlich schwach eingefärbt: **rot**, wenn der Haushalt noch etwas
schuldet, **blau**, wenn er etwas gut hat, und grau wie die übrigen Felder, wenn alles ausgeglichen
ist. Die Farbe wiederholt nur das Vorzeichen — wer sie nicht unterscheiden kann oder das Blatt in
Schwarzweiß ausdruckt, liest dasselbe am **−** oder **+** ab.

In der Liste **Bisherige Ausgaben** beim Kunden trägt jede Zeile denselben Vorzeichen-Hinweis: neben
dem gezahlten Betrag steht **−2,00 €**, wenn an dem Tag 2,00 € zu wenig übergeben wurden, **+2,00 €**,
wenn es 2,00 € zu viel waren, und **genau**, wenn der geforderte Betrag genau gezahlt wurde. Dieser
Hinweis ist zusätzlich rot, blau oder grün hinterlegt — auch hier nur als Wiederholung dessen, was
schon dasteht. **Gefordert** ist dabei der Betrag, der an jenem Tag verlangt wurde (der Preis, um den
damaligen Saldo verschoben), **Preis** die reinen Kosten der Woche. Bei einer kostenlosen Ausgabe
steht unter **Gefordert** das Wort **kostenlos**, gezahlt sind 0,00 € und der Hinweis lautet
**genau** — eine alte Schuld bleibt im Saldo stehen.

Der **geforderte Betrag** ist der, den Sie heute kassieren — unter **Ausgabe** steht er neben
**Gezahlt** in Klammern („von 4,00 €"): der Preis dieser Woche, um den Saldo erhöht
oder verringert. Er kann höher sein als der Preis — dann zahlt der Haushalt eine alte Schuld mit ab —
oder niedriger bis hinunter auf **0,00 €**, wenn ein Guthaben die ganze Woche deckt. Ausgezahlt wird
ein Guthaben nie; es bleibt stehen und wird bei den nächsten Ausgaben verbraucht.

### Beim Erfassen

Das Feld **Gezahlt** ist bereits mit dem geforderten Betrag ausgefüllt. **Im Normalfall bestätigen Sie
es einfach** mit **Ausgabe erfassen** — Sie müssen nichts rechnen und nichts eintippen.

Gibt der Haushalt weniger, tragen Sie den tatsächlich erhaltenen Betrag ein; der Rest steht ab sofort
mit einem **Minus** im Saldo des Haushalts und wird bei der nächsten Ausgabe mit gefordert. Gibt jemand mehr, fragt
die Software einmal nach („… wirklich so buchen?“) und bucht den Betrag erst nach Ihrer Bestätigung.
Diese Rückfrage ist keine Ablehnung — sie fängt nur den vertippten Betrag ab, denn ein zu hoch
gebuchtes Guthaben würde stillschweigend die nächsten Wochen bezahlen.

Wer heute nichts zahlt, bekommt trotzdem Lebensmittel: tragen Sie **0** ein. Der offene Betrag wird
festgehalten, mehr passiert nicht — was mit einer Schuld geschieht, entscheiden weiterhin Sie und
nicht das Programm.

**Nach dem Erfassen ist die Maske wieder leer.** Der Haushalt und die Beträge verschwinden, das
Nummernfeld steht leer und bereit für den nächsten. Neben **Ausgabe erfassen** steht eine grüne
Zeile, die sagt, was gebucht wurde: Kundennummer, Name, Betrag und Uhrzeit. Darin führt
**Korrigieren** mit einem Klick zurück zu genau diesem Haushalt. Die Zeile bleibt stehen, bis Sie
die nächste Nummer nachschlagen.

### Einen Fehler berichtigen

**Solange die Ausgabe läuft** können Sie einen Eintrag ändern. Zwei Wege führen zum Haushalt zurück:
die Nummer unter **Ausgabe** noch einmal eingeben — oder, solange die Bestätigungszeile der eben
erfassten Ausgabe zu sehen ist, dort auf **Korrigieren** klicken. Neben der Schaltfläche steht
dann **Bereits ausgegeben** mit der Uhrzeit, **Gezahlt** zeigt den gebuchten Betrag, und die
Schaltfläche heißt **Betrag speichern** — den richtigen Betrag eintragen und speichern. Mit
**Eintrag entfernen** unten rechts verschwindet die Buchung ganz; der Saldo steht danach wieder so
wie vorher, und die Rückfrage nennt Ihnen diesen Stand, bevor Sie bestätigen.

**Ist die Ausgabe beendet, geht das nicht mehr** — festgeschriebene Einträge sind das Protokoll
dessen, was tatsächlich geschehen ist, und werden nicht nachträglich verändert. Fällt der Fehler
kurz nach dem Beenden auf, können Sie die Ausgabe noch einmal öffnen (siehe **Die Ausgabe starten
und beenden**), solange keine neue läuft. Sonst gibt es einen einfachen Weg:

> **Fällt ein Fehler später auf, wird er bei der nächsten Ausgabe des Haushalts ausgeglichen.**
> Haben Sie 5,00 € gebucht, obwohl nur 3,00 € übergeben wurden, tragen Sie bei der nächsten Ausgabe
> 2,00 € weniger ein als gefordert — der Rest bleibt als **Minusbetrag** stehen. Umgekehrt tragen Sie
> 2,00 € mehr ein, wenn zu wenig gebucht wurde. Der Saldo trägt die Korrektur von selbst weiter, und
> die Kasse stimmt wieder.

Notieren Sie einen solchen Fall bitte kurz, solange Sie ihn im Kopf haben — die Software kann nicht
wissen, dass eine spätere Zahlung eine Berichtigung war.

## Kundennummer ändern

Die Kundennummer eines Haushalts liegt nicht mehr für immer fest. Sie können sie beim Kunden im
Abschnitt **Gruppe und Kundennummer** auf jede freie Nummer umstellen — etwa wenn eine Familie
zurückkommt und ihre alte Nummer wieder haben möchte, wenn Nummern beieinander liegen sollen oder
wenn sich jemand schlicht vertippt hat. Einen Grund fragt die Software nicht ab.

Sie wählen dort zuerst die Gruppe und darunter eine Nummer — angeboten werden die freien Nummern
dieser Gruppe. Ist in einer Gruppe keine Nummer mehr frei, steht das dort und die Gruppe lässt sich
nicht wählen.

> **Die Nummer bestimmt die Gruppe**, so wie im Papierregister: **gerade Nummern sind BLAU, ungerade
> ROT.** Deshalb gibt es keine eigene Einstellung für die Gruppe — wer den Haushalt in die andere
> Woche holen will, gibt ihm eine Nummer der anderen Sorte. Und weil beide Hälften getrennt voll
> laufen können, kann in einer Woche keine Nummer mehr frei sein, während in der anderen noch
> welche sind.

Bevor gespeichert wird, nennt Ihnen die Software alle drei Angaben: die neue Kundennummer, die
**Gruppe** und die neue **Kartennummer**. Alle drei brauchen Sie:

> **Mit dem Speichern wird eine neue Karte ausgestellt.** Schreiben Sie die genannte Kartennummer auf
> eine Karte der genannten Gruppe und geben Sie sie dem Haushalt mit. Die alte Karte ist ab sofort
> ungültig und darf an der Ausgabe nicht mehr angenommen werden — bitte nehmen Sie sie wieder an
> sich.

Zwei Dinge sehen dabei ungewohnt aus und sind trotzdem richtig:

- **Die neue Kartennummer zählt nicht bei dem Haushalt weiter, sondern bei der Nummer.** Wer bisher
  `100k2` hatte und auf die 105 wechselt, bekommt vielleicht `105k7` — weil auf der 105 schon sechs
  Karten ausgegeben wurden. Der Sprung gehört zur Nummer, nicht zum Haushalt.
- **Die alten Karten behalten in der Übersicht ihre alten Nummern.** Sie werden nicht umgeschrieben.
  Nur so kann keine Kartennummer zweimal in Umlauf geraten.

Die frei gewordene Nummer steht **sofort** wieder für eine Aufnahme zur Verfügung. Rückgängig machen
lässt sich ein Wechsel nicht: Wenn Sie die alte Nummer wieder vergeben möchten, ist das ein zweiter
Wechsel — und der stellt wieder eine neue Karte aus.

## Wenn etwas nicht funktioniert

| Beobachtung                                              | Was zu tun ist                                                                                                                                                                                                |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Die Seite lädt nicht                                     | Im Dock auf **FD-Management** klicken.                                                                                                                                                                        |
| Eine Meldung erscheint, die Sie nicht kennen             | Bildschirmfoto machen und melden. Nichts weiter anklicken.                                                                                                                                                    |
| Eine Karte wird abgewiesen, obwohl sie gültig aussieht   | Nicht überschreiben, sondern melden — dafür ist die Testphase da.                                                                                                                                             |
| Das Programm reagiert nicht mehr                         | Im Dock auf **FD-Management** klicken und warten. Nach etwa 15 Sekunden fragt es, ob es neu starten soll: **Neu starten**. Gespeicherte Daten gehen dabei nicht verloren, nur was noch nicht gespeichert war. |
| Auch danach geht es nicht, oder eine Seite bleibt kaputt | Den Rechner neu starten und dann auf das Symbol klicken.                                                                                                                                                      |
| Nach dem Klick erscheint eine Meldung                    | Bildschirmfoto machen und melden. Nennt die Meldung eine Datei, schicken Sie sie bitte **nur** der Person, die die Software betreut: Darin können Kundendaten stehen.                                         |

## Was Sie wissen sollten

- **Es gibt keine Anmeldung.** Wer den Rechner benutzen kann, sieht und ändert das ganze Register.
  Der Bildschirm sollte gesperrt werden, sobald jemand den Platz verlässt.
- **Nichts verlässt den Rechner.** Es werden keine Daten ins Internet übertragen.
- **Nichts wird endgültig gelöscht.** Kunden werden archiviert und bleiben auffindbar.
- **Änderungen sind sofort wirksam** und werden protokolliert — mit Datum und Grund, aber ohne Namen,
  da es keine Anmeldung gibt.

## Rückmeldungen und Fragen

_(Name und Kontakt der betreuenden Person hier eintragen)_

Alles, was Ihnen auffällt, ist in dieser Phase willkommen — auch Kleinigkeiten und
„das habe ich anders erwartet“. Bitte notieren Sie dazu: **welcher Bildschirm**, **was Sie getan
haben**, **was Sie erwartet haben** und **was stattdessen passiert ist**.
