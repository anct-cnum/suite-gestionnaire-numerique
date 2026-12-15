#!/bin/bash

# Tests de mutation limités aux lignes modifiées par rapport à une branche de base
# Usage: ./scripts/mutation-fichiers-modifies.sh <backend|frontend> [base, défaut origin/main]
#
# Les fichiers retenus reprennent le périmètre `mutate` de stryker-<perimetre>.conf.json ; seules leurs
# lignes ajoutées ou modifiées sont mutées. Le mode incrémental de Stryker réutilise les résultats du
# run précédent (reports/stryker-incremental-<perimetre>.json, mis en cache en CI).
# En CI (GITHUB_STEP_SUMMARY défini), un résumé du score est ajouté au récapitulatif du job.
# Hors CI, la concurrence est limitée à STRYKER_CONCURRENCY (défaut 50 % des cœurs).

set -euo pipefail

PERIMETRE="${1:-}"
BASE="${2:-origin/main}"

case "$PERIMETRE" in
  backend)
    INCLURE='^src/.*\.ts$'
    EXCLURE='^src/(components|presenters)/|\.test\.ts$|\.d\.ts$|^src/app/api/sentry/route\.ts$|^src/instrumentation\.ts$'
    ;;
  frontend)
    INCLURE='^src/components/.*\.tsx?$|^src/presenters/.*\.ts$'
    EXCLURE='\.test\.tsx?$|\.stories\.tsx$|^src/components/(Accessibilite|MentionsLegales|coop)/'
    ;;
  *)
    echo "Usage: $0 <backend|frontend> [base]" >&2
    exit 2
    ;;
esac

FICHIERS=$(git diff --name-only --diff-filter=AMR "$BASE"...HEAD | grep -E "$INCLURE" | grep -Ev "$EXCLURE" || true)

if [ -z "$FICHIERS" ]; then
  echo "Aucun fichier $PERIMETRE modifié par rapport à $BASE : rien à muter."
  if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
    printf '## Tests de mutation — %s\n\nAucun fichier modifié dans le périmètre.\n' "$PERIMETRE" >> "$GITHUB_STEP_SUMMARY"
  fi
  exit 0
fi

echo "Fichiers $PERIMETRE à muter :"
echo "$FICHIERS"

# Une cible par bloc de lignes ajoutées ou modifiées : « fichier:début-fin » (en-têtes « @@ -a,b +c,d @@ »)
# Stryker refuse une plage sur un chemin contenant un métacaractère de glob, et ne permet pas de l'échapper :
# pour les routes Next.js à segment dynamique ([id]…), tout le fichier est muté, crochets remplacés par
# le joker « un caractère »
CIBLES=()
while IFS= read -r FICHIER; do
  if [[ "$FICHIER" =~ [][{}*?] ]]; then
    CIBLES+=("$(echo "$FICHIER" | sed 's/[][{}*?]/?/g')")
    continue
  fi
  while IFS= read -r PLAGE; do
    CIBLES+=("$FICHIER:$PLAGE")
  done < <(git diff -U0 "$BASE"...HEAD -- "$FICHIER" | sed -nE 's/^@@ -[0-9,]+ \+([0-9]+)(,([0-9]+))? @@.*/\1 \3/p' \
    | awk '{ nombre = ($2 == "") ? 1 : $2; if (nombre > 0) print $1 "-" ($1 + nombre - 1) }')
done <<< "$FICHIERS"

if [ ${#CIBLES[@]} -eq 0 ]; then
  echo "Aucune ligne $PERIMETRE ajoutée ou modifiée (suppressions seules) : rien à muter."
  if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
    printf '## Tests de mutation — %s\n\nSuppressions seules : rien à muter.\n' "$PERIMETRE" >> "$GITHUB_STEP_SUMMARY"
  fi
  exit 0
fi

OPTIONS=(--incremental --incrementalFile "reports/stryker-incremental-$PERIMETRE.json")
if [ -z "${CI:-}" ]; then
  OPTIONS+=(--concurrency "${STRYKER_CONCURRENCY:-50%}")
fi

CODE=0
pnpm dotenv:test -- stryker run "stryker-$PERIMETRE.conf.json" --mutate "$(IFS=,; echo "${CIBLES[*]}")" "${OPTIONS[@]}" \
  || CODE=$?

RAPPORT="reports/mutation/mutation-$PERIMETRE.json"
if [ -n "${GITHUB_STEP_SUMMARY:-}" ] && [ -f "$RAPPORT" ]; then
  node - "$RAPPORT" "$PERIMETRE" >> "$GITHUB_STEP_SUMMARY" <<'EOF'
const fs = require('fs')
const [rapport, perimetre] = process.argv.slice(2)
const { files } = JSON.parse(fs.readFileSync(rapport, 'utf8'))

const compter = (mutants) => {
  const nombre = (statuts) => mutants.filter((mutant) => statuts.includes(mutant.status)).length
  const detectes = nombre(['Killed', 'Timeout'])
  const survivants = nombre(['Survived'])
  const sansCouverture = nombre(['NoCoverage'])
  const total = detectes + survivants + sansCouverture
  const score = total === 0 ? '—' : `${(100 * detectes / total).toFixed(2)} %`
  return { detectes, sansCouverture, score, survivants, total }
}

// Les mutants ignorés ou qui ne compilent pas n'entrent pas dans le score
const lignes = Object.entries(files)
  .map(([fichier, { mutants }]) => ({ fichier, ...compter(mutants) }))
  .filter((ligne) => ligne.total > 0)
const global = compter(Object.values(files).flatMap(({ mutants }) => mutants))

console.log(`## Tests de mutation — ${perimetre}\n`)
console.log(`Score : **${global.score}** (informatif, ne bloque pas la CI)\n`)
console.log('| Fichier | Score | Détectés | Survivants | Sans couverture |')
console.log('| --- | --- | --- | --- | --- |')
lignes.forEach((ligne) => {
  console.log(`| \`${ligne.fichier}\` | ${ligne.score} | ${ligne.detectes} | ${ligne.survivants} | ${ligne.sansCouverture} |`)
})

const nonDetectes = Object.entries(files).flatMap(([fichier, { mutants }]) =>
  mutants
    .filter((mutant) => ['Survived', 'NoCoverage'].includes(mutant.status))
    .map((mutant) => `- \`${fichier}:${mutant.location.start.line}\` ${mutant.mutatorName} (${mutant.status})`))
if (nonDetectes.length > 0) {
  console.log(`\n<details><summary>${nonDetectes.length} mutant(s) non détecté(s)</summary>\n`)
  console.log(nonDetectes.join('\n'))
  console.log('\n</details>\n')
}
console.log('Rapport HTML complet : artefact du job.\n')
EOF
fi

exit $CODE
