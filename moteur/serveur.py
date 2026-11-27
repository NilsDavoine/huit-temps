"""Huit temps : le serveur local.

Il écoute seulement sur ce PC (127.0.0.1). Il fait trois choses :
  - il sert l'appli (les fichiers du dossier parent) ;
  - il reçoit une vidéo et lance son analyse (voir analyse.py) ;
  - il rend l'état de l'analyse et les fichiers produits (images, extraits).

Lancement :  python moteur/serveur.py        puis ouvrir http://127.0.0.1:8787/
"""
from __future__ import annotations

import json
import mimetypes
import os
import re
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlparse

sys.path.insert(0, str(Path(__file__).resolve().parent))
import analyse  # noqa: E402

APPLI = Path(__file__).resolve().parent.parent
PORT = int(os.environ.get("HUIT_TEMPS_PORT", "8787"))
VERSION = "1.1.0"

# Les pages qui ont le droit de parler au moteur : l'appli servie d'ici, et l'appli publiée.
ORIGINES = {f"http://127.0.0.1:{PORT}", f"http://localhost:{PORT}", "https://nilsdavoine.github.io"}
ORIGINES |= {o.strip() for o in os.environ.get("HUIT_TEMPS_ORIGINES", "").split(",") if o.strip()}
HOTES = {f"127.0.0.1:{PORT}", f"localhost:{PORT}"}

# Ce que le serveur accepte de servir depuis le dossier de l'appli. Le reste (moteur, tests, .git) reste fermé.
# Le nom est filtré avant tout accès au disque : ni « .. », ni barre oblique inverse, ni chemin réseau.
STATIQUES = re.compile(r"^(index\.html|app\.css|app\.js|favicon\.svg|demo/[A-Za-z0-9_-]+\.(json|jpg|mp4))$")
FICHIERS_TRAVAIL = re.compile(r"^(premiere\.jpg|m\d{2}/(t\d\.jpg|extrait\.mp4))$")
IDENT = re.compile(r"^[0-9a-f]{12}$")


class Requete(BaseHTTPRequestHandler):
    server_version = "HuitTemps/" + VERSION
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):  # un journal court, lisible dans la fenêtre du moteur
        if "/api/travaux/" in self.path and self.command == "GET":
            return
        sys.stderr.write("  %s %s\n" % (self.command, self.path.split("?")[0]))

    # -- réponses
    def _entetes_cors(self):
        origine = self.headers.get("Origin")
        if origine in ORIGINES:
            self.send_header("Access-Control-Allow-Origin", origine)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type, X-Nom")
            self.send_header("Access-Control-Allow-Private-Network", "true")
            self.send_header("Access-Control-Max-Age", "600")

    def _json(self, code: int, donnees) -> None:
        corps = json.dumps(donnees, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(corps)))
        self.send_header("Cache-Control", "no-store")
        self._entetes_cors()
        self.end_headers()
        self.wfile.write(corps)

    def _refus(self, code: int, message: str) -> None:
        if self.command in ("POST", "DELETE"):
            self.close_connection = True   # le corps de la demande n'a peut-être pas été lu en entier
        self._json(code, {"erreur": message})

    def _fichier(self, chemin: Path, cache: str = "no-cache") -> None:
        taille = chemin.stat().st_size
        debut, fin = 0, taille - 1
        plage = re.match(r"bytes=(\d*)-(\d*)$", self.headers.get("Range", ""))
        partiel = False
        if plage and (plage.group(1) or plage.group(2)):
            if plage.group(1):
                debut = int(plage.group(1))
                fin = min(int(plage.group(2)), taille - 1) if plage.group(2) else taille - 1
            else:
                debut = max(0, taille - int(plage.group(2)))
            if debut > fin or debut >= taille:
                self.send_response(416)
                self.send_header("Content-Range", f"bytes */{taille}")
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
            partiel = True
        self.send_response(206 if partiel else 200)
        self.send_header("Content-Type", mimetypes.guess_type(chemin.name)[0] or "application/octet-stream")
        self.send_header("Content-Length", str(fin - debut + 1))
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Cache-Control", cache)
        self.send_header("X-Content-Type-Options", "nosniff")
        if partiel:
            self.send_header("Content-Range", f"bytes {debut}-{fin}/{taille}")
        self._entetes_cors()
        self.end_headers()
        if self.command == "HEAD":
            return
        with open(chemin, "rb") as f:
            f.seek(debut)
            reste = fin - debut + 1
            while reste > 0:
                bloc = f.read(min(256 * 1024, reste))
                if not bloc:
                    break
                try:
                    self.wfile.write(bloc)
                except (BrokenPipeError, ConnectionError):
                    return
                reste -= len(bloc)

    def _origine_permise(self) -> bool:
        """Une page d'un autre site ne doit pas pouvoir commander le moteur."""
        origine = self.headers.get("Origin")
        return origine is None or origine in ORIGINES

    def _hote_permis(self) -> bool:
        """On ne répond qu'à qui s'adresse à ce PC par son nom local. Un autre nom dans l'en-tête Host
        est le signe d'un site qui fait pointer son propre nom vers 127.0.0.1 pour lire nos réponses."""
        hote = (self.headers.get("Host") or "").lower()
        return hote in HOTES

    def parse_request(self) -> bool:
        if not super().parse_request():
            return False
        if not self._hote_permis():
            self.close_connection = True
            self.send_error(421, "Hôte refusé")
            return False
        return True

    def _corps_json(self, limite: int = 200_000):
        try:
            taille = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            return None
        if taille <= 0 or taille > limite:
            return None
        try:
            donnees = json.loads(self.rfile.read(taille).decode("utf-8"))
        except (ValueError, UnicodeDecodeError):
            return None
        return donnees if isinstance(donnees, dict) else None

    # -- routes
    def do_OPTIONS(self):
        self.send_response(204)
        self._entetes_cors()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        chemin = unquote(urlparse(self.path).path)
        if chemin == "/api/sante":
            return self._json(200, {"ok": True, "version": VERSION, "duree_max": analyse.DUREE_MAX, "poids_max": analyse.POIDS_MAX})
        m = re.match(r"^/api/travaux/([^/]+)$", chemin)
        if m:
            t = analyse.travail(m.group(1)) if IDENT.match(m.group(1)) else None
            return self._json(200, t.lire()) if t else self._refus(404, "Je ne retrouve pas cette analyse.")
        m = re.match(r"^/fichiers/([^/]+)/(.+)$", chemin)
        if m:
            t = analyse.travail(m.group(1)) if IDENT.match(m.group(1)) else None
            if not t or not FICHIERS_TRAVAIL.match(m.group(2)):
                return self._refus(404, "Fichier introuvable.")
            f = analyse.chemin_sur(t.dossier, m.group(2))
            return self._fichier(f, "private, max-age=3600") if f else self._refus(404, "Fichier introuvable.")
        relatif = "index.html" if chemin in ("/", "") else chemin[1:]
        if not STATIQUES.match(relatif):
            return self._refus(404, "Page introuvable.")
        f = analyse.chemin_sur(APPLI, relatif)
        return self._fichier(f) if f else self._refus(404, "Page introuvable.")

    def do_POST(self):
        if not self._origine_permise():
            return self._refus(403, "Cette page n'a pas le droit de parler au moteur.")
        chemin = unquote(urlparse(self.path).path)
        if chemin == "/api/travaux":
            return self._recevoir_video()
        m = re.match(r"^/api/travaux/([0-9a-f]{12})/(lancer|corrections|questions)$", chemin)
        t = analyse.travail(m.group(1)) if m else None
        if not t:
            return self._refus(404, "Je ne retrouve pas cette analyse.")
        donnees = self._corps_json()
        if donnees is None:
            return self._refus(400, "Demande illisible.")
        if m.group(2) == "lancer":
            toi, partenaire = _point(donnees.get("toi")), _point(donnees.get("partenaire"))
            if not toi:
                return self._refus(400, "Il manque ta position sur l'image.")
            fiche = {
                "role": donnees.get("role") if donnees.get("role") in ("leader", "follower") else "leader",
                "niveau": donnees.get("niveau") if donnees.get("niveau") in ("Newcomer", "Novice", "Intermediate", "Advanced") else "Novice",
            }
            t.lancer(toi, partenaire, fiche)
            return self._json(202, t.lire())
        if m.group(2) == "questions":
            question = donnees.get("question")
            if not isinstance(question, str) or not question.strip() or len(question) > 500:
                return self._refus(400, "Ta question est vide ou trop longue. 500 caractères au plus.")
            try:
                return self._json(200, t.repondre(question.strip(), donnees.get("historique"), donnees.get("morceau")))
            except analyse.Refus as e:
                return self._refus(429, str(e))
            except Exception:
                return self._refus(502, "Je n'ai pas réussi à répondre. Repose ta question.")
        ok = t.corriger(donnees.get("morceau"), donnees.get("releve"), donnees.get("squelette"))
        return self._json(200, {"ok": True}) if ok else self._refus(400, "Correction illisible.")

    def do_DELETE(self):
        if not self._origine_permise():
            return self._refus(403, "Cette page n'a pas le droit de parler au moteur.")
        m = re.match(r"^/api/travaux/([0-9a-f]{12})$", unquote(urlparse(self.path).path))
        if not m or not analyse.travail(m.group(1)):
            return self._refus(404, "Je ne retrouve pas cette analyse.")
        analyse.oublier(m.group(1))
        return self._json(200, {"ok": True})

    def _recevoir_video(self):
        try:
            taille = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            taille = 0
        if taille <= 0:
            return self._refus(411, "Je n'ai reçu aucun fichier.")
        if taille > analyse.POIDS_MAX:
            self.close_connection = True
            return self._refus(413, f"Ta vidéo pèse {taille / 1e6:.0f} Mo. La limite est de {analyse.POIDS_MAX // (1024 * 1024)} Mo.")
        nom = unquote(self.headers.get("X-Nom", "video.mp4"))
        extension = Path(nom).suffix or ".mp4"
        try:
            t = analyse.nouveau_travail(extension)
        except analyse.Refus as e:
            self.close_connection = True
            return self._refus(415, str(e))
        try:
            reste = taille
            with open(t.video, "wb") as f:
                while reste > 0:
                    bloc = self.rfile.read(min(1024 * 1024, reste))
                    if not bloc:
                        raise ConnectionError("envoi interrompu")
                    f.write(bloc)
                    reste -= len(bloc)
            t.preparer()
        except analyse.Refus as e:
            analyse.oublier(t.id)
            return self._refus(422, str(e))
        except Exception as e:
            analyse.oublier(t.id)
            self.close_connection = True
            return self._refus(400, f"Je n'ai pas pu recevoir cette vidéo ({type(e).__name__}).")
        return self._json(201, t.lire())


def _point(p):
    """Une position sur l'image : deux nombres entre 0 et 1."""
    if not (isinstance(p, (list, tuple)) and len(p) == 2):
        return None
    try:
        x, y = float(p[0]), float(p[1])
    except (TypeError, ValueError):
        return None
    return [x, y] if 0 <= x <= 1 and 0 <= y <= 1 else None


def main() -> None:
    analyse.TRAVAUX.mkdir(parents=True, exist_ok=True)
    effaces = analyse.menage()
    serveur = ThreadingHTTPServer(("127.0.0.1", PORT), Requete)
    serveur.daemon_threads = True
    print(f"Huit temps, moteur {VERSION}")
    print(f"  Appli   : http://127.0.0.1:{PORT}/")
    print(f"  Claude  : {analyse.CLAUDE}  (modèle {analyse.MODELE}, {analyse.OUVRIERS} morceaux à la fois)")
    print(f"  Vidéos  : {analyse.TRAVAUX}  (gardées 7 jours" + (f", {effaces} ancienne(s) effacée(s))" if effaces else ")"))
    print("  Pour arrêter : ferme cette fenêtre.")
    try:
        serveur.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
