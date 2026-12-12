"""Chooses hardware for each service and checks the result against a budget.

Units are abstract: a service's demand is measured in requests per second (or
any consistent unit), and each hardware SKU has a capacity in the same unit."""
import math
from dataclasses import dataclass, asdict


@dataclass
class Sku:
    name: str
    capacity: float        # units of demand one machine can serve at target utilisation
    price: float           # purchase price per machine
    power_watts: float     # average draw per machine


DEFAULT_CATALOG = [
    Sku("Small VM (2 vCPU)", 100, 1200, 90),
    Sku("Standard server (16 core)", 450, 5200, 280),
    Sku("Dense server (64 core)", 1900, 17500, 650),
]

KWH_PRICE = 0.12          # currency per kWh, adjust for your region
HOURS_PER_YEAR = 8760


def annual_power_cost(sku: Sku, units: int) -> float:
    return units * sku.power_watts / 1000 * HOURS_PER_YEAR * KWH_PRICE


def size_service(peak_demand: float, headroom: float, catalog):
    """Cheapest (3-year total cost) SKU and count that covers peak demand plus headroom."""
    target = peak_demand * (1 + headroom)
    best = None
    for sku in catalog:
        units = max(1, math.ceil(target / sku.capacity)) if target > 0 else 0
        cost = units * sku.price + 3 * annual_power_cost(sku, units)
        if best is None or cost < best["three_year_cost"]:
            best = {
                "sku": sku.name,
                "units": units,
                "capital_cost": units * sku.price,
                "power_cost_3yr": 3 * annual_power_cost(sku, units),
                "three_year_cost": cost,
                "capacity_provided": units * sku.capacity,
            }
    return best


def plan(services, budget, catalog=None, headroom=0.2):
    """services: list of dicts with name, peak_demand, priority (1 = most critical).
    Returns the plan, whether it fits the budget, and what would have to change if not."""
    catalog = catalog or DEFAULT_CATALOG
    lines = []
    for s in services:
        sized = size_service(s["peak_demand"], headroom, catalog)
        lines.append({"service": s["name"], "priority": s["priority"],
                      "peak_demand": round(s["peak_demand"], 1), **sized})

    total = sum(l["three_year_cost"] for l in lines)
    result = {"budget": budget, "headroom": headroom, "lines": lines,
              "total_three_year_cost": round(total, 2), "fits_budget": total <= budget,
              "catalog": [asdict(c) for c in catalog]}

    if total <= budget:
        return result

    # Over budget: try lower headroom first, then defer the least critical services.
    alt_headroom = max(0.05, headroom / 2)
    alt = [{**l} for l in lines]
    tight = sum(size_service(s["peak_demand"], alt_headroom, catalog)["three_year_cost"]
                for s in services)
    options = []
    if tight <= budget:
        options.append({"action": "reduce_headroom", "headroom": alt_headroom,
                        "three_year_cost": round(tight, 2),
                        "note": "Keeps every service, with less safety margin. Review with the operations team."})

    remaining = sorted(services, key=lambda s: s["priority"], reverse=True)
    deferred, cost = [], total
    for s in remaining:
        if cost <= budget:
            break
        c = size_service(s["peak_demand"], headroom, catalog)["three_year_cost"]
        deferred.append(s["name"])
        cost -= c
    if deferred and cost <= budget:
        options.append({"action": "defer_services", "services": deferred,
                        "three_year_cost": round(cost, 2),
                        "note": "Defers the least critical services until budget allows."})

    result["options"] = options or [{"action": "increase_budget",
                                     "needed": round(total - budget, 2),
                                     "note": "No cheaper combination fits. Budget must increase."}]
    return result
