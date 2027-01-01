"""Regression checks for sparse tablet captures; no emulator required."""
import importlib.util
from pathlib import Path
import unittest
from xml.etree import ElementTree
from PIL import Image, ImageDraw

spec = importlib.util.spec_from_file_location('capture_android', Path(__file__).with_name('capture-android.py'))
capture = importlib.util.module_from_spec(spec)
spec.loader.exec_module(capture)


class SparseTabletTests(unittest.TestCase):
    def setUp(self):
        self.labels = capture.SPARSE_SCENES['comments']
        self.image = Image.new('RGB', (1600, 2560), '#f8f4ea')
        self.tree = ElementTree.Element('hierarchy')
        self.boxes = [(30, 280, 1550, 380), (100, 440, 1500, 500), (100, 650, 1500, 710)]
        draw = ImageDraw.Draw(self.image)
        for i, (label, bounds) in enumerate(zip(self.labels, self.boxes)):
            x, y, r, b = bounds
            # A small amount of high-contrast ink inside each broad label.
            for left in range(x + 10, min(x + 600, r - 5), 18):
                draw.rectangle((left, y + 8, left + 7, b - 10), fill='#33483f')
            ElementTree.SubElement(self.tree, 'node', {
                'package': capture.PACKAGE, 'visible-to-user': 'true',
                'bounds': f'[{x},{y}][{r},{b}]',
                ('content-desc' if i == 0 else 'text'): label,
            })

    def test_accepts_sparse_frame_only_when_all_expected_labels_have_ink(self):
        self.assertLess(self.image.convert('L').entropy(), 0.3)
        self.assertEqual(capture.visible_scene_labels(self.tree, self.image, self.labels), set(self.labels))

    def test_blank_or_stale_hierarchy_cannot_pass(self):
        blank = Image.new('RGB', self.image.size, '#f8f4ea')
        self.assertEqual(capture.visible_scene_labels(self.tree, blank, self.labels), set())
        ImageDraw.Draw(self.image).rectangle(self.boxes[2], fill='#f8f4ea')
        self.assertNotIn(self.labels[2], capture.visible_scene_labels(self.tree, self.image, self.labels))

    def test_wrong_package_hidden_or_missing_label_cannot_pass(self):
        self.tree[0].set('package', 'android')
        self.tree[1].set('visible-to-user', 'false')
        self.tree[2].set('text', 'No comments yet')
        self.assertEqual(capture.visible_scene_labels(self.tree, self.image, self.labels), set())

    def test_accessibility_line_breaks_do_not_reject_real_text(self):
        self.tree[1].set('text', self.labels[1].replace(' Hoping', '\nHoping'))
        self.assertEqual(capture.visible_scene_labels(self.tree, self.image, self.labels), set(self.labels))


if __name__ == '__main__':
    unittest.main()
