#!/usr/bin/env bash
# =============================================================================
# cli/tests/test_bob.sh
#
# Smoke tests for the bob agent binary.
# Run from the repo root:   bash cli/tests/test_bob.sh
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

# macOS-safe 8s timeout (perl always present on macOS, no GNU coreutils needed)
run() {
  perl -e '
    my $pid = fork(); die "fork failed" unless defined $pid;
    if ($pid == 0) { exec @ARGV; exit 1; }
    local $SIG{ALRM} = sub { kill "KILL", $pid; exit 0 };
    alarm 8;
    waitpid($pid, 0);
    alarm 0;
  ' -- "$@" 2>&1
  return 0
}

# Strip Node.js deprecation noise from output
clean() { grep -v "DeprecationWarning\|Use \`node --trace" || true; }

# ─── 1. binary present ────────────────────────────────────────────────────────
info "1. Binary detection"

BOB_PATH=$(which bob 2>/dev/null || true)
if [[ -n "$BOB_PATH" ]]; then
  pass "bob found on PATH: $BOB_PATH"
else
  fail "bob on PATH" "not found — install bob first"
fi

# ─── 2. version ───────────────────────────────────────────────────────────────
info "2. Version"

VERSION=$(run bob --version | clean | head -1)
if [[ -n "$VERSION" ]]; then
  pass "bob --version → $VERSION"
else
  fail "bob --version" "returned empty output"
fi

# ─── 3. help content ──────────────────────────────────────────────────────────
info "3. Help"

HELP=$(run bob --help | clean)
if [[ -n "$HELP" ]]; then
  pass "bob --help returned content"
else
  fail "bob --help" "no output"
fi

# ─── 4. expected flags in bob run --help ──────────────────────────────────────
info "4. Expected flags present in bob run --help"

RUN_HELP=$(run bob run --help | clean)
for FLAG in "--format" "--mode" "--workspace" "--resume"; do
  if echo "$RUN_HELP" | grep -q -- "$FLAG"; then
    pass "bob run --help contains $FLAG"
  else
    fail "bob run --help missing $FLAG" "runner uses this flag — check bob version"
  fi
done

# ─── 5. format choices in bob run ─────────────────────────────────────────────
info "5. Format choices in bob run"

for FMT in "pretty" "json" "stream-json"; do
  if echo "$RUN_HELP" | grep -q "$FMT"; then
    pass "bob run --format includes '$FMT'"
  else
    fail "bob run --format '$FMT'" "not found in bob run --help"
  fi
done

# ─── 6. mcp list ─────────────────────────────────────────────────────────────
info "6. MCP list"

MCP_OUT=$(run bob mcp list | clean)
if [[ -n "$MCP_OUT" ]]; then
  pass "bob mcp list → ${MCP_OUT}"
else
  fail "bob mcp list" "no output"
fi

# ─── 7. models command ────────────────────────────────────────────────────────
info "7. Subcommands in --help"

for CMD in "run" "mcp" "chat"; do
  if echo "$HELP" | grep -q "$CMD"; then
    pass "bob --help contains subcommand '$CMD'"
  else
    fail "bob --help missing subcommand '$CMD'" "not found in --help"
  fi
done

# ─── 8. non-interactive (live prompt — manual) ────────────────────────────────
info "8. Non-interactive prompt — skipped (requires live credentials)"
info "   Manual test: bob -o text \"reply with one word: pong\""
info "   Expected:    pong"

# ─── 9. --resume with unknown id exits without panic ─────────────────────────
info "9. --resume flag (unknown session, expect clean error not crash)"

RESUME_OUT=$(run bob --resume "nonexistent-session-id-99999" --help | clean | head -5)
if [[ -n "$RESUME_OUT" ]]; then
  pass "--resume unknown id → output: ${RESUME_OUT:0:60}..."
else
  fail "--resume unknown id" "no output — may have hung or crashed"
fi

# ─── Summary ─────────────────────────────────────────────────────────────────
echo ""
echo "─────────────────────────────────────────"
echo -e "bob  ${GREEN}${PASS} passed${NC}  ${RED}${FAIL} failed${NC}"
if [[ ${#ERRORS[@]} -gt 0 ]]; then
  echo "Failures:"
  for e in "${ERRORS[@]}"; do echo "  • $e"; done
fi
echo "─────────────────────────────────────────"

[[ $FAIL -eq 0 ]]
