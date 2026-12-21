"""Optional browser smoke tests against a running Vite app.

Install the Python playwright package and its Chromium browser first.
Set PBH_URL or PBH_CHROMIUM to override the default local URL or browser.
Use PBH_SCREENSHOTS=/path to retain screenshots.
"""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

URL = os.environ.get("PBH_URL", "http://127.0.0.1:5173/")
BROWSER = os.environ.get("PBH_CHROMIUM")
SCREENSHOTS = os.environ.get("PBH_SCREENSHOTS")


def screenshot(page, name, full_page=False):
    if SCREENSHOTS:
        folder = Path(SCREENSHOTS)
        folder.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=str(folder / (name + ".png")), full_page=full_page)


def launch(playwright, args):
    options = {"headless": True, "args": args}
    if BROWSER:
        options["executable_path"] = BROWSER
    return playwright.chromium.launch(**options)


def test_lobby_and_fallback(playwright):
    browser = launch(playwright, ["--disable-webgl"])
    try:
        for label, (width, height) in [
            ("phone-portrait", (393, 852)),
            ("phone-landscape", (852, 393)),
            ("desktop", (1366, 768)),
        ]:
            page = browser.new_page(viewport={"width": width, "height": height}, has_touch=label != "desktop")
            page.goto(URL)
            page.get_by_role("heading", name="Party Board Hub").wait_for()
            page.locator(".world-cover img").first.evaluate("(img) => img.decode()")
            assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
            screenshot(page, label + "-menu", True)
            page.get_by_role("button", name="Party Mode").click()
            page.get_by_role("heading", name="Party Mode", exact=True).wait_for()
            page.get_by_role("button", name="Gilded Express").click()
            page.get_by_role("button", name="Players", exact=True).click()
            page.get_by_role("button", name="4P", exact=True).click()
            page.get_by_role("button", name="Rules", exact=True).click()
            page.get_by_role("button", name="Pro Rules", exact=True).click()
            assert page.get_by_role("button", name="12", exact=True).get_attribute("aria-pressed") == "true"
            page.get_by_role("button", name="Players", exact=True).click()
            page.get_by_role("textbox", name="Player 1 name").fill("Test player")
            assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
            screenshot(page, label + "-setup", True)
            page.get_by_role("button", name="Start match").click()
            page.get_by_role("heading", name="Couldn't load the board").wait_for(timeout=20000)
            page.get_by_role("button", name="Back to menu").click()
            page.get_by_role("button", name="Players", exact=True).click()
            assert page.get_by_role("textbox", name="Player 1 name").input_value() == "Test player"
            page.get_by_role("button", name="Boards", exact=True).click()
            assert page.get_by_role("button", name="Gilded Express", exact=False).get_attribute("aria-pressed") == "true"
            page.get_by_role("button", name="Games", exact=False).click()
            page.get_by_role("button", name="Ludo Party", exact=False).click()
            assert page.get_by_role("heading", name="Ludo Party", exact=True).is_visible()
            assert not page.get_by_role("group", name="Party board").count()
            page.close()
            print(f"PASS {label}: layout, mode configuration and unsupported renderer recovery")
    finally:
        browser.close()


def test_board_startup(playwright):
    # Software WebGL in headless Chromium validates rendering startup, not hardware FPS.
    browser = launch(playwright, ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    try:
        for mode in ("Party Mode", "Snakes & Ladders", "Ludo Party"):
            page = browser.new_page(viewport={"width": 852, "height": 393}, has_touch=True)
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(URL)
            page.get_by_role("button", name=mode, exact=False).click()
            page.get_by_role("button", name="Enter fullscreen").click()
            assert page.evaluate("document.documentElement.classList.contains('board-fullscreen')")
            if mode == "Party Mode":
                page.get_by_role("button", name="Players", exact=True).click()
                page.get_by_role("button", name="4P", exact=True).click()
            page.get_by_role("button", name="Start match").click()
            page.locator("canvas").first.wait_for(timeout=25000)
            assert page.evaluate("document.documentElement.classList.contains('board-fullscreen')")
            assert not page.get_by_role("heading", name="Couldn't load the board").count()
            assert not errors, errors
            if mode == "Party Mode":
                page.locator(".board-welcome .btn-primary").click(timeout=35000)
                page.locator(".party-dock-btn--roll").wait_for(timeout=35000)
                assert page.locator(".strip-player-slot").count() == 4
            screenshot(page, "board-" + mode.split()[0])
            print(f"PASS {mode}: WebGL canvas mounted and fullscreen preserved")
            page.close()
    finally:
        browser.close()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        test_lobby_and_fallback(playwright)
        if os.environ.get("PBH_SKIP_WEBGL") != "1":
            test_board_startup(playwright)
