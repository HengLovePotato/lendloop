"""Capture README screenshots of the running app with Playwright.

Prerequisites: the stack is running with seeded demo data
(`docker compose up` or API on :8000 + `npm run dev` on :5173), and
`pip install playwright && playwright install chromium`.

Usage:
    python scripts/screenshots.py [--base-url http://localhost:5173] [--chrome /path/to/chrome]
"""

import argparse
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parent.parent / "docs" / "screenshots"


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-url", default="http://localhost:5173")
    parser.add_argument("--chrome", default=None, help="Use an installed Chrome binary")
    args = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    errors: list[str] = []

    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=args.chrome) if args.chrome else p.chromium.launch()
        page = browser.new_page(viewport={"width": 1280, "height": 860}, device_scale_factor=2)
        page.on("console", lambda m: m.type == "error" and errors.append(m.text))
        page.on("pageerror", lambda e: errors.append(str(e)))

        def shot(name: str, full_page: bool = False) -> None:
            page.wait_for_load_state("networkidle")
            page.screenshot(path=OUT / f"{name}.png", full_page=full_page)
            print(f"saved {name}.png")

        page.goto(args.base_url + "/")
        page.get_by_text("Available near you").wait_for()
        shot("browse")

        page.goto(args.base_url + "/?q=drill")
        page.get_by_role("link", name="Cordless drill").first.click()
        page.get_by_role("heading", name="Cordless drill (18V) with bit set").wait_for()
        shot("item-detail")

        page.goto(args.base_url + "/login")
        page.get_by_label("Email").fill("aisha@example.com")
        page.get_by_label("Password").fill("lendloop123")
        page.get_by_role("button", name="Log in").click()
        page.get_by_text("Requests waiting for you").wait_for()
        shot("dashboard", full_page=True)

        page.goto(args.base_url + "/loans?role=lender")
        page.get_by_role("tab", name="I'm lending").wait_for()
        shot("loans")

        page.goto(args.base_url + "/items/new")
        page.get_by_role("heading", name="Lend an item").wait_for()
        shot("new-item")

        mobile = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        mobile.goto(args.base_url + "/")
        mobile.get_by_text("Available near you").wait_for()
        mobile.wait_for_load_state("networkidle")
        mobile.screenshot(path=OUT / "mobile-browse.png")
        print("saved mobile-browse.png")
        browser.close()

    if errors:
        print("Console errors:\n  " + "\n  ".join(errors), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
