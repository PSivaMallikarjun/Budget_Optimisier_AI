<img width="1652" height="1078" alt="image" src="https://github.com/user-attachments/assets/af02fb2e-50cb-46ae-a37a-d19dacf4b638" />



# Budget Optimiser AI

A planning agent for banking and ERP infrastructure. It forecasts demand for each service, chooses the cheapest hardware that covers the forecast with a safety margin, and checks the result against your budget. It proposes changes, and a person approves each one. It never buys or deploys anything itself.

## What it does

- **Forecasts demand** per service with Holt's linear trend method, using monthly peak history. Capacity is planned for the worst forecast month, not the average.
- **Sizes hardware** by choosing the SKU with the lowest three-year cost (purchase plus power) that covers peak demand plus headroom.
- **Checks the budget.** If the plan is over budget, it offers options in order: lower headroom, or defer the least critical services. If neither fits, it says the budget must rise.
- **Recommends, never executes.** Every purchase, deferral, or budget change is marked as needing approval.

## Limits to know before relying on it

- Forecasts use simple trend smoothing. They don't model seasonality such as month-end or festival peaks. For banking workloads, add a seasonal model before using the output for purchasing decisions.
- The hardware catalog is a sample. Replace `DEFAULT_CATALOG` in `backend/app/optimizer.py` with your real prices, capacities, and power draw.
- Power cost assumes a flat electricity price (`KWH_PRICE`).
- Capacity units must be consistent across services. Measure each service in the same unit, such as requests per second.

## Tech stack

- **Backend:** Python, FastAPI
- **Frontend:** React, Vite

## Project layout

```
Budget_Optimisier_AI/
├── backend/
│   ├── app/
│   │   ├── main.py        # API routes
│   │   ├── forecast.py    # Holt demand forecast
│   │   ├── optimizer.py   # Hardware sizing and budget check
│   │   └── agent.py       # Recommendations (approval required)
│   └── requirements.txt
└── frontend/
    ├── src/App.jsx        # Service inputs, budget, plan view
    ├── src/styles.css
    ├── index.html
    ├── package.json
    └── vite.config.js
```

## Run it locally

You need Python 3.10+ and Node.js 18+.

### 1. Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Interactive API docs: http://127.0.0.1:8000/docs

### 2. Frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The frontend sends requests to the backend on port 8000, so both must be running.

## API

| Method | Path | Purpose |
|---|---|---|
| GET | `/catalog` | Hardware SKUs used for sizing |
| POST | `/plan` | Forecast, size, budget check, and recommendations |

Example request:

```json
{
  "budget": 60000,
  "headroom": 0.2,
  "horizon_months": 12,
  "services": [
    {"name": "Payments API", "history": [300, 320, 345, 360, 390, 410], "priority": 1}
  ]
}
```

## Roadmap

- Seasonal forecasting (Holt-Winters) for month-end and festival peaks
- Import real usage metrics from Prometheus or cloud monitoring
- Real procurement integration, gated behind approval
- Multi-year cost comparison across cloud and on-premises options

## License

Private project. All rights reserved.
