import tempfile, unittest, pathlib
from queue_impl import Queue
class PublicTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup)
        self.q=Queue(str(pathlib.Path(self.tmp.name)/"jobs.sqlite"),{"t1":"a","t2":"b"})
    def test_round_trip(self):
        code,out=self.q.submit("t1","k",{"text":"hello"})
        self.assertEqual(code,201)
        job=out["job_id"]
        self.assertEqual(self.q.get("t1",job),(200,{"job_id":job,"state":"queued","attempt":0,"payload":{"text":"hello"}}))
        code,lease=self.q.claim("t1","worker",0,100)
        self.assertEqual(code,200);self.assertEqual(lease["job_id"],job)
        self.assertEqual(self.q.complete("t1",job,lease["lease_token"],99),(200,{"state":"done"}))
        self.assertEqual(self.q.get("t1",job)[1]["state"],"done")
    def test_sequential_replay(self):
        a=self.q.submit("t1","k",{"x":1})
        self.assertEqual(self.q.submit("t1","k",{"x":1}),(200,a[1]))
        self.assertEqual(self.q.submit("t1","k",{"x":2}),(409,{}))
    def test_empty(self): self.assertEqual(self.q.claim("t1","w",0,100),(204,{}))
    def test_unknown_token(self): self.assertEqual(self.q.submit("bad","k",{}),(401,{}))
if __name__=="__main__":unittest.main()
