"""Private Flask UI API. The host app chooses and verifies the worker identity."""
import hmac, secrets
from redis.exceptions import RedisError
from flask import Blueprint, abort, jsonify, request, session
from relay_core import Busy

def paper_requests(queue=None, worker_authorized=lambda: False, user_enabled=lambda: True):
    bp=Blueprint('paper_requests',__name__,url_prefix='/api/insight/requests')

    def need_worker():
        if queue is None or not worker_authorized():
            abort(404)

    @bp.before_request
    def verify():
        if request.endpoint in ('paper_requests.claim','paper_requests.finish','paper_requests.probe','paper_requests.probe_status','paper_requests.activate'):
            return need_worker()
        if not session.get('ok'):
            abort(401)
        if request.method=='POST':
            expected=session.get('csrf') or ''
            if not expected or not hmac.compare_digest(expected,request.headers.get('X-CSRF-Token','')):
                abort(403)
        if request.endpoint!='paper_requests.config' and (queue is None or not user_enabled()):
            return jsonify(error='Gấu chưa kết nối nơi nhận yêu cầu.'),503

    @bp.after_request
    def private(response):
        response.headers['Cache-Control']='private, no-store'
        response.headers['X-Content-Type-Options']='nosniff'
        return response

    @bp.get('/config')
    def config():
        enabled=queue is not None and user_enabled()
        return jsonify(enabled=enabled,csrf=session.get('csrf') if enabled else None)

    @bp.get('/')
    def history():
        if hasattr(queue,'history'):
            return jsonify(items=queue.history())
        with queue.db() as d:
            ids=[r[0] for r in d.execute('SELECT id FROM paper_jobs ORDER BY created DESC LIMIT 20')]
        return jsonify(items=[r for i in ids if (r:=queue.visible(i)) is not None])

    def json_input():
        if request.content_length is None or request.content_length>35000 or not request.is_json:
            abort(400)
        value=request.get_json()
        if not isinstance(value,dict):
            abort(400)
        return value

    @bp.post('/')
    def submit():
        p=json_input()
        try:
            job=queue.enqueue(p.get('kind'),p.get('question'),p.get('request_key'))
        except ValueError:
            return jsonify(error='Câu hỏi hoặc chuyên mục không hợp lệ.'),400
        except Busy:
            return jsonify(error='Gấu nhận tối đa hai yêu cầu mỗi giờ. Hãy thử lại sau.'),429
        return jsonify(job),202

    @bp.post('/worker/claim')
    def claim():
        p=json_input()
        job=queue.claim(p.get('id'))
        return (jsonify(job),200) if job else ('',409)

    @bp.post('/worker/finish')
    def finish():
        p=json_input()
        try:
            saved=queue.finish(p.get('id'),p.get('attempt'),p.get('article'))
        except ValueError:
            return jsonify(error='Bài báo chưa đúng cấu trúc.'),400
        return ('',204) if saved else ('',409)

    @bp.post('/worker/probe')
    def probe():
        if user_enabled():
            abort(404)
        return jsonify(queue.enqueue('market','Gau relay synthetic integration check',secrets.token_hex(16),test=True)),202

    @bp.post('/worker/probe-status')
    def probe_status():
        r=queue.status(json_input().get('id'),only_test=True)
        return jsonify(r) if r else ('',404)

    @bp.post('/worker/activate')
    def activate():
        if not queue.activate(json_input().get('id')):
            return '',409
        return '',204

    @bp.errorhandler(RedisError)
    @bp.errorhandler(Busy)
    def queue_unavailable(_error):
        return jsonify(error='Hệ thống nhận việc đang bận. Thử lại sau.'),503

    return bp
