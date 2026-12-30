import unittest
from board.api import handle
P='/boards/main/tasks'

class BoardSmoke(unittest.TestCase):
    def test_empty(self):
        s={}; self.assertEqual(handle(s,'GET',P),(200,{'tasks':[]})); self.assertEqual(s,{})
    def test_first_put(self):
        s={}; self.assertEqual(handle(s,'POST',P,{'changes':[{'id':'A','rev':1,'op':'put','title':'One'}]}),(200,{'applied':1,'replayed':0}))
        self.assertEqual(handle(s,'GET',P),(200,{'tasks':[{'id':'A','title':'One','rev':1}]}))
    def test_rejected_gap(self):
        result=handle({},'POST',P,{'changes':[{'id':'A','rev':4,'op':'put','title':'One'}]})
        self.assertEqual(result,(409,{'error':'conflict','id':'A','current':0}))
    def test_legacy_completed_is_hidden(self):
        self.assertEqual(handle({'main':[{'id':'Z','text':'Old','done':True}]},'GET',P),(200,{'tasks':[]}))
