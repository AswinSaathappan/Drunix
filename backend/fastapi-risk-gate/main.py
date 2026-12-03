from fastapi import FastAPI
from pydantic import BaseModel
from typing import List
from velocity_engine import evaluate_velocity
from oracle_signer import sign_attestation

app = FastAPI(title="LiquiTrade AI Risk Gate", version="1.0.0")

class ScreeningRequest(BaseModel):
    irnHash: str
    msmeId: str
    buyerId: str
    invoiceAmountINR: float
    past6MonthsGST: List[float]

@app.get("/health")
def health():
    return {"status": "ok", "service": "fastapi-risk-gate"}

@app.post("/screen-invoice")
def screen_invoice(req: ScreeningRequest):
    result = evaluate_velocity(req.invoiceAmountINR, req.past6MonthsGST)
    signed = sign_attestation(req.irnHash, result["riskTier"])

    return {
        "irnHash": req.irnHash,
        "msmeId": req.msmeId,
        "riskTier": result["riskTier"],
        "deviationPercent": result["deviationPercent"],
        "sixMonthAvg": result["sixMonthAvg"],
        "institutionalSharePercent": result["institutionalSharePercent"],
        "explanation": result["reason"],
        "oracleAttestation": signed["attestation"],
        "timestamp": signed["timestamp"]
    }
