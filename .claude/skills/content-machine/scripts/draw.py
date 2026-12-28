#!/usr/bin/env python3
"""Draw message x angle x concept combinations from references/bank.md.

Stateless: the month and part pick a round, and no combination repeats until
all angle x concept pairs were used for a message.

  draw.py                  this month, part 1 (one idea per message)
  draw.py --part 2         more for the same month (parts 1-3)
  draw.py --batch 5        a specific month number (1 = December 2026)
  draw.py --winner M04     one new entry per angle for a message that worked
"""
import argparse
import datetime
import math
import re
from pathlib import Path

PARTS = 3
BANK = Path(__file__).resolve().parent.parent / "references" / "bank.md"


def load(letter):
    text = BANK.read_text(encoding="utf-8")
    items = re.findall(rf"^- \*\*({letter}\d+)\*\* (.+)$", text, re.M)
    codes = [code for code, _ in items]
    if not items or len(set(codes)) != len(codes):
        raise SystemExit(f"bank.md: missing or duplicate {letter} codes")
    return items


def pair(message_index, rnd, angles, concepts):
    """Rounds 0..A*C-1 cover every (angle, concept) pair exactly once."""
    lcm = math.lcm(len(angles), len(concepts))
    angle = angles[(rnd + message_index) % len(angles)]
    concept = concepts[(rnd + rnd // lcm + 5 * message_index) % len(concepts)]
    return angle, concept


def show(message, angle, concept):
    print(f"{message[0]}-{angle[0]}-{concept[0]}")
    print(f"  מסר: {message[1]}\n  זווית: {angle[1]}\n  קונספט: {concept[1]}")


def main():
    today = datetime.date.today()
    this_month = max(1, (today.year - 2026) * 12 + today.month - 11)
    ap = argparse.ArgumentParser()
    ap.add_argument("--batch", type=int, default=this_month)
    ap.add_argument("--part", type=int, default=1, choices=range(1, PARTS + 1))
    ap.add_argument("--winner", metavar="M04")
    args = ap.parse_args()
    if args.batch < 1:
        ap.error("--batch starts at 1")

    messages, angles, concepts = load("M"), load("A"), load("C")
    total = len(angles) * len(concepts)

    if args.winner:
        index = next((i for i, m in enumerate(messages)
                      if m[0] == args.winner.upper()), None)
        if index is None:
            ap.error(f"unknown message {args.winner}")
        # Taken from the far end, so monthly draws do not reach them for years.
        for rnd in range(total - 1, total - 1 - len(angles), -1):
            show(messages[index], *pair(index, rnd, angles, concepts))
        return

    rnd = (args.batch - 1) * PARTS + args.part - 1
    print(f"מנה {args.batch}, חלק {args.part}")
    if rnd >= total:
        print("שים לב: כל החיבורים כבר נוצלו, מתחיל סבב חוזר. כדאי להוסיף לבנק.")
    for index, message in enumerate(messages):
        show(message, *pair(index, rnd % total, angles, concepts))


if __name__ == "__main__":
    main()
