#!/usr/bin/env bash
# Auto-deploy for friday: when origin/main moves, test and build it in its own clone,
# and only then copy it over the live app. Run every minute by bloom-studio-deploy.timer.
# Run by the service from a copy of main's version, so `git reset` below can't rewrite it mid-run.
{
set -euo pipefail
export PATH="$HOME/.local/bin:$PATH"
BUILD="$HOME/bloom-studio-build"   # clone of the GitHub repo (read-only deploy key)
LIVE="$HOME/bloom-studio"          # what the services run from; keeps .env, .eve and logs
WEB=/var/www/studio
cd "$BUILD"

git fetch -q origin main
new=$(git rev-parse origin/main)
# ponytail: a commit that fails is tried once, not every minute. Push a fix, or delete .tried-main to retry.
[ "$new" = "$(cat .tried-main 2>/dev/null)" ] && exit 0
echo "$new" > .tried-main
echo "Deploying $(git log -1 --format='%h %s' "$new")"

git reset -q --hard "$new"
git clean -qfdx -e .tried-main -e node_modules
npm ci --no-audit --no-fund --loglevel=error
npm test
VITE_AGENT_URL=https://studio.teddyonfriday.com npm run build
npx eve build

# Everything passed: now touch the live app. Excluded paths are never copied or deleted.
rsync -a --delete --exclude .git --exclude '.env*' --exclude .eve --exclude agent.log --exclude .tried-main "$BUILD/" "$LIVE/"
sudo rsync -a --delete "$BUILD/dist/" "$WEB/"
sudo systemctl restart bloom-studio-agent bloom-studio-history
echo "Deployed $new"
exit 0
}
