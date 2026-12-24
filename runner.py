import os,io,sys,json,base64,traceback,contextlib,warnings,ast,copy,shutil
import numpy as np
import pandas as pd

class Log(io.StringIO):
    def write(self,s):
        if self.tell()<50000:
            super().write(s[:50000])
        return len(s)

def compare(got,ref):
    if isinstance(ref,pd.DataFrame):
        pd.testing.assert_frame_equal(got,ref,check_dtype=False,check_exact=False,atol=1e-6,rtol=1e-6,check_names=False)
    elif isinstance(ref,pd.Series):
        pd.testing.assert_series_equal(got,ref,check_dtype=False,check_exact=False,atol=1e-6,rtol=1e-6,check_names=False)
    elif isinstance(ref,str):
        assert ref==got
    else:
        a,b=np.asarray(got),np.asarray(ref)
        assert a.shape==b.shape
        if b.dtype.kind in "OSU":
            assert np.array_equal(a,b)
        else:
            assert np.allclose(a,b,rtol=1e-6,atol=1e-6,equal_nan=True)

def external_value(v):
    if not isinstance(v,dict):
        return v
    if "frame" in v:
        return pd.DataFrame(v["frame"],index=v.get("index"))
    if "series" in v:
        return pd.Series(v["series"],index=v.get("index"))
    if "array" in v:
        return np.asarray(v["array"])
    if "csv" in v:
        return pd.read_csv(io.StringIO(v["csv"]))
    raise ValueError("Неподдерживаемый тип тестовых данных")


def fingerprint(value, precision=7):
    import hashlib,math
    def normalize(x):
        if isinstance(x,np.generic):return normalize(x.item())
        if x is pd.NA or x is pd.NaT or x is None:return ['missing']
        if isinstance(x,(bool,int,float)):
            f=float(x)
            if math.isnan(f):return ['missing']
            if math.isinf(f):return ['inf',1 if f>0 else -1]
            if abs(f)<1e-8:f=0.0
            return ['n',format(f,'.'+str(precision)+'g')]
        if isinstance(x,(tuple,list)):return [normalize(v) for v in x]
        return ['s',str(x)]
    if isinstance(value,pd.DataFrame):
        payload=['frame',list(value.shape),normalize(value.index.tolist()),normalize(value.columns.tolist()),normalize(value.to_numpy().tolist())]
    elif isinstance(value,pd.Series):
        payload=['series',list(value.shape),normalize(value.index.tolist()),normalize(value.tolist())]
    else:
        a=np.asarray(value)
        payload=['array',list(a.shape),normalize(a.tolist())]
    return hashlib.sha256(json.dumps(payload,ensure_ascii=False,separators=(',',':')).encode('utf-8')).hexdigest()


def run_lab(packet):
    d=json.loads(packet)
    out=Log()
    result={'plots':[],'tests':[]}
    folder='/home/pyodide/work'
    os.chdir('/home/pyodide')
    shutil.rmtree(folder,ignore_errors=True)
    os.mkdir(folder)
    os.chdir(folder)
    for k,s in d.get('inputs',{}).items():
        if k in ('train.csv','public_train.csv','test.csv','sample_submission.csv','data.csv'):
            with open(k,'w',encoding='utf-8') as f:f.write(s)
    src=d['code']
    ns={'__name__':'__main__','pd':pd,'np':np}
    plt=None
    def capture(*args,**kwargs):
        for n in plt.get_fignums():
            if len(result['plots'])<8:
                b=io.BytesIO()
                plt.figure(n).savefig(b,format='png',dpi=110,bbox_inches='tight')
                result['plots'].append(base64.b64encode(b.getvalue()).decode('ascii'))
        plt.close('all')
    with contextlib.redirect_stdout(out),contextlib.redirect_stderr(out),warnings.catch_warnings(),pd.option_context('display.width',100,'display.max_rows',24,'display.max_columns',10):
        try:
            if 'matplotlib' in src or 'seaborn' in src or 'matplotlib.pyplot' in sys.modules or '.plot(' in src:
                import matplotlib.pyplot as plt
                plt.close('all')
                plt.rcdefaults()
                plt.rcParams.update({'figure.figsize':(6.6,3.4),'axes.spines.top':False,'axes.spines.right':False})
                plt.show=capture
            tree=ast.parse(src,filename='solution.py')
            last=None
            if tree.body and isinstance(tree.body[-1],ast.Expr):
                last=tree.body.pop()
            exec(compile(tree,'solution.py','exec'),ns)
            if last:
                v=eval(compile(ast.Expression(last.value),'solution.py','eval'),ns)
                if v is not None and not d.get('cases'):
                    print(v)
            if d.get('cases'):
                external = d.get('external',False)
                for i,args in enumerate(d['cases'] if d.get('check') else d['cases'][:1]):
                    box={}
                    try:
                        if external:
                            vals=[external_value(a) for a in args['args']]
                            exp=external_value(args['expected'])
                        else:
                            vals=eval(args,{'pd':pd,'np':np})
                            exp=None
                        with contextlib.redirect_stdout(Log()) if i else contextlib.nullcontext():
                            ans=ns['solve'](*copy.deepcopy(vals))
                        if i==0:print('Получено\n',ans,sep='')
                        if d.get('check'):
                            try:
                                if external:compare(ans,exp)
                                else:assert any(fingerprint(ans,p)==h for p,h in zip((6,7),d['checks'][i]))
                                box['ok']=True
                            except Exception:
                                box['ok']=False
                                box['msg']='Проверь значения, форму и порядок элементов.'

                    except Exception as e:
                        if i==0:raise
                        box={'ok':False,'msg':type(e).__name__+' на скрытом наборе'}
                    if d.get('check'):result['tests'].append(box)
            if plt:capture()
            if os.path.isfile("submission.csv") and os.path.getsize("submission.csv")<3000000:
                with open("submission.csv",encoding='utf-8-sig') as f:result['csv']=f.read()
        except BaseException as e:
            result['error']=''.join(traceback.format_exception(type(e),e,e.__traceback__))[0:6000]
        finally:
            if plt:plt.close('all')
    result['out']=out.getvalue()
    return json.dumps(result,ensure_ascii=False)
