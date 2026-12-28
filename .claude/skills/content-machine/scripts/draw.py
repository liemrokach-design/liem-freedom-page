#!/usr/bin/env python3
"""Draw message x angle x concept combinations from references/bank.md.

Few messages, many entries: each core message gets several angle/concept pairs.
Stateless: the month and part pick the rounds, and no combination repeats until
all angle x concept pairs were used for a message.

  draw.py                  this month, part 1 (4 entries per core message)
  draw.py --part 2         more for the same month (parts 1-3)
  draw.py --batch 5        a specific month number (1 = December 2026)
  draw.py --messages M04,M09   other messages instead of the core ones
  draw.py --winner M04     12 new entries for a message that worked
"""
import argparse
import datetime
import math
import re
from pathlib import Path

PARTS = 3
ENTRIES = 4
WINNER_ENTRIES = 12
CORE = "[ליבה]"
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
    angle = angles[(rnd + 4 * message_index) % len(angles)]
    concept = concepts[(rnd + rnd // lcm + 7 * message_index) % len(concepts)]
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
    ap.add_argument("--messages", metavar="M04,M09")
    ap.add_argument("--winner", metavar="M04")
    args = ap.parse_args()
    if args.batch < 1:
        ap.error("--batch starts at 1")

    messages, angles, concepts = load("M"), load("A"), load("C")
    total = len(angles) * len(concepts)

    index = {code: i for i, (code, _) in enumerate(messages)}

    def draw(code, rnd):
        if code not in index:
            ap.error(f"unknown message {code}")
        show(messages[index[code]], *pair(index[code], rnd, angles, concepts))

    if args.winner:
        # Taken from the far end, so monthly draws do not reach them soon.
        for step in range(1, WINNER_ENTRIES + 1):
            draw(args.winner.upper(), total - step)
        return

    if args.messages:
        chosen = [c.strip().upper() for c in args.messages.split(",")]
    else:
        chosen = [code for code, text in messages if CORE in text]
    if not chosen:
        ap.error(f"no message in bank.md is marked {CORE}")

    first = ((args.batch - 1) * PARTS + args.part - 1) * ENTRIES
    print(f"מנה {args.batch}, חלק {args.part}")
    if first + ENTRIES > total:
        print("שים לב: כל החיבורים כבר נוצלו, מתחיל סבב חוזר. כדאי להוסיף לבנק.")
    for code in chosen:
        for rnd in range(first, first + ENTRIES):
            draw(code, rnd % total)


if __name__ == "__main__":
    main()
