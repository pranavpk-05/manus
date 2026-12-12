import asyncio
from playwright.async_api import async_playwright

PAGES = [
    ("/", "home.png"),
    ("/speak", "speak.png"),
    ("/show", "show.png"),
    ("/respond", "respond.png"),
    ("/learn", "learn.png"),
    ("/settings", "settings.png"),
]

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
        ctx = await browser.new_context(viewport={"width": 412, "height": 915}, device_scale_factor=2)
        page = await ctx.new_page()
        for path, name in PAGES:
            await page.goto("http://localhost:3000" + path, wait_until="networkidle")
            await page.wait_for_timeout(800)
            await page.screenshot(path=f"docs/images/{name}", full_page=False)
            print("saved", name)
        await browser.close()

asyncio.run(main())
