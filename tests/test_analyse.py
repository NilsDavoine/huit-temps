"""Tests des calculs du moteur, sans vidéo ni Claude.

Lancement, depuis le dossier du projet :  python -m unittest discover tests
"""
import json
import sys
import tempfile
import unittest
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE / "moteur"))
import analyse  # noqa: E402


class Tempo(unittest.TestCase):
    def test_tempo_double_est_ramene(self):
        temps = [i * 0.25 for i in range(40)]            # 240 battements par minute
        self.assertAlmostEqual(analyse.tempo(analyse.ramener_tempo(temps)), 120, delta=1)

    def test_tempo_trop_lent_est_double(self):
        temps = [i * 1.2 for i in range(20)]             # 50 battements par minute
        self.assertAlmostEqual(analyse.tempo(analyse.ramener_tempo(temps)), 100, delta=1)

    def test_tempo_normal_ne_bouge_pas(self):
        temps = [i * 0.555 for i in range(30)]
        self.assertEqual(analyse.ramener_tempo(temps), temps)

    def test_listes_courtes(self):
        self.assertEqual(analyse.ramener_tempo([]), [])
        self.assertEqual(analyse.tempo([1.0]), 0.0)


class Decoupage(unittest.TestCase):
    def test_morceaux_de_huit_temps(self):
        temps = [1 + i * 0.5 for i in range(20)]
        m = analyse.grouper(temps, duree=12)
        self.assertEqual([x["temps"] for x in m], [[1, 8], [9, 16], [17, 20]])
        self.assertAlmostEqual(m[0]["debut"], 1.0)
        self.assertAlmostEqual(m[0]["duree"], 4.0)
        self.assertEqual(len(m[0]["battements"]), 8)
        self.assertEqual(m[0]["battements"][0], 0)
        self.assertEqual([x["n"] for x in m], [1, 2, 3])

    def test_reste_trop_court_est_laisse(self):
        temps = [i * 0.5 for i in range(11)]             # 8 temps + 3
        self.assertEqual(len(analyse.grouper(temps, duree=6)), 1)

    def test_dernier_morceau_ne_depasse_pas_la_video(self):
        temps = [i * 0.5 for i in range(8)]
        m = analyse.grouper(temps, duree=3.7)
        self.assertLessEqual(m[0]["debut"] + m[0]["duree"], 3.7 + 1e-9)

    def test_trop_peu_de_temps(self):
        self.assertEqual(analyse.grouper([0.5, 1.0], duree=5), [])

    def test_sans_musique_on_decoupe_quand_meme(self):
        temps = analyse.temps_reguliers(30)
        self.assertGreaterEqual(len(analyse.grouper(temps, 30)), 6)


class Images(unittest.TestCase):
    def test_taille_paysage_et_portrait(self):
        self.assertEqual(analyse.taille_normale(1920, 1080), (848, 478))
        self.assertEqual(analyse.taille_normale(1080, 1920), (478, 848))

    def test_taille_illisible(self):
        with self.assertRaises(analyse.Refus):
            analyse.taille_normale(0, 0)

    def test_squelette_complet_et_borne(self):
        pts = [[i * 100, -5] for i in range(13)]
        propres = analyse.nettoyer_points(pts, 848, 478)
        self.assertEqual(len(propres), 13)
        self.assertEqual(propres[0], [0.0, 0.0])
        self.assertEqual(propres[12][0], 848.0)

    def test_squelette_incomplet_est_refuse(self):
        self.assertIsNone(analyse.nettoyer_points([[1, 2]] * 12, 848, 478))
        self.assertIsNone(analyse.nettoyer_points("pas une liste", 848, 478))
        self.assertIsNone(analyse.nettoyer_points([[1, "x"]] * 13, 848, 478))
        self.assertIsNone(analyse.nettoyer_points(None, 848, 478))

    def test_os_a_souligner(self):
        self.assertEqual(analyse.os_a_souligner(["bras_gauche"]), [[1, 3], [3, 5]])
        self.assertEqual(analyse.os_a_souligner(["inconnu"]), [])
        self.assertEqual(analyse.os_a_souligner(None), [])


class Notes(unittest.TestCase):
    def test_note_globale_ponderee(self):
        notes = {"Timing": 6.5, "Technique": 5, "Teamwork": 7, "Musicality": 5.5, "Variety": 7, "Contrast": 5.5}
        self.assertEqual(analyse.note_globale(notes), 6.1)

    def test_note_globale_partielle(self):
        self.assertEqual(analyse.note_globale({"Timing": 8}), 8.0)
        self.assertEqual(analyse.note_globale({}), 0.0)

    def test_les_poids_font_cent(self):
        self.assertEqual(sum(analyse.POIDS.values()), 100)
        self.assertEqual(set(analyse.POIDS), set(analyse.CRITERES))


class Fichiers(unittest.TestCase):
    def test_un_fichier_hors_du_dossier_est_refuse(self):
        with tempfile.TemporaryDirectory() as d:
            base = Path(d) / "travail"
            base.mkdir()
            (base / "ok.jpg").write_bytes(b"x")
            (Path(d) / "secret.txt").write_bytes(b"x")
            self.assertIsNotNone(analyse.chemin_sur(base, "ok.jpg"))
            self.assertIsNone(analyse.chemin_sur(base, "../secret.txt"))
            self.assertIsNone(analyse.chemin_sur(base, "absent.jpg"))

    def test_extension_refusee(self):
        with self.assertRaises(analyse.Refus):
            analyse.nouveau_travail(".exe")


class Coach(unittest.TestCase):
    SQ = {"toi": [[495, 103], [452, 168], [550, 165], [420, 172], [565, 198], [395, 172], [580, 225], [475, 240], [535, 240],
                  [488, 300], [530, 300], [488, 364], [540, 355]], "partenaire": None}

    def test_mesures_d_un_bras_tendu(self):
        m = analyse.mesures(self.SQ)
        self.assertEqual(m["coude gauche"], "173°")
        self.assertIn("buste", m["écart des pieds"])
        self.assertNotIn("écart du couple", m)

    def test_mesures_sans_squelette(self):
        self.assertEqual(analyse.mesures(None), {})
        self.assertEqual(analyse.mesures({"toi": [[1, 2]]}), {})

    def test_la_consigne_contient_le_rapport_et_la_question(self):
        etat = {"fiche": {"role": "leader", "niveau": "Novice"}, "bilan": None, "video": {},
                "morceaux": [{"n": 1, "debut": 9.8, "releves": [{"t": 2.8, "etat": "revoir", "critere": "Technique",
                              "titre": "Bras tendu à fond", "texte": "Garde un pli au coude.", "squelette": self.SQ}]}]}
        c = analyse.consigne_coach(etat, "Pourquoi mon bras ?", [{"qui": "toi", "texte": "Bonjour"}], 1)
        self.assertIn("Bras tendu à fond", c)
        self.assertIn("coude gauche 173°", c)
        self.assertIn("Pourquoi mon bras ?", c)
        self.assertIn("morceau 1", c)
        self.assertIn("Le bilan n'est pas encore écrit", c)

    def test_une_question_trop_longue_est_coupee(self):
        etat = {"fiche": {}, "bilan": None, "video": {}, "morceaux": []}
        c = analyse.consigne_coach(etat, "x" * 2000, None, None)
        self.assertNotIn("x" * 501, c)


class DanseDExemple(unittest.TestCase):
    """La danse d'exemple doit avoir la même forme que l'état rendu par le moteur."""

    def setUp(self):
        self.demo = json.loads((RACINE / "demo" / "demo.json").read_text(encoding="utf-8"))

    def test_fichiers_presents(self):
        dossier = RACINE / "demo"
        self.assertTrue((dossier / self.demo["premiere_image"]).is_file())
        for m in self.demo["morceaux"]:
            self.assertTrue((dossier / m["clip"]).is_file(), m["clip"])
            self.assertTrue((dossier / m["affiche"]).is_file(), m["affiche"])
            for r in m["releves"]:
                if r["image"]:
                    self.assertTrue((dossier / r["image"]).is_file(), r["image"])

    def test_squelettes_complets(self):
        v = self.demo["video"]
        for m in self.demo["morceaux"]:
            self.assertEqual(len(m["battements"]), m["temps"][1] - m["temps"][0] + 1)
            for r in m["releves"]:
                self.assertIn(r["etat"], ("revoir", "bien", "cache", "vu"))
                self.assertIn(r["critere"], analyse.CRITERES)
                self.assertLessEqual(r["t"], m["duree"])
                if r["squelette"]:
                    self.assertIsNotNone(analyse.nettoyer_points(r["squelette"]["toi"], v["largeur"], v["hauteur"]))

    def test_bilan_coherent(self):
        b = self.demo["bilan"]
        notes = {n["critere"]: n["note"] for n in b["notes"]}
        self.assertEqual(analyse.note_globale(notes), b["globale"])
        nb = len(self.demo["morceaux"])
        for p in b["priorites"]:
            self.assertTrue(all(1 <= n <= nb for n in p["morceaux"]))

    def test_reponses_du_coach_d_exemple(self):
        nb = len(self.demo["morceaux"])
        self.assertEqual(len(self.demo["coach"]), 3)
        for c in self.demo["coach"]:
            self.assertTrue(c["q"] and c["r"])
            self.assertTrue(all(1 <= n <= nb for n in c["morceaux"]))


if __name__ == "__main__":
    unittest.main()
