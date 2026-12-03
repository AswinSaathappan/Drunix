import json
import subprocess
from pathlib import Path
from typing import List, Optional

TEST_NET = Path("/home/diobl/Drunix/drunix-network/test-network")

def invoke_drunix(func_name: str, args: List[str], org: int = 1) -> dict:
    """Invokes live NPCI Drunix chaincode via peer CLI targeting Lite Peers (lp1.org1 / lp1.org2)."""
    if not (TEST_NET / "organizations").exists():
        return {"live": False, "reason": "Drunix test-network crypto material not active"}

    bin_dir = (TEST_NET.parent / "bin").resolve()
    cfg_dir = (TEST_NET.parent / "config").resolve()
    payload = json.dumps({"function": func_name, "Args": [str(a) for a in args]})

    org1_tls = TEST_NET / "organizations/peerOrganizations/org1.example.com/tlsca/tlsca.org1.example.com-cert.pem"
    org2_tls = TEST_NET / "organizations/peerOrganizations/org2.example.com/tlsca/tlsca.org2.example.com-cert.pem"
    ord_tls = TEST_NET / "organizations/ordererOrganizations/example.com/tlsca/tlsca.example.com-cert.pem"

    peer_flags = f"--peerAddresses localhost:7051 --tlsRootCertFiles {org1_tls}"
    if org2_tls.exists():
        peer_flags += f" --peerAddresses localhost:9051 --tlsRootCertFiles {org2_tls}"

    cmd = f"""
    export PATH="$PATH:{bin_dir}"
    export FABRIC_CFG_PATH="{cfg_dir}"
    cd "{TEST_NET}"
    source ./scripts/envVar.sh
    setGlobals {org} 0
    peer chaincode invoke \
      -o localhost:7050 \
      --ordererTLSHostnameOverride orderer.example.com \
      --tls --cafile "{ord_tls}" \
      -C mychannel -n liquitrade \
      {peer_flags} \
      --waitForEvent \
      -c '{payload}'
    """
    proc = subprocess.run(["bash", "-c", cmd], capture_output=True, text=True, timeout=25)
    combined = (proc.stdout + "\n" + proc.stderr).strip()
    if proc.returncode == 0 and "status:200" in combined:
        return {"live": True, "status": 200, "output": combined.splitlines()[-1]}
    return {"live": False, "status": proc.returncode, "error": combined[-400:]}
