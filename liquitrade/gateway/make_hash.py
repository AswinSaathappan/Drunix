#!/usr/bin/env python3
"""Regenerate the CRED block for static/login.js (PBKDF2-SHA256, 100k iterations).
Usage: python3 make_hash.py   (prompts for each role's new password)"""
import getpass, hashlib, os
ROLES = [("msme", "MSME Seller"), ("buyer", "Anchor Corporate Buyer"), ("investor", "Retail Investor"),
         ("lp", "Institution LP"), ("admin", "NPCI / UMI Regulator")]
out = []
for key, label in ROLES:
    pw = getpass.getpass(f"New password for {label}: ").encode()
    salt = os.urandom(16)
    out.append(f" {key}:['{salt.hex()}','{hashlib.pbkdf2_hmac('sha256', pw, salt, 100000).hex()}']")
print("\nPaste over the `const CRED={...};` line in static/login.js:\n")
print("const CRED={\n" + ",\n".join(out) + "};")
