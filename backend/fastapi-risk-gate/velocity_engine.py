from typing import List, Dict

def evaluate_velocity(new_invoice_amount: float, past_6_months_gst: List[float]) -> Dict:
    """
    Deterministic velocity check comparing new invoice against 6-month GST average.
    - Up to +25%  -> Tier A (auto-clear, 20% institutional buy)
    - +25% to +100% -> Tier B (cleared, lower share / review)
    - Above +100% -> QUARANTINED (never minted)
    """
    if not past_6_months_gst or sum(past_6_months_gst) <= 0:
        return {
            "riskTier": "QUARANTINED",
            "deviationPercent": 999.0,
            "sixMonthAvg": 0.0,
            "institutionalSharePercent": 0,
            "reason": "No valid 6-month GST billing history found."
        }

    six_month_avg = sum(past_6_months_gst) / len(past_6_months_gst)
    deviation_percent = ((new_invoice_amount - six_month_avg) / six_month_avg) * 100.0

    if deviation_percent <= 25.0:
        return {
            "riskTier": "A",
            "deviationPercent": round(deviation_percent, 2),
            "sixMonthAvg": round(six_month_avg, 2),
            "institutionalSharePercent": 20,
            "reason": f"Invoice is within +25% threshold ({deviation_percent:.1f}% vs 6-month avg of ₹{six_month_avg:,.0f}). Auto-cleared for 20% institutional buy."
        }
    elif deviation_percent <= 100.0:
        return {
            "riskTier": "B",
            "deviationPercent": round(deviation_percent, 2),
            "sixMonthAvg": round(six_month_avg, 2),
            "institutionalSharePercent": 5,
            "reason": f"Moderate spike ({deviation_percent:.1f}% above 6-month avg of ₹{six_month_avg:,.0f}). Cleared under Tier B with reduced institutional share."
        }
    else:
        return {
            "riskTier": "QUARANTINED",
            "deviationPercent": round(deviation_percent, 2),
            "sixMonthAvg": round(six_month_avg, 2),
            "institutionalSharePercent": 0,
            "reason": f"ANOMALY DETECTED: Invoice exceeds 6-month avg (₹{six_month_avg:,.0f}) by {deviation_percent:.1f}% (>100% limit). Quarantined and blocked from minting."
        }
