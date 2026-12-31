"""Read the outage payload from stdin; print the reconciled ledger as JSON."""
import json
import sys
from .pipeline import reconcile

def main():
    json.dump(reconcile(json.load(sys.stdin)), sys.stdout, ensure_ascii=False)
    sys.stdout.write("\n")

if __name__ == "__main__":
    main()
