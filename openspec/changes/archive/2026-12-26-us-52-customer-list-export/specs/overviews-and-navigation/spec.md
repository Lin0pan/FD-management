# Spec Delta

## ADDED Requirements

### Requirement: „Übersichten" offers the customer list as a file

„Übersichten" SHALL show „Kundenliste als Excel-Datei herunterladen" as the last row under „Kunden".
The row SHALL download the file (`customer-list`) and leave the page open. It SHALL carry a download
icon, and neither a count nor the arrow of the rows that open a list. While no settings are in force,
the message and link „Einstellungen" of „Kunden verwalten" SHALL stand in its place.

Source: US-52

#### Scenario: Downloading the list

- **WHEN** staff click „Kundenliste als Excel-Datei herunterladen"
- **THEN** the Excel file is downloaded and „Übersichten" stays on the screen

#### Scenario: Nothing is recorded

- **WHEN** staff download the file
- **THEN** the log holds no entry for it

#### Scenario: Before any settings exist

- **WHEN** no settings have taken effect and staff open „Übersichten"
- **THEN** „Es sind noch keine Einstellungen hinterlegt. Bitte die Grundeinstellungen einspielen."
  and the link „Einstellungen" are shown instead of the download, and the other rows as always
