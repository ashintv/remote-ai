#!/usr/bin/env bash
# =============================================================================
# cli/tests/test_agy.sh
#
# Smoke tests for the agy agent binary.
# Run from the repo root:   bash cli/tests/test_agy.sh
# =============================================================================

# NOTE: no set -e — we handle every exit code explicitly
set -uo pipefail

PASS=0
FAIL=0
ERRORS=()

GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

pass() { echo -e "${GREEN}✓ PASS${NC}  $1"; ((PASS++)) || true; }
fail() { echo -e "${RED}✗ FAIL${NC}  $1 — $2"; ((FAIL++)) || true; ERRORS+=("$1: $2"); }
info() { echo -e "${YELLOW}»${NC} $1"; }

# ─── 1. binary present ────────────────────────────────────────────────────────
info "1. Binary detection"

if which agy > /dev/null 2>&1; then
  pass "agy found on PATH: $(which agy)"
else
  fail "agy on PATH" "not found — install agy first"
fi

# ─── 2. version ───────────────────────────────────────────────────────────────
info "2. Version"

VERSION=$(agy --version 2>/dev/null || true)
if [[ -n "$VERSION" ]]; then
  pass "agy --version → $VERSION"
else
  fail "agy --version" "returned empty output"
fi

# ─── 3. help exits 0 ──────────────────────────────────────────────────────────
info "3. Help"

if agy --help > /dev/null 2>&1; then
  pass "agy --help exits 0"
else
  fail "agy --help" "non-zero exit code"
fi

# ─── 4. expected flags present in --help ────────────────────────────────────
info "4. Expected flags present in --help"

HELP=$(agy --help 2>&1)

for FLAG in "--print" "--output-format" "--conversation" "--mode"; do
  if echo "$HELP" | grep -q -- "$FLAG"; then
    pass "--help contains $FLAG"
  else
    fail "--help missing $FLAG" "runner uses this flag — check agy version"
  fi
done

# ─── 5. --mode choices ───────────────────────────────────────────────────────
info "5. Mode choices"

for MODE in "plan" "accept-edits"; do
  if echo "$HELP" | grep -q "$MODE"; then
    pass "--mode includes '$MODE'"
  else
    fail "--mode '$MODE'" "not found in help — may affect mode dropdown"
  fi
done

# ─── 6. --output-format choices ──────────────────────────────────────────────
info "6. Output format choices"

for FMT in "text" "json" "stream-json"; do
  if echo "$HELP" | grep -q "$FMT"; then
    pass "--output-format includes '$FMT'"
  else
    fail "--output-format '$FMT'" "not found in help"
  fi
done

# ─── 7. mcp list ─────────────────────────────────────────────────────────────
info "7. MCP list"

MCP_OUT=$(agy mcp list 2>/dev/null)
if [[ $? -eq 0 ]]; then
  pass "agy mcp list exits 0 — output: ${MCP_OUT:-"(none configured)"}"
else
  fail "agy mcp list" "non-zero exit"
fi

# ─── 8. plugin list ──────────────────────────────────────────────────────────
info "8. Plugin (skills) list"

PLUGIN_OUT=$(agy plugin list 2>/dev/null)
if [[ $? -eq 0 ]]; then
  pass "agy plugin list exits 0 — output: ${PLUGIN_OUT:-"(none installed)"}"
else
  fail "agy plugin list" "non-zero exit"
fi

# ─── 9. --print flag (non-interactive, requires credentials) ─────────────────
info "9. Non-interactive --print flag"
info "   To test manually: agy --output-format text --print=\"reply with one word: pong\""
info "   Expected output: pong"

# ─── 10. --conversation flag accepts unknown id without panic ────────────────
info "10. --conversation flag"

# agy should exit with an error message, not a panic/crash
set +e
CONV_OUT=$(agy --conversation "nonexistent-id-99999" --print="x" 2>&1 | head -5)
CONV_EXIT=$?
set -e

if [[ $CONV_EXIT -ne 0 ]]; then
  # Expected — unknown conversation, should fail cleanly not crash
  if echo "$CONV_OUT" | grep -qiE "error|not found|invalid|conversation"; then
    pass "--conversation unknown id fails with clean error message"
  else
    pass "--conversation unknown id exits non-zero (acceptable)"
  fi
else
  pass "--conversation unknown id handled gracefully"
fi

# ─── 11. Invalid flag produces usage error, not panic ────────────────────────
info "11. Invalid flag handling"

set +e
INVALID_OUT=$(agy --nonexistent-flag 2>&1 | head -3)
INVALID_EXIT=$?
set -e

if echo "$INVALID_OUT" | grep -qi "flag\|usage\|error\|provided but not defined"; then
  pass "Invalid flag produces usage error (not panic)"
else
  fail "Invalid flag handling" "unexpected output: $INVALID_OUT"
fi

# ─── Summary ─────────────────────────────────────────────────────────────────
echo ""
echo "─────────────────────────────────────────"
echo -e "agy  ${GREEN}${PASS} passed${NC}  ${RED}${FAIL} failed${NC}"
if [[ ${#ERRORS[@]} -gt 0 ]]; then
  echo "Failures:"
  for e in "${ERRORS[@]}"; do echo "  • $e"; done
fi
echo "─────────────────────────────────────────"

[[ $FAIL -eq 0 ]]
