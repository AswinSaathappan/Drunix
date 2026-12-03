import hmac
import hashlib
import os
import time

# In production, load from HSM / KMS; for hackathon MVP, load from env or fallback secret
ORACLE_SECRET_KEY = os.getenv("ORACLE_SECRET_KEY", "liquitrade-npci-drunix-oracle-secret-2026").encode()

def sign_attestation(irn_hash: str, risk_tier: str) -> dict:
    """
    Generates a tamper-evident cryptographic signature proving the AI Oracle evaluated this invoice.
    """
    timestamp = int(time.time())
    payload = f"{irn_hash}:{risk_tier}:{timestamp}".encode()
    signature = hmac.new(ORACLE_SECRET_KEY, payload, hashlib.sha256).hexdigest()
    return {
        "attestation": f"{timestamp}:{signature}",
        "timestamp": timestamp
    }
