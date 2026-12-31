"""Servidor local que contesta a la CLI de Claude con respuestas preparadas (sin internet ni cuenta)."""
import json,time
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
R='/home/demo/projects/'
OLD="  return windows;\n}\n"
NEW='''  return windows;
}

/** First hour with too little water to leave. */
export function tideAlert(harbour: Harbour): number | null {
  const low = harbour.readings.find(({ tide }) => tide < MIN_TIDE);
  return low?.hour ?? null;
}
'''
ES=open('/home/demo/locale').read()=='es'
T=(lambda en,es: es if ES else en)
def script(text,step,cwd):
    f=cwd+'/src/app/forecast/forecast.ts'
    if 'health' in text:
        time.sleep(7); return T('Done. `/health` answers with the version and the uptime.','Hecho. `/health` responde con la versión y el tiempo en marcha.'),None
    if 'skip midnight' in text or 'saltan la medianoche' in text:
        return [(T('I\'ll check the readings after midnight first.','Primero miro las mediciones de después de medianoche.'),('Read',{'file_path':f})),(T('The day changes at midnight, so I need to regenerate the fixtures.','El día cambia a medianoche: hay que regenerar los datos de prueba.'),('Bash',{'command':'npm run fixtures -- --night','description':T('Regenerate the night fixtures','Regenerar los datos nocturnos')}))][min(step,1)]
    if 'crew choose' in text or 'elija su' in text:
        return [(T('Reading the forecast to see where the limit is used.','Leo la previsión para ver dónde se usa el límite.'),('Read',{'file_path':f})),('SLOW',None)][min(step,1)]
    return [(T('I\'ll read the forecast and its tests first.','Primero leo la previsión y sus tests.'),('Read',{'file_path':f})),
      (T('The limit is already there, so the alert only needs the first low reading.','El límite ya existe: el aviso solo necesita la primera medición baja.'),('Edit',{'file_path':f,'old_string':OLD,'new_string':NEW})),
      (T('Now the tests.','Ahora los tests.'),('Bash',{'command':'npm test','description':T('Run the tests','Pasar los tests')})),
      (T('Done. `tideAlert` returns the first hour with less than 1.2 m of water, or `null` if the boat can always leave.\n\n- It reuses `MIN_TIDE`, so there is one limit for everything.\n- The 3 tests pass.\n\nNext I would show it on the harbour card.','Hecho. `tideAlert` da la primera hora con menos de 1,2 m de agua, o `null` si se puede salir siempre.\n\n- Usa `MIN_TIDE`: un solo límite para todo.\n- Pasan los 3 tests.\n\nLo siguiente sería enseñarlo en la tarjeta.'),None)][min(step,3)]
class H(BaseHTTPRequestHandler):
    protocol_version='HTTP/1.1'
    def log_message(self,*a): pass
    def out(self,b,ct='application/json'):
        self.send_response(200); self.send_header('content-type',ct); self.send_header('content-length',str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_HEAD(self): self.out(b'')
    def do_GET(self): self.out(b'{"data":[]}')
    def do_POST(self):
        q=json.loads(self.rfile.read(int(self.headers.get('content-length',0))) or b'{}')
        if 'count_tokens' in self.path: return self.out(b'{"input_tokens":900}')
        if '/messages' not in self.path: return self.out(b'{}')
        M=q['messages']; blocks=[b for m in M for b in (m['content'] if isinstance(m['content'],list) else [{'type':'text','text':m['content']}])]
        step=sum(b['type']=='tool_result' for b in blocks)
        user=' '.join(b.get('text','') for b in blocks if b['type']=='text' and '<system-reminder>' not in b.get('text','')).lower()
        cwd=R+'faro'
        for d in ('faro-crew-limits','faro-night-readings'):
            if d in json.dumps(q.get('system',''))+json.dumps(M): cwd=R+d
        if q.get('tools'): text,tool=script(user,step,cwd)
        else: text,tool='{"title":"Tide alerts"}',None
        if text=='SLOW': time.sleep(3000)
        ev=[('message_start',{'message':{'id':f'msg_{time.time_ns()}','type':'message','role':'assistant','model':q['model'],'content':[],'stop_reason':None,'stop_sequence':None,'usage':{'input_tokens':900,'output_tokens':1}}}),
          ('content_block_start',{'index':0,'content_block':{'type':'text','text':''}}),('content_block_delta',{'index':0,'delta':{'type':'text_delta','text':text}}),('content_block_stop',{'index':0})]
        if tool: ev+=[('content_block_start',{'index':1,'content_block':{'type':'tool_use','id':f'toolu_{time.time_ns()}','name':tool[0],'input':{}}}),('content_block_delta',{'index':1,'delta':{'type':'input_json_delta','partial_json':json.dumps(tool[1])}}),('content_block_stop',{'index':1})]
        ev+=[('message_delta',{'delta':{'stop_reason':'tool_use' if tool else 'end_turn','stop_sequence':None},'usage':{'output_tokens':120}}),('message_stop',{})]
        if not q.get('stream'):
            return self.out(json.dumps({'id':'msg_1','type':'message','role':'assistant','model':q['model'],'content':[{'type':'text','text':text}],'stop_reason':'end_turn','stop_sequence':None,'usage':{'input_tokens':9,'output_tokens':9}}).encode())
        self.out(''.join(f'event: {n}\ndata: {json.dumps({"type":n,**d})}\n\n' for n,d in ev).encode(),'text/event-stream')
ThreadingHTTPServer(('127.0.0.1',8399),H).serve_forever()
