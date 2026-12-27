"""Génère data/demo.json : cours hebdomadaires SIMULÉS, sans aucune donnée réelle.

    python python/generate_demo.py            écrit le fichier
    python python/generate_demo.py --check    vérifie que le fichier est reproductible

Modèle : rendement = bêta x marché + facteur sectoriel + bruit propre au titre.
Les titres d'un même secteur sont donc corrélés, ce qui rend l'analyse vraisemblable.
"""
import json
import sys
from datetime import date, timedelta
from pathlib import Path

import numpy as np

SEED = 20261218
LAST_WEEK = date(2026, 12, 18)
WEEKS = 266
YEAR = 52
OUTPUT = Path(__file__).resolve().parent.parent / "data" / "demo.json"

SECTOR_VOL = {"tech": 0.13, "sante": 0.08, "energie": 0.16, "commerce": 0.11, "public": 0.07}

# bêta, volatilité propre et rendement propre annuels, prix final, dividende trimestriel (% du cours)
ASSETS = [
    ("NRV.SIM", "Norvane Logiciels", "USD", "tech", 1.15, 0.14, 0.030, 212.40, 0.0020),
    ("AXM.SIM", "Axiome Semiconducteurs", "USD", "tech", 1.45, 0.24, 0.000, 148.75, 0.0),
    ("HLX.SIM", "Helixa Santé", "USD", "sante", 0.65, 0.13, 0.010, 96.10, 0.0055),
    ("CMR.SIM", "Comptoir Rive", "USD", "commerce", 0.95, 0.16, -0.020, 54.30, 0.0040),
    ("BRL.SIM", "Boréal Énergie", "CAD", "energie", 0.90, 0.17, 0.005, 61.85, 0.0110),
    ("LUM.SIM", "Lumen Services publics", "CAD", "public", 0.40, 0.08, 0.000, 43.20, 0.0105),
    ("KTO.SIM", "Kitéo Mobilité", "USD", "commerce", 1.30, 0.30, -0.050, 27.60, 0.0),
]

# Particularités volontaires, pour montrer ce que les contrôles détectent.
SPLIT = {"symbol": "AXM.SIM", "weeks_ago": 96, "ratio": 4}
MISSING = {"symbol": "LUM.SIM", "weeks_ago": [71, 70]}
LISTED = {"symbol": "KTO.SIM", "weeks": 118}
SHOCK = {"symbol": "KTO.SIM", "weeks_ago": 33, "value": -0.31}

PORTFOLIO = [
    {"symbol": "NRV.SIM", "shares": 40, "buyPrice": 151.20},
    {"symbol": "AXM.SIM", "shares": 55, "buyPrice": 88.60},
    {"symbol": "HLX.SIM", "shares": 60, "buyPrice": 90.35},
    {"symbol": "BRL.SIM", "shares": 85, "buyPrice": 55.10},
    {"symbol": "LUM.SIM", "shares": 120, "buyPrice": 41.75},
]


def student(rng, size, annual_vol, df=5):
    """Loi de Student normalisée : des semaines extrêmes plus fréquentes qu'avec une loi normale."""
    return rng.standard_t(df, size) / np.sqrt(df / (df - 2)) * annual_vol / np.sqrt(YEAR)


def market_returns(rng):
    returns = student(rng, WEEKS - 1, 0.15) + 0.03 / YEAR
    # Repli de 14 semaines, puis reprise progressive : sans lui, la perte maximale serait peu instructive.
    returns[70:84] -= 0.016
    returns[84:110] += 0.006
    return returns


def price_rows(weeks, returns, last_price, dividend_yield, split=None):
    """Part du cours ajusté, puis reconstruit le cours brut avant dividendes et fractionnement."""
    adjusted = np.concatenate([[1.0], np.cumprod(1 + returns)])
    adjusted *= last_price / adjusted[-1]

    factor = 1.0
    rows = []
    for i in range(len(weeks) - 1, -1, -1):
        close = adjusted[i] / factor
        dividend = close * dividend_yield if dividend_yield and i % 13 == 6 else 0.0
        rows.append([weeks[i].isoformat(), round(close, 4), round(adjusted[i], 4), round(dividend, 4)])
        if dividend:
            factor *= 1 - dividend_yield / (1 + dividend_yield)
        if split and i == split["index"]:
            factor /= split["ratio"]
    return rows[::-1]


def build():
    rng = np.random.default_rng(SEED)
    weeks = [LAST_WEEK - timedelta(weeks=WEEKS - 1 - i) for i in range(WEEKS)]
    market = market_returns(rng)
    sectors = {name: student(rng, WEEKS - 1, vol) for name, vol in SECTOR_VOL.items()}

    series = [{
        "symbol": "MKT.SIM", "name": "Marché simulé", "currency": "USD", "kind": "benchmark",
        "rows": price_rows(weeks, market, 512.60, 0.0032),
    }]

    for symbol, name, currency, sector, beta, own_vol, own_drift, last_price, dividend in ASSETS:
        returns = beta * market + sectors[sector] + student(rng, WEEKS - 1, own_vol) + own_drift / YEAR
        if symbol == SHOCK["symbol"]:
            returns[-SHOCK["weeks_ago"]] = SHOCK["value"]
        split = None
        if symbol == SPLIT["symbol"]:
            split = {"index": WEEKS - 1 - SPLIT["weeks_ago"], "ratio": SPLIT["ratio"]}
        rows = price_rows(weeks, np.maximum(returns, -0.6), last_price, dividend, split)
        if symbol == LISTED["symbol"]:
            rows = rows[-LISTED["weeks"]:]
        if symbol == MISSING["symbol"]:
            absent = {weeks[WEEKS - 1 - ago].isoformat() for ago in MISSING["weeks_ago"]}
            rows = [row for row in rows if row[0] not in absent]
        series.append({"symbol": symbol, "name": name, "currency": currency, "kind": "asset",
                       "sector": sector, "rows": rows})

    # Le dollar canadien simulé recule légèrement quand le marché baisse.
    usd_cad = 0.0 - 0.12 * (market - market.mean()) + student(rng, WEEKS - 1, 0.055)
    rate = np.concatenate([[1.0], np.cumprod(1 + usd_cad)])
    rate *= 1.37 / rate[-1]
    for pair, values, currency in (("USD/CAD", rate, "CAD"), ("CAD/USD", 1 / rate, "USD")):
        rows = [[w.isoformat(), round(v, 6), round(v, 6), 0.0] for w, v in zip(weeks, values)]
        series.append({"symbol": pair, "name": pair, "currency": currency, "kind": "fx", "rows": rows})

    return {
        "simulated": True,
        "notice": "Donnees entierement simulees. Societes fictives. Simulated data, fictional companies.",
        "seed": SEED,
        "asOf": LAST_WEEK.isoformat(),
        "benchmark": "MKT.SIM",
        "portfolio": PORTFOLIO,
        "series": series,
    }


def to_text(dataset):
    head = {k: v for k, v in dataset.items() if k != "series"}
    text = json.dumps(head, ensure_ascii=False, indent=2)[:-2] + ',\n  "series": [\n'
    blocks = ["    " + json.dumps(s, ensure_ascii=False, separators=(",", ":"), default=float)
              for s in dataset["series"]]
    return text + ",\n".join(blocks) + "\n  ]\n}\n"


if __name__ == "__main__":
    text = to_text(build())
    if "--check" in sys.argv:
        same = OUTPUT.exists() and OUTPUT.read_text(encoding="utf-8") == text
        print("Reproductible : fichier identique." if same else "ECART : le fichier ne correspond pas au script.")
        sys.exit(0 if same else 1)
    OUTPUT.write_text(text, encoding="utf-8")
    print(f"{OUTPUT.name} : {len(text) / 1024:.0f} Ko")
