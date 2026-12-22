"""Opt-in Web Push. A public recheck cannot supply an endpoint, message, or date."""
from base64 import urlsafe_b64decode, urlsafe_b64encode
from datetime import date, timedelta, timezone
from hashlib import sha256
from urllib.parse import urlsplit
import json
import os
import re
import time

import requests
from flask import jsonify, request, session
from py_vapid import Vapid
from pywebpush import WebPushException, webpush
from redis import Redis
from redis.exceptions import RedisError

HANOI = timezone(timedelta(hours=7))
PUBLISH = 'https://raw.githubusercontent.com/longngo-2/Dalgom-Marketing-team/insight-daily-data/insight_daily.json'
P = 'gau:paper:push:v1:'
SUBS = P + 'subscriptions'
KEEP = 60 * 60 * 24 * 90
HOSTS = frozenset(('web.push.apple.com', 'fcm.googleapis.com', 'updates.push.services.mozilla.com'))
TEXT = {
    'paper': ('Báo mới đã lên', 'Mở tab Báo để đọc số mới của dalgom coffee.', '/#bao'),
    'sales': ('Báo cáo mới đã lên', 'Mở Gấu để đọc báo cáo đã đối chiếu.', '/?paper=revenue#bao'),
    'update': ('Gấu có bản cập nhật mới', 'Mở Gấu để dùng bản cập nhật mới nhất.', '/#dao'),
}


def _b64(s, size, prefix=None):
    if not isinstance(s, str) or len(s) > 96 or not re.fullmatch(r'[A-Za-z0-9_-]+=*', s):
        raise ValueError('key')
    data = urlsafe_b64decode(s + '=' * (-len(s) % 4))
    if len(data) != size or prefix is not None and data[0] != prefix:
        raise ValueError('key')
    return urlsafe_b64encode(data).decode().rstrip('=')


def endpoint(value):
    if not isinstance(value, str) or len(value) > 1800 or not re.fullmatch(r'https://[A-Za-z0-9.]+/[A-Za-z0-9_./~=-]+', value):
        raise ValueError('endpoint')
    p = urlsplit(value)
    if p.netloc not in HOSTS or not p.path.strip('/') or '/..' in p.path:
        raise ValueError('endpoint')
    return value


def validate_sub(obj):
    if not isinstance(obj, dict) or not isinstance(obj.get('keys'), dict):
        raise ValueError('subscription')
    return dict(endpoint=endpoint(obj.get('endpoint')), keys=dict(
        auth=_b64(obj['keys'].get('auth'), 16),
        p256dh=_b64(obj['keys'].get('p256dh'), 65, 4)))


def _load_release():
    sha = os.environ.get('RENDER_GIT_COMMIT', '')
    return sha if re.fullmatch(r'[0-9a-f]{40}', sha) else None


def _stamp(now):
    return now.date().isoformat()


def _store():
    url = os.environ.get('PAPER_PUSH_REDIS', '')
    key = os.environ.get('PAPER_PUSH_VAPID', '').strip()
    if not url or not key:
        return None, None
    return Redis.from_url(url, decode_responses=True, socket_timeout=2, socket_connect_timeout=2), key


def public_key(private):
    from cryptography.hazmat.primitives import serialization
    vk = Vapid.from_string(private).public_key.public_bytes(
        serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
    return urlsafe_b64encode(vk).decode().rstrip('=')


def _load_market(today, get=requests.get):
    try:
        with get(PUBLISH, params={'gau-current-date': today}, timeout=(4, 7), stream=True, allow_redirects=False, headers={'Cache-Control':'no-cache'}) as r:
            # Fixed canonical branch. Do not use last cached market issue if fetch fails.
            if r.status_code != 200:
                return None
            raw = bytearray()
            for chunk in r.iter_content(8192):
                raw.extend(chunk)
                if len(raw) > 256000:
                    return None
        doc = json.loads(raw)
        if (isinstance(doc, dict) and doc.get('version') == 1 and doc.get('date') == today
                and isinstance(doc.get('items'), list) and 0 < len(doc['items']) <= 40
                and any(isinstance(i, dict) and i.get('title') for i in doc['items'])):
            return today
    except (requests.RequestException, ValueError, TypeError):
        pass
    return None


def _load_sales(today):
    import fabi_reports
    issue = date.fromisoformat(today)
    prev = issue - timedelta(days=1)
    # Reconciled product slot only; never count an old or intraday snapshot as new.
    slot = os.environ.get(f'FABI_PAPER_DAY_{prev.toordinal() % 42:02d}', '')
    if not slot:
        return None
    try:
        if json.loads(slot).get('date') != prev.isoformat():
            return None
        days, _ = fabi_reports._paper_records(None, issue)
        row = days.get(prev.isoformat())
        if row is not None and row.get('p') is not None:
            return prev.isoformat()
    except (ValueError, TypeError, AttributeError):
        pass
    return None


class _IdempotentPush:
    def __init__(self, store, key, send=webpush):
        self.store, self.key, self.send = store, key, send

    def do(self, today, publications, subscriptions):
        for sub_id, raw in subscriptions.items():
            try:
                saved = json.loads(raw)
                item = validate_sub(saved['sub'])
                enrolled = date.fromisoformat(saved['enrolled'])
                if (date.fromisoformat(today) - enrolled).days > 90:
                    self.store.hdel(SUBS, sub_id)
                    continue
            except (KeyError, TypeError, ValueError):
                self.store.hdel(SUBS, sub_id)
                continue
            for kind, version in publications.items():
                if not version:
                    continue
                if kind == 'update':
                    if not saved.get('update_ready') or version == saved.get('release_baseline') or not re.fullmatch(r'[0-9a-f]{40}', version):
                        continue
                elif version < saved.get('when_from', {}).get(kind, '9999-01-01'):
                    continue
                marker = f'{P}sent:{kind}:{version}:{sub_id}'
                if not self.store.set(marker, 'sending', nx=True, ex=300):
                    continue
                title, body, url = TEXT[kind]
                try:
                    self.send(subscription_info=item, data=json.dumps(dict(title=title, body=body, url=url, tag=f'gau-{kind}-{version}')),
                              vapid_private_key=self.key, vapid_claims={'sub':'https://dalgom-ai-studio.onrender.com'}, ttl=3600, timeout=5)
                except WebPushException as exc:
                    if exc.response is not None and exc.response.status_code in (404, 410):
                        self.store.hdel(SUBS, sub_id)
                    # Leave short lease to prevent retry bursts; never expose the endpoint in logs.
                except (requests.RequestException, ValueError):
                    pass
                else:
                    self.store.set(marker, 'sent', ex=KEEP)


def register(app, clock, csrf):
    @app.get('/api/insight/push-config')
    def paper_push_config():
        store, key = _store()
        if not store:
            return jsonify(enabled=False)
        try:
            return jsonify(enabled=True, public_key=public_key(key), csrf=session.get('csrf'))
        except (ValueError, TypeError):
            return jsonify(enabled=False)

    @app.route('/api/insight/push-subscription', methods=['POST','DELETE'])
    def paper_push_subscription():
        if not csrf():
            return jsonify(error='Hãy tải lại ứng dụng.'), 403
        if request.content_length is None or request.content_length > 4500:
            return jsonify(error='Dữ liệu thiết bị không hợp lệ.'), 400
        store, _ = _store()
        if not store:
            return jsonify(error='Thông báo chưa bật được.'), 503
        data = request.get_json(silent=True)
        try:
            if request.method == 'DELETE':
                ep = endpoint(data.get('endpoint') if isinstance(data, dict) else None)
                store.hdel(SUBS, sha256(ep.encode()).hexdigest())
                return jsonify(ok=True)
            sub = validate_sub(data)
            sub_id = sha256(sub['endpoint'].encode()).hexdigest()
            now = clock().astimezone(HANOI)
            today = _stamp(now)
            previous = (now.date() - timedelta(days=1)).isoformat()
            previous_raw = store.hget(SUBS, sub_id)
            if not previous_raw and store.hlen(SUBS) >= 12:
                return jsonify(error='Đã đủ thiết bị bật thông báo.'), 429
            prev = json.loads(previous_raw) if previous_raw else {}
            versions = prev.get('when_from', {})
            from_paper = versions.get('paper', today)
            from_sales = versions.get('sales', previous)
            # The first device enrollment does not send already published issues.
            # Snapshot the actually available daily versions rather than infer by hour.
            old_market = not previous_raw and _load_market(today) == today
            old_sales = not previous_raw and _load_sales(today) == previous
            if old_market:
                from_paper = (now.date() + timedelta(days=1)).isoformat()
            if old_sales:
                from_sales = today
            store.hset(SUBS, sub_id, json.dumps({
                'sub':sub, 'enrolled':today, 'when_from':{'paper':from_paper,'sales':from_sales},
                'release_baseline':prev.get('release_baseline') if prev.get('update_ready') else _load_release(),
                'update_ready':bool(prev.get('update_ready') or data.get('update_ready') is True)
            }))
            return jsonify(ok=True)
        except (TypeError,ValueError):
            return jsonify(error='Trình duyệt này chưa đăng ký được.'),400
        except RedisError:
            return jsonify(error='Chưa lưu được thiết bị. Thử lại sau.'),503

    @app.post('/api/insight/push-check')
    def paper_push_check():
        # Any requester may ask to check the fixed publishing state. No notifications
        # are emitted absent a fresh trusted issue, and no input is ever used.
        if request.headers.get('X-Gau-Paper-Check') != '1' or request.content_length not in (None, 0):
            return '', 400
        store, key = _store()
        if not store:
            return '', 503
        try:
            if not store.set(P+'check:'+(_load_release() or 'legacy'), '1', nx=True, ex=45):
                return '', 204
            subs = store.hgetall(SUBS)
            if subs:
                today = _stamp(clock().astimezone(HANOI))
                # Separate checks and delivery markers, so a market failure can't swallow FABi.
                _IdempotentPush(store, key).do(today, {'paper':_load_market(today), 'sales':_load_sales(today), 'update':_load_release()}, subs)
            return '', 204
        except RedisError:
            return '', 503


def notify_release_when_live(sha):
    if not sha or not re.fullmatch(r'[0-9a-f]{40}', sha) or not _store()[0]:
        return
    origin = 'https://dalgom-ai-studio.onrender.com'
    for _ in range(9):
        time.sleep(8)
        try:
            res = requests.get(origin+'/health', timeout=(3,5), allow_redirects=False)
            if res.status_code != 200 or res.json().get('app_build') != sha:
                continue
            requests.post(origin+'/api/insight/push-check',headers={'X-Gau-Paper-Check':'1'},timeout=(3,10),allow_redirects=False)
            return
        except (requests.RequestException,ValueError):
            continue
