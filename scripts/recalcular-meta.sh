set -e
unset AUDIT_NO_ITEMS AUDIT_BOND AUDIT_REUSE_MATRICES AUDIT_INTRINSIC_MATRICES AUDIT_BOND_MATRICES
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 AUDIT_WORKERS=4
g=$1; p="${2:?Informe o diretório dos dados}"/$g
pub=src/data/sem-lendas.json
if [ "$g" = open ];then pub="${2:?Informe o diretório dos dados}"/open/open-published.json;fi
run_calc(){ python scripts/revisar-tiers-sem-lendas.py "$pub" "$1.json" "$p-input.json" "$2" > "$1.log" 2>&1; }
for c in eq no; do
 if [ "$c" = no ];then export AUDIT_NO_ITEMS=1;fi
 AUDIT_MATRICES="$p-$c" run_calc "$p-$c" both &
 first=$!
 AUDIT_BOND=1 AUDIT_MATRICES="$p-bond-$c" run_calc "$p-bond-$c" with &
 second=$!
 wait $first; wait $second
done
unset AUDIT_NO_ITEMS
AUDIT_REUSE_MATRICES="$p-bond-eq" AUDIT_INTRINSIC_MATRICES="$p-bond-no" AUDIT_MATRICES="$p-bond" run_calc "$p-bond" with
AUDIT_REUSE_MATRICES="$p-eq" AUDIT_INTRINSIC_MATRICES="$p-no" AUDIT_BOND_MATRICES="$p-bond" AUDIT_MATRICES="$p-256" run_calc "$p-256" both
