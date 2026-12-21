"""Vercel entry point for EduSahay FastAPI backend.

Vercel Python runtime looks for an ASGI app named `app` in api/*.py.
Our real backend is backend/main.py, so import it here.
"""
import os
import sys

# Project root = one folder above api/
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from backend.main import app  # noqa: E402,F401
