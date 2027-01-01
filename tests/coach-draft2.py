"""Offline contract tests using disposable controls, never benchmark scores."""
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools/coach-next'))
import draft2


class Draft2(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        for name in draft2.TASKS:
            task = self.root / name
            for case in ('starter', 'solution', 'symptom'):
                (task / case).mkdir(parents=True)
                (task / case / 'value').write_text(case)
            (task / 'prompt.md').write_text('Fix the issue.')
        (self.root / 'checker.py').write_text(
            "def run(name, project):\n"
            "    return {'correct': (project / 'value').read_text() == 'solution'}, {}\n")

    def test_only_guided_gets_instructions(self):
        task = self.root / 'easy'
        plain, guided = self.root / 'plain', self.root / 'guided'
        self.assertEqual(draft2.prepare(task, plain, 'plain'), draft2.prepare(task, guided, 'guided'))
        self.assertEqual([p.name for p in plain.iterdir()], ['value'])
        self.assertEqual((plain / 'value').read_bytes(), (guided / 'value').read_bytes())
        for path, source in [('CLAUDE.md', 'pointer-2.md'), (draft2.SKILL, 'draft-2.md')]:
            self.assertEqual((guided / path).read_bytes(), (draft2.HERE / source).read_bytes())
        (task / 'starter/CLAUDE.md').write_text('contamination')
        with self.assertRaises(ValueError):
            draft2.prepare(task, self.root / 'other', 'plain')

    def test_pilots_and_reversed_pairs(self):
        misses = dict(hard1=[True, False, True], hard2=[True, False, False], hard3=[False]*3)
        runs = list(draft2.schedule(misses))
        self.assertEqual(len(runs), 12)
        for task in ['easy', 'medium', 'hard1']:
            orders = [[arm for t, n, arm in runs if t == task and n == i] for i in [1, 2]]
            self.assertEqual(set(orders[0]), {'plain', 'guided'})
            self.assertEqual(orders[0], orders[1][::-1])
        for flags in [[True, False], [False]*3, [1, 1, 1]]:
            with self.assertRaises(ValueError):
                list(draft2.schedule(dict(misses, hard1=flags)))

    def test_freeze_and_input_changes(self):
        draft2.preflight(self.root, freeze=True)
        draft2.preflight(self.root)
        with self.assertRaises(FileExistsError):
            draft2.preflight(self.root, freeze=True)
        (self.root / 'medium/starter/extra').write_text('new input')
        with self.assertRaisesRegex(ValueError, 'Frozen inputs'):
            draft2.preflight(self.root)

    def test_reject_symptom_only_pass(self):
        (self.root / 'hard3/symptom/value').write_text('solution')
        with self.assertRaisesRegex(ValueError, 'hard3 symptom'):
            draft2.preflight(self.root, freeze=True)
        self.assertFalse((self.root / 'frozen.json').exists())


if __name__ == '__main__':
    unittest.main()
