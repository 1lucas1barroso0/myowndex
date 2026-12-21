#!/usr/bin/env bash
# Stage the complete audit so failed checks cannot replace a working ranking.
set -euo pipefail
cd "$(dirname "$0")/.."
# Use the release checks before scoring or replacing any of the four lists.
npm audit --package-lock-only --omit=dev --audit-level=moderate
npm run freshness
node --test tests/catalog-bilingual.unit.test.mjs
root=$PWD
stage=$(mktemp -d)
trap 'rm -rf -- "$stage"' EXIT
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 PYTHONHASHSEED=0
unset AUDIT_NO_ITEMS AUDIT_REUSE_MATRICES AUDIT_INTRINSIC_MATRICES AUDIT_MATRICES PYTHONOPTIMIZE
mkdir -p "$stage"/{src,public/catalog/v1,tests,server}
cp -R src/core src/data "$stage/src/"
cp -R scripts "$stage/"
cp package.json "$stage/"
cp public/catalog/v1/{item,move}.json "$stage/public/catalog/v1/"
cp server/authoritativeActions.js "$stage/server/"
cp tests/*meta*.unit.test.mjs tests/sem-lendas*.unit.test.mjs "$stage/tests/"
cd "$stage"
python scripts/sincronizar-meta.py audit
for group in restricted open; do
    source="audit/$group-input.json"
    python scripts/testar-tiers-sem-lendas.py "$source"
    if ! bash scripts/recalcular-meta.sh "$group" audit; then
        tail -n 20 audit/"$group"-*.log
        exit 1
    fi
    python scripts/opcoes-meta.py audit "$group" "$source"
    python scripts/evidencias-opcoes.py audit "$group" "$source"
done
python scripts/resumir-meta.py audit
python scripts/resumir-opcoes.py audit
for group in restricted open; do
    python scripts/leituras-meta.py audit "$group" "audit/$group-input.json"
done
python scripts/empacotar-leituras.py audit
for group in restricted open; do
    python scripts/validar-meta.py audit "$group"
done
node --test tests/*.unit.test.mjs
for name in sem-lendas-tiers-mode meta-aberto meta-desempenho meta-opcoes-{restricted,open} meta-leituras-{restricted,open}; do
    file="src/data/$name.json"
    if [[ "${1:-}" == --check ]]; then
        cmp "$file" "$root/$file"
    else
        cp "$file" "$root/$file"
    fi
done
