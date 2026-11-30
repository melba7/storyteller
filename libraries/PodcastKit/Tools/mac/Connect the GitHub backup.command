#!/bin/bash
# Double-click in Finder, once. Connects episode preparing to its GitHub backup
# (teach_github_backup.py, .github/workflows/podcast-backup.yml): asks for the private backup
# repository and the fine-grained token that can read and write it, keeps the token in this Mac's
# keychain (never in a file), clones the repository into ~/Storyteller Lofi/podcast-backup and sends
# it this Mac's first heartbeat. From then on every preparing run tells the backup it is here and
# takes in what the backup marked while it was away. Double-click again to change the token.
# Delete ~/Storyteller Lofi/podcast-backup to disconnect (the backup then stops after 90 minutes,
# since it hears nothing from this Mac and has nothing to pick from beyond what it last saw).
HERE="$(cd "$(dirname "$0")" && pwd)"
CLONE="$HOME/Storyteller Lofi/podcast-backup"
FOLDER="$HOME/Storyteller Lofi/PodcastTeaching"
export PATH="$PATH:/usr/bin:/bin:/usr/local/bin:/opt/homebrew/bin"
finish() { echo; read -r -p "Press Return to close this window. " _; exit "$1"; }

echo "This connects episode preparing to its GitHub backup."
echo
read -r -p "The backup repository, as owner/name [melba7/storyteller-podcast-backup]: " REPO
REPO="${REPO:-melba7/storyteller-podcast-backup}"
read -r -s -p "Paste the token (it is not shown): " TOKEN
echo
[ -n "$TOKEN" ] || { echo "No token was pasted, so nothing changed."; finish 1; }

security add-generic-password -U -s storyteller-podcast-backup -a github -w "$TOKEN" \
  || { echo "The keychain did not take the token, so nothing changed."; finish 1; }
BASIC=$(printf 'x-access-token:%s' "$TOKEN" | base64)
if [ ! -d "$CLONE/.git" ]; then
  git -c "http.extraHeader=Authorization: Basic $BASIC" clone -q "https://github.com/$REPO.git" "$CLONE" \
    || { echo "GitHub did not let this read $REPO. Check the name, and that the token may read and write its contents."; finish 1; }
fi
export BACKUP_TOKEN="$TOKEN"
python3 -u "$HERE/teach_github_backup.py" share --folder "$FOLDER" --clone "$CLONE" || finish 1
python3 -u "$HERE/teach_github_backup.py" push --clone "$CLONE" --message "Mac connected" \
  || { echo "GitHub did not let this write to $REPO. The token needs Contents: read and write."; finish 1; }
echo "Done. The backup now hears from this Mac on every preparing run."
finish 0
