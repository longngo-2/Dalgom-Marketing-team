import os, secrets, hmac, io, base64
from flask import Flask, request, session, redirect, send_from_directory, jsonify, render_template_string, abort, url_for, send_file
from PIL import Image, ImageOps, ImageDraw
import requests
app=Flask(__name__,static_folder=None)
app.secret_key=os.environ.get('SESSION_SECRET') or secrets.token_hex(32)
app.config.update(MAX_CONTENT_LENGTH=25*1024*1024, SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SAMESITE='Lax', SESSION_COOKIE_SECURE=bool(os.environ.get('RENDER')))
WEB=os.path.join(os.path.dirname(__file__),'web')
@app.before_request
def guard():
    if request.path in ('/login','/health','/manifest.webmanifest','/sw.js','/icon-192.png','/icon-512.png'): return
    if not os.environ.get('APP_PASSWORD'): return ('Cần cấu hình APP_PASSWORD trên server.',503)
    if not session.get('ok'):
        if request.path.startswith('/api/'): return jsonify(error='Hãy đăng nhập lại.'),401
        return redirect('/login')
@app.after_request
def headers(r):
    r.headers['X-Content-Type-Options']='nosniff'; r.headers['Referrer-Policy']='same-origin';r.headers['Cache-Control']='no-store'; return r
@app.route('/health')
def health(): return 'ok'
@app.route('/login',methods=['GET','POST'])
def login():
    error=''
    if request.method=='POST':
        pw=os.environ.get('APP_PASSWORD','')
        if pw and hmac.compare_digest(request.form.get('password','').encode(),pw.encode()):
            session.clear();session['ok']=True;session['csrf']=secrets.token_urlsafe(32);return redirect('/')
        error='Sai mật khẩu hoặc server chưa được cấu hình.'
    return render_template_string('''<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" href="/icon-192.png"><title>Dalgom Studio</title><style>body{background:#f5e8da;font:16px system-ui;color:#56382c;display:grid;place-items:center;min-height:95vh;margin:0}main{background:#fffaf3;padding:28px;border-radius:24px;width:min(330px,80vw)}input,button{box-sizing:border-box;width:100%;padding:13px;font:inherit;border-radius:10px;border:1px solid #c9ad96;margin:8px 0}button{background:#962e40;color:white;border:0}</style><main><small>달곰 · PRIVATE STUDIO</small><h1>dalgom coffee.</h1><p>Nhập mật khẩu riêng của chủ quán.</p><form method="post"><input name="password" type="password" required autocomplete="current-password" placeholder="Mật khẩu"><button>Vào studio</button></form><p>{{error}}</p></main></html>''',error=error)
@app.route('/logout',methods=['POST'])
def logout(): session.clear();return redirect('/login')
@app.route('/')
def home(): return send_from_directory(WEB,'index.html')
@app.route('/studio')
def studio(): return send_from_directory(WEB,'studio.html')
@app.route('/<any("manifest.webmanifest","sw.js","icon-192.png","icon-512.png"):asset>')
def assets(asset):
    if asset.startswith('icon-') and not os.path.exists(os.path.join(WEB,asset)):
        size=192 if asset=='icon-192.png' else 512
        im=Image.new('RGB',(size,size),'#962e40')
        d=ImageDraw.Draw(im)
        def oval(coords,color):
            d.ellipse(tuple(round(x*size/100) for x in coords),fill=color)
        oval((17,16,43,42),'#c99b70');oval((57,16,83,42),'#c99b70')
        oval((22,23,78,79),'#d8b28c')
        oval((35,48,42,55),'#4d352d');oval((58,48,65,55),'#4d352d')
        oval((37,56,63,72),'#f4dbc0');oval((46,56,54,62),'#4d352d')
        buf=io.BytesIO();im.save(buf,'PNG');buf.seek(0);return send_file(buf,mimetype='image/png')
    return send_from_directory(WEB,asset)
@app.route('/api/status')
def status(): return jsonify(ready=bool(os.environ.get('OPENAI_API_KEY')),csrf=session.get('csrf'),model=os.environ.get('IMAGE_MODEL','gpt-image-2'))
def read_image(f):
    if not f: raise ValueError('Cần đủ ảnh gốc và ảnh Feed mẫu.')
    im=Image.open(f.stream)
    if im.width*im.height>30000000: raise ValueError('Ảnh quá lớn; hãy giảm kích thước xuống dưới 30 megapixel.')
    im=ImageOps.exif_transpose(im).convert('RGB'); im.thumbnail((2048,2048)); b=io.BytesIO();im.save(b,'JPEG',quality=95);return b.getvalue()
@app.route('/api/edit',methods=['POST'])
def edit():
    if not session.get('csrf') or not hmac.compare_digest(request.headers.get('X-CSRF-Token',''),session['csrf']): return jsonify(error='Phiên đăng nhập không hợp lệ.'),403
    key=os.environ.get('OPENAI_API_KEY')
    if not key:return jsonify(error='Chưa cấu hình OPENAI_API_KEY trên Render.'),503
    try:
        orig=read_image(request.files.get('original')); ref=read_image(request.files.get('reference'))
    except Exception: return jsonify(error='Cần hai ảnh JPG/PNG/WebP hợp lệ, mỗi ảnh dưới 30 megapixel.'),400
    mode=request.form.get('mode','style'); size=request.form.get('size','1024x1024')
    if size not in ('1024x1024','1024x1536','1536x1024'): return jsonify(error='Kích thước không hợp lệ.'),400
    detail=request.form.get('prompt','')[:2500]
    prompt=('Edit ONLY the first image (actual Dalgom Coffee product or space). The second image is a visual style reference only; do not copy its products, people, logos or text. Match its palette, light, contrast, mood and photographic treatment. Preserve the exact real product, beverage layers, cup shape, branding, Dalgom Coffee logo, Korean text and readable lettering as closely as possible. Do not invent or replace brand lettering. Produce one clean commercial photograph. '+('Only adjust color and lighting; preserve background and composition.' if mode=='color' else 'You may restyle the background and composition to match the reference, without changing product identity.')+' Additional user instructions: '+detail)
    try:
        r=requests.post('https://api.openai.com/v1/images/edits',headers={'Authorization':'Bearer '+key},data={'model':os.environ.get('IMAGE_MODEL','gpt-image-2'),'prompt':prompt,'size':size,'quality':'medium','n':'1','output_format':'png'},files=[('image[]',('original.jpg',orig,'image/jpeg')),('image[]',('reference.jpg',ref,'image/jpeg'))],timeout=230)
        if not r.ok: return jsonify(error=f'OpenAI trả lỗi HTTP {r.status_code}. Kiểm tra quyền model, billing, giới hạn sử dụng và API key trên dashboard.'),502
        result=r.json()['data'][0]['b64_json'];return jsonify(image='data:image/png;base64,'+result)
    except requests.Timeout: return jsonify(error='API chưa trả kết quả trong giới hạn chờ. Kiểm tra Usage trước khi thử lại.'),504
    except Exception:return jsonify(error='Không nhận được ảnh hợp lệ từ API.'),502
@app.errorhandler(413)
def too_big(e): return jsonify(error='Tổng dung lượng tải lên tối đa 25 MB.'),413
if __name__=='__main__':app.run(host='0.0.0.0',port=int(os.environ.get('PORT',8000)))
