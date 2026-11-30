import os, secrets, hmac, io, base64, threading, logging
from flask import Flask, request, session, redirect, send_from_directory, jsonify, render_template_string, abort, url_for, send_file
from PIL import Image, ImageOps, ImageDraw
import requests
app=Flask(__name__,static_folder=None)
app.secret_key=os.environ.get('SESSION_SECRET') or secrets.token_hex(32)
app.config.update(MAX_CONTENT_LENGTH=25*1024*1024, SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SAMESITE='Lax', SESSION_COOKIE_SECURE=bool(os.environ.get('RENDER')))
WEB=os.path.join(os.path.dirname(__file__),'web')
@app.before_request
def guard():
    start_diagnostic()
    if request.path in ('/login','/health','/manifest.webmanifest','/sw.js','/icon-192.png','/icon-512.png'): return
    if not os.environ.get('APP_PASSWORD'): return ('Cần cấu hình APP_PASSWORD trên server.',503)
    if not session.get('ok'):
        if request.path.startswith('/api/'): return jsonify(error='Hãy đăng nhập lại.'),401
        return redirect('/login')
@app.after_request
def headers(r):
    r.headers['X-Content-Type-Options']='nosniff'; r.headers['Referrer-Policy']='same-origin';r.headers['Cache-Control']='no-store'; return r
@app.route('/health')
def health():
    start_diagnostic()
    return 'ok'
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
def image_model():
    return os.environ.get('IMAGE_MODEL') or 'gpt-image-2.6-sunburst'

def api_key():
    return os.environ.get('OPENAI_API_KEY','').strip()

def check_api():
    key=api_key()
    if not key:return {'state':'missing','message':'Render chưa nhận OPENAI_API_KEY. Hãy lưu đúng tên biến trong Environment của dịch vụ Dalgom.'}
    try:
        # Read-only metadata request: no image generated and no image-generation fee.
        model=image_model()
        r=requests.get('https://api.openai.com/v1/models/'+requests.utils.quote(model,safe=''),headers={'Authorization':'Bearer '+key},timeout=(4,8))
        if r.ok:return {'state':'ok','message':'API key hợp lệ, đọc được model. Chưa thử tạo ảnh hoặc xác nhận hạn mức thanh toán.'}
        msg={401:'API key không hợp lệ hoặc đã bị thu hồi.',403:'API key không có quyền đọc model hoặc tổ chức chưa được xác minh.',404:'Không tìm thấy model hoặc dự án chưa có quyền truy cập.',429:'API đang giới hạn yêu cầu hoặc hạn mức.'}.get(r.status_code,'OpenAI chưa trả kết quả kiểm tra thành công.')
        return {'state':'error','message':msg+' (HTTP '+str(r.status_code)+')'}
    except requests.RequestException:return {'state':'error','message':'Render chưa kết nối được đến OpenAI.'}

_diagnostic_started=False
_diagnostic_lock=threading.Lock()
def start_diagnostic():
    global _diagnostic_started
    with _diagnostic_lock:
        if _diagnostic_started:return
        _diagnostic_started=True
    def run():
        d=check_api()
        logging.getLogger('gunicorn.error').warning('DALGOM_API_DIAGNOSTIC state=%s message=%s',d['state'],d['message'])
    threading.Thread(target=run,daemon=True).start()

@app.route('/api/status')
def status():
    configured=bool(api_key())
    logging.getLogger('gunicorn.error').warning('DALGOM_API_STATUS key_configured=%s',configured)
    return jsonify(ready=configured,csrf=session.get('csrf'),model=image_model())

@app.route('/api/check')
def api_check():
    d=check_api()
    logging.getLogger('gunicorn.error').warning('DALGOM_API_DIAGNOSTIC state=%s message=%s',d['state'],d['message'])
    return jsonify(**d)


def read_image(f):
    if not f: raise ValueError('Thiếu ảnh.')
    with Image.open(f.stream) as im:
        if im.format not in ('JPEG','PNG','WEBP') or im.width*im.height>40000000:
            raise ValueError('Ảnh không hợp lệ hoặc quá 40 megapixel.')
        im=ImageOps.exif_transpose(im).convert('RGB')
        im.thumbnail((2560,2560))
        b=io.BytesIO();im.save(b,'JPEG',quality=96);return b.getvalue()

@app.route('/api/edit',methods=['POST'])
def edit():
    if not session.get('csrf') or not hmac.compare_digest(request.headers.get('X-CSRF-Token',''),session['csrf']):
        return jsonify(error='Phiên đăng nhập hết hạn. Hãy đăng nhập lại.'),403
    key=api_key()
    if not key: return jsonify(error='Chưa có OPENAI_API_KEY trên Render. Chế độ tạo poster AI cần API riêng.'),503
    mode=request.form.get('mode','style')
    if mode not in ('style','color','poster','revise'):return jsonify(error='Kiểu chỉnh không hợp lệ.'),400
    size=request.form.get('size','1024x1280')
    if size not in ('1024x1024','1024x1280','1024x1536','1008x1792','1536x1024','2048x2560'):
        return jsonify(error='Kích thước không hợp lệ.'),400
    quality=request.form.get('quality','high')
    if quality not in ('medium','high'):return jsonify(error='Chất lượng không hợp lệ.'),400
    try:
        orig=read_image(request.files.get('original'))
        ref=read_image(request.files.get('reference')) if request.files.get('reference') else None
        master=read_image(request.files.get('master')) if request.files.get('master') else None
    except Exception:return jsonify(error='Ảnh phải là JPG, PNG hoặc WebP, tối đa 40 megapixel mỗi ảnh; tổng upload dưới 25 MB.'),400
    detail=request.form.get('prompt','')[:3500]
    title=request.form.get('title','')[:100].strip()
    desc=request.form.get('description','')[:300].strip()
    price=request.form.get('price','')[:50].strip()
    palette=request.form.get('palette','same')
    lock=request.form.get('lock','yes')=='yes'
    if mode=='poster' and not title:return jsonify(error='Nhập tên món cho poster.'),400
    if mode=='poster' and not ref:return jsonify(error='Chọn một poster mẫu để đồng bộ phong cách.'),400
    brand='Preserve the actual beverage identity, glass geometry, ice and liquid layers. Keep the original exact Dalgom Coffee handwritten wordmark, Korean lettering and heart symbol on the cup as faithfully as possible; do not substitute or translate them. Do not invent product details or prices. '
    if mode=='poster':
        prompt=('Create ONE finished professional commercial beverage poster. IMAGE 1 is the real product photograph and sole source of product identity. IMAGE 2 is a layout and style reference, not the beverage to copy. Isolate the actual glass, remove hands/person/table and original background, rebuild a clean premium photographic studio scene. Match reference composition, typography hierarchy and orientation, geometric backdrop, shadows, crop, margins, and visual rhythm. '+brand+('Use the same reference palette. ' if palette=='same' else 'Adapt the background accent colors to the actual beverage while retaining the same design system. ')+('If IMAGE 3 is supplied, it is the approved campaign master: preserve its layout, title treatment, scale, text anchors, graphic shapes and lighting as closely as possible, replacing only the drink and supplied copy. ' if master else '')+('Strictly follow the sample layout and keep typography position and sizes consistent across the series. ' if lock else 'Use the reference as creative inspiration. ')+ 'Render EXACTLY the following poster copy, without quotes or extra invented copy. Title: '+title+'; description: '+(desc or '(omit description)')+'; price: '+(price or '(omit price)')+'. Keep all text inside safe margins. No sample brand or obsolete product names. ')
    elif mode=='revise':
        prompt='Revise IMAGE 1, the existing result, with the specific requested changes only. Preserve all unrequested composition, branding, product, lettering and typography. If another image is provided it is a style reference only. '+brand
    else:
        prompt='Edit IMAGE 1 as the actual source image. '+('IMAGE 2 is a visual style reference, not the product to copy. ' if ref else '')+brand+('Adjust only color, contrast and lighting; preserve background and composition. ' if mode=='color' else 'Follow the requested creative edit, including background or object changes where specifically requested. Preserve all unrequested details. ')
    prompt+=' User instructions: '+detail
    files=[('image[]',('original.jpg',orig,'image/jpeg'))]
    if ref:files.append(('image[]',('reference.jpg',ref,'image/jpeg')))
    if master:files.append(('image[]',('campaign-master.jpg',master,'image/jpeg')))
    try:
        r=requests.post('https://api.openai.com/v1/images/edits',headers={'Authorization':'Bearer '+key},data={'model':image_model(),'prompt':prompt,'size':size,'quality':quality,'n':'1','output_format':'png'},files=files,timeout=(15,225))
        if not r.ok:
            code=''
            try:code=str(r.json().get('error',{}).get('code') or '')[:80]
            except Exception:pass
            app.logger.warning('Image API HTTP %s code=%s request_id=%s',r.status_code,code,r.headers.get('x-request-id',''))
            msg={401:'API key không hợp lệ.',403:'API chưa có quyền dùng model; kiểm tra xác minh tổ chức.',429:'API hết hạn mức hoặc giới hạn tốc độ; kiểm tra Billing/Usage.',400:'Model hoặc yêu cầu không được API chấp nhận; kiểm tra model, kích thước và ảnh.'}.get(r.status_code,'API tạm thời không trả kết quả.')
            return jsonify(error=msg+' (HTTP '+str(r.status_code)+')'),502
        result=r.json()['data'][0]['b64_json']
        return jsonify(image='data:image/png;base64,'+result)
    except requests.Timeout:return jsonify(error='Hết thời gian chờ API. Kiểm tra Usage trước khi thử lại để tránh phát sinh phí trùng.'),504
    except Exception:return jsonify(error='Không nhận được ảnh hợp lệ từ API.'),502
@app.errorhandler(413)
def too_big(e): return jsonify(error='Tổng dung lượng tải lên tối đa 25 MB.'),413
if __name__=='__main__':app.run(host='0.0.0.0',port=int(os.environ.get('PORT',8000)))
