#!/usr/bin/env python3
"""
Monta o guia da equipe num arquivo HTML único (`docs/release/guia-da-equipe.html`), pronto para mandar por
WhatsApp, e-mail ou Drive: imagens e fontes vão embutidas, nada é carregado da internet além dos downloads.

Entradas:
  - `fonte.html` (nesta pasta): o guia com imagens em data-img="nome" e os marcadores {{size:nome}}, {{font:nome}},
    /*{{images}}*/ e /*{{rects}}*/.
  - Prints do app em `.orca-specs/screens/out/` (gerados por `cypress/prints/guia-equipe-prints.cy.ts` e pelos
    specs de prints de cada tela) e as posições dos elementos marcados (`guia-*.rects.json`).
  - Fontes Outfit e Work Sans do build do Next (`.next/static`), as mesmas do app.

Uso (na raiz do projeto, depois de `npm run build` e dos prints):
  python3 docs/release/guia-da-equipe/build.py
"""
from __future__ import annotations

import base64
import io
import json
import re
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
HERE = Path(__file__).resolve().parent
PRINTS = ROOT / ".orca-specs" / "screens" / "out"
OUT = ROOT / "docs" / "release" / "guia-da-equipe.html"

# Cada imagem do guia: print de origem, recorte (x0, y0, x1, y1) em px do print e, para os tours, o arquivo com a
# posição dos elementos marcados. Recortar tira o que não ajuda (menu repetido, área vazia, prévia sem vídeo).
SHOTS: dict[str, dict] = {
    # "resposta": o spec só acha a resposta inteira; o marcador vai no cartão do resultado (px do print).
    "assistente": {"src": "guia-assistente.png", "rects": "guia-assistente.rects.json",
                   "fixed": {"resposta": {"x": 342, "y": 352, "w": 720, "h": 218}}},
    "conexoes": {"src": "guia-conexoes.png", "crop": (340, 136, 1352, 948), "rects": "guia-conexoes.rects.json"},
    "criar": {"src": "guia-criar-de-bruto.png", "crop": (432, 58, 1008, 902), "rects": "guia-criar-de-bruto.rects.json"},
    "videos": {"src": "guia-meus-videos.png", "crop": (256, 0, 1440, 760), "rects": "guia-meus-videos.rects.json"},
    "revisar": {"src": "guia-revisar.png", "crop": (640, 0, 1440, 912), "rects": "guia-revisar.rects.json"},
    "pasta": {"src": "guia-minha-pasta.png", "crop": (256, 0, 1440, 560)},
    # Telas da visita às áreas (prints dos specs de cada tela, mesmo build).
    "area-metricas": {"src": "wt09-metricas-escuro.png"},
    "area-perfil": {"src": "wt06-meu-perfil-escuro.png"},
    "area-ideias": {"src": "ideias-virais-escuro.png"},
    "area-roteiros": {"src": "roteiros-escuro.png"},
    "area-automacoes": {"src": "wt09-automacoes-escuro.png"},
    "area-videos": {"src": "guia-meus-videos.png"},
    "area-conexoes": {"src": "guia-conexoes.png"},
    "area-pasta": {"src": "guia-minha-pasta.png", "crop": (0, 0, 1440, 620)},
}

WEBP_QUALITY = 80


def fail(message: str) -> None:
    print(f"[guia] {message}", file=sys.stderr)
    sys.exit(1)


def encode_image(name: str, spec: dict) -> str:
    """Recorta, converte para WebP e devolve a data URL."""
    path = PRINTS / spec["src"]
    if not path.exists():
        fail(f"print ausente: {path.relative_to(ROOT)} (rode os specs de prints, veja o topo deste arquivo)")
    img = Image.open(path).convert("RGB")
    if "crop" in spec:
        img = img.crop(spec["crop"])
    buf = io.BytesIO()
    img.save(buf, "WEBP", quality=WEBP_QUALITY, method=6)
    spec["size"] = img.size
    return "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode()


def relative_rects(spec: dict) -> dict:
    """Posições do JSON do print convertidas para % do recorte, que é o que o guia usa para os marcadores."""
    data = json.loads((PRINTS / spec["rects"]).read_text())
    x0, y0, x1, y1 = spec.get("crop", (0, 0, data["viewport"]["width"], data["viewport"]["height"]))
    w, h = x1 - x0, y1 - y0
    out = {}
    for key, r in {**data["rects"], **spec.get("fixed", {})}.items():
        if not r:
            continue
        # Corta a caixa ao recorte (painéis maiores que a imagem ficam presos à borda).
        left, top = max(r["x"], x0), max(r["y"], y0)
        right, bottom = min(r["x"] + r["w"], x1), min(r["y"] + r["h"], y1)
        if right <= left or bottom <= top:
            continue
        out[key] = [round((left - x0) / w * 100, 2), round((top - y0) / h * 100, 2),
                    round((right - left) / w * 100, 2), round((bottom - top) / h * 100, 2)]
    return out


def latin_font(family: str) -> str:
    """Arquivo woff2 do subconjunto latino (U+00..FF, com os acentos do português) gerado pelo next/font."""
    for css in (ROOT / ".next" / "static").rglob("*.css"):
        for block in re.findall(r"@font-face\{[^}]*\}", css.read_text(errors="ignore")):
            if f"font-family:{family};" in block and "unicode-range:U+??," in block:
                url = re.search(r"url\(([^)]+)\)", block).group(1)
                font = (css.parent / url).resolve()
                return "data:font/woff2;base64," + base64.b64encode(font.read_bytes()).decode()
    fail(f"fonte {family} não encontrada em .next/static (rode npm run build)")
    return ""


def check_tours(html: str, rects: dict) -> None:
    """Todo marcador dos tours precisa existir no JSON do print; senão o número na tela não bate com a lista."""
    for shot, body in re.findall(r'<figure class="tour[^"]*" data-shot="([\w-]+)"(.*?)</figure>', html, flags=re.S):
        for key in re.findall(r'data-rect="(\w+)"', body):
            if key not in rects.get(shot, {}):
                fail(f'tour "{shot}": o elemento "{key}" não aparece no print (confira o spec de prints)')


def main() -> None:
    html = (HERE / "fonte.html").read_text()
    used = sorted(set(re.findall(r'data-img="([\w-]+)"', html)))
    unknown = [name for name in used if name not in SHOTS]
    if unknown:
        fail("imagem sem entrada em SHOTS: " + ", ".join(unknown))
    images = {name: encode_image(name, SHOTS[name]) for name in used}
    rects = {name: relative_rects(spec) for name, spec in SHOTS.items() if "rects" in spec}
    sizes = {name: SHOTS[name]["size"] for name in used}
    check_tours(html, rects)

    html = html.replace("/*{{images}}*/", json.dumps(images, separators=(",", ":")))
    html = re.sub(r"\{\{size:([\w-]+)\}\}", lambda m: 'width="%d" height="%d"' % sizes[m.group(1)], html)
    html = html.replace("{{font:outfit}}", latin_font("Outfit")).replace("{{font:worksans}}", latin_font("Work Sans"))
    html = html.replace("/*{{rects}}*/", json.dumps(rects, separators=(",", ":")))
    if "{{" in html:
        fail("sobrou marcador sem trocar: " + re.search(r"\{\{[^}]*\}\}", html).group(0))
    OUT.write_text(html)
    print(f"[guia] {OUT.relative_to(ROOT)} ({OUT.stat().st_size / 1024 / 1024:.1f} MB)")


if __name__ == "__main__":
    main()
