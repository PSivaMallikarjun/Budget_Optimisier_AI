"""Demand forecasting with Holt's linear trend method (level + trend smoothing).
Simple, explainable, and needs no training data beyond a monthly history."""


def holt_forecast(history, horizon=12, alpha=0.5, beta=0.3):
    if not history:
        return [0.0] * horizon
    if len(history) == 1:
        return [float(history[0])] * horizon
    level, trend = float(history[0]), float(history[1] - history[0])
    for y in history[1:]:
        prev_level = level
        level = alpha * y + (1 - alpha) * (level + trend)
        trend = beta * (level - prev_level) + (1 - beta) * trend
    return [max(0.0, level + (h + 1) * trend) for h in range(horizon)]


def peak_forecast(history, horizon=12):
    """Worst month in the forecast window. Capacity is planned for this, not the average."""
    return max(holt_forecast(history, horizon))
