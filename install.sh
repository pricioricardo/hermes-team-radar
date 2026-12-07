#!/usr/bin/env bash
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HERMES_HOME="${HERMES_HOME:-$HOME/.hermes}"

mkdir -p "$HERMES_HOME/plugins" "$HERMES_HOME/dashboard-plugins" "$HERMES_HOME/desktop-plugins"

ln -sfn "$REPO_DIR" "$HERMES_HOME/plugins/hermes-team-radar"
ln -sfn "$REPO_DIR/dashboard" "$HERMES_HOME/dashboard-plugins/hermes-team-radar"
ln -sfn "$REPO_DIR/desktop" "$HERMES_HOME/desktop-plugins/hermes-team-radar"

echo "Installed hermes-team-radar:"
echo "  Plugin:    $HERMES_HOME/plugins/hermes-team-radar -> $REPO_DIR"
echo "  Dashboard: $HERMES_HOME/dashboard-plugins/hermes-team-radar -> $REPO_DIR/dashboard"
echo "  Desktop:   $HERMES_HOME/desktop-plugins/hermes-team-radar -> $REPO_DIR/desktop"
echo "Run 'hermes plugins enable hermes-team-radar' if not yet enabled, and restart 'hermes dashboard' to load the Team Radar tab."
