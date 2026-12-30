"""Line-oriented process adapter. Receives public-API calls only."""
import importlib.util,json,sys,traceback
spec=importlib.util.spec_from_file_location("queue_impl",sys.argv[1]); mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
queue=mod.Queue(sys.argv[2],json.loads(sys.argv[3]))
print(json.dumps({"ready":True}),flush=True)
for line in sys.stdin:
    try:
        cmd=json.loads(line)
        if cmd["method"] not in ("submit","claim","complete","get"):raise ValueError("bad method")
        result=getattr(queue,cmd["method"])(*cmd["args"])
        print(json.dumps({"result":result},allow_nan=False),flush=True)
    except Exception as e:
        print(json.dumps({"exception":type(e).__name__}),flush=True)
