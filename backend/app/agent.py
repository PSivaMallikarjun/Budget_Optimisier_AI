"""Turns a plan into recommendations. It only proposes actions. A person must approve
every purchase, deferral, or change. Nothing is executed from here."""


def recommendations(result):
    recs = []
    for line in result["lines"]:
        if line["units"] == 0:
            continue
        recs.append({
            "service": line["service"],
            "action": f"Provision {line['units']} x {line['sku']}",
            "why": (f"Peak demand is forecast at {line['peak_demand']} units; this covers it "
                    f"with {int(result['headroom'] * 100)}% headroom."),
            "requires_approval": True,
        })
    if not result["fits_budget"]:
        for opt in result.get("options", []):
            recs.append({
                "service": "budget",
                "action": opt["action"],
                "why": opt["note"],
                "requires_approval": True,
            })
    if result["fits_budget"]:
        recs.append({"service": "budget", "action": "Within budget",
                     "why": f"Total three-year cost {result['total_three_year_cost']} fits the budget.",
                     "requires_approval": False})
    return recs
