"""Recalcule les indicateurs avec pandas, sans lire le code JavaScript, et écrit les valeurs de référence.

    python python/validate.py            écrit tests/reference.json
    python python/validate.py --check    vérifie que les références n'ont pas changé

Les tests JavaScript comparent ensuite leurs résultats à ces références.
Pour que le contrôle soit utile, les méthodes diffèrent quand c'est possible : tableaux alignés par pandas,
simulation par blocs de treize semaines, bêta par régression, risque par produit matriciel.
"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "tests" / "reference.json"
DEMO = json.loads((ROOT / "data" / "demo.json").read_text(encoding="utf-8"))
SERIES = {
    s["symbol"]: (s["currency"], pd.DataFrame(s["rows"], columns=["date", "close", "adjusted", "dividend"])
                  .assign(date=lambda d: pd.to_datetime(d["date"])).set_index("date"))
    for s in DEMO["series"]
}
SHARES = {p["symbol"]: p["shares"] for p in DEMO["portfolio"]}

SCENARIOS = [
    {"name": f"demo {base} {period}", "shares": SHARES, "base": base, "weeks": period, "rf": 0.03}
    for base in ("USD", "CAD") for period in (26, 52, 156, 260)
] + [
    {"name": "historique limité par KTO", "shares": {**SHARES, "KTO.SIM": 90}, "base": "USD", "weeks": None, "rf": 0.03},
    {"name": "un seul titre", "shares": {"HLX.SIM": 10}, "base": "USD", "weeks": 156, "rf": 0.0},
    {"name": "titres canadiens en CAD", "shares": {"BRL.SIM": 85, "LUM.SIM": 120}, "base": "CAD", "weeks": 156, "rf": 0.045},
    {"name": "semaine de début manquante", "shares": SHARES, "base": "USD", "weeks": 156, "rf": 0.03,
     "drop": {"AXM.SIM": ["2023-12-22"]}},
    {"name": "indice troué au milieu", "shares": SHARES, "base": "USD", "weeks": 156, "rf": 0.03,
     "drop": {"MKT.SIM": ["2024-06-14", "2024-06-21", "2025-03-07"]}},
    {"name": "indice trop court", "shares": SHARES, "base": "USD", "weeks": 156, "rf": 0.03, "dropBefore": {"MKT.SIM": "2025-01-03"}},
    {"name": "échéances de rééquilibrage manquantes", "shares": SHARES, "base": "USD", "weeks": 156, "rf": 0.03,
     "drop": {"NRV.SIM": ["2024-03-22", "2024-06-21", "2024-06-28", "2025-03-21"]}},
    {"name": "scénario à poids égaux", "shares": SHARES, "base": "USD", "weeks": 156, "rf": 0.03, "weights": [0.2] * 5},
    {"name": "scénario concentré en CAD", "shares": SHARES, "base": "CAD", "weeks": 260, "rf": 0.03, "weights": [0.7, 0.0, 0.1, 0.15, 0.05]},
    {"name": "scénario sur un an", "shares": SHARES, "base": "USD", "weeks": 52, "rf": 0.03, "weights": [0.05, 0.05, 0.4, 0.1, 0.4]},
    {"name": "taux négatif", "shares": {"CMR.SIM": 12.5, "AXM.SIM": 3}, "base": "CAD", "weeks": 104, "rf": -0.01},
]


def in_base(symbol, column, base, removed):
    currency, frame = SERIES[symbol]
    frame = frame[[week(d) not in removed.get(symbol, ()) for d in frame.index]]
    if currency == base:
        return frame[column]
    rate = SERIES[f"{currency}/{base}"][1][column]
    return (frame[column] * rate).dropna()


def week(date):
    """Vendredi de la semaine : une semaine fériée datée du jeudi garde la même clé."""
    return (date + pd.Timedelta(days=4 - date.weekday())).strftime("%Y-%m-%d")


def path_by_blocks(prices, weights, every=13):
    """Chaque bloc commence aux poids cibles : sa valeur est la moyenne pondérée des cours relatifs."""
    quarter = pd.Series((prices.index - prices.index[0]).days // 7 // every)
    bounds = [*np.flatnonzero(quarter.diff() > 0), len(prices) - 1]
    value, start, parts = 1.0, 0, [pd.Series([1.0], index=prices.index[:1])]
    for end in bounds:
        if end == start:
            continue
        block = prices.iloc[start:end + 1]
        path = value * (block / block.iloc[0]) @ weights
        parts.append(path.iloc[1:])
        value, start = path.iloc[-1], end
    return pd.concat(parts)


def describe(path, weekly, span, rf):
    out = {"cumulative": path.iloc[-1] / path.iloc[0] - 1}
    out["annualized"] = np.exp(np.log(path.iloc[-1] / path.iloc[0]) * 52 / span) - 1 if span >= 52 else None
    out["volatility"] = weekly.std(ddof=1) * np.sqrt(52)
    excess = weekly - (np.exp(np.log1p(rf) / 52) - 1)
    out["sharpe"] = excess.mean() / excess.std(ddof=1) * np.sqrt(52) if len(weekly) >= 52 else None
    depth = path / path.cummax() - 1
    out["drawdown"] = depth.min()
    out["trough"] = depth.idxmin().strftime("%Y-%m-%d")
    out["peak"] = path[:depth.idxmin()].idxmax().strftime("%Y-%m-%d")
    return out


def sharpe_gap(a, b, rf):
    """Écart de Sharpe et erreur type, par la matrice de covariance des moments (forme de Memmel, 2003)."""
    weekly = np.exp(np.log1p(rf) / 52) - 1
    pair = pd.concat([a, b], axis=1, join="inner").to_numpy()
    mean, cov = pair.mean(axis=0) - weekly, np.cov(pair.T, ddof=1)
    (s1, s2), c = np.sqrt(np.diag(cov)), cov[0, 1]
    m1, m2 = mean
    theta = (2 * s1**2 * s2**2 - 2 * s1 * s2 * c + 0.5 * m1**2 * s2**2 + 0.5 * m2**2 * s1**2 - m1 * m2 / (s1 * s2) * c**2) / len(pair)
    return {"value": (m1 / s1 - m2 / s2) * np.sqrt(52), "error": np.sqrt(max(theta, 0)) / (s1 * s2) * np.sqrt(52)}


def worst_interval(path, weeks):
    """Pire rendement sur un nombre de semaines donné, par décalage de dates."""
    later = path.copy()
    later.index = later.index - pd.Timedelta(weeks=weeks)
    change = (later.reindex(path.index) / path - 1).dropna()
    return None if change.empty else {"start": change.idxmin().strftime("%Y-%m-%d"), "value": change.min()}


def compute(shares, base, weeks, rf, removed, chosen=None):
    symbols = list(shares)
    market = DEMO["benchmark"]
    prices = pd.concat({s: in_base(s, "adjusted", base, removed) for s in symbols}, axis=1, join="inner").sort_index()
    if weeks is not None:
        prices = prices[prices.index >= prices.index[prices.index <= prices.index[-1] - pd.Timedelta(weeks=weeks)][-1]]
    last = prices.index[-1]
    span = (last - prices.index[0]).days // 7

    values = pd.Series({s: shares[s] * in_base(s, "close", base, removed)[last] for s in symbols})
    current = values / values.sum()
    weights = pd.Series(chosen, index=symbols) if chosen else current
    path = path_by_blocks(prices[symbols], weights)
    index = in_base(market, "adjusted", base, removed).reindex(prices.index)
    covered = bool(index.iloc[[0, -1]].notna().all())

    weekly_step = np.asarray(prices.index.to_series().diff().dt.days == 7)
    changes = prices.pct_change()[weekly_step]
    market_changes = index.pct_change(fill_method=None)[weekly_step].dropna()
    portfolio = path.pct_change()[weekly_step]
    enough = len(portfolio) >= 52

    result = {
        "first": prices.index[0].strftime("%Y-%m-%d"), "last": last.strftime("%Y-%m-%d"),
        "span": span, "observations": len(portfolio),
        "totalValue": values.sum(), "weights": weights.tolist(),
        "portfolio": describe(path, portfolio, span, rf),
        "reference": describe(index.dropna() / index.iloc[0], market_changes, span, rf) if covered else None,
        "hhi": float(np.dot(weights, weights)),
        "assetReturns": [float((prices[s].iloc[-1] / prices[s].iloc[0]) ** (52 / span) - 1) if span >= 52 else None for s in symbols],
        "rollingVolatility": (portfolio.rolling(26).std().dropna() * np.sqrt(52)).iloc[[0, -1]].tolist(),
        "beta": None, "correlation": None, "riskShares": None, "diversification": None,
    }
    if enough:
        if covered:
            design = np.column_stack([np.ones(len(market_changes)), market_changes])
            own = portfolio[market_changes.index]
            solution, residual = np.linalg.lstsq(design, own, rcond=None)[:2]
            result["beta"] = solution[1]
            result["betaError"] = np.sqrt(residual[0] / (len(own) - 2) * np.linalg.inv(design.T @ design)[1, 1])
            result["explained"] = np.corrcoef(own, market_changes)[0, 1] ** 2
            result["gap"] = sharpe_gap(own, market_changes, rf)
            slopes = [np.polyfit(market_changes, changes.loc[market_changes.index, s], 1)[0] for s in symbols]
            foreign = np.array([SERIES[s][0] != base for s in symbols])
            result["shock"] = float(weights.to_numpy() @ np.maximum(-1, (1 + np.array(slopes) * -0.2) * np.where(foreign, 0.9, 1) - 1))
        cov = changes[symbols].cov()
        variance = weights @ cov @ weights
        result["correlation"] = changes[symbols].corr().to_numpy().tolist()
        result["riskShares"] = (weights * (cov @ weights) / variance).tolist()
        if len(symbols) > 1:
            result["diversification"] = (weights * changes[symbols].std(ddof=1)).sum() / np.sqrt(variance)
        if chosen:
            initial = path_by_blocks(prices[symbols], current)
            result["scenarioGap"] = sharpe_gap(portfolio, initial.pct_change()[weekly_step], rf)
            result["turnover"] = float((weights - current).clip(lower=0).sum())
        result["worst"] = {str(n): worst_interval(path, n) for n in (4, 13, 26)}
    return result


def removed_weeks(scenario):
    removed = {s: set(weeks) for s, weeks in scenario.get("drop", {}).items()}
    for symbol, limit in scenario.get("dropBefore", {}).items():
        removed[symbol] = {week(d) for d in SERIES[symbol][1].index if week(d) < limit}
    return removed


def rounded(value):
    if isinstance(value, dict):
        return {k: rounded(v) for k, v in value.items()}
    if isinstance(value, list):
        return [rounded(v) for v in value]
    if isinstance(value, (float, np.floating)):
        return float(f"{value:.12g}")
    return int(value) if isinstance(value, np.integer) else value


if __name__ == "__main__":
    cases = [{**s, "expected": rounded(compute(s["shares"], s["base"], s["weeks"], s["rf"], removed_weeks(s), s.get("weights")))} for s in SCENARIOS]
    if "--check" in sys.argv:
        def close(a, b):
            if isinstance(a, dict):
                return a.keys() == b.keys() and all(close(a[k], b[k]) for k in a)
            if isinstance(a, list):
                return len(a) == len(b) and all(map(close, a, b))
            return abs(a - b) <= 1e-9 * max(1, abs(b)) if isinstance(a, float) and isinstance(b, (int, float)) else a == b
        same = close(cases, json.loads(OUTPUT.read_text(encoding="utf-8")))
        print(f"{len(cases)} scénarios : références confirmées." if same else "ECART avec tests/reference.json")
        sys.exit(0 if same else 1)
    OUTPUT.write_text(json.dumps(cases, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{len(cases)} scénarios écrits dans {OUTPUT.name}")
