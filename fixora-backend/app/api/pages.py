"""The few plain web pages the server shows itself."""
from html import escape

from fastapi.responses import HTMLResponse


def page(title: str, body: str) -> HTMLResponse:
    return HTMLResponse(f"""<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>{title}</title>
<style>*{{box-sizing:border-box}}body{{font-family:system-ui,sans-serif;background:#f4f6f2;color:#121614;margin:0;display:grid;place-items:center;min-height:100vh}}
main{{background:#fff;border-radius:16px;padding:28px;max-width:340px;margin:16px;text-align:center}}
input{{width:100%;padding:13px;border:1.5px solid #d5d8d2;border-radius:10px;font-size:16px;margin-bottom:10px}}
button,a.go{{display:block;text-decoration:none;width:100%;padding:14px;border:0;border-radius:10px;background:#0b7a6b;color:#fff;font-size:16px;font-weight:600;cursor:pointer}}
b.test{{background:#fff3d6;color:#6b4a00;border-radius:6px;padding:4px 8px;font-size:13px}}</style>
<main>{body}</main></html>""")


def back_to_app(url: str, title: str) -> HTMLResponse:
    """Send someone from a web page back into the app.

    A plain redirect isn't enough: phone browsers can block one that opens an app after a form
    or another redirect. A link that the person taps always works, so there is one of those too.
    """
    response = page(title, f"""<h1>{title}</h1><p>Going back to the app. If nothing happens, tap the button.</p>
<a class="go" id="go" href="{escape(url)}">Open Fixora</a>
<script>location.replace(document.getElementById("go").href)</script>""")
    response.headers["Cache-Control"] = "no-store"  # the link holds a login code
    return response
