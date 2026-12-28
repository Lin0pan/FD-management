#!/bin/bash
# Installs FD-Management on a Mac: bash scripts/install-mac.sh [--node <path>]
#
# For a new Mac, so it needs nothing but macOS and its bash 3.2. It helps to install Node, which
# `npm run setup` cannot do because npm comes with it, then runs the steps in order. Whether an
# installation is refused is decided by scripts/launch/mac/rules.mjs. Safe to run again (ADR-028).

set -u

stop() {
  echo "" >&2
  echo "Not installed. $1" >&2
  exit 1
}

if [ "$(uname)" != "Darwin" ]; then
  stop "Only macOS is supported so far."
fi

cd "$(dirname "$0")/.." || stop "The project folder cannot be opened."
MAJOR="$(tr -d '[:space:]' < .nvmrc)"
BY_HAND="Node $MAJOR is needed. Install it from https://nodejs.org/en/download (the macOS .pkg), then run this command again."
# Where the official installer puts it. The variable is there for the tests.
OFFICIAL_NODE="${FD_OFFICIAL_NODE:-/usr/local/bin/node}"

# --- Node --------------------------------------------------------------------------------------

fits() {
  [ -n "$1" ] && [ -x "$1" ] && [ "$("$1" -p process.versions.node 2>/dev/null | awk -F. '{print $1}')" = "$MAJOR" ]
}

# The official one first: its path lasts, while the check refuses that of a version manager.
find_node() {
  for candidate in "$OFFICIAL_NODE" "$(command -v node)"; do
    if fits "$candidate"; then
      echo "$candidate"
      return
    fi
  done
}

install_node() {
  echo "Node $MAJOR is not installed on this Mac."
  printf 'Download the official installer from nodejs.org and open it? [y/N] '
  answer=""
  read -r answer
  case "$answer" in
    y | Y | yes) ;;
    *) stop "$BY_HAND" ;;
  esac

  source="https://nodejs.org/dist/latest-v$MAJOR.x"
  work="$(mktemp -d)" || stop "No temporary folder could be made."
  trap 'rm -rf "$work"' EXIT

  line="$(curl -fsSL "$source/SHASUMS256.txt" | grep '\.pkg$')"
  expected="$(echo "$line" | awk '{print $1}')"
  name="$(echo "$line" | awk '{print $2}')"
  [ -n "$name" ] || stop "The download page could not be read. $BY_HAND"
  echo "Downloading $name ..."
  curl -fL --progress-bar -o "$work/$name" "$source/$name" || stop "The download failed. $BY_HAND"

  # The checksum comes from the same server and only finds a broken download; the signature is
  # what says who made it.
  if [ "$(shasum -a 256 "$work/$name" | awk '{print $1}')" != "$expected" ]; then
    stop "The download is damaged. Run this command again."
  fi
  if ! signature="$(pkgutil --check-signature "$work/$name")" ||
    ! echo "$signature" | grep -q "Developer ID Installer: Node.js Foundation"; then
    stop "The download is not signed by the Node.js Foundation and was not opened. $BY_HAND"
  fi

  echo "Opening the installer. This goes on when it is closed."
  open -W "$work/$name"
}

NODE=""
GIVEN=()
if [ "${1:-}" = "--node" ]; then
  NODE="${2:-}"
  fits "$NODE" || stop "$NODE is not a Node $MAJOR."
  GIVEN=(--node "$NODE")
else
  NODE="$(find_node)"
  if [ -z "$NODE" ]; then
    install_node
    NODE="$(find_node)"
    [ -n "$NODE" ] || stop "$BY_HAND"
  fi
fi
# npm lies beside its Node, and has to be that one's.
PATH="$(dirname "$NODE"):$PATH"
export PATH

# --- The steps ---------------------------------------------------------------------------------

step() {
  echo ""
  echo "==> $*"
  "$@" || stop "This step failed: $*. The output above says why. When it is solved, run this command again."
}

# `${GIVEN[@]+...}`, because bash 3.2 takes an empty list for an unset variable.
"$NODE" scripts/launch/mac/install.mjs ${GIVEN[@]+"${GIVEN[@]}"} --check || exit 1
step npm run setup
step npm run build
step "$NODE" scripts/launch/mac/install.mjs ${GIVEN[@]+"${GIVEN[@]}"}
