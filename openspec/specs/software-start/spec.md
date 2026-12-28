# software-start Specification

## Purpose

How DF start the software on their own machine without a terminal: one icon that starts it, checks
what it needs, opens it in the browser, and says in German what to do when that does not work.

## Requirements

### Requirement: One click brings the software to the screen

A click on the icon „FD-Management" SHALL open the software in the default browser. If it is not
running, it SHALL be started first, and the browser SHALL open only once the software answers.

Source: US-53

#### Scenario: After the Mac was switched on

- **WHEN** the software is not running and DF click the icon
- **THEN** the software starts and the browser opens on the Start page

#### Scenario: Already running

- **WHEN** the software is running and DF click the icon
- **THEN** the browser opens the software, and the running software is not restarted

#### Scenario: Clicked twice in a row

- **WHEN** DF click the icon again while the software is still starting
- **THEN** the software runs once and no error is shown

### Requirement: The software runs without a window

The software SHALL run in the background with no window of its own, until the user logs out or the
machine shuts down. Closing the browser SHALL NOT stop it.

Source: US-53

#### Scenario: Started

- **WHEN** the software has been started with the icon
- **THEN** no Terminal window is open

#### Scenario: Browser closed during a distribution

- **WHEN** the browser is closed while a session is running, and DF click the icon again
- **THEN** the software opens at once with the session still running

### Requirement: Nothing starts without a click

The software SHALL NOT start by itself when the user logs in or the machine is switched on.

Source: US-53

#### Scenario: After a restart of the Mac

- **WHEN** the Mac has been restarted and the user has logged in, but nobody has clicked the icon
- **THEN** the software is not running

### Requirement: A start is refused when something it needs is missing

Before a start the software SHALL check what it needs. If a check fails, a German dialog SHALL say
what is wrong and that the maintainer has to be told, and nothing SHALL be started. The checks SHALL
NOT change what the register holds, install anything or need the internet.

Source: US-53

#### Scenario: The register is missing

- **WHEN** the register file is not where it should be or is empty, no restore is waiting to become
  it, and DF click the icon
- **THEN** a dialog says that the register was not found, the software does not start, and no empty
  register is created

#### Scenario: A restore is waiting

- **WHEN** the register file is missing, a backup is waiting to be swapped in and DF click the icon
- **THEN** the software starts with the register from that backup

#### Scenario: The power went out in the middle of a save

- **WHEN** the machine went off while the register was being written, and DF click the icon later
- **THEN** the software starts, everything saved before is there, and the unfinished save is not

#### Scenario: The register does not fit the software

- **WHEN** the register lacks a migration the software brings, or has one the software does not know
- **THEN** a dialog says that register and software do not fit together, and the software does not
  start

#### Scenario: The software is not completely installed

- **WHEN** the built software, its packages, its configuration or the required Node version is missing
- **THEN** a dialog names what is missing, or without any Node that the project folder or Node is
  gone, and the software does not start

#### Scenario: Another program is in the way

- **WHEN** a different program occupies the address the software uses
- **THEN** a dialog says so, and the browser does not open that program

#### Scenario: Without internet

- **WHEN** the machine is offline and DF click the icon
- **THEN** the software starts as usual

### Requirement: A running software without its register is not opened

If the software is running and its register file is gone or empty, a click SHALL NOT open the browser.
A German dialog SHALL say that the customer data is missing and that nothing more may be entered.

Source: US-53

#### Scenario: The register was moved while the software ran

- **WHEN** the register file is moved away from a running software and DF click the icon
- **THEN** the dialog is shown and the browser does not open

### Requirement: A software that does not answer can be restarted

If the software is running but has not answered about 15 seconds after the click, a dialog SHALL offer
„Neu starten" and „Abbrechen", and say that saved data is kept. It SHALL only be restarted when DF
choose so.

Source: US-53

#### Scenario: Restarted

- **WHEN** the software hangs, DF click the icon and choose „Neu starten"
- **THEN** the software is stopped and started again, the browser opens, and everything saved before
  is still there

#### Scenario: The register is missing at the restart

- **WHEN** DF choose „Neu starten" and the register is missing
- **THEN** the software is not restarted, no empty register is created, and the dialog names the reason

#### Scenario: Cancelled

- **WHEN** DF choose „Abbrechen"
- **THEN** the software is left as it is

#### Scenario: Restarting by itself after a restore

- **WHEN** DF click the icon while the software restarts to swap a backup in, and it answers within
  15 seconds
- **THEN** the browser opens and no dialog is shown

### Requirement: A failed start names the log file

What the software reports while it runs SHALL be written to a log file on the same machine. If the
software was started or restarted and does not answer within about 15 seconds, a German dialog SHALL say so
and name that file. The log SHALL NOT grow without limit over repeated starts.

Source: US-53

#### Scenario: The software crashes on every attempt

- **WHEN** the software keeps crashing after a click
- **THEN** a dialog says that it could not be started and names the log file, and the next click tries
  again

#### Scenario: A large log

- **WHEN** the log file has passed its size limit, the software is not running and DF click the icon
- **THEN** a new log file is begun, and only the previous one is kept beside it

### Requirement: Only this machine can open the software

Started with the icon, the software SHALL be reachable only from the machine it runs on.

Source: US-53, ADR-003

#### Scenario: From another device

- **WHEN** another device in the same network opens the address of DF's machine
- **THEN** it does not reach the software

### Requirement: The maintainer sets up the icon with one command

One command SHALL set up the icon for the logged-in user, without administrator rights. It SHALL be
safe to repeat and SHALL NOT change the register. It SHALL refuse, with a reason, where the icon
would not work reliably.

Source: US-53

#### Scenario: Repeated

- **WHEN** the maintainer runs the command a second time, for example after moving the software
- **THEN** one icon exists, it starts the software from its present folder, and the register is
  unchanged

#### Scenario: An unsuitable folder

- **WHEN** the software lies in „Schreibtisch", „Dokumente", „Downloads" or iCloud Drive
- **THEN** the command sets nothing up and says that the software has to be moved

#### Scenario: A Node installation that moves

- **WHEN** the only Node was installed by a tool whose path changes with every version, and the
  maintainer has not named it to the command
- **THEN** the command sets nothing up and says which installation is needed

#### Scenario: Not a Mac

- **WHEN** the command is run on Windows or Linux
- **THEN** it sets nothing up and says that only the Mac is supported so far

### Requirement: One command installs the software on a new Mac

With the project folder on a Mac, one command SHALL install what the software needs, create the
register with its default settings, build the software and set up the icon. If a step fails, it SHALL
stop and name that step, and it SHALL be safe to run again.

Source: US-53

#### Scenario: A new Mac

- **WHEN** the maintainer runs the command on a Mac that has Node but no register
- **THEN** the icon exists afterwards, and a click on it opens the software with an empty register

#### Scenario: Run again after a failure

- **WHEN** the command stopped because the internet was gone, and is run again with internet
- **THEN** it completes, and nothing entered or set in the meantime is lost

### Requirement: A missing Node is installed through its official installer

If the required Node version is missing, the command SHALL offer to download the official installer.
It SHALL open it only after checking that it is genuine, and SHALL NOT ask for a password itself.

Source: US-53, ADR-011

#### Scenario: Node is missing

- **WHEN** Node is missing, the maintainer agrees and clicks through the installer
- **THEN** the command continues with the installation

#### Scenario: Declined

- **WHEN** the maintainer declines the download
- **THEN** nothing is installed, and the command says which version is needed and where to find it

#### Scenario: The download is not genuine

- **WHEN** the downloaded file fails the check
- **THEN** it is not opened, and the command stops and says so

### Requirement: The installation does not touch what is already in use

Apart from installing a missing Node, the command SHALL stop before changing anything, and say why,
if the project folder holds packages
built for another system, if its register needs a migration, or if the software is running.

Source: US-53, ADR-026

#### Scenario: Packages of another system

- **WHEN** the project folder is shared with a Linux sandbox that installed its packages there
- **THEN** the command stops, leaves them as they are, and advises a separate copy of the project

#### Scenario: An existing register needs a migration

- **WHEN** the folder holds a register from an older version of the software
- **THEN** the command stops, the register is unchanged, and it says that this is an update and needs
  a backup first

#### Scenario: An existing register that fits

- **WHEN** the folder holds a register of the same version
- **THEN** the command completes and the register keeps everything in it

#### Scenario: The software is running

- **WHEN** the software is running and the command is started
- **THEN** it stops, and the running software is not disturbed

### Requirement: A start from the terminal names what is in the way

Started from the terminal, the software SHALL say in German when it is not installed or built yet and
which commands do that, and when its port is taken. It SHALL then end at once, without reporting a
crash or trying again.

Source: US-53

#### Scenario: Started before it was installed

- **WHEN** the maintainer starts a fresh copy of the project that has no packages
- **THEN** the message names the commands for installing and building, and no stack trace is shown

#### Scenario: Not built yet

- **WHEN** the packages are installed but the software was never built
- **THEN** the message names the command for building

#### Scenario: The port is taken

- **WHEN** another program, or a second copy of the software, already uses the port
- **THEN** the message names the port, and the start ends without a second attempt

### Requirement: No usage data is sent

Neither building nor running the software SHALL send usage data to anyone.

Source: US-53, ADR-003

#### Scenario: Building

- **WHEN** the software is built on a machine where nothing about usage data was ever set
- **THEN** no usage data is sent
