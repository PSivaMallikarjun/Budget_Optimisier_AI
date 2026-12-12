from typing import List, Optional

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from .agent import recommendations
from .forecast import peak_forecast
from .optimizer import DEFAULT_CATALOG, plan

app = FastAPI(title="Budget Optimiser AI")


class ServiceIn(BaseModel):
    name: str = Field(min_length=1)
    history: List[float] = Field(min_length=1, description="Monthly peak demand, oldest first")
    priority: int = Field(default=3, ge=1, le=5, description="1 = most critical")


class PlanIn(BaseModel):
    services: List[ServiceIn] = Field(min_length=1)
    budget: float = Field(gt=0)
    headroom: float = Field(default=0.2, ge=0, le=1)
    horizon_months: int = Field(default=12, ge=1, le=36)


@app.get("/catalog")
def catalog():
    return {"catalog": [c.__dict__ for c in DEFAULT_CATALOG]}


@app.post("/plan")
def create_plan(body: PlanIn):
    services = []
    for s in body.services:
        services.append({
            "name": s.name,
            "priority": s.priority,
            "peak_demand": peak_forecast(s.history, body.horizon_months),
        })
    result = plan(services, body.budget, headroom=body.headroom)
    result["recommendations"] = recommendations(result)
    result["note"] = "Recommendations need human approval before any purchase."
    return result
