"""Authenticated, bounded image requests; only opaque job IDs leave via GitHub."""
from io import BytesIO
import base64
import hmac
import json
import secrets
import time
import warnings

from flask import Blueprint, abort, jsonify, request, send_file, session
from PIL import Image, ImageOps, UnidentifiedImageError
from redis.exceptions import RedisError, WatchError
from relay_core import ID, WakeError

# Store no more than six jobs. Assets are JPEG with metadata stripped; no public URLs.
TTL = 14 * 86400
MAX_JOBS = 6
PREFIX = 'dalgom:photo:v1:'
WORKER_ENDPOINTS = frozenset(('photo_relay.claim', 'photo_relay.worker_asset', 'photo_relay.finish', 'photo_relay.check'))


class PhotoBusy(Exception):
    pass


def normalize_image(upload):
    if upload is None:
        return None
    raw = upload.stream.read(9 * 1024 * 1024 + 1)
    if len(raw) > 9 * 1024 * 1024:
        raise ValueError('Dung lượng mỗi ảnh tối đa 9 MB.')
    try:
        with warnings.catch_warnings():
            warnings.simplefilter('error', Image.DecompressionBombWarning)
            with Image.open(BytesIO(raw)) as src:
                if src.format not in {'JPEG', 'PNG', 'WEBP'} or src.width * src.height > 28_000_000 or getattr(src, 'n_frames', 1) != 1:
                    raise ValueError()
                img = ImageOps.exif_transpose(src).convert('RGBA')
        img.thumbnail((2200, 2200), Image.Resampling.LANCZOS)
        bg = Image.new('RGB', img.size, 'white')
        bg.paste(img, mask=img.getchannel('A'))
        for quality in (95, 90, 85, 80, 75):
            out = BytesIO()
            bg.save(out, 'JPEG', quality=quality, optimize=True, subsampling=0)
            if out.tell() <= 780_000:
                return base64.b64encode(out.getvalue()).decode('ascii')
        raise ValueError()
    except (ValueError, OSError, UnidentifiedImageError, Image.DecompressionBombError, Image.DecompressionBombWarning):
        raise ValueError('Ảnh không đọc được hoặc quá lớn. Chọn JPG, PNG hoặc WebP.') from None


class PhotoJobs:
    def __init__(self, redis, wake, clock=time.time):
        self.redis, self.wake, self.clock = redis, wake, clock
        self.index = PREFIX + 'index'

    def key(self, job):
        return PREFIX + job

    def get(self, job):
        if not isinstance(job, str) or not ID.fullmatch(job):
            return None
        raw = self.redis.hget(self.key(job), 'meta')
        return self._aged(json.loads(raw)) if raw else None

    def _aged(self, row):
        if row['state'] in ('waiting', 'working') and self.clock() - row['created'] > 3600:
            return dict(row, state='expired')
        return row

    def history(self):
        return [r for i in self.redis.lrange(self.index, 0, MAX_JOBS-1) if (r := self.get(i))]

    def load(self, job, name):
        if name not in ('product','template','result') or not self.get(job):
            return None
        return self.redis.hget(self.key(job), name)

    def enqueue(self, request_id, prompt, product, template, parent):
        for _ in range(5):
            with self.redis.pipeline() as p:
                try:
                    p.watch(self.index)
                    rows = self.history()
                    for old in rows:
                        if old['request_id'] == request_id:
                            if old['prompt'] != prompt or old['parent'] != parent:
                                raise ValueError('Yêu cầu trùng mã.')
                            return old
                    if any(x['state'] in ('waiting','working') for x in rows):
                        raise PhotoBusy()
                    if len(rows) >= 4 and sum(self.clock() - x['created'] < 3600 for x in rows) >= 4:
                        raise PhotoBusy()
                    if parent:
                        product = product or self.load(parent,'result')
                        if not product:
                            raise ValueError('Ảnh trước không còn. Hãy tải lại ảnh.')
                    if not product:
                        raise ValueError('Chọn ảnh cốc hoặc món trước.')
                    job = secrets.token_hex(16)
                    row = dict(id=job, request_id=request_id, prompt=prompt, parent=parent,
                               state='waiting', created=self.clock(), attempt=0, assets=['product'])
                    blobs = {'product':product}
                    if template:
                        blobs['template'] = template
                        row['assets'].append('template')
                    removed = p.lrange(self.index, MAX_JOBS-1, -1)
                    p.multi()
                    p.hset(self.key(job), mapping={**blobs, 'meta':json.dumps(row,ensure_ascii=False)})
                    p.expire(self.key(job), TTL)
                    p.lpush(self.index,job)
                    p.ltrim(self.index,0,MAX_JOBS-1)
                    for old in removed:
                        p.delete(self.key(old))
                    p.execute()
                    break
                except WatchError:
                    continue
        else:
            raise PhotoBusy()
        try:
            self.wake(job)
        except WakeError:
            self.change(job, lambda old: dict(old,state='failed',note='Chưa chuyển được yêu cầu tới Dot.') if old['state']=='waiting' else None)
        return self.get(job)

    def change(self, job, update, result=None):
        if not isinstance(job,str) or not ID.fullmatch(job):
            return None
        name = self.key(job)
        for _ in range(5):
            with self.redis.pipeline() as p:
                try:
                    p.watch(name)
                    old = p.hget(name,'meta')
                    if not old or not (row := update(self._aged(json.loads(old)))):
                        return None
                    p.multi()
                    p.hset(name, mapping={'meta':json.dumps(row,ensure_ascii=False), **({'result':result} if result else {})})
                    p.execute()
                    return row
                except WatchError:
                    continue
        raise PhotoBusy()

    def claim(self, job):
        return self.change(job, lambda r: dict(r,state='working',attempt=r['attempt']+1)
                           if r['state']=='waiting' else None)

    def finish(self, job, attempt, result, note):
        def update(r):
            if r['state']!='working' or r['attempt']!=attempt:
                return None
            return dict(r,state='done' if result else 'failed', note=note,
                        assets=r['assets']+(['result'] if result else []))
        return self.change(job,update,result)


def create_photo_blueprint(queue, key, csrf_ok):
    bp = Blueprint('photo_relay',__name__,url_prefix='/api/photo-jobs')

    @bp.before_request
    def guard():
        if request.endpoint in WORKER_ENDPOINTS:
            auth=request.headers.get('Authorization','').encode()
            if not queue or len(key)<48 or not hmac.compare_digest(auth,('Bearer '+key).encode()):
                abort(404)
        elif not session.get('ok'):
            abort(401)
        elif request.method=='POST' and not csrf_ok():
            abort(403)

    @bp.after_request
    def private(response):
        response.headers['Cache-Control']='private, no-store'
        response.headers['X-Content-Type-Options']='nosniff'
        return response

    @bp.get('/')
    def history():
        enabled=bool(queue and len(key)>=48)
        return jsonify(enabled=enabled,items=queue.history() if enabled else [],csrf=session.get('csrf'))

    @bp.post('/')
    def submit():
        if not queue or len(key)<48:
            return jsonify(error='Gấu Ảnh chưa kết nối Dot.'),503
        if request.content_length is None or request.content_length > 19*1024*1024:
            return jsonify(error='Ảnh gửi quá lớn.'),413
        prompt=request.form.get('prompt','').strip()
        request_id=request.form.get('request_id','')
        parent=request.form.get('parent','')
        if not 1<=len(prompt)<=3500 or not ID.fullmatch(request_id) or (parent and not ID.fullmatch(parent)):
            return jsonify(error='Yêu cầu không hợp lệ.'),400
        try:
            job=queue.enqueue(request_id,prompt,normalize_image(request.files.get('product')),
                              normalize_image(request.files.get('template')),parent)
        except ValueError as err:
            return jsonify(error=str(err)),400
        return jsonify(job),202

    def deliver(job,asset):
        data=queue.load(job,asset) if queue else None
        if not data:
            abort(404)
        return send_file(BytesIO(base64.b64decode(data)),mimetype='image/jpeg',download_name='dalgom-'+asset+'.jpg')

    @bp.get('/<job>/asset/<asset>')
    def owner_asset(job,asset):
        return deliver(job,asset)

    @bp.get('/worker/check')
    def check():
        queue.redis.ping()
        return '',204

    @bp.post('/worker/<job>/claim')
    def claim(job):
        if not queue.get(job):
            abort(404)
        row=queue.claim(job)
        return (jsonify(row),200) if row else ('',409)

    @bp.get('/worker/<job>/asset/<asset>')
    def worker_asset(job,asset):
        row=queue.get(job)
        if not row or row['state']!='working' or asset not in ('product','template'):
            abort(404)
        return deliver(job,asset)

    @bp.post('/worker/<job>/finish')
    def finish(job):
        if request.content_length is None or request.content_length > 10*1024*1024:
            abort(413)
        a=request.form.get('attempt','')
        if not a.isdigit() or len(a)>2:
            abort(400)
        note=request.form.get('note','').strip()[:300]
        try:
            result=normalize_image(request.files.get('result'))
        except ValueError:
            return jsonify(error='Ảnh trả về không hợp lệ.'),400
        return ('',204) if queue.finish(job,int(a),result,note) else ('',409)

    @bp.errorhandler(PhotoBusy)
    @bp.errorhandler(RedisError)
    def busy(err):
        return jsonify(error='Gấu Ảnh đang bận. Thử lại sau khi yêu cầu hiện tại hoàn tất.'),429

    return bp
