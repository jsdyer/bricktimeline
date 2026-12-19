"""Run the public comparison and local file reader under a repository path."""
from functools import partial
import gzip
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import shutil
import tempfile
import threading

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
SETS = b"""set_num,name,year,theme_id,num_parts,img_url
001-1,"<img src=x> Boat",1979,38,344,https://example.com/pixel
001-2,A new boat,1981,38,0,
002-1,Another boat,1981,38,400,
X-1,Future item,2199,12,100,
"""
THEMES = b"id,name,parent_id\n38,Docks,12\n12,Water,"


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT / "dist", Path(temporary) / "bricktimeline")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
                page = browser.new_page(viewport={"width": 1160, "height": 1080})
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto(f"http://127.0.0.1:{server.server_port}/bricktimeline/")
                at = page.locator
                expect(at("#difference")).to_have_text("+1,944 pieces")
                expect(at("#relative")).to_contain_text("+94.5%")
                assert at("#chart").evaluate("node=>node.scrollWidth<=node.clientWidth")
                page.screenshot(path=str(screenshots / "desktop.png"))
                at("#inspect").click()
                expect(at("#rows tr")).to_have_count(2)
                expect(at('#records th[scope="col"]')).to_have_count(4)
                expect(at('#rows th[scope="row"]')).to_have_count(2)
                expect(page.get_by_role("rowheader").first).to_contain_text("Assembly Square")
                expect(at("#rows tr").first).to_contain_text("Assembly Square")
                expect(at("#rows tr a").first).to_have_attribute("href", "https://www.lego.com/en-ca/service/buildinginstructions/10255")
                at('#chart [data-year="2023"]').press("Enter")
                expect(at("#secondValue")).to_have_text("3,456.5 pieces")
                at("#metric").select_option("largest")
                expect(at("#secondValue")).to_have_text("4,014 pieces")
                at("#themes summary").click()
                expect(at('#themes th[scope="col"]')).to_have_count(3)
                expect(at('#themesBody th[scope="row"]', has_text="Spaceflight")).to_have_count(1)
                at("#themesBody button", has_text="Spaceflight").first.click()
                expect(at("#theme")).to_have_value("Spaceflight")
                at("#query").fill("cafe corner")
                expect(at("#empty")).to_be_visible()
                at("#clearTheme").click()
                expect(at("#rows")).to_contain_text("Café Corner")
                at("#reset").click()
                at("#next").click()
                expect(at("#page")).to_contain_text("13")
                at("#prev").click()
                page.set_viewport_size({"width": 390, "height": 844})
                page.reload()
                assert at("#theme").bounding_box()["y"] < 844
                page.screenshot(path=str(screenshots / "mobile.png"), full_page=True)
                at("#theme").select_option("Architecture")
                at("#query").fill("trevi")
                expect(at("#rows tr")).to_have_count(2)
                expect(at('#records th[scope="col"]')).to_have_count(4)
                expect(at('#rows th[scope="row"]')).to_have_count(2)
                expect(page.get_by_role("rowheader").first).to_contain_text("Trevi Fountain")
                expect(at("#difference")).to_have_text("+1,149 pieces")
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")

                requests = []
                page.on("request",lambda request:requests.append(request.url))
                at("#open").click()
                at("#files").set_input_files([
                    {"name":"themes.csv", "mimeType":"text/csv", "buffer":THEMES},
                    {"name":"sets.csv.gz", "mimeType":"application/gzip", "buffer":gzip.compress(SETS)}
                ])
                at("#load").click()
                expect(at("#origin")).to_contain_text("4 entries")
                expect(at("#secondValue")).to_have_text("400 pieces")
                expect(at("#summary")).to_contain_text("3 entries")
                expect(at("#rows")).to_contain_text("<img src=x>")
                expect(at("#rows img")).to_have_count(0)
                expect(at("#rows a")).to_have_count(0)
                at("#future").check()
                expect(at("#summary")).to_contain_text("4 entries")
                at("#theme").select_option("12")
                expect(at("#summary")).to_contain_text("4 entries")
                at("#theme").select_option("38")
                expect(at("#summary")).to_contain_text("3 entries")
                at("#themes summary").click()
                expect(at("#themesBody")).to_contain_text("Water")
                page.set_viewport_size({"width": 320, "height": 700})
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                at("#open").click()
                at("#files").set_input_files({"name":"x.csv", "mimeType":"text/csv", "buffer":b"Broken file"})
                at("#load").click()
                expect(at("#problem")).to_contain_text("Previous data kept")
                expect(at("#origin")).to_contain_text("4 entries")
                at("#restore").click()
                expect(at("#difference")).to_have_text("+1,944 pieces")
                assert "new boat" not in page.content()
                assert not requests, requests
                assert not errors, errors
                browser.close()
            print("Browser checks passed, including private file import, error recovery and year comparisons.")
        finally:
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    main()
