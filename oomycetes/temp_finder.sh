#!/bin/bash

TARGET_DIR="pages/api"

echo "=== FILE WRITE OPERATIONS ==="
grep -RInE "writeFile|writeFileSync|createWriteStream|appendFile|openSync|mkdtemp" $TARGET_DIR

echo -e "\n=== FILE DELETION (cleanup patterns) ==="
grep -RInE "unlink|unlinkSync|rmSync|rmdir" $TARGET_DIR

echo -e "\n=== HARD-CODED TEMP FILENAMES (high risk) ==="
grep -RInE "temp\.|\.tmp|blast_results|fasta" $TARGET_DIR

echo -e "\n=== CHILD PROCESS USAGE (Perl / BLAST / scripts) ==="
grep -RInE "spawn|exec|execSync|fork" $TARGET_DIR

echo -e "\n=== SHELL USAGE (VERY HIGH RISK) ==="
grep -RInE "shell:\s*true" $TARGET_DIR

echo -e "\n=== REDIRECTION OPERATORS (BROKEN PATTERN) ==="
grep -RInE ">>|>" $TARGET_DIR

echo -e "\n=== SYNC FILE OPERATIONS (BLOCKING) ==="
grep -RInE "readFileSync|writeFileSync|unlinkSync" $TARGET_DIR

echo -e "\n=== POSSIBLE MISSING RESPONSE PATHS ==="
grep -RInE "res\.status|res\.json|res\.end" $TARGET_DIR
