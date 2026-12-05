"""Write the OpenAPI schema to docs/openapi.yaml.

Usage (from backend/): python -m scripts.export_openapi
"""

from pathlib import Path

import yaml

from app.main import app

out = Path(__file__).resolve().parents[2] / "docs" / "openapi.yaml"
out.write_text(yaml.safe_dump(app.openapi(), sort_keys=False, allow_unicode=True))
print(f"wrote {out}")
