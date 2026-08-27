#!/usr/bin/env bash
# =============================================================================
# cli/tests/run_all.sh
#
# Run all agent smoke tests.
# Usage:  bash cli/tests/run_all.sh
# =============================================================================

set -uo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

TOTAL_PASS=0
TOTAL_FAIL=0

run_suite() {
  local name="$1"
  local script="$2"

  echo ""
  echo "════════════════════════════════════════════"
  echo "  $name"
  echo "════════════════════════════════════════════"

  set +e
  bash "$script"
  local exit_code=$?
  set -e

  if [[ $exit_code -eq 0 ]]; then
    ((TOTAL_PASS++)) || true
  else
    ((TOTAL_FAIL++)) || true
  fi
}

run_suite "bob" "$DIR/test_bob.sh"
run_suite "agy" "$DIR/test_agy.sh"

echo ""
echo "════════════════════════════════════════════"
echo "  ALL SUITES"
if [[ $TOTAL_FAIL -eq 0 ]]; then
  echo -e "  \033[0;32m${TOTAL_PASS}/${TOTAL_PASS} suites passed\033[0m"
else
  echo -e "  \033[0;31m${TOTAL_FAIL} suite(s) failed\033[0m"
fi
echo "════════════════════════════════════════════"

[[ $TOTAL_FAIL -eq 0 ]]
